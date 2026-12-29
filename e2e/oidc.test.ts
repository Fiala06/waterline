import { type Page } from '@playwright/test';
import { expect, test } from './test';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';

// A server whose only way in is an OpenID Connect provider, set by environment
// variables alone, against a stand-in provider that signs in whoever `who` is.
test.describe.configure({ mode: 'serial' });

let server: ChildProcess;
let provider: Server;
let base = '';
let dir = '';
let who: Record<string, unknown> = {};

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');

function standIn(issuer: string) {
	const codes = new Map<string, { nonce: string; challenge: string }>();
	return createServer(async (req, res) => {
		const url = new URL(req.url!, issuer);
		const json = (v: unknown, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(v));
		if (url.pathname === '/.well-known/openid-configuration')
			return json({
				issuer,
				authorization_endpoint: `${issuer}/authorize`,
				token_endpoint: `${issuer}/token`,
				userinfo_endpoint: `${issuer}/userinfo`,
				jwks_uri: `${issuer}/jwks`,
				id_token_signing_alg_values_supported: ['RS256'],
				code_challenge_methods_supported: ['S256']
			});
		if (url.pathname === '/jwks') return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k', alg: 'RS256', use: 'sig' }] });
		if (url.pathname === '/authorize') {
			const q = url.searchParams;
			const code = randomUUID();
			codes.set(code, { nonce: q.get('nonce')!, challenge: q.get('code_challenge')! });
			return res.writeHead(302, { location: `${q.get('redirect_uri')}?${new URLSearchParams({ code, state: q.get('state')! })}` }).end();
		}
		if (url.pathname === '/token') {
			let body = '';
			for await (const c of req) body += c;
			const form = new URLSearchParams(body);
			const was = codes.get(form.get('code')!);
			const basic = `Basic ${Buffer.from('waterline:a-secret').toString('base64')}`;
			if (!was || req.headers.authorization !== basic || createHash('sha256').update(form.get('code_verifier')!).digest('base64url') !== was.challenge) return json({ error: 'invalid_grant' }, 400);
			codes.delete(form.get('code')!);
			const now = Math.floor(Date.now() / 1000);
			// no name or email here, as some providers do: they're at the userinfo endpoint
			const jwt = `${b64({ alg: 'RS256', kid: 'k' })}.${b64({ iss: issuer, aud: 'waterline', sub: who.sub, nonce: was.nonce, iat: now, exp: now + 60 })}`;
			return json({ access_token: 'at', token_type: 'Bearer', expires_in: 60, id_token: `${jwt}.${sign('sha256', Buffer.from(jwt), privateKey).toString('base64url')}` });
		}
		if (url.pathname === '/userinfo') return json(who);
		return json({}, 404);
	});
}

test.beforeAll(async ({ browserName: _ }, info) => {
	const port = info.project.name === 'desktop' ? 4176 : 4177;
	const issuer = `http://localhost:${port + 10}`;
	base = `http://localhost:${port}`;
	dir = `.e2e-oidc-${info.project.name}`;
	rmSync(dir, { recursive: true, force: true });
	provider = standIn(issuer);
	await new Promise<void>((ok) => provider.listen(port + 10, ok));
	// the build from the main test server (playwright.config.ts)
	server = spawn(process.execPath, ['build'], {
		env: {
			PATH: process.env.PATH,
			PORT: String(port),
			ORIGIN: base,
			DATA_DIR: dir,
			EMAIL_TRANSPORT: 'outbox',
			EMAIL_SCHEDULER: 'off',
			UPDATE_CHECK: 'off',
			AUTH_OIDC_ISSUER: issuer,
			AUTH_OIDC_ID: 'waterline',
			AUTH_OIDC_SECRET: 'a-secret',
			ADMIN_EMAIL: 'owner@example.com'
		},
		stdio: 'ignore'
	});
	await expect.poll(async () => fetch(`${base}/signin`).then((r) => r.status).catch(() => 0), { timeout: 20_000 }).toBe(200);
});

test.afterAll(async () => {
	const gone = new Promise((ok) => server.once('exit', ok));
	server.kill();
	await gone;
	provider?.close();
	rmSync(dir, { recursive: true, force: true });
});

async function signIn(page: Page, as: Record<string, unknown>) {
	who = as;
	await page.goto(`${base}/signin`);
	await page.getByRole('button', { name: 'Sign in with OIDC' }).click();
}

test('people not allowed here, and addresses the provider has not verified, are refused', async ({ page }) => {
	for (const as of [
		{ sub: 'u-2', email: 'stranger@example.com', email_verified: true },
		{ sub: 'u-3', email: 'owner@example.com', email_verified: false },
		{ sub: 'u-3', email: 'owner@example.com' },
		{ sub: 'u-4', email: 'admin@localhost', email_verified: true }
	]) {
		await signIn(page, as);
		await expect(page.getByRole('alert')).toContainText("This account isn't allowed on this server.");
	}
});

test('the admin signs in with no setup code, and sees the provider in Server settings', async ({ page }) => {
	await signIn(page, { sub: 'u-1', email: 'Owner@example.com', email_verified: 'true', name: 'Olive Owner' });
	await expect(page).toHaveURL(`${base}/setup`);
	await page.getByRole('button', { name: 'Continue to first tank' }).click();
	await page.goto(`${base}/settings/server`);
	await expect(page.getByText('Sign-in with OIDC is on')).toBeVisible();
	await expect(page.getByLabel("Admin's OIDC account")).toBeVisible();
});
