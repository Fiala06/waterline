// use:enhance for every form (#391). A post that never got an answer (offline,
// or a connection that's up with no way through) used to end on the error
// page, "Something went wrong". Here the page stays as it was and a toast
// says nothing was saved. A form that deals with it itself (the log forms keep
// a new entry on the device) says so in its own words: the toast is raised only
// when the form's callback goes on to update the page, or has no callback.
import { enhance as kitEnhance } from '$app/forms';
import type { SubmitFunction } from '@sveltejs/kit';
import { neverAnswered } from './offline-sync';
import { toast } from './ui.svelte';

export const NOT_SAVED_OFFLINE = "You're offline. Not saved.";
export const NOT_SAVED_UNREACHABLE = "Waterline couldn't be reached. Not saved.";

type Data = Record<string, unknown> | undefined;

/**
 * The button that sent the form reads "Saving…" while the answer is on its way
 * (#407): disabled alone only fades it, which looks unavailable, not busy. Drawn
 * over the label (see `.btn[data-saving]` in app.css) so the button keeps its
 * size and Svelte keeps its text; not for a save that's back within a moment.
 * Returns what puts the button back.
 */
function saving(submitter: HTMLElement | null): () => void {
	if (!(submitter instanceof HTMLButtonElement) || !submitter.classList.contains('btn')) return () => {};
	const label = submitter.getAttribute('aria-label');
	const timer = setTimeout(() => {
		submitter.style.setProperty('--saving-color', getComputedStyle(submitter).color);
		submitter.dataset.saving = '';
		submitter.setAttribute('aria-label', 'Saving…');
	}, 150);
	return () => {
		clearTimeout(timer);
		if (!('saving' in submitter.dataset)) return;
		delete submitter.dataset.saving;
		submitter.style.removeProperty('--saving-color');
		if (label == null) submitter.removeAttribute('aria-label');
		else submitter.setAttribute('aria-label', label);
	};
}

export function enhance<Success extends Data = Record<string, any>, Failure extends Data = Record<string, any>>( // eslint-disable-line @typescript-eslint/no-explicit-any
	form: HTMLFormElement,
	submit?: SubmitFunction<Success, Failure>
) {
	return kitEnhance<Success, Failure>(form, async (input) => {
		let cancelled = false;
		const after = await submit?.({
			...input,
			cancel: () => {
				cancelled = true;
				input.cancel();
			}
		});
		if (cancelled) return;
		const saved = saving(input.submitter);
		// a guarded form (unsaved.ts) that was refused still holds its changes
		const held = 'dirty' in form.dataset;
		return async (opts) => {
			try {
				if (held && (opts.result.type === 'failure' || opts.result.type === 'error')) form.dataset.dirty = '';
				if (!neverAnswered(opts.result)) return await (after ? after(opts) : opts.update());
				const notSaved = async () => toast(navigator.onLine ? NOT_SAVED_UNREACHABLE : NOT_SAVED_OFFLINE);
				// the form's own callback still runs (it releases its busy state), with nothing to update
				if (after) await after({ ...opts, update: notSaved });
				else await notSaved();
			} finally {
				saved();
			}
		};
	});
}
