import { describe, expect, it, vi } from 'vitest';

// add-livestock.ts opens the database; these tests only read forms
vi.mock('./db', () => ({ db: {} }));
const { addedMessage, readLivestockRows, readPaid, rowsWhat } = await import('./add-livestock');

const fd = (pairs: [string, string][]) => {
	const f = new FormData();
	for (const [k, v] of pairs) f.append(k, v);
	return f;
};

describe('readLivestockRows (#402)', () => {
	it('reads each row in order, its kind by its key', () => {
		const form = fd([
			['row', '0'], ['kind.0', 'fish'], ['name', 'Neon tetra'], ['scientificName', 'Paracheirodon innesi'], ['count', '8'],
			['row', '3'], ['kind.3', 'invert'], ['name', ' Amano shrimp '], ['scientificName', ''], ['count', '3']
		]);
		expect(readLivestockRows(form)).toEqual({
			rows: [
				{ kind: 'fish', name: 'Neon tetra', scientificName: 'Paracheirodon innesi', count: 8 },
				{ kind: 'invert', name: 'Amano shrimp', scientificName: null, count: 3 }
			]
		});
	});

	it('takes an older page’s single kind, and a blank count as 1', () => {
		expect(readLivestockRows(fd([['kind', 'coral'], ['name', 'Zoa'], ['count', '']]))).toEqual({ rows: [{ kind: 'coral', name: 'Zoa', scientificName: null, count: 1 }] });
	});

	it('leaves out a row with no name, and asks for one when none has', () => {
		expect(readLivestockRows(fd([['row', '0'], ['name', ''], ['count', '2'], ['row', '1'], ['name', 'Otocinclus'], ['count', '3']]))).toMatchObject({ rows: [{ name: 'Otocinclus', count: 3 }] });
		expect(readLivestockRows(fd([['row', '0'], ['name', ' '], ['count', '1']]))).toEqual({ error: 'Enter the species.' });
	});

	it('refuses a count that isn’t a whole number from 1 to 10,000', () => {
		for (const c of ['0', '2.5', '10001', 'lots'])
			expect(readLivestockRows(fd([['name', 'Guppy'], ['count', c]]))).toEqual({ error: 'Enter a whole number from 1 to 10,000.' });
	});

	it('an unknown kind is a fish', () => {
		expect(readLivestockRows(fd([['row', '0'], ['kind.0', 'dragon'], ['name', 'Guppy']]))).toMatchObject({ rows: [{ kind: 'fish' }] });
	});
});

describe('readPaid (#402)', () => {
	it('nothing typed is nothing paid', () => expect(readPaid(fd([['paid', '  ']]))).toEqual({ cents: null }));
	it('reads an amount', () => {
		expect(readPaid(fd([['paid', '12.50']]))).toEqual({ cents: 1250 });
		expect(readPaid(fd([['paid', '12,50']]))).toEqual({ cents: 1250 });
	});
	it('refuses what isn’t an amount above zero', () => {
		for (const v of ['abc', '0', '-3']) expect(readPaid(fd([['paid', v]]))).toEqual({ error: 'Enter the price paid, like 12.50.' });
	});
});

describe('what the expense and the toast say', () => {
	it('names each row with its count', () => {
		expect(rowsWhat([{ name: 'Neon tetra', count: 8 }, { name: 'Amano shrimp', count: 3 }])).toBe('8 Neon tetra, 3 Amano shrimp');
		expect(rowsWhat(Array.from({ length: 10 }, () => ({ name: 'Harlequin rasbora', count: 12 }))).length).toBe(80);
	});
	it('one row by name, more as animals and species', () => {
		expect(addedMessage([{ name: 'Betta', count: 1 }])).toBe('✓ Added 1 Betta');
		expect(addedMessage([{ name: 'Neon tetra', count: 8 }, { name: 'Amano shrimp', count: 3 }])).toBe('✓ Added 11 animals · 2 species');
	});
});
