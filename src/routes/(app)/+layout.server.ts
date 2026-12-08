import { coverPosition } from '$lib/media';
import { dueInfo } from '$lib/tasks';
import { fmtWhen, todayInZone } from '$lib/time';
import { formatNumber, toDisplay, unitLabel } from '$lib/units';
import { collectAlerts } from '$lib/server/alerts';
import { stockAlerts } from '$lib/server/stock';
import { refillAlerts } from '$lib/server/refills';
import { tankTabCounts } from '$lib/server/specs';
import { listMembers, rolesOn } from '$lib/server/members';
import { db } from '$lib/server/db';
import { photos, wishes } from '$lib/server/db/schema';
import { and, count, eq, isNull } from 'drizzle-orm';
import { displayVersion, VERSION } from '$lib/changelog';
import { takeFlash } from '$lib/server/flash';
import { latestReadingsFor, latestTest } from '$lib/server/logs';
import { listParamsFor, listTanks } from '$lib/server/tanks';
import { shownAvatar } from '$lib/server/avatar-image';
import { alertsSeen } from '$lib/server/users';
import { listTasks, settleTasksDaily } from '$lib/server/tasks';
import { listFavorites } from '$lib/server/favorites';
import { listRoutinesFor } from '$lib/server/routines';
import { favoriteSub } from '$lib/favorites';
import { availableUpdate, projectPage } from '$lib/server/updates';
import { rememberOptions, TANK_COOKIE } from '$lib/remember';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url, cookies, params, route, isDataRequest, depends, untrack }) => {
	// the alerts read (#267): refreshed once an alert opened is marked read; and the whole shell
	// when the app comes back to it after a while (see +layout.svelte)
	depends('app:alerts', 'app:shell');
	const user = locals.user!;
	const tanks = listTanks(user.id);
	const today = todayInZone(user.timeZone);

	// A tank's own pages make it the current tank, as picking it in the switcher does.
	// Only the tank in the address is followed (#242): moving between pages, or a link's data
	// fetched ahead under the mouse, doesn't run all of this again unless the tank changes.
	// A form's save refreshes it as before.
	// (the id is always read, so arriving on or leaving a tank's page runs it, as a new tank does)
	const id = params.id;
	const onTankPage = untrack(() => route.id?.startsWith('/(app)/tanks/[id]') ?? false);
	const routeTank = onTankPage ? id : undefined;
	const requested = url.searchParams.get('tank') ?? routeTank ?? null;
	let currentTankId = requested ?? cookies.get(TANK_COOKIE) ?? null;
	if (!tanks.some((t) => t.id === currentTankId)) currentTankId = tanks[0]?.id ?? null;
	// Remembered on a real visit only (#223): a page asked for outright here, and by the app itself
	// after it navigates (see $lib/remember). Data fetched ahead for a link under the mouse changes nothing.
	if (!isDataRequest && currentTankId && (requested === currentTankId || cookies.get(TANK_COOKIE) === currentTankId)) {
		cookies.set(TANK_COOKIE, currentTankId, rememberOptions);
	}

	// pauses that are up resume, and a cadence for a while that ran its time ends (#171, #172)
	settleTasksDaily(user.id, user.timeZone);
	const tasks = listTasks(user.id);
	const overdueByTank = new Map<string, number>();
	let overdueCount = 0;
	for (const { task } of tasks) {
		if (dueInfo(task.due, today, task.graceDays).section === 'overdue') {
			overdueCount++;
			overdueByTank.set(task.tankId, (overdueByTank.get(task.tankId) ?? 0) + 1);
		}
	}

	// every tank's parameters, latest readings and this person's role, in a query each (#105)
	const ids = tanks.map((t) => t.id);
	const paramsOf = listParamsFor(ids);
	const latestOf = latestReadingsFor(ids);
	const roles = rolesOn(user.id, tanks);
	// the bell and the Alerts page (#195): readings out of range and overdue tasks, each with where to go
	// and supplies (#318) and CO₂ cylinders (#368) running low, when the keeper asked to be told
	const alerts = [...collectAlerts({ user, tanks, tasks, paramsOf, latestOf, today }), ...refillAlerts(user, tanks, today), ...stockAlerts(user.id)];
	const outOfRangeByTank = new Map<string, number>();
	for (const a of alerts) if (a.kind === 'reading') outOfRangeByTank.set(a.tankId, (outOfRangeByTank.get(a.tankId) ?? 0) + 1);
	const summaries = tanks.map((t) => {
		const latest = latestOf.get(t.id)!;
		const outOfRange = outOfRangeByTank.get(t.id) ?? 0;
		return {
			id: t.id,
			name: t.name,
			type: t.type,
			volume:
				t.nominalVolumeL != null
					? `${formatNumber(toDisplay(t.nominalVolumeL, 'volume', user), 1)} ${unitLabel('volume', user)}`
					: null,
			startDate: t.startDate,
			// shared with this person (#22): what they may do, and whose it is
			role: roles.get(t.id) ?? 'view',
			cover: t.coverPhotoId,
			coverPos: coverPosition(t.coverX, t.coverY),
			alerts: outOfRange + (overdueByTank.get(t.id) ?? 0),
			// shown apart in the sidebar: "✕ 1" readings out of range, "▲ 1" tasks overdue
			outOfRange,
			overdue: overdueByTank.get(t.id) ?? 0,
			// never tested: "No data", not "All good"
			tested: latest.size > 0
		};
	});

	// Context for the quick-add sheet.
	const lastTest = currentTankId ? latestTest(currentTankId) : undefined;
	// the tank tabs' counts (Photos 34, Livestock 23, …)
	const counts = currentTankId
		? {
				photos: db.select({ n: count() }).from(photos).where(eq(photos.tankId, currentTankId)).get()?.n ?? 0,
				// counted, not listed (#242)
				...tankTabCounts(currentTankId),
				// people the tank is shared with (#22), for Setup › Sharing
				members: listMembers(currentTankId).filter((m) => m.state === 'accepted' || m.state === 'pending').length,
				// still planned on the wish list (#24), for More on a phone
				wishes: db.select({ n: count() }).from(wishes).where(and(eq(wishes.tankId, currentTankId), isNull(wishes.addedAt))).get()?.n ?? 0
			}
		: { photos: 0, livestock: 0, plants: 0, equipment: 0, members: 0, wishes: 0 };
	const wcTask = tasks.find((r) => r.task.tankId === currentTankId && r.task.kind === 'water_change')?.task;

	const flash = takeFlash(cookies);
	const avatar = shownAvatar(user);
	return {
		user: {
			id: user.id,
			email: user.email,
			displayName: user.displayName,
			isAdmin: user.isAdmin,
			unitSystem: user.unitSystem,
			hardnessUnit: user.hardnessUnit,
			tempUnit: user.tempUnit,
			timeZone: user.timeZone,
			theme: user.theme,
			currency: user.currency,
			// the account menu's photo; a new address each time it changes
			avatar: avatar ? `/avatar?v=${Date.parse(avatar.at)}` : null,
			// for Settings › Profile: which photo it is, and whether there's a Google one to go back to
			avatarKind: avatar?.kind ?? null,
			hasGooglePhoto: !!user.avatarAt
		},
		tanks: summaries,
		currentTankId,
		overdueCount,
		alerts,
		// the alert keys already marked read, kept on the account (every device agrees)
		alertsSeen: alertsSeen(user),
		counts,
		// Quick log favorites (#93): the keeper's pinned entries, for the tank chosen on Quick add
		favorites: listFavorites(user.id).map((f) => ({ id: f.id, label: f.label, kind: f.kind, tankId: f.tankId, fields: f.fields, sub: favoriteSub(f.kind, f.fields, unitLabel('volume', user)) })),
		// maintenance routines (#92), to run from Quick add and ⌘K
		routines: listRoutinesFor(user.id).filter((r) => r.steps.length).map((r) => ({ id: r.id, tankId: r.tankId, name: r.name, steps: r.steps.length })),
		quick: {
			lastTest: lastTest ? `Last test ${fmtWhen(lastTest.takenAt, user.timeZone).replace(/^Today/, 'today').replace(/^Yesterday/, 'yesterday')}` : 'No tests yet',
			lastTestAt: lastTest?.takenAt ?? null,
			wcDue: wcTask ? dueInfo(wcTask.due, today, wcTask.graceDays) : null
		},
		flash: flash ? { ...flash, id: crypto.randomUUID() } : null,
		// the version running; a newer release only for admins, who can update the server
		app: { version: displayVersion(VERSION), update: user.isAdmin ? availableUpdate() : null, repo: projectPage() }
	};
};
