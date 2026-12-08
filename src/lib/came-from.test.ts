import { describe, expect, it } from 'vitest';
import { cameFrom } from './ui.svelte';

describe('cameFrom: where a log form goes back to (#390)', () => {
	it('is the page before, as it was', () => {
		expect(cameFrom('/history?range=all', 'a')).toBe('/history?range=all');
		expect(cameFrom('/tasks', 'a')).toBe('/tasks');
		expect(cameFrom('/tanks/a/equipment', 'a')).toBe('/tanks/a/equipment');
	});
	it('shows the tank the entry is for', () => {
		expect(cameFrom('/charts?tank=b&p=ph', 'a')).toBe('/charts?tank=a&p=ph');
		expect(cameFrom('/tanks/b/equipment', 'a')).toBeNull();
	});
	it('is nothing without a page to go back to', () => {
		expect(cameFrom(null, 'a')).toBeNull();
		expect(cameFrom('//evil.example/x', 'a')).toBeNull();
		expect(cameFrom('https://evil.example/x', 'a')).toBeNull();
	});
});
