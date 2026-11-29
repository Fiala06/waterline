// A Shelly's own RPC API (Gen2 and later: Plus, Pro, Gen3, Gen4), as JSON-RPC
// over HTTP, with its password when one is set (digest auth, SHA-256, user
// admin). Smart plugs (plugs.ts) and Shelly devices read for their sensors
// (devices.ts) both speak it.
import { createHash, randomBytes } from 'node:crypto';
import { BodyTooLarge, readCappedText } from './capped-body';

/** How long a Shelly has to answer. */
const PLUG_MS = 6_000;
const MAX_BYTES = 64 * 1024;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** The fields of a WWW-Authenticate: Digest challenge. */
export function parseDigestChallenge(header: string): Record<string, string> | null {
	if (!/^\s*digest\s/i.test(header)) return null;
	const out: Record<string, string> = {};
	for (const m of header.replace(/^\s*digest\s+/i, '').matchAll(/([a-z0-9_-]+)\s*=\s*(?:"([^"]*)"|([^,\s]*))/gi)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? '';
	return out;
}

/**
 * The Authorization header for a digest challenge (RFC 7616, SHA-256, qop
 * auth), as a Shelly asks for it. `cnonce` is given in tests.
 */
export function digestAuthorization(
	c: Record<string, string>,
	opts: { username: string; password: string; method: string; uri: string; cnonce?: string; nc?: string }
): string {
	const nc = opts.nc ?? '00000001';
	const cnonce = opts.cnonce ?? randomBytes(8).toString('hex');
	const ha1 = sha256(`${opts.username}:${c.realm}:${opts.password}`);
	const ha2 = sha256(`${opts.method}:${opts.uri}`);
	const response = sha256(`${ha1}:${c.nonce}:${nc}:${cnonce}:auth:${ha2}`);
	return [
		`Digest username="${opts.username}"`,
		`realm="${c.realm}"`,
		`nonce="${c.nonce}"`,
		`uri="${opts.uri}"`,
		'algorithm=SHA-256',
		`response="${response}"`,
		'qop=auth',
		`nc=${nc}`,
		`cnonce="${cnonce}"`,
		...(c.opaque ? [`opaque="${c.opaque}"`] : [])
	].join(', ');
}

/** A problem talking to the plug, in words for the keeper. */
export class PlugError extends Error {
	/** `plain`: said of a plug that answered as one (it asks for its password, it stayed off), so fine for anyone to see */
	constructor(message: string, readonly plain = false) {
		super(message);
	}
}

export const NOT_A_PLUG = "That address isn't a Shelly plug (Gen2 or later)";

/**
 * One call of the plug's RPC API: POST <base>/rpc with {id, method, params},
 * signed in when the plug asks and a password is known. Gives the call's result.
 */
export async function shellyRpc(base: string, method: string, params: Record<string, unknown>, password: string | null, fetcher: typeof fetch = fetch): Promise<Record<string, unknown>> {
	const url = `${base}/rpc`;
	const body = JSON.stringify({ id: 1, method, params });
	const call = async (authorization?: string) => {
		try {
			return await fetcher(url, {
				method: 'POST',
				body,
				headers: { 'content-type': 'application/json', accept: 'application/json', ...(authorization ? { authorization } : {}) },
				signal: AbortSignal.timeout(PLUG_MS),
				redirect: 'error'
			});
		} catch (e) {
			const why = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError') ? "didn't answer in time" : "couldn't be reached";
			throw new PlugError(`The plug ${why}`);
		}
	};
	let res = await call();
	if (res.status === 401) {
		const challenge = parseDigestChallenge(res.headers.get('www-authenticate') ?? '');
		if (!challenge?.nonce) throw new PlugError("The plug's sign-in isn't one Waterline knows");
		// said to anyone (#288): only a plug's own sign-in gets this far, and the keeper needs to know
		if (!password) throw new PlugError('The plug asks for its password', true);
		res = await call(digestAuthorization(challenge, { username: 'admin', password, method: 'POST', uri: new URL(url).pathname }));
		if (res.status === 401) throw new PlugError("The plug's password isn't right", true);
	}
	if (res.status === 404) throw new PlugError(NOT_A_PLUG);
	let text: string;
	try {
		// counted as it arrives, so a plug (or something posing as one) can't have it all buffered first (#212)
		text = await readCappedText(res, MAX_BYTES);
	} catch (e) {
		throw new PlugError(e instanceof BodyTooLarge ? 'The plug sent too much' : "The plug didn't answer in time");
	}
	let data: { result?: unknown; error?: { message?: unknown } } | null = null;
	try {
		data = JSON.parse(text);
	} catch {
		/* below */
	}
	if (data?.error) throw new PlugError(`The plug said: ${typeof data.error.message === 'string' ? data.error.message : 'error'}`);
	if (!res.ok) throw new PlugError(`The plug answered ${res.status}`);
	if (data?.result && typeof data.result === 'object') return data.result as Record<string, unknown>;
	if (data && 'result' in data) return {};
	throw new PlugError(NOT_A_PLUG);
}
