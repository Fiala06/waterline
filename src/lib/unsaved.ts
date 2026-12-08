// Long forms ask before unsaved changes are left (#392). A form marked
// `data-guard` is "dirty" from its first edit until it's sent; the shell asks
// before a link, Back or closing the tab leaves a dirty form. New log entries
// keep a draft instead (draft.ts), so they aren't guarded.

export const LEAVE_UNSAVED = 'Leave without saving? Your changes will be lost.';

const guarded = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLFormElement>('form[data-guard]') : null);

/** Start following edits on the page's guarded forms; returns what stops it. */
export function watchUnsaved(doc: Document = document): () => void {
	const edited = (e: Event) => {
		const form = guarded(e.target);
		if (form) form.dataset.dirty = '';
	};
	// any form sent from the page lets go: Delete beside an edit leaves without being asked
	const sent = () => forgetUnsaved(doc);
	doc.addEventListener('input', edited);
	doc.addEventListener('change', edited);
	doc.addEventListener('submit', sent);
	return () => {
		doc.removeEventListener('input', edited);
		doc.removeEventListener('change', edited);
		doc.removeEventListener('submit', sent);
	};
}

/** Is a form on the page holding changes that haven't been sent? */
export const hasUnsaved = (doc: Document = document) => !!doc.querySelector('form[data-guard][data-dirty]');

/** After the keeper chose to leave: nothing is held any more. */
export function forgetUnsaved(doc: Document = document) {
	for (const form of doc.querySelectorAll<HTMLFormElement>('form[data-dirty]')) delete form.dataset.dirty;
}
