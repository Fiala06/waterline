<script lang="ts">
	// Settings › Server (redesign README § 16): the admin's page. A grid of its
	// parts at the top, then each part as a heading over a 2px ink rule, with
	// 13px labels over the fields and rows with 1px dividers.
	import { enhance } from '$lib/enhance';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { keepValues, refusal } from '$lib/forms';
	import SectionLink from '$lib/components/SectionLink.svelte';
	import { SERVER_SECTIONS } from '$lib/settings-sections';
	let { data, form } = $props();

	// who else may sign in with Google
	const MODES = $derived([
		{ value: 'admin', label: 'Only the admin', d: 'Nobody else can sign in' },
		{ value: 'list', label: 'The admin and these people', d: 'The emails and whole domains you list, and anyone you invite' },
		{ value: 'invited', label: 'Invited people only', d: 'People you send an invitation to, under People' },
		{ value: 'open', label: data.signIn.account === 'Google' ? 'Anyone with a Google account' : `Anyone with an account at ${data.signIn.account}`, d: 'Anyone who finds this server can make an account' }
	] as const);
	// each form's refusal (#269); a save comes back as the server's flash, with or without scripts
	const googleErrors = $derived(refusal(form, 'google').errors);
	const accessErrors = $derived(refusal(form, 'access').errors);
	const localErrors = $derived(refusal(form, 'local').errors);
	const publicErrors = $derived(refusal(form, 'public').errors);
	const aboutErrors = $derived(refusal(form, 'about').errors);

	let provider = $state(untrack(() => data.mail.provider));
	let showKey = $state(false);
	let busy = $state<string | null>(null);
	const errors = $derived(refusal(form, 'mail').errors);
	const stockResult = $derived(form && 'stock' in form ? (form.stock as { ok: boolean; message: string }) : null);
	const stock = $derived(data.server.stock);
	const careResult = $derived(form && 'care' in form ? (form.care as { ok: boolean; message: string }) : null);
	const care = $derived(data.server.care);
	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
	const test = $derived(form && 'test' in form ? (form.test as { ok: boolean; message: string }) : null);
	// the first sentence in bold, a trailing "(401 Unauthorized)" in mono
	const result = $derived.by(() => {
		if (!test) return null;
		const m = test.message.match(/^(.*?)\s*(\([^()]*\))?$/s);
		const body = m?.[1] ?? test.message;
		const cut = test.ok ? body.indexOf(' to ') : body.indexOf('. ');
		return {
			lead: cut > 0 ? body.slice(0, test.ok ? cut : cut + 1) : body,
			rest: cut > 0 ? body.slice(cut + (test.ok ? 1 : 2)) : '',
			code: m?.[2] ?? ''
		};
	});

	// "Self-hosted at waterline.example.com · v1.9.1"
	// "3 people · 1 admin · 1 invitation pending"
	const peopleLine = $derived(
		[
			plural(data.server.users, 'person', 'people'),
			plural(data.people.admins, 'admin'),
			data.people.pending ? `${plural(data.people.pending, 'invitation')} pending` : ''
		]
			.filter(Boolean)
			.join(' · ')
	);
	const host = $derived.by(() => {
		try {
			return new URL(data.publicPages.effectiveBase || page.url.origin).host;
		} catch {
			return page.url.host;
		}
	});
	// the grid of parts follows the page as it scrolls
	let section = $state(SERVER_SECTIONS[0].id);
	$effect(() => {
		const ids = SERVER_SECTIONS.map((p) => p.id);
		const onScroll = () => {
			let current = ids[0];
			for (const id of ids) {
				const top = document.getElementById(id)?.getBoundingClientRect().top;
				if (top != null && top < 160) current = id;
			}
			if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = ids.at(-1)!;
			section = current;
		};
		onScroll();
		addEventListener('scroll', onScroll, { passive: true });
		return () => removeEventListener('scroll', onScroll);
	});
	const badge = (id: string) =>
		id === 'features' && data.app.update
			? `↑ ${data.app.update.version}`
			: id === 'about' && data.logs.error
				? `✕ ${data.logs.error}`
				: id === 'people'
					? String(data.server.users)
					: '';
	// the redirect URI, copied for Google Cloud Console
	let uriCopied = $state(false);
	async function copyUri() {
		try {
			await navigator.clipboard.writeText(data.signIn.redirectUri);
			uriCopied = true;
			setTimeout(() => (uriCopied = false), 2000);
		} catch {
			/* clipboard blocked: the address can still be selected */
		}
	}
	const googleHint = $derived(
		data.signIn.google.off
			? 'Turned off by GOOGLE_SIGN_IN=off in the environment'
			: data.signIn.google.on
				? `Client …${(data.signIn.google.clientId || data.signIn.google.fromEnv || '').replace(/\.apps\.googleusercontent\.com$/, '').slice(-6)}`
				: 'Enter a client ID and secret below to turn it on'
	);
	const logsLine = $derived(
		data.logs.error || data.logs.warn
			? [data.logs.error && `${data.logs.error} error${data.logs.error === 1 ? '' : 's'}`, data.logs.warn && `${data.logs.warn} warning${data.logs.warn === 1 ? '' : 's'}`]
					.filter(Boolean)
					.join(' and ') + ' in the last day'
			: 'Nothing went wrong in the last day'
	);
</script>

<svelte:head><title>Server settings · Waterline</title></svelte:head>

