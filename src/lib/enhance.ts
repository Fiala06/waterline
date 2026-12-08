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

export function enhance<Success extends Data = Record<string, any>, Failure extends Data = Record<string, any>>( // eslint-disable-line @typescript-eslint/no-explicit-any
	form: HTMLFormElement,
	submit?: SubmitFunction<Success, Failure>
) {
	return kitEnhance<Success, Failure>(form, async (input) => {
		const after = await submit?.(input);
		return async (opts) => {
			if (!neverAnswered(opts.result)) return after ? after(opts) : opts.update();
			const notSaved = async () => toast(navigator.onLine ? NOT_SAVED_UNREACHABLE : NOT_SAVED_OFFLINE);
			// the form's own callback still runs (it releases its busy state), with nothing to update
			if (after) await after({ ...opts, update: notSaved });
			else await notSaved();
		};
	});
}
