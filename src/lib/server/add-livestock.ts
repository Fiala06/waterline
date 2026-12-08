// Add livestock (#402): one form, a row per species (its kind, name and count),
// with the date, status and source shared by them all. "Add another row"
// is the page's; without scripts it sends its one row. An optional Paid
// amount goes in Spending as one expense for the lot.
import { parseMoney } from '$lib/money';
import { validLivestockCount } from '$lib/livestock';
import { parseNumber } from '$lib/units';
import { db } from './db';
import type { User } from './db/schema';
import { addExpense } from './expenses';
import { addLivestock, type EntryMeta } from './specs';

/** More rows than anyone adds at once; beyond it the form is refused. */
export const MAX_LIVESTOCK_ROWS = 50;

export type LivestockKind = 'fish' | 'invert' | 'coral';
export interface LivestockRow {
	kind: LivestockKind;
	name: string;
	scientificName: string | null;
	count: number;
}

const asKind = (v: unknown): LivestockKind => (v === 'invert' || v === 'coral' ? v : 'fish');

/**
 * The rows the form sent, in order: name, scientificName and count come once
 * per row, and each row's kind as `kind.<row>` (its key, in `row`), so taking
 * a row out never mixes up the others' radio buttons. A row with no name is
 * left out; an older page's single `kind` still counts.
 */
export function readLivestockRows(form: FormData): { rows: LivestockRow[] } | { error: string } {
	const keys = form.getAll('row').map(String);
	const names = form.getAll('name').map((v) => String(v).trim().slice(0, 80));
	const sci = form.getAll('scientificName').map((v) => String(v).trim().slice(0, 120));
	const counts = form.getAll('count').map(String);
	const rows: LivestockRow[] = [];
	for (let i = 0; i < names.length; i++) {
		if (!names[i]) continue;
		const typed = (counts[i] ?? '').trim();
		const count = typed === '' ? 1 : parseNumber(typed);
		if (!validLivestockCount(count)) return { error: 'Enter a whole number from 1 to 10,000.' };
		const kind = form.get(keys[i] != null ? `kind.${keys[i]}` : 'kind') ?? form.get('kind');
		rows.push({ kind: asKind(kind), name: names[i], scientificName: sci[i] || null, count });
	}
	if (!rows.length) return { error: 'Enter the species.' };
	if (rows.length > MAX_LIVESTOCK_ROWS) return { error: `That's more than ${MAX_LIVESTOCK_ROWS} species at once. Add them in smaller lots.` };
	return { rows };
}

/**
 * The Paid field (#402): nothing typed is null; something typed that isn't an
 * amount above zero is refused, so a price is never quietly dropped.
 */
export function readPaid(form: FormData, field = 'paid'): { cents: number | null } | { error: string } {
	const typed = String(form.get(field) ?? '').trim();
	if (!typed) return { cents: null };
	const cents = parseMoney(typed);
	if (cents == null || cents <= 0) return { error: 'Enter the price paid, like 12.50.' };
	return { cents };
}

/** "6 Neon tetra, 3 Amano shrimp": what an expense for these rows was for. */
export function rowsWhat(rows: Pick<LivestockRow, 'name' | 'count'>[]): string {
	const all = rows.map((r) => `${r.count} ${r.name}`).join(', ');
	return all.length <= 80 ? all : `${all.slice(0, 79)}…`;
}

/** "✓ Added 6 Neon tetra", or "✓ Added 9 animals · 2 species" for more than one. */
export function addedMessage(rows: Pick<LivestockRow, 'name' | 'count'>[]): string {
	if (rows.length === 1) return `✓ Added ${rows[0].count} ${rows[0].name}`;
	const animals = rows.reduce((n, r) => n + r.count, 0);
	return `✓ Added ${animals} animal${animals === 1 ? '' : 's'} · ${rows.length} species`;
}

/**
 * Each row into the tank with its own History entry, and what was paid as one
 * expense dated the day they were added: all of it, or none of it.
 */
export function addLivestockRows(
	user: User,
	tankId: string,
	rows: LivestockRow[],
	shared: { addedAt: string; status: 'in_tank' | 'quarantine'; source: string | null },
	meta: EntryMeta,
	paidCents: number | null
) {
	return db.transaction(() => {
		const added = rows.map(
			(r) =>
				addLivestock(
					user.id,
					tankId,
					{ kind: r.kind, commonName: r.name, scientificName: r.scientificName, count: r.count, ...shared },
					meta
				).row
		);
		// the owner's Spending (#106); in the keeper's currency as it is now (#307)
		if (paidCents != null)
			addExpense(user.id, tankId, { date: shared.addedAt, amountCents: paidCents, category: 'livestock', what: rowsWhat(rows), note: null, currency: user.currency });
		return { added, message: `${addedMessage(rows)}${paidCents != null ? ' · logged in Spending' : ''}` };
	});
}
