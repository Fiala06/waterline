// App-wide UI state shared between the shell and pages (sheets opened from anywhere).

/** A toast's Undo: posts `name=value` to `action` (a task completion, an import). */
export interface ToastUndo {
	action: string;
	name: string;
	value: string;
}

export const ui = $state({
	quickAdd: false,
	tankSwitcher: false,
	/** ⌘K: tanks, tabs and actions */
	palette: false,
	/** the ? sheet */
	keys: false,
	/** desktop sidebar: kept open, or a rail that expands on hover; null until the user chooses */
	navPinned: null as boolean | null,
	online: true,
	/**
	 * The offline queue's sync (#311), as it really is: a post on its way
	 * ('syncing'), the last try got no answer though the browser says it's
	 * online ('unreachable'), or neither ('idle'). Never inferred from
	 * navigator.onLine alone.
	 */
	sync: 'idle' as 'idle' | 'syncing' | 'unreachable',
	/** the list page the user came from (History, Charts…), for entry Back links and deletes */
	prev: null as string | null,
	/** signed-in user, so one account never sees or sends another's offline entries */
	userId: null as string | null,
	/** entries saved on this device, waiting to sync */
	queue: [] as { id: string; title: string; tankId: string | null; error: string | null; /** can go back into its form ("Open to fix") */ fixable?: boolean }[],
	/** a toast raised in the browser (e.g. "Saved on this phone") */
	toast: null as { text: string; id: string | number; undo?: ToastUndo; view?: string; another?: boolean } | null
});

/**
 * Where a log form goes back to when its address names no `from` (#390): the
 * page it was opened from, showing the tank the entry is for (the tank can be
 * changed in the form). Null when there's no such page (a fresh load).
 */
export function cameFrom(prev: string | null, tankId: string): string | null {
	if (!prev || !prev.startsWith('/') || prev.startsWith('//')) return null;
	const u = new URL(prev, 'http://x');
	// another tank's own page isn't where this entry belongs
	const own = /^\/tanks\/([^/]+)/.exec(u.pathname);
	if (own && own[1] !== tankId && own[1] !== 'new') return null;
	if (u.searchParams.has('tank')) u.searchParams.set('tank', tankId);
	return u.pathname + u.search;
}

export function toast(text: string) {
	ui.toast = { text, id: Date.now() };
}

/** Keyboard shortcuts are ignored while typing in a field or inside a dialog. */
export function typing(e: KeyboardEvent) {
	const t = e.target as HTMLElement | null;
	if (!t) return false;
	// focus left behind in a closed dialog isn't typing
	const dialog = t.closest('dialog');
	if (dialog && !dialog.open) return false;
	return !!t.closest('input, textarea, select, [contenteditable="true"], dialog');
}

/** When a dialog closes, don't leave the focus inside it (keys would land in its fields). */
export function dropFocus(dialog: HTMLDialogElement | undefined) {
	const a = document.activeElement as HTMLElement | null;
	if (dialog && a && dialog.contains(a)) a.blur();
}

/** The page's main log forms for a tank: T test, W water change, D dose, N note. */
export function logHref(kind: 'test' | 'water_change' | 'dosing' | 'note' | 'maintenance', tankId: string | null) {
	const q = tankId ? `?tank=${tankId}` : '';
	if (kind === 'test') return `/entries/test/new${q}`;
	return `/entries/event/new${q}${q ? '&' : '?'}category=${kind}`;
}
