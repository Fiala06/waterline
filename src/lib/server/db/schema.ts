import { sql } from 'drizzle-orm';
import { EVENT_CATEGORIES, GROWING_STYLES, IMPORT_KINDS, TANK_TYPES, TASK_KINDS } from '../../types';
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// All measurements are stored metric (L, °C, cm, hardness in dGH).
// Timestamps are UTC ISO strings; dates without a time (task due dates) are
// 'YYYY-MM-DD' in the user's time zone.

const id = () =>
	text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
	text('created_at')
		.notNull()
		.default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`);

export const users = sqliteTable('users', {
	id: id(),
	googleSub: text('google_sub').unique(),
	// their account at the server's other OpenID Connect provider: "<issuer> <sub>"
	oidcId: text('oidc_id').unique(),
	email: text('email').notNull().unique(),
	displayName: text('display_name').notNull().default(''),
	isAdmin: integer('is_admin', { mode: 'boolean' }).notNull().default(false),
	unitSystem: text('unit_system', { enum: ['imperial', 'metric'] }).notNull().default('imperial'),
	hardnessUnit: text('hardness_unit', { enum: ['dgh', 'ppm'] }).notNull().default('dgh'),
	// temperature on its own (#396): null follows the unit system (°F with gallons)
	tempUnit: text('temp_unit', { enum: ['f', 'c'] }),
	timeZone: text('time_zone').notNull().default('UTC'),
	theme: text('theme', { enum: ['system', 'dark', 'light'] }).notNull().default('system'),
	// alert keys marked read, so the bell agrees on every device
	alertsSeen: text('alerts_seen').notNull().default('[]'),
	// what spending is shown in (ISO 4217)
	currency: text('currency').notNull().default('USD'),
	setupDone: integer('setup_done', { mode: 'boolean' }).notNull().default(false),
	// the last release whose What's new was dismissed; 1.0.0, the release before it existed,
	// for accounts from then (new accounts start at the running version)
	seenVersion: text('seen_version').notNull().default('1.0.0'),
	// when the Google profile photo was last copied to DATA_DIR/avatars (null: none)
	avatarAt: text('avatar_at'),
	// which photo the account shows: the Google one, one they uploaded, or initials
	avatarChoice: text('avatar_choice', { enum: ['google', 'own', 'none'] }).notNull().default('google'),
	// when they uploaded their own photo (null: none)
	ownAvatarAt: text('own_avatar_at'),
	// People (#27): when they last opened the app (kept to the quarter hour), and
	// Sign out everywhere: sessions from before this moment are no longer good
	lastSeenAt: text('last_seen_at'),
	sessionsRevokedAt: text('sessions_revoked_at'),
	createdAt: createdAt()
});

/**
 * Invitations to the server (#27): the admin invites an address, and an email
 * (or a copied link) carries the Accept link. Only the token's hash is kept.
 * An accepted invite lets that address sign in until it's revoked.
 */
export const invites = sqliteTable(
	'invites',
	{
		id: id(),
		email: text('email').notNull(),
		tokenHash: text('token_hash').notNull(),
		invitedBy: text('invited_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt(),
		expiresAt: text('expires_at').notNull(),
		acceptedAt: text('accepted_at'),
		acceptedUserId: text('accepted_user_id').references(() => users.id, { onDelete: 'set null' }),
		revokedAt: text('revoked_at')
	},
	(t) => [uniqueIndex('invites_token').on(t.tokenHash), index('invites_email').on(t.email)]
);
export type Invite = typeof invites.$inferSelect;

export const notificationPrefs = sqliteTable('notification_prefs', {
	userId: text('user_id')
		.primaryKey()
		.references(() => users.id, { onDelete: 'cascade' }),
	taskReminders: integer('task_reminders', { mode: 'boolean' }).notNull().default(true),
	overdueAlerts: integer('overdue_alerts', { mode: 'boolean' }).notNull().default(true),
	outOfRangeAlerts: integer('out_of_range_alerts', { mode: 'boolean' }).notNull().default(true),
	delivery: text('delivery', { enum: ['individual', 'daily', 'weekly'] }).notNull().default('individual'),
	leadDays: integer('lead_days').notNull().default(1),
	sendTime: text('send_time').notNull().default('08:00'),
	notifyEmail: text('notify_email'),
	unsubscribedAt: text('unsubscribed_at'),
	// push (#16): each kind on its own switch, beside email's three above.
	// Nothing is pushed until a device or an ntfy topic is added.
	pushTaskReminders: integer('push_task_reminders', { mode: 'boolean' }).notNull().default(true),
	pushOverdueAlerts: integer('push_overdue_alerts', { mode: 'boolean' }).notNull().default(true),
	pushOutOfRangeAlerts: integer('push_out_of_range_alerts', { mode: 'boolean' }).notNull().default(true),
	// an ntfy topic's address (https://ntfy.sh/<topic>, or a self-hosted server's), and its access token
	ntfyUrl: text('ntfy_url'),
	ntfyTokenEnc: text('ntfy_token_enc'),
	// one push per tank for the tasks due together, rather than one each (#180)
	pushGrouped: integer('push_grouped', { mode: 'boolean' }).notNull().default(true),
	// quiet hours (#180), 'HH:MM' both or neither: nothing is pushed between them,
	// and what falls inside goes out once at their end
	quietStart: text('quiet_start'),
	quietEnd: text('quiet_end')
});

/** A browser or phone that gets Web Push notifications (#16), one per device. */
export const pushSubscriptions = sqliteTable(
	'push_subscriptions',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		endpoint: text('endpoint').notNull().unique(),
		p256dh: text('p256dh').notNull(),
		auth: text('auth').notNull(),
		/** "Chrome on Android", from the browser that added it */
		label: text('label').notNull(),
		createdAt: createdAt(),
		lastSentAt: text('last_sent_at')
	},
	(t) => [index('push_subscriptions_user_idx').on(t.userId)]
);


export const tanks = sqliteTable(
	'tanks',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		type: text('type', { enum: TANK_TYPES }).notNull(),
		nominalVolumeL: real('nominal_volume_l'),
		actualVolumeL: real('actual_volume_l'),
		lengthCm: real('length_cm'),
		widthCm: real('width_cm'),
		heightCm: real('height_cm'),
		// the rest of the Tank volume calculator's measurements (#78), kept for next time
		glassThicknessCm: real('glass_thickness_cm'),
		substrateDepthCm: real('substrate_depth_cm'),
		rimGapCm: real('rim_gap_cm'),
		startDate: text('start_date'),
		notes: text('notes'),
		coverPhotoId: text('cover_photo_id'),
		/** the cover's focus, dragged into place in Settings: 0–100 across and down (50 50 is the middle) */
		coverX: integer('cover_x').notNull().default(50),
		coverY: integer('cover_y').notNull().default(50),
		specBrand: text('spec_brand'),
		specModel: text('spec_model'),
		glass: text('glass'),
		substrate: text('substrate'),
		waterSource: text('water_source'),
		/** a planted tank's growing style (#81): low_tech | co2 | simple; null when never chosen */
		growingStyle: text('growing_style', { enum: GROWING_STYLES }),
		/** a shrimp tank (#319): temperature, pH, GH, KH and TDS tracked and in view on the water test */
		shrimp: integer('shrimp', { mode: 'boolean' }).notNull().default(false),
		photoperiodH: real('photoperiod_h'),
		// the lighting and CO₂ schedule, "08:00"–"16:00" (planted keepers time CO₂ against the lights)
		lightsOn: text('lights_on'),
		lightsOff: text('lights_off'),
		co2On: text('co2_on'),
		co2Off: text('co2_off'),
		// a new tank cycling: ammonia and nitrite are stages, not failures, until it's running
		cycling: integer('cycling', { mode: 'boolean' }).notNull().default(false),
		// the keeper answered the dashboard's "New tank?" with Not cycling: it isn't asked again
		cyclingAskDismissed: integer('cycling_ask_dismissed', { mode: 'boolean' }).notNull().default(false),
		// suggested steps from readings switched off for this tank (#179): rule ids from src/lib/suggestions.ts
		suggestionsOff: text('suggestions_off', { mode: 'json' }).$type<string[]>().notNull().default([]),
		/** the getting-started checklist on the dashboard (#82): hidden by its owner, or shown again from Tank setup; null decides by age */
		checklist: text('checklist', { enum: ['hidden', 'shown'] }),
		/** the setup review (#30): when each part was last checked, e.g. {"details": "2026-10-02T…Z"} */
		/** equipment the tank goes without on purpose ("No heater"): filter | heater | light | co2 */
		withoutEquipment: text('without_equipment', { mode: 'json' }).$type<string[]>().notNull().default([]),
		reviewChecks: text('review_checks', { mode: 'json' }).$type<Partial<Record<'details' | 'equipment' | 'targets' | 'livestock', string>>>().notNull().default({}),
		/** a shared tank (#22): whom its task reminders and out-of-range alerts go to */
		remindTo: text('remind_to', { enum: ['all', 'owner'] }).notNull().default('all'),
		alertTo: text('alert_to', { enum: ['all', 'owner'] }).notNull().default('all'),
		archivedAt: text('archived_at'),
		createdAt: createdAt()
	},
	(t) => [index('tanks_user').on(t.userId)]
);

/**
 * People a tank is shared with (#22): invited by email, they can log care
 * (tests, water changes, dosing, notes, photos, tasks done) or only view.
 * Only the owner changes setup, targets and sharing. The invite link's token
 * is kept hashed; accepting (signing in as that address) fills in user_id.
 */
export const TANK_ROLES = ['log', 'view'] as const;
export type TankRole = (typeof TANK_ROLES)[number];
export const tankMembers = sqliteTable(
	'tank_members',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		email: text('email').notNull(),
		userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
		role: text('role', { enum: TANK_ROLES }).notNull().default('log'),
		tokenHash: text('token_hash').notNull(),
		invitedBy: text('invited_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt(),
		expiresAt: text('expires_at').notNull(),
		acceptedAt: text('accepted_at'),
		revokedAt: text('revoked_at'),
		/** set when the member left themselves (Tanks › Leave), not removed by the owner: Undo of Remove never brings them back (#290) */
		leftAt: text('left_at')
	},
	(t) => [
		index('tank_members_tank').on(t.tankId),
		index('tank_members_user').on(t.userId),
		uniqueIndex('tank_members_token').on(t.tokenHash),
		// one active membership per person and tank (#117); removed and expired rows stay as history
		uniqueIndex('tank_members_active')
			.on(t.tankId, t.userId)
			.where(sql`${t.acceptedAt} is not null and ${t.revokedAt} is null`)
	]
);
export type TankMember = typeof tankMembers.$inferSelect;

export const tankParameters = sqliteTable(
	'tank_parameters',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		key: text('key').notNull(), // ph | nh3 | no2 | no3 | gh | kh | temp | custom
		name: text('name').notNull(),
		unit: text('unit').notNull().default(''),
		decimals: integer('decimals').notNull().default(1),
		min: real('min'),
		max: real('max'),
		// how often this parameter should be tested; a reading older than that is stale
		testEveryDays: integer('test_every_days'),
		tracked: integer('tracked', { mode: 'boolean' }).notNull().default(true),
		sort: integer('sort').notNull().default(0),
		isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
		// the sensor's reading is this parameter's reading: the newest of its latest sample
		// and its latest test is the reading of record, graded and alerted on like a test
		sensorRecord: integer('sensor_record', { mode: 'boolean' }).notNull().default(false)
	},
	(t) => [index('tank_parameters_tank').on(t.tankId)]
);

/**
 * A tank's source water (#315): its tap, well, RO or remineralized mix, tested
 * on its own. Never a tank reading: no status, no alerts, not on shared pages.
 */
export const WATER_SOURCE_KINDS = ['tap', 'well', 'ro', 'mix'] as const;
export const waterSources = sqliteTable(
	'water_sources',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		kind: text('kind', { enum: WATER_SOURCE_KINDS }).notNull().default('tap'),
		note: text('note'),
		createdAt: createdAt()
	},
	(t) => [index('water_sources_tank').on(t.tankId)]
);
export type WaterSource = typeof waterSources.$inferSelect;

/** A test of a source (#315): its readings against the tank's own parameters, stored as theirs are (metric). */
export const sourceTests = sqliteTable(
	'source_tests',
	{
		id: id(),
		sourceId: text('source_id')
			.notNull()
			.references(() => waterSources.id, { onDelete: 'cascade' }),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		takenAt: text('taken_at').notNull(),
		note: text('note'),
		/** [{ parameter_id, value }], each value in its parameter's stored unit */
		readings: text('readings', { mode: 'json' }).$type<{ parameter_id: string; value: number }[]>().notNull().default([]),
		createdAt: createdAt()
	},
	(t) => [index('source_tests_source').on(t.sourceId, t.takenAt)]
);
export type SourceTest = typeof sourceTests.$inferSelect;

export const tests = sqliteTable(
	'tests',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		takenAt: text('taken_at').notNull(),
		note: text('note'),
		editedAt: text('edited_at'),
		clientId: text('client_id'),
		importId: text('import_id'), // the import that added it (undone together)
		/** who logged it, on a shared tank (#22); null from before sharing or for the owner's own tank */
		loggedBy: text('logged_by')
	},
	(t) => [
		index('tests_tank_taken').on(t.tankId, t.takenAt),
		uniqueIndex('tests_client').on(t.tankId, t.clientId)
	]
);

export const testReadings = sqliteTable(
	'test_readings',
	{
		testId: text('test_id')
			.notNull()
			.references(() => tests.id, { onDelete: 'cascade' }),
		parameterId: text('parameter_id')
			.notNull()
			.references(() => tankParameters.id, { onDelete: 'cascade' }),
		value: real('value').notNull(),
		// the value before the last edit, for "was 40" (G6)
		prevValue: real('prev_value')
	},
	// by parameter: whether one has readings at all (latest readings, #116), and deleting a parameter
	(t) => [primaryKey({ columns: [t.testId, t.parameterId] }), index('test_readings_param').on(t.parameterId)]
);


export const events = sqliteTable(
	'events',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		category: text('category', { enum: EVENT_CATEGORIES }).notNull(),
		occurredAt: text('occurred_at').notNull(),
		note: text('note'),
		data: text('data', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default({}),
		editedAt: text('edited_at'),
		clientId: text('client_id'),
		importId: text('import_id'), // the import that added it (undone together)
		/** who logged it, on a shared tank (#22) */
		loggedBy: text('logged_by')
	},
	(t) => [
		index('events_tank_occurred').on(t.tankId, t.occurredAt),
		uniqueIndex('events_client').on(t.tankId, t.clientId)
	]
);

export const photos = sqliteTable('photos', {
	id: id(),
	tankId: text('tank_id')
		.notNull()
		.references(() => tanks.id, { onDelete: 'cascade' }),
	eventId: text('event_id').references(() => events.id, { onDelete: 'set null' }),
	testId: text('test_id').references(() => tests.id, { onDelete: 'set null' }),
	path: text('path').notNull(),
	thumbPath: text('thumb_path').notNull(),
	width: integer('width').notNull(),
	height: integer('height').notNull(),
	/** when it was taken: from the photo's details, the date picked on upload, or its entry's date (#42) */
	takenAt: text('taken_at').notNull(),
	/** the keeper set the date in the viewer, so it no longer follows the entry's */
	takenAtSet: integer('taken_at_set', { mode: 'boolean' }).notNull().default(false),
	/** in the tank's timeline (#26); off for a close-up that doesn't show the tank changing */
	inTimeline: integer('in_timeline', { mode: 'boolean' }).notNull().default(true)
},
	// a tank's photos by date (Photos, Timeline, public page, the assistant), and an entry's (#119)
	(t) => [index('photos_tank_taken').on(t.tankId, t.takenAt, t.id), index('photos_event').on(t.eventId), index('photos_test').on(t.testId)]
);


export const tasks = sqliteTable(
	'tasks',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		kind: text('kind', { enum: TASK_KINDS }).notNull().default('other'),
		recurring: integer('recurring', { mode: 'boolean' }).notNull().default(true),
		intervalDays: integer('interval_days'),
		// weekdays: on the days in `weekdays` (#17), whenever it's done; after: a day or so after
		// another log (#178), waiting with no due date until one is logged
		scheduleMode: text('schedule_mode', { enum: ['completion', 'fixed', 'weekdays', 'after'] })
			.notNull()
			.default('completion'),
		/** "1,3,5": the days of the week it's due (0 Sunday … 6 Saturday), for schedule_mode weekdays */
		weekdays: text('weekdays'),
		nextDue: text('next_due'), // YYYY-MM-DD; null once a one-off task is done
		// a treatment course or any routine with an end: no more occurrences after this day
		endsOn: text('ends_on'),
		snoozedUntil: text('snoozed_until'),
		// a cadence for a while (#171): every temp_interval_days until temp_until, then interval_days again
		tempIntervalDays: integer('temp_interval_days'),
		tempUntil: text('temp_until'),
		// or sooner, until a reading clears (#179): back to the usual once this parameter reads in range
		tempUntilParam: text('temp_until_param').references(() => tankParameters.id, { onDelete: 'set null' }),
		// paused (#172) from paused_from until paused_until: not due, not notified; resumes with its dates moved on
		pausedFrom: text('paused_from'),
		pausedUntil: text('paused_until'),
		// or sooner, until a reading clears (#179): the parameter a test reads in range to resume it
		pausedUntilParam: text('paused_until_param').references(() => tankParameters.id, { onDelete: 'set null' }),
		// days late it can be before it's overdue (#175): inside them it reads ▲ Due, not ✕ Overdue
		graceDays: integer('grace_days').notNull().default(0),
		// after a log (#178): the kind of entry it follows, the days after it, the product for a dose
		// (any dose when null), and the entry (an event or a test) its due date counts from
		triggerKind: text('trigger_kind', { enum: ['water_change', 'dosing', 'maintenance', 'test'] }),
		triggerOffsetDays: integer('trigger_offset_days'),
		triggerProduct: text('trigger_product'),
		triggerEntryId: text('trigger_entry_id'),
		// not on water-change day (#178): due the day a water change is logged, it moves to the next day
		avoidWaterChange: integer('avoid_water_change', { mode: 'boolean' }).notNull().default(false),
		// the treatment plan it's part of (#177)
		planRunId: text('plan_run_id').references(() => planRuns.id, { onDelete: 'set null' }),
		// the entry a treatment course was started from (#174): an algae or health entry
		fromEventId: text('from_event_id').references(() => events.id, { onDelete: 'set null' }),
		equipmentId: text('equipment_id'),
		openFormOnDone: integer('open_form_on_done', { mode: 'boolean' }).notNull().default(false),
		// a routine (#17): the product dosed or the food fed, and how much; done logs it
		product: text('product'),
		amount: real('amount'),
		amountUnit: text('amount_unit'),
		/**
		 * When on its day it's pushed (#180): null at the keeper's send time,
		 * 'before_lights' (30 minutes before the tank's lights come on), 'lights_off',
		 * or a time 'HH:MM'. The calendar feed gives it that time too.
		 */
		remindAt: text('remind_at'),
		createdAt: createdAt()
	},
	(t) => [index('tasks_next_due').on(t.nextDue), index('tasks_tank').on(t.tankId)]
);

/**
 * A treatment plan started on a tank (#177): a blackout, a spot treatment, a
 * medication course. Its steps are ordinary tasks (tasks.plan_run_id); the
 * routines it holds back are paused, and their ids kept to resume at its end.
 */
export const planRuns = sqliteTable('plan_runs', {
	id: id(),
	tankId: text('tank_id')
		.notNull()
		.references(() => tanks.id, { onDelete: 'cascade' }),
	/** the starter it came from (src/lib/plans.ts), as a key */
	template: text('template').notNull(),
	name: text('name').notNull(),
	startedOn: text('started_on').notNull(), // YYYY-MM-DD
	endsOn: text('ends_on').notNull(),
	/** ended early, or settled after its last day */
	endedAt: text('ended_at'),
	endedEarly: integer('ended_early', { mode: 'boolean' }).notNull().default(false),
	/** the tank's tasks it paused, to resume when it ends early */
	pausedTaskIds: text('paused_task_ids', { mode: 'json' }).$type<string[]>().notNull().default([]),
	/** the algae or health entry it was started from */
	fromEventId: text('from_event_id').references(() => events.id, { onDelete: 'set null' }),
	createdAt: createdAt()
});

export const taskCompletions = sqliteTable(
	'task_completions',
	{
		id: id(),
		taskId: text('task_id')
			.notNull()
			.references(() => tasks.id, { onDelete: 'cascade' }),
		completedAt: text('completed_at').notNull(),
		eventId: text('event_id').references(() => events.id, { onDelete: 'set null' }),
		// schedule before this completion, so Mark done can be undone
		prevNextDue: text('prev_next_due'),
		prevSnoozedUntil: text('prev_snoozed_until'),
		// Skip this one (#71): passed over, not done; its eventId is the "Skipped" note
		skipped: integer('skipped', { mode: 'boolean' }).notNull().default(false)
	},
	// a task's last and recent completions (Tasks, reminders), and the cascade when it goes (#352)
	(t) => [index('task_completions_task').on(t.taskId, t.completedAt)]
);

export type User = typeof users.$inferSelect;
export type Tank = typeof tanks.$inferSelect;
export type PlanRun = typeof planRuns.$inferSelect;
export type TankParameter = typeof tankParameters.$inferSelect;
export type Test = typeof tests.$inferSelect;
export type Event = typeof events.$inferSelect;
export type Task = typeof tasks.$inferSelect;

export { EVENT_CATEGORIES, TANK_TYPES, TASK_KINDS };
export type { EventCategory, TankType, TaskKind } from '../../types';

// ── Email ────────────────────────────────────────────────────────────────────

/** Server-wide settings (one row, id = 1). Secrets are encrypted at rest. */
export const serverSettings = sqliteTable('server_settings', {
	id: integer('id').primaryKey(),
	emailProvider: text('email_provider', { enum: ['mailgun', 'smtp'] }),
	mailgunApiKeyEnc: text('mailgun_api_key_enc'),
	mailgunDomain: text('mailgun_domain'),
	mailgunRegion: text('mailgun_region', { enum: ['us', 'eu'] }).notNull().default('us'),
	smtpHost: text('smtp_host'),
	smtpPort: integer('smtp_port'),
	smtpSecure: integer('smtp_secure', { mode: 'boolean' }).notNull().default(true),
	smtpUser: text('smtp_user'),
	smtpPasswordEnc: text('smtp_password_enc'),
	sender: text('sender'),
	allowPublicPages: integer('allow_public_pages', { mode: 'boolean' }).notNull().default(true),
	publicHomeEnabled: integer('public_home_enabled', { mode: 'boolean' }).notNull().default(false),
	// a product homepage for signed-out visitors (#300), off unless the admin turns it on; who can join, in their own words
	landingEnabled: integer('landing_enabled', { mode: 'boolean' }).notNull().default(false),
	landingAccess: text('landing_access'),
	// a sample tank visitors can explore without signing in (#301), off unless the admin turns it on
	sampleEnabled: integer('sample_enabled', { mode: 'boolean' }).notNull().default(false),
	// About this server (#302): who runs it, a private contact, and its terms and retention, in the admin's own words, dated when changed
	aboutOperator: text('about_operator'),
	aboutContact: text('about_contact'),
	aboutTerms: text('about_terms'),
	aboutUpdatedAt: text('about_updated_at'),
	publicBaseUrl: text('public_base_url'),
	ga4Id: text('ga4_id'),
	consentBanner: integer('consent_banner', { mode: 'boolean' }).notNull().default(true),
	searchConsoleTag: text('search_console_tag'),
	// Sign-in, set in the app. Until one is saved, older installs' environment
	// variables (AUTH_GOOGLE_ID…, ADMIN_EMAIL, ALLOWED_EMAILS, OPEN_SIGNUP) apply.
	googleClientId: text('google_client_id'),
	googleClientSecretEnc: text('google_client_secret_enc'),
	adminEmail: text('admin_email'),
	// who may sign in with Google besides the admin; null: the environment decides
	// invited (#27): only people with an accepted invitation
	signupMode: text('signup_mode', { enum: ['admin', 'list', 'invited', 'open'] }),
	allowedEmails: text('allowed_emails'), // one email or @domain per line
	// with the admin and a list, or invited people only: whether sharing a tank lets a new address sign in too (#217)
	shareInvites: integer('share_invites', { mode: 'boolean' }).notNull().default(false),
	// with anyone with a Google account (#299): nobody new makes an account; people who have one, the list and admins' invitations still sign in
	signupPaused: integer('signup_paused', { mode: 'boolean' }).notNull().default(false),
	localAdminUsername: text('local_admin_username'),
	localAdminPasswordHash: text('local_admin_password_hash'), // scrypt, like LOCAL_ADMIN_PASSWORD_HASH
	scheduledEmails: integer('scheduled_emails', { mode: 'boolean' }).notNull().default(true),
	updateCheck: integer('update_check', { mode: 'boolean' }).notNull().default(true),
	// species photos from Wikimedia Commons for plants and livestock
	stockPhotos: integer('stock_photos', { mode: 'boolean' }).notNull().default(true),
	// species care ranges from FishBase (#20), downloaded by this server into DATA_DIR, never bundled (CC BY-NC)
	speciesCare: integer('species_care', { mode: 'boolean' }).notNull().default(true),
	// what a scanned barcode is (#147), asked by this server of Open Products Facts and UPCitemdb
	barcodeLookup: integer('barcode_lookup', { mode: 'boolean' }).notNull().default(true),
	// what the log keeps: errors and warnings, or also what the server did;
	// everything (debug) only until log_debug_until, while troubleshooting
	logLevel: text('log_level', { enum: ['warn', 'info'] }).notNull().default('warn'),
	logDebugUntil: text('log_debug_until'),
	// Web Push (VAPID) keys, made on first use: devices subscribe with the public one
	vapidPublicKey: text('vapid_public_key'),
	vapidPrivateKeyEnc: text('vapid_private_key_enc')
});

/** The server's log, for troubleshooting (Server settings › Logs). Kept for 30 days. */
export const LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const;
export const logs = sqliteTable(
	'logs',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		at: createdAt(),
		level: text('level', { enum: LOG_LEVELS }).notNull(),
		area: text('area').notNull(), // email, sign-in, import, export, request, server…
		message: text('message').notNull(),
		details: text('details', { mode: 'json' }).$type<Record<string, unknown>>(),
		// the account it's about; no foreign key, so entries outlive a deleted account
		userId: text('user_id'),
		// the reference an error page shows, to find its entry
		ref: text('ref')
	},
	(t) => [index('logs_at').on(t.at), index('logs_ref').on(t.ref)]
);
export type LogEntry = typeof logs.$inferSelect;

/** Signed single-use links in emails (Mark done / Snooze). Only the hash is stored. */
export const actionTokens = sqliteTable('action_tokens', {
	tokenHash: text('token_hash').primaryKey(),
	taskId: text('task_id')
		.notNull()
		.references(() => tasks.id, { onDelete: 'cascade' }),
	action: text('action', { enum: ['done', 'snooze'] }).notNull(),
	due: text('due').notNull(), // the occurrence the email was about
	expiresAt: text('expires_at').notNull(),
	usedAt: text('used_at'),
	/**
	 * who the reminder went to (#216): the link acts as them; null on links from before. Not a
	 * foreign key (a column added to a table can't cascade in SQLite): a link whose person is gone reads as invalid
	 */
	userId: text('user_id')
});

/** What was emailed, so the scheduler never sends the same thing twice. */
export const emailLog = sqliteTable(
	'email_log',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		key: text('key').notNull(), // e.g. reminder:<task>:<due>, daily-digest:<date>
		sentAt: createdAt(),
		error: text('error'),
		// a send that failed (#232): how many tries so far, and when the next is due; null once it went or was given up
		attempts: integer('attempts').notNull().default(0),
		retryAt: text('retry_at')
	},
	(t) => [uniqueIndex('email_log_key').on(t.userId, t.key)]
);

// ── Export ───────────────────────────────────────────────────────────────────

export const exports = sqliteTable(
	'exports',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		scope: text('scope', { enum: ['tank', 'account'] }).notNull(),
		tankId: text('tank_id').references(() => tanks.id, { onDelete: 'cascade' }),
		format: text('format', { enum: ['zip', 'csv'] }).notNull(),
		status: text('status', { enum: ['building', 'ready', 'failed', 'expired'] }).notNull().default('building'),
		progress: integer('progress').notNull().default(0),
		progressText: text('progress_text'),
		filePath: text('file_path'),
		fileName: text('file_name'),
		size: integer('size'),
		summary: text('summary'), // "190 photos, 212 entries"
		error: text('error'),
		createdAt: createdAt(),
		expiresAt: text('expires_at')
	},
	(t) => [index('exports_user').on(t.userId)]
);

// ── Saved products: links to reorder what the keeper buys again ──────────────

export const products = sqliteTable(
	'products',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		url: text('url').notNull(),
		note: text('note'), // "500 mL · about $19"
		// its strength for the Dose → ppm calculator (#18): mg per mL of what it adds ("nitrate"); null when not given
		strengthMgPerMl: real('strength_mg_per_ml'),
		strengthOf: text('strength_of'),
		// stock (#318): below this many mL it's running low; the alert only when the keeper turns it on
		lowMl: real('low_ml'),
		lowAlert: integer('low_alert', { mode: 'boolean' }).notNull().default(false),
		createdAt: createdAt()
	},
	(t) => [index('products_user').on(t.userId)]
);

export type Product = typeof products.$inferSelect;

/**
 * What's in a product's bottle (#318), in mL: a measurement ("set": there's
 * this much now) or a refill (this much more). Doses logged in mL under the
 * product's name since the latest measurement are taken off when it's read,
 * so editing or deleting a dose, or a replayed one, can't count twice.
 */
export const productStock = sqliteTable(
	'product_stock',
	{
		id: id(),
		productId: text('product_id')
			.notNull()
			.references(() => products.id, { onDelete: 'cascade' }),
		at: text('at').notNull(),
		kind: text('kind', { enum: ['set', 'refill'] }).notNull(),
		ml: real('ml').notNull(),
		note: text('note'),
		createdAt: createdAt()
	},
	(t) => [index('product_stock_product').on(t.productId, t.at)]
);
export type ProductStock = typeof productStock.$inferSelect;

// ── Quick log favorites (#93): the keeper's usual entries, one tap from Log ──

export const FAVORITE_KINDS = ['test', 'water_change', 'dosing', 'feeding', 'maintenance', 'note'] as const;

/**
 * A pinned entry on Quick add: "40% water change", "Dose Thrive 5 mL". Opening
 * one takes the keeper to that log form, filled in from `fields`; nothing is
 * saved until they do. For one tank, or every tank when tank_id is null.
 */
export const quickFavorites = sqliteTable(
	'quick_favorites',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tankId: text('tank_id').references(() => tanks.id, { onDelete: 'cascade' }),
		label: text('label').notNull(),
		kind: text('kind', { enum: FAVORITE_KINDS }).notNull(),
		// what the form opens with, as typed into it (a water change's amount in the
		// keeper's unit when amountMode is volume): amountMode, amount, source,
		// product, unit, food, actions[]
		fields: text('fields', { mode: 'json' }).$type<Record<string, string | string[]>>().notNull().default({}),
		position: integer('position').notNull().default(0),
		createdAt: createdAt()
	},
	(t) => [index('quick_favorites_user').on(t.userId)]
);

export type QuickFavorite = typeof quickFavorites.$inferSelect;

// ── Dashboard personalization (#94): light touches, per keeper and tank ──────

export const DASHBOARD_SECTIONS = ['trends', 'recent', 'inTank', 'growing', 'live'] as const;

/**
 * What a keeper changed about a tank's dashboard: the parameter Trends opens
 * on, the parameters listed first, and the parts hidden. Nothing here means
 * the defaults; on the account, so every device agrees.
 */
export const dashboardPrefs = sqliteTable(
	'dashboard_prefs',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		// Trends opens on this parameter; null: the one out of range, else the first with readings
		trendParamId: text('trend_param_id'),
		// parameter ids listed first in Tank parameters, in this order (at most 3)
		priority: text('priority', { mode: 'json' }).$type<string[]>().notNull().default([]),
		// sections and extras hidden: trends | recent | inTank | growing | live
		hidden: text('hidden', { mode: 'json' }).$type<string[]>().notNull().default([]),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('dashboard_prefs_user_tank').on(t.userId, t.tankId)]
);

export type DashboardPrefs = typeof dashboardPrefs.$inferSelect;

// ── Maintenance routines (#92): a named sequence of log steps, run in order ──

/**
 * "Sunday maintenance": steps like a 40% water change, a dose, a trim, a test,
 * each a log form filled in (the same kinds and fields as a Quick log favorite).
 * Running one walks the steps; each logged step is an ordinary History entry.
 */
export const maintenanceRoutines = sqliteTable(
	'maintenance_routines',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		// [{ kind, label, fields }], in order
		steps: text('steps', { mode: 'json' }).$type<{ kind: string; label: string; fields: Record<string, string | string[]> }[]>().notNull().default([]),
		position: integer('position').notNull().default(0),
		createdAt: createdAt()
	},
	(t) => [index('maintenance_routines_tank').on(t.tankId)]
);

export type MaintenanceRoutine = typeof maintenanceRoutines.$inferSelect;

/**
 * Test kits (#21): the steps of a test and its waits, per parameter, so the
 * water test form can run them with a timer. Account-wide, like products.
 */
export const testKits = sqliteTable(
	'test_kits',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		/** ph | nh3 | no2 | no3 | gh | kh | temp, or custom:<name> */
		paramKey: text('param_key').notNull(),
		steps: text('steps', { mode: 'json' }).$type<{ text: string; seconds?: number }[]>().notNull().default([]),
		createdAt: createdAt()
	},
	(t) => [index('test_kits_user').on(t.userId)]
);
export type TestKit = typeof testKits.$inferSelect;

// ── Spending ─────────────────────────────────────────────────────────────────

export const EXPENSE_CATEGORIES = ['livestock', 'plants', 'equipment', 'consumables', 'other'] as const;

/** What's spent on a tank (#7), in its own currency (#307), with an optional receipt (#8). */
export const expenses = sqliteTable(
	'expenses',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		/** YYYY-MM-DD */
		date: text('date').notNull(),
		/** in cents (hundredths of the currency) */
		amountCents: integer('amount_cents').notNull(),
		/** the currency it was paid in (#307): the keeper's preference when it was added; never converted */
		currency: text('currency').notNull().default('USD'),
		category: text('category', { enum: EXPENSE_CATEGORIES }).notNull().default('other'),
		what: text('what').notNull(),
		note: text('note'),
		productId: text('product_id').references(() => products.id, { onDelete: 'set null' }),
		/** the equipment item it was for (#148): the purchase, or a part for it since */
		equipmentId: text('equipment_id').references(() => equipment.id, { onDelete: 'set null' }),
		/** DATA_DIR/receipts/<tank>/<file>; a JPEG or a PDF */
		receiptPath: text('receipt_path'),
		receiptType: text('receipt_type', { enum: ['image/jpeg', 'application/pdf'] }),
		importId: text('import_id'), // the import that added it (undone together)
		createdAt: createdAt()
	},
	(t) => [index('expenses_tank_date').on(t.tankId, t.date), index('expenses_equipment').on(t.equipmentId)]
);

export type Expense = typeof expenses.$inferSelect;

// ── Imports from a spreadsheet, so each can be undone in one step ───────────

export const imports = sqliteTable(
	'imports',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		kind: text('kind', { enum: IMPORT_KINDS }).notNull(),
		fileName: text('file_name'),
		summary: text('summary').notNull(), // "24 water tests"
		createdAt: createdAt(),
		undoneAt: text('undone_at')
	},
	(t) => [index('imports_tank').on(t.tankId)]
);

export type Import = typeof imports.$inferSelect;

// ── Tank specs: equipment, livestock, plants ─────────────────────────────────

export const EQUIPMENT_TYPES = ['filter', 'heater', 'light', 'co2', 'pump', 'skimmer', 'doser', 'other'] as const;

export const equipment = sqliteTable(
	'equipment',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		type: text('type', { enum: EQUIPMENT_TYPES }).notNull(),
		brand: text('brand'),
		model: text('model'),
		specs: text('specs', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default({}),
		/** when it runs (#25): periods in the day, and a ramp for lights; null runs all day */
		schedule: text('schedule', { mode: 'json' }).$type<{ periods: { on: string; off: string }[]; rampMin: number | null }>(),
		installedAt: text('installed_at'),
		lastServicedAt: text('last_serviced_at'),
		notes: text('notes'),
		removedAt: text('removed_at'),
		/** switched off for a while on purpose (a doser held back): when, until Resume; null while it runs */
		pausedAt: text('paused_at'),
		/** the product barcode it was scanned from (#147), as a GTIN: EAN-13 (a UPC-A with a 0 in front), EAN-8 or GTIN-14 */
		barcode: text('barcode'),
		/** a CO₂ cylinder (#368): an alert when it's likely running low, from the refills logged; off until turned on */
		refillAlert: integer('refill_alert', { mode: 'boolean' }).notNull().default(false),
		/** a doser's pump (#371): what it delivers, in mL a minute, from a timed run the keeper measured; null until calibrated */
		flowMlPerMin: real('flow_ml_per_min'),
		/** the day it was last calibrated (YYYY-MM-DD, the keeper's) */
		calibratedAt: text('calibrated_at'),
		importId: text('import_id'),
		createdAt: createdAt()
	},
	(t) => [index('equipment_tank').on(t.tankId), index('equipment_barcode').on(t.barcode)]
);

/**
 * What a doser doses on its own (#196): each dose a product, how much (mL), a
 * time of day and the days it's made, kept with the doser as its settings. The
 * scheduler logs each in History at its time, in the owner's time zone;
 * last_logged_on is the day of the last one, so a day's dose is logged once
 * and a dose set up after its time starts tomorrow. Paused, nothing is logged.
 */
export const autoDoses = sqliteTable(
	'auto_doses',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		equipmentId: text('equipment_id')
			.notNull()
			.references(() => equipment.id, { onDelete: 'cascade' }),
		product: text('product').notNull(),
		amountMl: real('amount_ml').notNull(),
		/** "HH:MM" in the owner's time zone */
		at: text('at').notNull(),
		/** how long the pump runs, when the keeper notes it */
		seconds: integer('seconds'),
		/** "1,3,5": the days it's made (0 Sunday … 6 Saturday); null is every day */
		weekdays: text('weekdays'),
		paused: integer('paused', { mode: 'boolean' }).notNull().default(false),
		/** YYYY-MM-DD in the owner's time zone */
		lastLoggedOn: text('last_logged_on'),
		position: integer('position').notNull().default(0),
		createdAt: createdAt()
	},
	(t) => [index('auto_doses_equipment').on(t.equipmentId), index('auto_doses_tank').on(t.tankId)]
);
export type AutoDose = typeof autoDoses.$inferSelect;

/**
 * A smart plug an equipment item runs from (#203): a Shelly plug on the local
 * network (its Gen2+ RPC API), read by the scheduler every 5 minutes. Off, the
 * item is paused; on, it runs. Pause and Resume switch it. Not in backups, as
 * polled devices aren't: an address on the keeper's network and its password.
 */
export const equipmentPlugs = sqliteTable(
	'equipment_plugs',
	{
		id: id(),
		equipmentId: text('equipment_id')
			.notNull()
			.unique()
			.references(() => equipment.id, { onDelete: 'cascade' }),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		// "http://192.168.1.40": scheme, host, port and path, nothing else
		url: text('url').notNull(),
		// the plug's own name, or its model, as it gives it
		name: text('name'),
		// the Shelly app's password, when one is set (its user is always admin)
		passwordEnc: text('password_enc'),
		// which of its switches (a plug has one: 0)
		switchId: integer('switch_id').notNull().default(0),
		// what it said last: on or off, and the power it drew
		on: integer('on', { mode: 'boolean' }),
		watts: real('watts'),
		lastPolledAt: text('last_polled_at'),
		lastOkAt: text('last_ok_at'),
		lastError: text('last_error'),
		// runs (#205): the plug reports each switch on and off to /plug-hook/<token>, set up on it
		// as webhooks pointing at Waterline's address (ORIGIN, or report_url when the plug needs another)
		hookToken: text('hook_token'),
		reportUrl: text('report_url'),
		hooksAt: text('hooks_at'),
		hooksError: text('hooks_error'),
		// a run under way: since when, and how long it's meant to last (Run for…, or the plug's auto-off)
		runStartedAt: text('run_started_at'),
		runPlannedS: integer('run_planned_s'),
		autoOffS: integer('auto_off_s'),
		// the plug's own schedules Pause switched off, to switch back on with Resume
		pausedScheduleIds: text('paused_schedule_ids', { mode: 'json' }).$type<number[]>().notNull().default([]),
		createdAt: createdAt()
	},
	(t) => [index('equipment_plugs_tank').on(t.tankId), uniqueIndex('equipment_plugs_hook').on(t.hookToken)]
);
export type EquipmentPlug = typeof equipmentPlugs.$inferSelect;

export const livestock = sqliteTable(
	'livestock',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		kind: text('kind', { enum: ['fish', 'invert', 'coral'] }).notNull(),
		commonName: text('common_name').notNull(),
		scientificName: text('scientific_name'),
		count: integer('count').notNull().default(1),
		status: text('status', { enum: ['in_tank', 'quarantine'] }).notNull().default('in_tank'),
		addedAt: text('added_at'),
		source: text('source'),
		removedAt: text('removed_at'),
		importId: text('import_id'),
		// a pet's name ("Captain"): one animal, its own entry, never merged into a group
		nickname: text('nickname'),
		notes: text('notes'),
		// its profile photo, one of the tank's photos
		photoId: text('photo_id').references(() => photos.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [index('livestock_tank').on(t.tankId)]
);

/** Pets in a photo (#6): tagged from the photo viewer; a pet's profile photo is tagged too. */
export const photoLivestock = sqliteTable(
	'photo_livestock',
	{
		photoId: text('photo_id')
			.notNull()
			.references(() => photos.id, { onDelete: 'cascade' }),
		livestockId: text('livestock_id')
			.notNull()
			.references(() => livestock.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.photoId, t.livestockId] }), index('photo_livestock_livestock').on(t.livestockId)]
);

export const plants = sqliteTable(
	'plants',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		scientificName: text('scientific_name'),
		position: text('position', { enum: ['background', 'midground', 'foreground', 'epiphyte', 'floating'] }).notNull().default('midground'),
		status: text('status', { enum: ['thriving', 'melting', 'algae', 'other'] }).notNull().default('thriving'),
		lastTrimmedAt: text('last_trimmed_at'),
		removedAt: text('removed_at'),
		importId: text('import_id'),
		// the keeper's own photo of it, one of the tank's photos; else a species photo
		photoId: text('photo_id').references(() => photos.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [index('plants_tank').on(t.tankId)]
);

/**
 * Species photos from Wikimedia Commons, downloaded once and kept in
 * DATA_DIR/stock, keyed by the scientific name looked up. `none`: Wikipedia
 * has no free photo for it (asked again after a month); `failed`: couldn't
 * reach it (asked again after a day). `reason` says why, for Server settings.
 */
export const stockPhotos = sqliteTable('stock_photos', {
	name: text('name').primaryKey(),
	status: text('status', { enum: ['ok', 'none', 'failed'] }).notNull(),
	/** under DATA_DIR/stock */
	file: text('file'),
	width: integer('width'),
	height: integer('height'),
	/** the credit Commons asks for: who took it, the license, and the file's page */
	author: text('author'),
	license: text('license'),
	licenseUrl: text('license_url'),
	pageUrl: text('page_url'),
	/** why there's no photo: "No free photo", "Wikipedia answered 403", "ENOTFOUND en.wikipedia.org" */
	reason: text('reason'),
	fetchedAt: text('fetched_at').notNull()
});

/**
 * What a product barcode is (#147): asked once by this server of the product
 * databases when a keeper scans it to add equipment, and kept, whatever the
 * answer, so the same box is never asked about twice.
 */
export const barcodeLookups = sqliteTable('barcode_lookups', {
	/** the GTIN as the scanner page makes it: EAN-13, EAN-8 or GTIN-14 */
	code: text('code').primaryKey(),
	status: text('status', { enum: ['ok', 'none', 'failed'] }).notNull(),
	/** the product's name as listed: "Fluval 407 Performance Canister Filter, Aquarium Filter for up to 100 Gallons" */
	title: text('title'),
	brand: text('brand'),
	/** the listing's category, where there is one: "Pet Supplies > Fish Supplies > Aquarium Filters" */
	category: text('category'),
	/** which database answered: "Open Products Facts", "UPCitemdb" */
	source: text('source'),
	sourceUrl: text('source_url'),
	/** why there's nothing: "Not in Open Products Facts or UPCitemdb", "UPCitemdb answered 503" */
	reason: text('reason'),
	fetchedAt: text('fetched_at').notNull()
});
export type BarcodeLookup = typeof barcodeLookups.$inferSelect;

/** PAR readings (#25) at spots in a reef tank, a simple map of the light over it. */
export const parReadings = sqliteTable(
	'par_readings',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		/** "Front left", or whatever the keeper calls the spot */
		spot: text('spot').notNull(),
		/** where on the tank seen from above, 0–100 across and front to back */
		x: integer('x').notNull(),
		y: integer('y').notNull(),
		/** µmol/m²/s */
		value: integer('value').notNull(),
		note: text('note'),
		measuredAt: text('measured_at').notNull(),
		createdAt: createdAt()
	},
	(t) => [index('par_readings_tank').on(t.tankId)]
);
export type ParReading = typeof parReadings.$inferSelect;

/**
 * The wish list (#24): livestock, plants and equipment the keeper plans to add
 * to a tank, with a note, a price and a link. Add to tank moves one into the
 * tank's lists (and can log the purchase); it then shows under Added.
 */
export const WISH_KINDS = ['fish', 'invert', 'coral', 'plant', 'equipment'] as const;
export type WishKind = (typeof WISH_KINDS)[number];
export const wishes = sqliteTable(
	'wishes',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		kind: text('kind', { enum: WISH_KINDS }).notNull(),
		name: text('name').notNull(),
		scientificName: text('scientific_name'),
		/** how many, for livestock */
		count: integer('count').notNull().default(1),
		/** for equipment: filter, heater, light… */
		equipmentType: text('equipment_type', { enum: EQUIPMENT_TYPES }),
		note: text('note'),
		/** in cents of `currency` */
		priceCents: integer('price_cents'),
		/** the price's currency (#307): the keeper's preference when it was set */
		currency: text('currency').notNull().default('USD'),
		url: text('url'),
		createdAt: createdAt(),
		/** when it was added to the tank; still listed under Added */
		addedAt: text('added_at')
	},
	(t) => [index('wishes_tank').on(t.tankId)]
);
export type Wish = typeof wishes.$inferSelect;

export type Equipment = typeof equipment.$inferSelect;
export type Livestock = typeof livestock.$inferSelect;
export type Plant = typeof plants.$inferSelect;

// ── Public pages ─────────────────────────────────────────────────────────────

export const publicPages = sqliteTable(
	'public_pages',
	{
		tankId: text('tank_id')
			.primaryKey()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
		slug: text('slug').notNull(),
		showReadings: integer('show_readings', { mode: 'boolean' }).notNull().default(true),
		showCharts: integer('show_charts', { mode: 'boolean' }).notNull().default(true),
		showPhotos: integer('show_photos', { mode: 'boolean' }).notNull().default(true),
		showActivity: integer('show_activity', { mode: 'boolean' }).notNull().default(true),
		showLivestock: integer('show_livestock', { mode: 'boolean' }).notNull().default(true),
		showEquipment: integer('show_equipment', { mode: 'boolean' }).notNull().default(true),
		showDescription: integer('show_description', { mode: 'boolean' }).notNull().default(true),
		// the timeline (#26): photos in date order with the readings of the moment; follows the photos and readings switches
		showTimeline: integer('show_timeline', { mode: 'boolean' }).notNull().default(false),
		// pets' names, and photos tagged with a pet; off: species only, tagged photos hidden
		showPetNames: integer('show_pet_names', { mode: 'boolean' }).notNull().default(false),
		// detail for people helping diagnose a problem: times, notes on entries, observations and the schedule
		showDetails: integer('show_details', { mode: 'boolean' }).notNull().default(false),
		description: text('description'),
		// "What I'm asking about": the keeper's question to people helping, at the top of the page
		question: text('question'),
		displayName: text('display_name', { enum: ['full', 'short', 'none'] }).notNull().default('short'),
		indexable: integer('indexable', { mode: 'boolean' }).notNull().default(false),
		seoTitle: text('seo_title'),
		seoDescription: text('seo_description'),
		ogPhotoId: text('og_photo_id'),
		ogPlain: integer('og_plain', { mode: 'boolean' }).notNull().default(false),
		viewCount: integer('view_count').notNull().default(0)
	},
	(t) => [uniqueIndex('public_pages_slug').on(t.slug)]
);

/** Views per public page per day, for "38 views this week". */
export const publicPageViews = sqliteTable(
	'public_page_views',
	{
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		day: text('day').notNull(),
		views: integer('views').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.tankId, t.day] })]
);

export const photoShares = sqliteTable('photo_shares', {
	id: text('id').primaryKey(), // the slug in /s/<id>
	photoId: text('photo_id')
		.notNull()
		.references(() => photos.id, { onDelete: 'cascade' }),
	includeNote: integer('include_note', { mode: 'boolean' }).notNull().default(true),
	includeTank: integer('include_tank', { mode: 'boolean' }).notNull().default(false),
	createdAt: createdAt(),
	revokedAt: text('revoked_at')
});

export type PublicPage = typeof publicPages.$inferSelect;

/**
 * Access for an AI assistant the keeper connects (#9): read-only, to the tanks
 * they picked. The token is shown once; the database keeps its SHA-256 hash.
 */
export const assistantTokens = sqliteTable(
	'assistant_tokens',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		tokenHash: text('token_hash').notNull(),
		// the token's last 4 characters, to tell tokens apart
		hint: text('hint').notNull(),
		// assistant: reads its tanks; sensor (#19): may only add readings to them
		kind: text('kind', { enum: ['assistant', 'sensor'] }).notNull().default('assistant'),
		tankIds: text('tank_ids', { mode: 'json' }).$type<string[]>().notNull().default([]),
		createdAt: createdAt(),
		lastUsedAt: text('last_used_at'),
		// connected by signing in (OAuth): the app, when the access token runs out,
		// and the refresh token that renews it (hashed). Null for a pasted token.
		clientId: text('client_id').references(() => oauthClients.id, { onDelete: 'cascade' }),
		expiresAt: text('expires_at'),
		refreshHash: text('refresh_hash'),
		refreshExpiresAt: text('refresh_expires_at'),
		// the refresh token this one replaced (hashed): spent, so a second use of it is a replay (#100)
		prevRefreshHash: text('prev_refresh_hash')
	},
	(t) => [
		uniqueIndex('assistant_tokens_hash').on(t.tokenHash),
		index('assistant_tokens_user').on(t.userId),
		uniqueIndex('assistant_tokens_refresh').on(t.refreshHash)
	]
);

export type AssistantToken = typeof assistantTokens.$inferSelect;

/**
 * Readings from sensors and controllers (#19): a probe's samples, kept apart
 * from hand-logged tests. Stored metric, at most one a minute per parameter,
 * and thinned for charts. `source` is the token's name ("Apex", "ESPHome").
 */
/**
 * A sensor of a polled device and the tank parameter it feeds: the device's id for it
 * (ESPHome's object id, or on ESPHome 2026.8 and later, which sends none, the same as
 * `nameId`), its name as the device shows it, the parameter's key or custom name, and the
 * unit the device reports in. `nameId` is what ESPHome 2026.1.3 and later read a sensor
 * by: its name as configured, spaces and all, behind the sub-device's name and a slash
 * when it's on one ("Temperature Probe", "Sump/Temperature Probe"). It's kept when the
 * device is found, or from the first answer that carries it; without it the object id is
 * asked for, then the name.
 */
export type PolledSensor = { objectId: string; nameId?: string; name: string; parameter: string; unit: string | null };
/** How a polled device is spoken to: ESPHome's web server, or a Shelly's own RPC API (Gen2 and later). */
export type DeviceKind = 'esphome' | 'shelly';

/**
 * Devices Waterline reads itself: a device with its own web page (ESPHome's web
 * server, or a Shelly's), asked for its sensors every 5 minutes by the scheduler,
 * with no token or Home Assistant in between. What it reports is stored as sensor readings
 * with the device's name as the source.
 */
export const devicePolls = sqliteTable(
	'device_polls',
	{
		id: id(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		// the readings' source, as the sensor token's name is
		name: text('name').notNull(),
		// "http://192.168.1.33": scheme, host, port and path, nothing else
		url: text('url').notNull(),
		kind: text('kind').$type<DeviceKind>().notNull().default('esphome'),
		// when the device's web page asks for a sign-in (a Shelly's is always admin)
		username: text('username'),
		passwordEnc: text('password_enc'),
		sensors: text('sensors', { mode: 'json' }).$type<PolledSensor[]>().notNull().default([]),
		createdAt: createdAt(),
		lastPolledAt: text('last_polled_at'),
		lastOkAt: text('last_ok_at'),
		lastError: text('last_error')
	},
	(t) => [index('device_polls_user').on(t.userId), index('device_polls_tank').on(t.tankId)]
);
export type DevicePoll = typeof devicePolls.$inferSelect;

export const sensorReadings = sqliteTable(
	'sensor_readings',
	{
		id: id(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		parameterId: text('parameter_id')
			.notNull()
			.references(() => tankParameters.id, { onDelete: 'cascade' }),
		value: real('value').notNull(),
		at: text('at').notNull(),
		source: text('source').notNull(),
		tokenId: text('token_id').references(() => assistantTokens.id, { onDelete: 'set null' })
	},
	// pruning by age, and the cascades from a parameter or a token (#352)
	(t) => [
		index('sensor_readings_tank_param_at').on(t.tankId, t.parameterId, t.at),
		index('sensor_readings_at').on(t.at),
		index('sensor_readings_param').on(t.parameterId),
		index('sensor_readings_token').on(t.tokenId).where(sql`token_id is not null`)
	]
);
export type SensorReading = typeof sensorReadings.$inferSelect;

/**
 * Each hour of sensor samples in sum (#103), so a chart over weeks or a year
 * reads hours, not minutes. Kept by triggers on sensor_readings (see the
 * migration), so every write counts; an hour goes when its last sample does.
 * `hour` is the samples' UTC hour, 'YYYY-MM-DDTHH'.
 */
export const sensorHours = sqliteTable(
	'sensor_hours',
	{
		tankId: text('tank_id').notNull(),
		parameterId: text('parameter_id').notNull(),
		hour: text('hour').notNull(),
		n: integer('n').notNull(),
		total: real('total').notNull(),
		lo: real('lo').notNull(),
		hi: real('hi').notNull()
	},
	(t) => [primaryKey({ columns: [t.tankId, t.parameterId, t.hour] })]
);

/** Apps that registered themselves to connect by signing in (OAuth dynamic client registration). */
export const oauthClients = sqliteTable('oauth_clients', {
	id: text('id').primaryKey(), // the client_id
	name: text('name').notNull(),
	redirectUris: text('redirect_uris', { mode: 'json' }).$type<string[]>().notNull(),
	// set for apps that authenticate with a secret (hashed); null for public apps using PKCE alone
	secretHash: text('secret_hash'),
	createdAt: createdAt()
});

export type OAuthClient = typeof oauthClients.$inferSelect;

/** One-time codes from the consent page, swapped for tokens within minutes. */
export const oauthCodes = sqliteTable('oauth_codes', {
	codeHash: text('code_hash').primaryKey(),
	clientId: text('client_id')
		.notNull()
		.references(() => oauthClients.id, { onDelete: 'cascade' }),
	userId: text('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	redirectUri: text('redirect_uri').notNull(),
	codeChallenge: text('code_challenge').notNull(),
	tankIds: text('tank_ids', { mode: 'json' }).$type<string[]>().notNull(),
	expiresAt: text('expires_at').notNull(),
	usedAt: text('used_at')
});

/**
 * A person's private calendar link for their tasks (#23): the secret in
 * /cal/<token>.ics. One per person; a new one replaces it.
 */
export const calendarFeeds = sqliteTable('calendar_feeds', {
	token: text('token').primaryKey(),
	userId: text('user_id')
		.notNull()
		.unique()
		.references(() => users.id, { onDelete: 'cascade' }),
	createdAt: createdAt(),
	// when a calendar app last fetched it, to show it's working
	lastFetchedAt: text('last_fetched_at')
});

/**
 * A test or an event just deleted (#393), kept ten minutes for the toast's
 * Undo: the entry, its readings, its photos' rows (their files stay until it
 * goes) and what pointed at it. The scheduler clears it after that.
 */
export const deletedEntries = sqliteTable(
	'deleted_entries',
	{
		/** the entry's own id */
		id: text('id').primaryKey(),
		tankId: text('tank_id')
			.notNull()
			.references(() => tanks.id, { onDelete: 'cascade' }),
		kind: text('kind', { enum: ['test', 'event'] }).notNull(),
		/** who deleted it: only they can undo it */
		deletedBy: text('deleted_by').notNull(),
		deletedAt: text('deleted_at').notNull(),
		snapshot: text('snapshot', { mode: 'json' }).$type<Record<string, unknown>>().notNull()
	},
	(t) => [index('deleted_entries_at').on(t.deletedAt)]
);
