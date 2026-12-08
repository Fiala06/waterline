import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Log a dose with several products (#389): the extra rows, each its own dose.
const dir = mkdtempSync(join(tmpdir(), 'wl-more-doses-'));
vi.mock('$env/dynamic/private', () => ({ env: { DATA_DIR: dir } }));
const { parseMoreDoses } = await import('./log-forms');

const form = (rows: [string, string, string][]) => {
	const f = new FormData();
	for (const [p, a, u] of rows) {
		f.append('more_product', p);
		f.append('more_amount', a);
		f.append('more_unit', u);
	}
	return f;
};

describe('parseMoreDoses (#389)', () => {
	it('reads each row, skipping empty ones', () => {
		const errors = {};
		expect(parseMoreDoses(form([['Easy Carbo', '2', 'mL'], ['', '', 'mL'], ['Root tabs', '', 'pumps'], ['Iron', '1,5', 'nonsense']]), errors)).toEqual([
			{ product: 'Easy Carbo', amount: 2, unit: 'mL' },
			{ product: 'Root tabs', unit: 'pumps' },
			{ product: 'Iron', amount: 1.5, unit: 'mL' }
		]);
		expect(errors).toEqual({});
	});

	it('says what is wrong with a row', () => {
		const errors: Record<string, string> = {};
		parseMoreDoses(form([['', '3', 'mL'], ['Micro', '-1', 'mL']]), errors);
		expect(errors).toEqual({ more_0: 'Name the product.', more_1: 'Enter an amount of 0 or more.' });
	});
});