<div class="page sub-page">
	<a class="back sub-back" href="/settings">‹ Settings</a>
	<div class="head">
		<h1>Server</h1>
		<span class="tag tag-outline admin">ADMIN</span>
		<span class="meta">Self-hosted at {host} · v{data.server.version}</span>
	</div>

	<!-- the parts, each its own address; the one in view is filled. Each is named by what it
	     shows, its count or badge too, so speech input can say what's on screen -->
	<nav class="parts" aria-label="On this page">
		{#each SERVER_SECTIONS as sec (sec.id)}
			{@const b = badge(sec.id)}
			<a href="#{sec.id}" class:current={section === sec.id} aria-current={section === sec.id ? 'location' : undefined} title={b ? `${sec.label} · ${b}` : undefined}>
				<span>{sec.label}</span>{#if b}<span class="pb">{b}</span>{/if}
			</a>
		{/each}
	</nav>

	<section class="sec" id="sign-in" aria-labelledby="signin-h">
		<div class="sec-head">
			<h2 id="signin-h">Sign-in<SectionLink id="sign-in" label="Sign-in" /></h2>
			<p class="sub">How people sign in to this server, and who can.</p>
		</div>

		<form method="POST" action="?/saveGoogle" class="block" id="google" use:enhance={keepValues}>
			<div class="bhead">
				<h3>Google sign-in<SectionLink id="google" label="Google sign-in" /></h3>
				<p class="sub">People sign in with their Google account. Create an OAuth client (type Web application) in the Google Cloud console and add the redirect URI below.</p>
			</div>
			<div class="status">
				<b>{data.signIn.google.on ? '● On' : '○ Off'}</b><span>{googleHint}</span>
			</div>
			{#if data.signIn.google.fromEnv}
				<p class="hint">Set by environment variables now (client <span class="mono">{data.signIn.google.fromEnv}</span>). A client saved here takes over.</p>
			{/if}
			<div class="field">
				<label class="label" for="g-id">Client ID</label>
				<input
					class="input mono"
					id="g-id"
					name="googleClientId"
					defaultValue={data.signIn.google.clientId}
					placeholder="1234-abc.apps.googleusercontent.com"
					autocomplete="off"
					spellcheck="false"
					aria-invalid={!!googleErrors.googleClientId}
				/>
				{#if googleErrors.googleClientId}<span class="error-text">✕ {googleErrors.googleClientId}</span>{/if}
			</div>
			<div class="field">
				<label class="label" for="g-secret">Client secret</label>
				<input
					class="input mono"
					id="g-secret"
					name="googleClientSecret"
					type="password"
					autocomplete="off"
					placeholder={data.signIn.google.hasSecret ? 'Saved · leave empty to keep it' : ''}
					aria-invalid={!!googleErrors.googleClientSecret}
				/>
				{#if googleErrors.googleClientSecret}<span class="error-text">✕ {googleErrors.googleClientSecret}</span>{/if}
			</div>
			<div class="field">
				<span class="label">Authorized redirect URI</span>
				<div class="uri-line">
					<code class="uri mono">{data.signIn.redirectUri}</code>
					<button type="button" class="btn" onclick={copyUri}>{uriCopied ? '✓ Copied' : 'Copy'}<span class="sr-only"> the redirect URI</span></button>
				</div>
				<span class="hint"
					>In Google Cloud Console › Credentials, create an OAuth client ID for a web application and add this redirect URI.{data.signIn.plainHttp
						? ' Google only accepts https addresses.'
						: ''} Empty the client ID to turn Google sign-in off.</span
				>
			</div>
			<div class="actions"><button class="btn btn-primary">Save</button></div>
		</form>

		{#if data.signIn.oidc}
			<div class="block" id="oidc">
				<div class="bhead">
					<h3>Sign in with {data.signIn.oidc.name}<SectionLink id="oidc" label="Sign in with {data.signIn.oidc.name}" /></h3>
					<p class="sub">People sign in at <span class="mono">{data.signIn.oidc.issuer}</span>. Set by environment variables (AUTH_OIDC_ISSUER, AUTH_OIDC_ID, AUTH_OIDC_SECRET).</p>
				</div>
				<div class="status"><b>● On</b></div>
				<div class="field">
					<span class="label">Redirect URI for the provider</span>
					<code class="uri mono">{data.signIn.oidc.redirectUri}</code>
				</div>
			</div>
		{/if}

		<form method="POST" action="?/saveAccess" class="block access" id="who-can-sign-in" use:enhance={keepValues}>
			<div class="bhead"><h3>Who can sign in<SectionLink id="who-can-sign-in" label="Who can sign in" /></h3></div>
			{#if data.signIn.needsAdmin}
				<p class="banner banner-warn">▲ Enter your own {data.signIn.account} account as the admin's, then save, to sign in with {data.signIn.account}. Until then it turns you away too.</p>
			{/if}
			{#if data.signIn.accessFromEnv}
				<p class="hint">Set by environment variables now (ALLOWED_EMAILS, OPEN_SIGNUP). Saving here takes over.</p>
			{/if}
			<fieldset>
				<legend class="label">{data.signIn.account === 'Google' ? 'With a Google account' : `With an account at ${data.signIn.account}`}</legend>
				<div class="rows">
					{#each MODES as m (m.value)}
						<label class="row choice">
							<input class="radio" type="radio" name="signupMode" value={m.value} defaultChecked={data.signIn.mode === m.value} />
							<span class="ttext"><span class="tt">{m.label}</span><span class="td">{m.d}</span></span>
						</label>
					{/each}
				</div>
			</fieldset>
			<div class="field list-field">
				<label class="label" for="a-list">Emails and domains · one per line</label>
				<textarea
					class="input area mono"
					id="a-list"
					name="allowedEmails"
					rows="4"
					defaultValue={data.signIn.list}
					placeholder={'me@example.com\n@family.example'}
					aria-invalid={!!accessErrors.allowedEmails}
				></textarea>
				<span class="hint">@family.example lets in everyone at that domain. Someone taken off is signed out on their next visit.</span>
				{#if accessErrors.allowedEmails}<span class="error-text">✕ {accessErrors.allowedEmails}</span>{/if}
			</div>
			<div class="row pause-field">
				<label for="a-pause" class="ttext"
					><span class="tt">Pause new accounts</span><span class="td"
						>Nobody new can make an account, and the sign-in page says so. Everyone who already has one keeps signing in, and so does anyone an admin invites under People.</span
					></label
				>
				<span class="switch"><input id="a-pause" type="checkbox" name="signupPaused" defaultChecked={data.signIn.paused} /><span></span></span>
			</div>
			<div class="row share-field">
				<label for="a-share" class="ttext"
					><span class="tt">Sharing a tank invites people too</span><span class="td"
						>When someone shares a tank with an address not on this server, the share lets that address sign in. Off: you invite them under People first. Shares by an admin always do.</span
					></label
				>
				<span class="switch"><input id="a-share" type="checkbox" name="shareInvites" defaultChecked={data.signIn.shareInvites} /><span></span></span>
			</div>
			<div class="field narrow">
				<label class="label" for="a-admin">Admin's {data.signIn.account} account</label>
				<input
					class="input"
					id="a-admin"
					name="adminEmail"
					type="email"
					defaultValue={data.signIn.adminEmail}
					placeholder={data.signIn.adminEmailEnv ?? 'you@gmail.com'}
					autocomplete="off"
					aria-invalid={!!accessErrors.adminEmail}
				/>
				<span class="hint">Becomes an admin when it signs in, like the local admin login.</span>
				{#if accessErrors.adminEmail}<span class="error-text">✕ {accessErrors.adminEmail}</span>{/if}
			</div>
			<div class="actions"><button class="btn btn-primary">Save</button></div>
		</form>

		<form method="POST" action="?/saveLocal" class="block" id="local-admin" use:enhance={keepValues}>
			<div class="bhead">
				<div class="line">
					<h3>Local admin login<SectionLink id="local-admin" label="Local admin login" /></h3>
					<span class="state {data.signIn.local.on ? 'status-ok' : 'status-none'}">{data.signIn.local.on ? '● On' : '○ Off'}</span>
				</div>
				<p class="sub">
					A username and password for the admin, for when {data.signIn.account} sign-in is off or not working. Without {data.signIn.account}, it's the only way in.{data.signIn.local.fromEnv
						? ' The password in LOCAL_ADMIN_PASSWORD_HASH works too.'
						: ''}
				</p>
			</div>
			{#if data.signIn.local.off}
				<p class="hint">Turned off by LOCAL_ADMIN_LOGIN=off in the environment. What's saved here applies again once that's removed.</p>
			{:else}
				<div class="three">
					<div class="field">
						<label class="label" for="l-user">Username</label>
						<input class="input" id="l-user" name="username" defaultValue={data.signIn.local.username} autocomplete="username" autocapitalize="off" spellcheck="false" aria-invalid={!!localErrors.username} />
						{#if localErrors.username}<span class="error-text">✕ {localErrors.username}</span>{/if}
					</div>
					<div class="field">
						<label class="label" for="l-pw">{data.signIn.local.fromApp ? 'New password' : 'Password'}</label>
						<input
							class="input"
							id="l-pw"
							name="password"
							type="password"
							autocomplete="new-password"
							placeholder={data.signIn.local.fromApp ? 'Saved · leave blank to keep' : ''}
							aria-invalid={!!localErrors.password}
						/>
					</div>
					<div class="field">
						<label class="label" for="l-pw2">Password again</label>
						<input class="input" id="l-pw2" name="confirm" type="password" autocomplete="new-password" aria-invalid={!!localErrors.confirm} />
					</div>
				</div>
				{#if localErrors.password}<span class="error-text">✕ {localErrors.password}</span>{/if}
				{#if localErrors.confirm}<span class="error-text">✕ {localErrors.confirm}</span>{/if}
				<div class="actions">
					<button class="btn btn-primary">Save</button>
					{#if data.signIn.local.fromApp}<button class="btn" name="off" value="1">Turn off</button>{/if}
				</div>
			{/if}
		</form>
	</section>

	<section class="sec" id="people" aria-labelledby="people-h">
		<div class="sec-head">
			<h2 id="people-h">People<SectionLink id="people" label="People" /></h2>
			<p class="sub">Everyone on this server, and invitations.</p>
		</div>
		<div class="rows">
			<a class="row logs" href="/settings/server/people">
				<span class="ttext"><span class="tt">People</span><span class="td">{peopleLine}</span></span>
				{#if data.people.pending}<span class="state status-warn">▲ {data.people.pending} pending</span>{/if}
				<span class="chev" aria-hidden="true">›</span>
			</a>
		</div>
	</section>

	<form
		method="POST"
		action="?/save"
		class="sec"
		id="email"
		aria-labelledby="email-h"
		use:enhance={({ action }) => {
			busy = action.search.includes('test') ? 'test' : 'save';
			return async ({ update }) => {
				await update({ reset: false });
				busy = null;
			};
		}}
	>
		<div class="sec-head">
			<h2 id="email-h">Email<SectionLink id="email" label="Email" /></h2>
			<p class="sub">Used for reminders, alerts and digests for everyone on this server.</p>
		</div>
		<div class="mailbox">
			<span class="mb-text">
				<span class="mb-title">{data.mail.configured ? '✓ Email is set up' : '○ Email isn’t set up yet'}</span>
				<span class="mb-sub">{data.mail.configured ? `Sending as ${data.mail.sender || 'the default sender'}` : 'Reminders, alerts and digests wait until it is'}</span>
			</span>
			<button class="btn" formaction="?/test" disabled={!!busy}>{busy === 'test' ? 'Sending…' : 'Send test email'}</button>
		</div>
		{#if test && result}
			<p class="result" class:ok={test.ok} class:bad={!test.ok} role="status">
				<strong>{test.ok ? '✓' : '✕'} {result.lead}</strong>{#if result.rest}{' '}{result.rest}{/if}{#if result.code}{' '}<span class="mono code"
						>{result.code}</span
					>{/if}
			</p>
		{/if}
		{#if data.outbox}
			<p class="banner banner-warn">▲ Outbox mode (EMAIL_TRANSPORT=outbox): emails are written to files in the data folder, not sent.</p>
		{/if}
		{#if !data.originSet}
			<p class="banner banner-warn">▲ Set ORIGIN to this server's public address, or links in emails won't work.</p>
		{/if}

		<fieldset class="field">
			<legend class="label">Send with</legend>
			<div class="segmented provider" role="radiogroup" aria-label="Email provider">
				<label><input type="radio" name="provider" value="mailgun" bind:group={provider} />Mailgun</label>
				<label><input type="radio" name="provider" value="smtp" bind:group={provider} />SMTP</label>
			</div>
		</fieldset>

		{#if provider === 'mailgun'}
			<div class="field">
				<label class="label" for="mg-key">API key</label>
				<div class="unit-input">
					<input
						id="mg-key"
						name="mailgunApiKey"
						type={showKey ? 'text' : 'password'}
						autocomplete="off"
						placeholder={data.mail.hasMailgunKey ? 'Saved · paste a new key to replace it' : 'key-…'}
						aria-invalid={!!errors.mailgunApiKey}
					/>
					<button type="button" class="btn-text" onclick={() => (showKey = !showKey)}>{showKey ? 'Hide' : 'Show'}</button>
				</div>
				{#if errors.mailgunApiKey}<span class="error-text">✕ {errors.mailgunApiKey}</span>{/if}
			</div>
			<div class="pair domain">
				<div class="field">
					<label class="label" for="mg-domain">Sending domain</label>
					<input class="input mono" id="mg-domain" name="mailgunDomain" defaultValue={data.mail.mailgunDomain} placeholder="mg.example.com" aria-invalid={!!errors.mailgunDomain} />
					{#if errors.mailgunDomain}<span class="error-text">✕ {errors.mailgunDomain}</span>{/if}
				</div>
				<fieldset class="field">
					<legend class="label">Region</legend>
					<div class="segmented region">
						<label><input type="radio" name="mailgunRegion" value="us" defaultChecked={data.mail.mailgunRegion === 'us'} />US</label>
						<label><input type="radio" name="mailgunRegion" value="eu" defaultChecked={data.mail.mailgunRegion === 'eu'} />EU</label>
					</div>
				</fieldset>
			</div>
		{:else}
			<p class="hint">Works with any provider or your own mail server.</p>
			<div class="pair host">
				<div class="field">
					<label class="label" for="smtp-host">Server</label>
					<input class="input mono" id="smtp-host" name="smtpHost" defaultValue={data.mail.smtpHost} placeholder="smtp.example.com" aria-invalid={!!errors.smtpHost} />
					{#if errors.smtpHost}<span class="error-text">✕ {errors.smtpHost}</span>{/if}
				</div>
				<div class="field">
					<label class="label" for="smtp-port">Port</label>
					<input class="input" id="smtp-port" name="smtpPort" inputmode="numeric" defaultValue={data.mail.smtpPort} aria-invalid={!!errors.smtpPort} />
					{#if errors.smtpPort}<span class="error-text">✕ {errors.smtpPort}</span>{/if}
				</div>
				<div class="field">
					<label class="label" for="smtp-user">Username</label>
					<input class="input" id="smtp-user" name="smtpUser" defaultValue={data.mail.smtpUser} autocomplete="off" />
				</div>
				<div class="field">
					<label class="label" for="smtp-pass">Password</label>
					<input class="input" id="smtp-pass" name="smtpPassword" type="password" autocomplete="new-password" placeholder={data.mail.hasSmtpPassword ? 'Saved' : ''} />
					{#if data.mail.hasSmtpPassword}<span class="hint">Changing the server? Enter its password again.</span>{/if}
				</div>
			</div>
			<div class="rows">
				<div class="row">
					<label for="smtp-tls" class="ttext"><span class="tt">Use TLS</span><span class="td">Port 465 connects with TLS; other ports require STARTTLS.</span></label>
					<span class="switch"><input id="smtp-tls" type="checkbox" name="smtpSecure" defaultChecked={data.mail.smtpSecure} /><span></span></span>
				</div>
			</div>
		{/if}

		<div class="field narrow">
			<label class="label" for="sender">Sender</label>
			<input class="input mono" id="sender" name="sender" defaultValue={data.mail.sender} placeholder={'Waterline <tanks@example.com>'} aria-invalid={!!errors.sender} />
			{#if errors.sender}<span class="error-text">✕ {errors.sender}</span>{/if}
		</div>

		<div class="actions">
			<button class="btn btn-primary" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
		</div>
	</form>

	<form
		method="POST"
		action="?/savePublic"
		class="sec"
		id="public-pages"
		aria-labelledby="public-h"
		use:enhance={keepValues}
	>
		<div class="sec-head">
			<h2 id="public-h">Public pages<SectionLink id="public-pages" label="Public pages" /></h2>
			<p class="sub">Read-only pages people can share for a tank. Each owner picks what is shown. Applies to everyone on this server.</p>
		</div>
		<div class="rows">
			{#each [{ k: 'allowPublicPages', t: 'Public tank pages', d: 'Users can publish tanks and share photo links', v: data.publicPages.allow }, { k: 'publicHomeEnabled', t: 'Public home page', d: `${data.publicPages.effectiveBase ? new URL(data.publicPages.effectiveBase).host : 'The home page'} lists all public tanks`, v: data.publicPages.home }] as row (row.k)}
				<div class="row">
					<label for="pp-{row.k}" class="ttext"><span class="tt">{row.t}</span><span class="td">{row.d}</span></label>
					<span class="switch"><input id="pp-{row.k}" type="checkbox" name={row.k} defaultChecked={row.v} /><span></span></span>
				</div>
			{/each}
			<div class="row">
				<div class="ttext">
					<span class="tt">Sitemap & robots.txt</span>
					<span class="td mono">/sitemap.xml · {data.publicPages.sitemapCount} public page{data.publicPages.sitemapCount === 1 ? '' : 's'}</span>
				</div>
				<span class="state status-ok">✓ Generated</span>
			</div>
		</div>
		<!-- the product homepage (#300): what signed-out visitors see at the root, off unless turned on -->
		<div class="rows">
			<div class="row">
				<label for="pp-landingEnabled" class="ttext"
					><span class="tt">Product homepage</span><span class="td">Signed-out visitors to the root see what Waterline is, with Sign in and a link to self-host it</span></label
				>
				<span class="switch"><input id="pp-landingEnabled" type="checkbox" name="landingEnabled" defaultChecked={data.publicPages.landing} /><span></span></span>
			</div>
			<!-- the sample tank (#301): made-up data, never saved, linked from the homepage and sign-in -->
			<div class="row">
				<label for="pp-sampleEnabled" class="ttext"
					><span class="tt">Sample tank</span><span class="td">Visitors can explore a made-up planted tank at /sample before signing in. Nothing of it is saved or tied to anyone.</span></label
				>
				<span class="switch"><input id="pp-sampleEnabled" type="checkbox" name="sampleEnabled" defaultChecked={data.publicPages.sample} /><span></span></span>
			</div>
		</div>
		<div class="field">
			<label class="label" for="pp-access">Who can join · shown on the homepage, optional</label>
			<textarea class="input" id="pp-access" name="landingAccess" rows="2" maxlength="300" placeholder="e.g. Free while it's in beta. Ask for an invitation in the forum thread.">{data.publicPages.landingAccess}</textarea>
			<span class="hint">Only what you've decided: access, limits, price. Left blank, the homepage says nothing about who can join.</span>
		</div>
		<div class="field narrow">
			<label class="label" for="pp-base">Public site URL</label>
			<input
				class="input mono"
				id="pp-base"
				name="publicBaseUrl"
				defaultValue={data.publicPages.baseUrl}
				placeholder={data.publicPages.effectiveBase || 'https://tanks.example.com'}
				aria-invalid={!!publicErrors.publicBaseUrl}
			/>
			<span class="hint">Used in shared links, canonical URLs, the sitemap and social previews. Defaults to ORIGIN.</span>
			{#if publicErrors.publicBaseUrl}<span class="error-text">✕ {publicErrors.publicBaseUrl}</span>{/if}
		</div>

		<div class="bhead" id="analytics">
			<h3>Analytics<SectionLink id="analytics" label="Analytics" /></h3>
			<p class="sub">Counts visits to public pages only, never inside the app.</p>
		</div>
		<div class="field ga">
			<label class="label" for="pp-ga4">Google Analytics 4 measurement ID</label>
			<input class="input mono" id="pp-ga4" name="ga4Id" defaultValue={data.publicPages.ga4Id} placeholder="G-XXXXXXXXXX" aria-invalid={!!publicErrors.ga4Id} />
			{#if publicErrors.ga4Id}<span class="error-text">✕ {publicErrors.ga4Id}</span>{/if}
			<span class="hint">Leave empty to turn analytics off.</span>
		</div>
		<div class="rows">
			<div class="row">
				<label for="pp-consent" class="ttext"><span class="tt">Cookie consent banner</span><span class="td">Analytics loads only after the visitor accepts</span></label>
				<span class="switch"><input id="pp-consent" type="checkbox" name="consentBanner" defaultChecked={data.publicPages.consent} /><span></span></span>
			</div>
		</div>
		<div class="field">
			<label class="label" for="pp-gsc">Google Search Console verification meta tag</label>
			<input
				class="input mono"
				id="pp-gsc"
				name="searchConsoleTag"
				defaultValue={data.publicPages.searchConsoleTag}
				placeholder={'<meta name="google-site-verification" content="…">'}
				aria-invalid={!!publicErrors.searchConsoleTag}
			/>
			{#if publicErrors.searchConsoleTag}<span class="error-text">✕ {publicErrors.searchConsoleTag}</span>{/if}
		</div>
		<div class="actions"><button class="btn btn-primary">Save</button></div>
	</form>

	<!-- About this server (#302): the public page's own words; the rest of it comes from how the server is set up -->
	<form method="POST" action="?/saveAbout" class="sec" id="about-server" aria-labelledby="about-server-h" use:enhance={keepValues}>
		<div class="sec-head">
			<h2 id="about-server-h">About this server<SectionLink id="about-server" label="About this server" /></h2>
			<p class="sub">
				Shown to everyone at <a href="/about" style="text-decoration: underline">/about</a>, linked from sign-in, the homepage and Settings, beside what Waterline works out itself: what it keeps and the services this
				server uses. Write only what you'll stand by.
			</p>
		</div>
		<div class="field">
			<label class="label" for="ab-op">Who runs it · optional</label>
			<input class="input" id="ab-op" name="aboutOperator" maxlength="200" defaultValue={data.publicPages.aboutOperator} placeholder="e.g. Run by Sam, a hobbyist, on a home server in Oregon." />
		</div>
		<div class="field">
			<label class="label" for="ab-contact">Private contact · optional</label>
			<input class="input" id="ab-contact" name="aboutContact" type="email" maxlength="200" defaultValue={data.publicPages.aboutContact} placeholder="you@example.com" aria-invalid={!!aboutErrors.aboutContact} />
			{#if aboutErrors.aboutContact}<span class="error-text">✕ {aboutErrors.aboutContact}</span>{:else}<span class="hint">For account, privacy and security questions. Left blank, people are pointed to GitHub for bugs only.</span>{/if}
		</div>
		<div class="field">
			<label class="label" for="ab-terms">Terms and retention · optional</label>
			<textarea class="input" id="ab-terms" name="aboutTerms" rows="5" maxlength="4000" placeholder="e.g. Free during the beta, with no promise it stays up. Backups run nightly and are kept 14 days. Ask me to delete your data and it's gone within a week.">{data.publicPages.aboutTerms}</textarea>
			<span class="hint">Cost, backups, how long data is kept, beta limits. A blank line starts a new paragraph. The page shows the date it last changed.</span>
		</div>
		<div class="actions"><button class="btn btn-primary">Save</button></div>
	</form>

	<section class="sec" id="features" aria-labelledby="features-h">
		<div class="sec-head">
			<h2 id="features-h">Features<SectionLink id="features" label="Features" /></h2>
			<p class="sub">What this server does by itself, for everyone on it.</p>
		</div>
		<form method="POST" action="?/saveServer" class="block plain" use:enhance={keepValues}>
			<div class="rows">
				<div class="row">
					<label for="sv-emails" class="ttext"
						><span class="tt">Send reminders and digests</span><span class="td"
							>{data.server.schedulerOff
								? 'Off: EMAIL_SCHEDULER=off is set.'
								: 'Checked every 5 minutes, for everyone on this server, by email and push. Alerts for readings out of range go out either way.'}</span
						></label
					>
					<span class="switch"><input id="sv-emails" type="checkbox" name="scheduledEmails" defaultChecked={data.server.scheduledEmails && !data.server.schedulerOff} disabled={data.server.schedulerOff} /><span></span></span>
				</div>
				<div class="row">
					<label for="sv-update" class="ttext"
						><span class="tt">Check for new versions</span><span class="td"
							>{data.server.updateCheckOff
								? 'Off: UPDATE_CHECK=off is set.'
								: "Reads Waterline's changelog on GitHub twice a day, and tells admins when there's a new version."}</span
						></label
					>
					<span class="switch"><input id="sv-update" type="checkbox" name="updateCheck" defaultChecked={data.server.updateCheck && !data.server.updateCheckOff} disabled={data.server.updateCheckOff} /><span></span></span>
				</div>
				<div class="row" id="species-photos">
					<label for="sv-stock" class="ttext"
						><span class="tt">Species photos</span><span class="td"
							>{data.server.stockPhotosOff
								? 'Off: STOCK_PHOTOS=off is set.'
								: 'Photos of plants and livestock from Wikimedia Commons, where there isn’t one of your own. Downloaded once, kept on this server, and shown with their credit.'}</span
						></label
					>
					<span class="switch"><input id="sv-stock" type="checkbox" name="stockPhotos" defaultChecked={data.server.stockPhotos && !data.server.stockPhotosOff} disabled={data.server.stockPhotosOff} /><span></span></span>
				</div>
				<div class="row" id="species-care">
					<label for="sv-care" class="ttext"
						><span class="tt">Species care ranges</span><span class="td"
							>{care.off
								? 'Off: SPECIES_CARE=off is set.'
								: 'Temperature, pH and hardness ranges, adult size and schooling for the fish in the species list, from FishBase (CC BY-NC, so downloaded by this server, never bundled). Shown on Livestock, when adding livestock and in the AI summary, with warnings where a tank’s targets, a group’s size or a well-known conflict calls for a look.'}</span
						></label
					>
					<span class="switch"><input id="sv-care" type="checkbox" name="speciesCare" defaultChecked={care.on} disabled={care.off} /><span></span></span>
				</div>
				<div class="row" id="barcode-lookup">
					<label for="sv-barcode" class="ttext"
						><span class="tt">Barcode lookup</span><span class="td"
							>{data.server.barcodeLookupOff
								? 'Off: BARCODE_LOOKUP=off is set.'
								: 'When someone scans the barcode on a new device’s box to add it, this server asks Open Products Facts, then UPCitemdb’s free lookup (100 a day for this server’s address, no account) what it is. Each barcode is asked once and kept, and the browser never contacts them. Off, the scanner still reads the number and finds equipment already added from it.'}</span
						></label
					>
					<span class="switch"><input id="sv-barcode" type="checkbox" name="barcodeLookup" defaultChecked={data.server.barcodeLookup && !data.server.barcodeLookupOff} disabled={data.server.barcodeLookupOff} /><span></span></span>
				</div>
			</div>
			<div class="actions"><button class="btn btn-primary">Save</button></div>
		</form>
		{#if stock}
			<form
				method="POST"
				action="?/stockLookAgain"
				class="block plain stock"
				use:enhance={() => {
					busy = 'stock';
					return async ({ update }) => {
						await update({ reset: false });
						busy = null;
					};
				}}
			>
				<div class="rows">
					<div class="row">
						<span class="ttext"
							><span class="tt">Species photos looked up</span><span class="td"
								>{stock.found || stock.none || stock.failed
									? [
											stock.found && `${stock.found} found`,
											stock.none && `${plural(stock.none, 'species')} with no photo to use`,
											stock.failed && `${plural(stock.failed, 'species', 'species')} couldn't be fetched`,
											stock.pending && `${stock.pending} on the way`
										]
											.filter(Boolean)
											.join(' · ')
									: 'None looked up yet. They come in as you open Plants and Livestock.'}</span
							>{#if stock.failed && stock.reason}<span class="td">Last problem: <span class="mono">{stock.reason}</span></span>{/if}</span
						>
						<button class="btn" disabled={busy === 'stock'}>{busy === 'stock' ? 'Looking…' : 'Look again now'}</button>
					</div>
				</div>
				{#if stockResult}
					<p class="result {stockResult.ok ? 'ok' : 'bad'}" role="status">{stockResult.message}</p>
				{/if}
			</form>
		{/if}
		{#if care.on}
			<form
				method="POST"
				action="?/careDownload"
				class="block plain care-data"
				use:enhance={() => {
					busy = 'care';
					return async ({ update }) => {
						await update({ reset: false });
						busy = null;
					};
				}}
			>
				<div class="rows">
					<div class="row">
						<span class="ttext"
							><span class="tt">Species care data</span><span class="td"
								>{care.have
									? `FishBase ${care.version} · ${care.count} of the bundled fish · downloaded ${new Date(care.fetchedAt ?? 0).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
									: care.downloading
										? 'Downloading now…'
										: 'Not downloaded yet. It needs internet access once; the server tries by itself, or press Download now.'}</span
							>{#if care.error}<span class="td">Last problem: <span class="mono">{care.error}</span></span>{/if}<span class="td"
								>Data © <a href={care.source.url} target="_blank" rel="noopener noreferrer">FishBase</a>, <a href={care.source.licenseUrl} target="_blank" rel="noopener noreferrer">{care.source.license}</a>: for non-commercial use.</span
							></span
						>
						<button class="btn" disabled={busy === 'care'}>{busy === 'care' ? 'Downloading…' : care.have ? 'Download again' : 'Download now'}</button>
					</div>
				</div>
				{#if careResult}
					<p class="result {careResult.ok ? 'ok' : 'bad'}" role="status">{careResult.message}</p>
				{/if}
			</form>
		{/if}
		<!-- the version: an accent box while an update is pending -->
		<div class="updbox" class:pending={!!data.app.update}>
			<span class="mb-text">
				<span class="mb-title">{data.app.update ? `↑ ${data.app.update.version} is available` : `Waterline v${data.server.version}`}</span>
				<span class="mb-sub">{data.app.update ? `You're on ${data.server.version}. Update the Docker image to get it; everything in /data is kept.` : 'Self-hosted · up to date'}</span>
			</span>
			{#if data.app.update}<a class="btn btn-primary" href="/settings/changelog#update">Update now</a>{/if}
			<a class="btn-text" href="/settings/changelog">What's new ›</a>
		</div>
	</section>

	<section class="sec" id="about" aria-labelledby="about-h">
		<div class="sec-head">
			<h2 id="about-h">Logs & version<SectionLink id="about" label="Logs & version" /></h2>
		</div>
		<div class="rows">
			<a class="row logs" href="/settings/server/logs">
				<span class="ttext"><span class="tt">Logs</span><span class="td">{logsLine}</span></span>
				{#if data.logs.error}<span class="state status-bad">✕ {data.logs.error}</span>{/if}
				<span class="chev" aria-hidden="true">›</span>
			</a>
		</div>
		<div class="stats">
			<div class="stat"><span class="sk">Version</span><span class="sv mono">{data.server.version}</span></div>
			<div class="stat"><span class="sk">Data folder</span><span class="sv mono">{data.server.data}</span></div>
			<div class="stat"><span class="sk">Users</span><span class="sv">{data.server.users}</span></div>
		</div>
	</section>
</div>

<style>
	.page {
		padding: 8px 20px 24px;
		display: flex;
		flex-direction: column;
		gap: 22px;
		max-width: 820px;
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 10px;
	}
	h1 {
		margin: 0;
		font-size: 28px;
	}
	.admin {
		font-size: 10px;
		font-weight: 800;
		align-self: center;
	}
	.meta {
		font-size: 13px;
		color: var(--text-muted);
		margin-left: auto;
	}

	/* the parts: a grid of buttons, 1px lines between, the current one filled accent */
	.parts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		border-top: 1px solid var(--divider);
		border-left: 1px solid var(--divider);
	}
	.parts a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-height: 44px;
		padding: 8px 12px;
		border-right: 1px solid var(--divider);
		border-bottom: 1px solid var(--divider);
		color: var(--text);
		font-size: 14px;
	}
	.parts a:hover {
		background: var(--surface);
	}
	.parts a.current {
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 800;
	}
	.pb {
		font-size: 11px;
		font-weight: 800;
		white-space: nowrap;
		color: var(--accent-700);
	}
	.current .pb {
		color: var(--on-accent);
	}

	.sec {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.sec h2 {
		margin: 0;
		font-size: 22px;
	}
	.sec-head {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.sub {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
		color: var(--text-2);
		max-width: 620px;
	}
	.hint {
		margin: 0;
		font-size: 12px;
		line-height: 1.4;
		color: var(--text-muted);
	}
	.banner {
		margin: 0;
	}
	/* a part of a section: a 17px heading over a 2px ink rule */
	.block {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-top: 12px;
		border-top: 2px solid var(--ink);
	}
	.block.plain {
		padding-top: 0;
		border-top: none;
	}
	.bhead {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	h3 {
		margin: 0;
		font-size: 17px;
	}
	.line {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}
	.state {
		flex-shrink: 0;
		font-size: 13px;
		font-weight: 700;
		white-space: nowrap;
	}
	/* "● On · Client …k2v9" */
	.status {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 12px;
		padding: 10px 14px;
		background: var(--surface);
		font-size: 14px;
	}
	.status span {
		color: var(--text-2);
	}

	.field > .label {
		font-size: 13px;
	}
	.narrow {
		max-width: 420px;
	}
	.ga {
		max-width: 300px;
	}
	.input.mono {
		font-size: 14px;
	}
	legend {
		margin-bottom: 6px;
	}
	.uri-line {
		display: flex;
		gap: 8px;
	}
	.uri {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		padding: 8px 10px;
		background: var(--surface);
		border: 1px solid var(--divider);
		font-size: 12.5px;
		overflow-wrap: anywhere;
		user-select: all;
	}
	.three {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.pair.host {
		grid-template-columns: minmax(0, 1fr) 120px;
	}
	.pair.domain {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
	}
	.segmented.provider,
	.segmented.region {
		align-self: flex-start;
	}
	.segmented.provider label {
		min-width: 110px;
		padding: 0 12px;
	}
	.segmented.region label {
		min-width: 56px;
	}
	.actions {
		display: flex;
		gap: 8px;
	}
	.result {
		margin: 0;
		padding: 10px 14px;
		font-size: 14px;
		line-height: 1.4;
		border-left: 3px solid var(--ink);
		background: var(--surface);
	}
	.result.bad {
		background: var(--bad-bg);
		color: var(--bad-text);
		border-left-color: var(--accent);
	}
	.code {
		font-size: 12px;
	}
	/* "✓ Email is set up · Send test email", in a 2px ink box */
	.mailbox,
	.updbox {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px 14px;
		padding: 12px 16px;
		border: 2px solid var(--ink);
	}
	.updbox {
		border-color: var(--divider);
	}
	.updbox.pending {
		border-color: var(--accent);
	}
	.mb-text {
		flex: 1;
		min-width: 200px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.mb-title {
		font-weight: 800;
	}
	.mb-sub {
		font-size: 13px;
		color: var(--text-2);
		overflow-wrap: anywhere;
	}

	/* rows: toggles and read-only settings, 1px dividers */
	.rows {
		display: flex;
		flex-direction: column;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 56px;
		padding: 10px 0;
		border-bottom: 1px solid var(--divider);
		color: var(--text);
	}
	.ttext {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	label.ttext,
	.choice {
		cursor: pointer;
	}
	.tt {
		font-size: 15px;
		font-weight: 600;
	}
	.td {
		font-size: 13px;
		line-height: 1.4;
		color: var(--text-muted);
		overflow-wrap: anywhere;
	}
	/* a link in a muted line is too near its colour to tell apart without an underline (#107) */
	.td a {
		text-decoration: underline;
	}
	.choice .radio {
		width: 20px;
		height: 20px;
	}
	.area {
		height: auto;
		min-height: 104px;
		padding: 10px 14px;
		line-height: 1.5;
		resize: vertical;
	}
	/* the list, only when "these people" is picked (no script needed) */
	.list-field {
		display: none;
	}
	.access:has(input[name='signupMode'][value='list']:checked) .list-field {
		display: flex;
	}
	/* whether sharing invites people: only when sign-in is limited to some (#217) */
	.share-field {
		display: none;
	}
	.access:has(input[name='signupMode'][value='list']:checked) .share-field,
	.access:has(input[name='signupMode'][value='invited']:checked) .share-field {
		display: flex;
	}
	/* pausing new accounts: only when anyone with a Google account may sign in (#299) */
	.pause-field {
		display: none;
	}
	.access:has(input[name='signupMode'][value='open']:checked) .pause-field {
		display: flex;
	}
	.logs .chev {
		font-size: 18px;
		color: var(--neutral-600);
	}
	@media (hover: hover) {
		.logs:hover {
			background: var(--surface);
		}
	}
	/* version, data folder, users */
	.stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		border-top: 2px solid var(--ink);
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 12px;
		min-width: 0;
	}
	.stat + .stat {
		border-left: 1px solid var(--divider);
	}
	.stat:first-child {
		padding-left: 0;
	}
	.sk {
		font-size: 12px;
		color: var(--text-muted);
	}
	.sv {
		font-size: 18px;
		font-weight: 800;
		overflow-wrap: anywhere;
	}
	/* a shared link lands on the heading, not under the header */
	.sec,
	.block,
	#analytics,
	#species-photos {
		scroll-margin-top: 16px;
	}

	/* phones: fields one under the other */
	@media (max-width: 1023px) {
		.three,
		.pair,
		.pair.host,
		.pair.domain {
			grid-template-columns: 1fr;
		}
		.pair.host {
			grid-template-columns: minmax(0, 1fr) 100px;
		}
		.actions .btn {
			flex: 1;
		}
		.stats {
			grid-template-columns: 1fr;
		}
		.stat + .stat {
			border-left: none;
			border-top: 1px solid var(--divider);
		}
		.stat {
			padding: 10px 0;
		}
	}
	@media (min-width: 1024px) {
		.page {
			gap: 28px;
		}
		h1 {
			font-size: 22px;
		}
		.sec {
			gap: 16px;
		}
	}
</style>
