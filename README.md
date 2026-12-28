<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo-light.svg" alt="Waterline" width="240" height="56">
  </picture>
</h1>

<p align="center">
  A self-hosted, phone-first log for your aquariums.<br>
  Log water tests at the tank, see trends on charts, and get reminded when maintenance is due.
</p>

<p align="center">
  <a href="https://github.com/Fiala06/waterline/actions/workflows/ci.yml"><img src="https://github.com/Fiala06/waterline/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/Fiala06/waterline/releases"><img src="https://img.shields.io/github/v/release/Fiala06/waterline" alt="Latest release"></a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-dashboard-dark.png">
  <img src="docs/screenshots/desktop-dashboard-light.png" alt="The dashboard on a computer: the tank's photo and name, what needs attention with each reading's recent line and what to do about it, tasks due, the tank's parameters and recent activity">
</picture>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-dashboard-dark.png">
    <img src="docs/screenshots/phone-dashboard-light.png" alt="The dashboard on a phone: nitrate out of range, iron and KH near their limits and the overdue water change under Needs attention, each with what to do next, then what's due" width="260">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-log-test-dark.png">
    <img src="docs/screenshots/phone-log-test-light.png" alt="Logging a water test: every parameter with its last reading, and Use last readings" width="260">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-charts-dark.png">
    <img src="docs/screenshots/phone-charts-light.png" alt="Charts: nitrate over 30 days against its target band, with water changes marked and the average, range and change below" width="260">
  </picture>
</p>

Each server is yours: people sign in with Google (or the local admin login) and see only their own tanks. It works in any browser and installs as an app on phones and computers, with offline logging that syncs later and shortcuts on its icon to log a test or a water change. What's changed, release by release, is in [`CHANGELOG.md`](CHANGELOG.md); ideas and planned work are [GitHub issues](https://github.com/Fiala06/waterline/issues).

## What it does

- **Your units:** gallons or litres (with inches or cm) and °F or °C chosen apart, and dGH or ppm, in Settings › Units & region; a new account starts in the units the device's language suggests, and a new tank's form has gal or L beside its volume. Everything is stored metric and shown in yours.
- **Getting started:** a new tank's dashboard lists what to do next and ticks each step off as you do it, until you hide it.
- **Log at the tank:** water tests with each reading's status as you type (`✓ OK`, `▲ Near`, `✕ High`), water changes, top-offs (water added for evaporation, which never count as a water change), dosing (several products at once, an entry each), maintenance, livestock and equipment changes, observations, notes and photos. The form leads with what a starter kit covers and folds the rest; every field is optional, times can be backdated (a calendar's month and year are menus, for dates years back), a deleted entry comes back with Undo on the toast for ten minutes, *Use last readings* fills in the previous test (or tap one last reading for just that field), Tab and Enter go from reading to reading, and entries made offline sync later. Pin what you log most (a 40% water change, your fertilizer dose, a feeding) as Quick log favorites, one tap from Log with the form filled in, or saved at once with Log now (with Undo) when the favorite has everything its form needs; an entry's page has Log again and Pin as favorite. Save your test kits' steps (API presets to start from) and *Start* beside a parameter runs them with a timer that keeps going while you do the other readings, chimes when time's up and keeps the screen awake.
- **See how it's going:** each tank is a workspace with tabs; its Overview shows what needs attention first (readings out of range or near a limit, each with what to do next, worded for the tank's water source, CO₂ and shrimp and opening the calculator that does the sums, and an overdue water change), then every parameter's latest reading at a glance, and what's due (Customize at the foot of the page picks what Trends opens on, what's listed first and what's shown); charts with the target, high and low zones named and water changes and doses marked, and up to two more parameters drawn beside the first on their own scales, or all of them together, each against its own target; notes when a reading keeps rising, is heading past its target, drifts between water changes or changes after a dose, and a What changed? list of everything logged while a reading moved; History (by category and date range or dates of your own, with a search of notes, products, foods, equipment, species and the parameters a test read, accents and case aside, one parameter's tests or only the ones out of range, and Newer and Older on each entry) and Photos.
- **Tasks, email and push:** recurring or one-off tasks, every so many days or weeks (from completion or on a fixed schedule) or on set days of the week, or a day or so after a water change, a dose, maintenance or a test (and kept off water-change day if you like), with snooze, or skip one and note it in History; each task says how it repeats and when it was last done, and Done (on the day, or yesterday or another day) is in History too. A task can go more often for a while (every 3 days until a date, then back by itself), and tasks can be paused until a day (a blackout, a trip), or until a test reads a parameter in range, and pick up again with their dates moved on. A water test that reads something keepers usually act on suggests a step to take with a tap (water changes until ammonia reads 0, a note on why when green spot algae comes with low phosphate; never a product to dose), from a table of rules with their sources that can be switched off per tank. Treatment plans (a blackout, a spot treatment, a liquid carbon or medication course, a new tank's water changes) set up their steps as tasks with dates and hold back the routines they need to, from a starter you edit before it starts. Dosing and feeding routines (a product or food, how much, and when) are on the tank's page, and Done logs the dose or feeding in History. A maintenance routine strings your usual steps together (a water change, a dose, a trim, a test) and Run walks through them, each step a form filled in and an ordinary History entry, with Skip. Reminders, overdue and out-of-range alerts by email (one at a time or as a daily or weekly digest) and as push notifications to your phone or computer, or through [ntfy](https://ntfy.sh), each with its own switches, and *Mark done* and *Snooze* right in the email or notification. A tank's tasks due together come as one push with *Snooze all* (or one each, if you prefer); a task can be pushed at a time of its own, before the tank's lights come on or when they go off, instead of the daily send time; and quiet hours keep the night free, sending what fell inside them once they end. The bell opens **Alerts**, a page listing every reading out of range and overdue task across your tanks (and an update notice for the admin), each with its tank, target, when and a sparkline, *Mark read*, and *Log test*, *Snooze* or *Mark done* right there; what's read is kept on your account, so a phone and a computer agree. A private calendar link puts them in Google Calendar, Apple Calendar or Outlook.
- **Plant care:** a plant's sheet shows a care profile for about 80 common aquarium plants (light, CO₂, growth, placement, propagation, root feeding and a temperature range), Waterline's own general guidance, with the tank's context where it knows it: its latest temperature against the range (`✓ Your tank: 77 °F`), and a note when a plant that needs CO₂ is in a tank without it. Other plants work as before, without a profile.
- **Shrimp tanks:** a freshwater or planted tank can be a shrimp tank (when it's added, or later in Parameters & targets): temperature, pH, GH, KH and TDS are tracked and kept in view on the water test, and pH, GH, KH and TDS start without targets for the keeper to set, as Neocaridina and Caridina want different water; turning it on or off never drops targets, custom parameters or readings.
- **Product stock:** a saved product (Settings › Products) can track what's left, in mL: a measurement and refills, less the doses logged in mL under its exact name in your own tanks since (doses in other units aren't taken off), said to be an estimate when doses were taken off; worked out from the log, so an edited, deleted or replayed dose counts once. A low mark can raise an alert on the Alerts page and the bell, off until turned on, and quiet again after a refill.
- **Source water:** under Tank setup, the tap, well, RO or remineralized mix you use for water changes, each with dated tests shown beside the tank's latest readings and targets in the tank's units; source tests never become the tank's readings, raise alerts, complete a test reminder or appear on shared pages, and they're in backups and restored with the tank.
- **Setup review:** every 3 months (or monthly, every 6 months, or off, in the tank's settings) a task asks whether the tank's details, equipment, target ranges, and livestock and plants are still right. Its page shows each part with *Still right* and *Edit*, flags a filter or pump that hasn't been serviced in half a year with *Serviced today*, and *All still right* finishes it with an entry in History.
- **What's in the tank:** livestock (with a built-in species list, and names and photos for pets, and Move to another tank on an animal's page: all or some of a group, or a pet, from a quarantine tank to the display, logged in both tanks and never as a loss or a purchase, and Added by mistake to take out an animal or an item that was never really there, with its History entries), plants and equipment, and what each tank costs, with receipts; each expense keeps the currency it was entered in, so changing your currency in Settings only changes the default for new ones, and totals in more than one currency are shown side by side, never converted. Spending's list filters by words (what for, a note, an item), category and dates together, says what the filters show apart from the tank's totals, and downloads as a CSV (filtered from the tab, or every expense on your own tanks, archived ones too, from Settings › Import & export), with each amount in its own currency and whether there's a receipt, never the receipt itself. Scan the barcode on a new device's box to add it: the form opens with its brand, model and type filled in where the product databases know it, and the barcode stays with the item so scanning the box again finds it. An expense can say which item it was for, so the item's page shows what it cost, with Add expense right there; the Item line of an equipment entry in History opens the item. A CO₂ system has Log refill on its card: each refill of the cylinder is a History entry (its cost, if you give one, goes to Spending), from the second one the item says how long a fill lasts and when the next is likely, and an alert you can turn on shows under Alerts when the cylinder is likely running low, until the next refill. Add livestock takes one species a row, with Add another row for more, and an optional Paid amount that goes in Spending as one expense (Add equipment has Paid too, linked to the item); plants can be added several at once by ticking them in the species list, or import a spreadsheet. Each plant and animal shows your own photo, or a photo of its species from Wikimedia Commons with its credit. A plant has a health journal (thriving, new growth, melting, pinholes, removed…, with notes and photos) that sets its status, and algae is logged on the tank by kind, how much and where, with its own mark on Charts. A symptom or an algae kind comes with the things worth checking for it, each read against your own records (the latest reading, the last dose, the light hours, CO₂), as possibilities rather than a diagnosis. A planted tank's growing setup (substrate, lights, CO₂ timed against them, fertilizer routines) sits together in Tank setup and at a glance on the dashboard. Livestock and Plants sort by any column, and Equipment, expenses and Photos by a Sort by menu.
- **Doser calibration:** time a run of a doser's pump and measure what comes out, and Waterline keeps its rate (mL a minute). From then a dose's amount and its run time are one thing: change either and the other follows, the run in whole seconds and the amount what that run really delivers, and each dose is logged as run time × rate (a smart plug's partial or manual runs too). A doser not yet calibrated works as before and says so. Doses logged earlier are never rewritten on their own: Recalculate past doses, on the doser's Calibrate page, previews a date range entry by entry before anything changes. The tank summary, the AI assistant's tools and backups carry the rate.
- **When things run:** a schedule on any piece of equipment that doesn't run all day (a light with a midday siesta and a ramp, CO₂, a night-time pump), drawn as a day timeline on the Equipment tab with what's on now; an item switched off for a while (a doser held back) can be paused, and stays in Needs attention until it's resumed; an item can run from a Shelly smart plug (Gen2 and later, such as the Plug US Gen4) on your network, read every 5 minutes so it's paused while the plug is off, with Turn off and Turn on switching the plug and Run for… running it for so many seconds or minutes (the server needs to reach the plug's address, and the plug Waterline's, as it reports each switch the moment it happens); a doser that runs while it has power, on its plug with the schedule in the Shelly app, has each run logged as a dose with how long it ran and the amount from its dose setting, on Charts with Dosing; the tank's lights, CO₂ and photoperiod follow the light's, every change is kept in History, and reef tanks map PAR readings over the tank. A dosing pump is a *Doser* with the doses it makes on its own (the product, how much, at what time, how long the pump runs, on which days, paused or not): Waterline logs each in History at its time as the doser's dose, marks a dosing reminder for the same product done by it, shows the doses with when the next is on the doser's card and as ticks on the day, and keeps every change to them in History.
- **Species care:** care ranges for the fish in the species list (temperature, pH, hardness, adult size, schooling) from FishBase, downloaded by each server since the data is CC BY-NC; Livestock, Add livestock, an animal's page, the summary and the AI assistant say when a tank's targets, a group's size or a well-known conflict is worth checking.
- **Photo timeline:** a tank's photos in date order with the day since setup, the stock and the nearest test's readings at each, what changed between two photos, and a before-and-after compare with a slider; optionally on the public page.
- **Wish list:** per tank, the fish, plants and equipment you plan to add, with how many, a note, a price and a link; Add to tank moves one into Livestock, Plants or Equipment with its History entry and can log the purchase in Spending.
- **Calculators:** tank volume from its size (saved as the tank's water volume), how much water to change to bring a reading down, what a dose of a product adds in ppm and the dose for a target (from a strength saved with the product), heater size, substrate, CO₂ from pH and KH, and the salts to remineralize RO water, all in your units and filled in from the tank.
- **Parameters your way:** presets for freshwater, planted, brackish and reef tanks (a planted tank asks how it's grown: low-tech and not-sure tanks start with the basics, CO₂-injected ones with CO₂ and the nutrients too), grouped by purpose and marked recommended, optional or advanced, your own targets and custom parameters, imperial or metric, and hardness in dGH or ppm.
- **Share it, if you like:** share a tank with someone by email so they can log care to it (tests, water changes, dosing, notes, photos, tasks done) or only view it, once they accept the invitation (and they can leave it whenever they like); History says who logged each entry, and reminders go to everyone who can log or only to you. Or an opt-in public page per tank, for showing it off and for asking for help: the cover and recent photos, your question, the latest readings as tiles (out of range first), livestock and plants as cards with their species photos, every reading against water changes, doses and changes to the tank on one timeline (in-range readings fold to one line each), the test log, care log, setup, routine and losses (the latest few of each, the rest behind Show all), with a copy-for-a-forum summary and a CSV of the tests; with Detail for people helping me on, everything opens and the charts and logs come first; share images, search settings, and share links for single photos. Private notes, times and tasks stay private unless you turn on Detail for people helping me.
- **About this server:** `/about`, linked from sign-in, the homepage and Settings, says what the server keeps, what's private unless shared, which outside services it uses (worked out from how it's set up: Google sign-in, Mailgun or SMTP, analytics, species photos, barcode lookups, FishBase, the update check, plus push, ntfy and assistants when someone turns them on), and how to export or delete data and report problems (GitHub for bugs, with a warning not to post private details). The admin adds who runs it, a private contact and their terms and retention in Server settings › About this server, dated when changed.
- **A homepage for your server, if you like:** Server settings › Public pages › Product homepage (off by default) shows signed-out visitors to `/` what Waterline is: water tests and trends, reminders, a journal and spending, a phone screenshot of the demo account, Sign in, a link to self-host it, the public tanks if that directory is on, and one line on who can join in the admin's own words (nothing about access, limits or price otherwise). It has its own title, canonical address and share card for forum links, and robots.txt and the sitemap list it while it's on.
- **A sample tank for visitors, if you like:** Server settings › Public pages › Sample tank (off by default) lets anyone open `/sample`, linked from the homepage and sign-in: a made-up planted freshwater tank with three months of tests against targets, water changes and upkeep on the chart, the care log, reminders and spending, labelled as made up at the top of every screen, with Start your own log (this server's sign-in) and Run it yourself, which a visitor can put away. It's built with the app's own code inside a database transaction that's always undone, so nothing of it is saved, it belongs to no account, nobody can sign in as it and it can't send anything; it's rebuilt once a day. It's never indexed and has no analytics.
- **Your data:** a full backup (ZIP with photos) that can be restored, here or on another server, or a CSV of water tests, imports from spreadsheets (undone in one step), a summary to paste into an AI assistant, or [read-only access for one](#ai-assistants-mcp) over MCP.
- **Easy to run:** one Docker container and one data folder. The admin sets up sign-in, email (Mailgun or any SMTP server) and public pages in the app, with logs for troubleshooting and a note when a new version is out. People join by invitation (an email with an Accept link, or a link to copy), or through a tank shared with them if the admin allows it, and Server settings › People lists everyone with Make admin, Sign out everywhere (which also ends their AI assistant tokens, connected apps and calendar link) and Remove. Someone taken off the sign-in list is locked out of everything at once: their browser sessions, tokens, calendar link and reminders.

The look is the redesign in [`design_handoff_waterline_redesign/`](design_handoff_waterline_redesign/README.md); the original design it was built from is in [`design_handoff_waterline/`](design_handoff_waterline/README.md).

## Run it locally

Needs Node 22.

```bash
npm install
cp .env.example .env   # set AUTH_DEV_LOGIN=true to try it without Google
npm run dev
```

Open http://localhost:5173. With `AUTH_DEV_LOGIN=true` the sign-in page shows a test form in place of Google, so you can try the app without OAuth keys. Never turn that on for a real server. Without it, the first page asks for a setup code, as on a real server (see [First start](#first-start)).

### Demo data

With the dev server running (and `AUTH_DEV_LOGIN=true`):

```bash
npm run seed
```

Then sign in with the test form as **demo@example.com**. You get four tanks (planted, reef, a shrimp tank and an archived one) with six months of tests, water changes, dosing, maintenance, photos, livestock, plants, equipment, tasks in every state, a published public page at `/t/riverbed-40-demo`, and a photo share link. Running it again replaces the demo account; your other accounts aren't touched.

## Deploy with Docker

```bash
docker compose up -d
```

Set `ORIGIN` in [`docker-compose.yml`](docker-compose.yml) first; it's the only setting the server needs to start. Everything the app stores (the SQLite database, photos, receipts, and the keys it makes for itself) lives in the `/data` volume.

### First start

1. Open your `ORIGIN` address. A new server asks for a **setup code** first: it's in the container's log (`docker compose logs waterline`, or on Unraid **Docker › Waterline › Logs**) and in `setup-code.txt` in the data folder. Only someone who can see the server has it, so a new server can't be claimed by whoever reaches it first.
2. Choose the admin's username and password. That's the local admin login, and you're signed in with it.
3. In **Settings › Server settings**, set up the rest: Google sign-in (paste the OAuth client's ID and secret; the page shows the redirect URI to give Google), the admin's Google account (it signs in to the same account as the local admin login, tanks and all), who else can sign in, and email delivery.

GitHub Actions also publishes ready-built images (linux/amd64), so you don't have to build on the server. Images are published for releases only, once the checks and tests pass, so the version a server shows is always the release it runs:

| Image | What it is |
|---|---|
| `ghcr.io/fiala06/waterline:latest` | the newest release |
| `ghcr.io/fiala06/waterline:1.6.0` | one release, for staying on a version; `:1.6` is the newest 1.6.x |
| `ghcr.io/fiala06/waterline:sha-xxxxxxx` | the same images by commit, for pinning or rolling back |

**HTTPS or plain HTTP.** With an HTTPS name (`ORIGIN=https://tanks.example.com` behind a reverse proxy) everything works, including Google sign-in, offline logging and the install prompt. The name can be LAN-only (local DNS plus a DNS-challenge certificate); email links and public pages then only work on your network. Push notifications to a device need HTTPS (and on iPhone, the app added to the Home Screen); ntfy works over plain HTTP too.

To keep it on your network without a domain, set `ORIGIN` to the plain address, e.g. `http://192.168.1.50:3000`, and sign in with the local admin login you create on first start. Google won't accept a plain-HTTP address, and browsers turn off offline logging and the install prompt; everything else works.

**Who can join.** *Server settings › Who can sign in* decides who can make an account with Google: only the admin (the default), the admin and the emails or @domains you list, invited people only (from *People*), or anyone with a Google account. The sign-in page says which, so a visitor knows before trying: anyone can join, new accounts are paused, joining is by invitation, or the server is private; with an address under *About this server*, it adds a private email link to ask for access. Someone turned away sees the same message whether or not they ever had an account. **To pause new accounts** on an open server (a capped beta, say), turn on *Pause new accounts* under *Anyone with a Google account*: everyone who already has an account keeps signing in, as do people an admin invites under *People* or shares a tank with, and nobody else can make one until you turn it off. Switching to *Invited people only* instead would also lock out the people who joined while it was open. The local admin login, and `LOCAL_ADMIN_PASSWORD_HASH` as a way back in, work whatever is chosen.

**What stays on a phone or computer.** So it works at the tank without signal, the app keeps the pages and photos you've opened, and entries logged offline until they sync, on that device. It's one person's at a time: signing out clears the pages and photos, another account signing in on the device replaces them, and a session signed out from Server settings › People (or no longer allowed) clears them the next time the device reaches the server. An entry waiting to sync is saved only for the person who logged it. If the server turns one down, the app says why and *Open to fix* puts it back in its form. Anything else done without signal (Mark done, a count change) isn't queued: the app says "You're offline. Not saved." and leaves the page as it was. *Settings › Data › Offline data on this device › Remove* clears all of it, entries still waiting to sync included. A device that stays offline can't hear about a sign-out until it's back online, so on a shared or lost device, use Remove (or sign out) when you can.

**Backups and moving to another server.** *Settings › Import & export › Full backup* builds a ZIP of one tank or the whole account: `waterline.json` (with a manifest of what's in it), a CSV of water tests, and the photos and receipts. *What's in a full backup* on that page lists exactly what's included, what's kept for your records but not restored (settings, products, favorites, test kits), and what's left out on purpose: sharing and public pages, tokens, passwords and keys, connections to devices on your network, and readings sent in by sensors. *Restore a backup*, on the same page, reads a backup from this server or another (format 1 or 2), shows what's in it, and adds the tanks you tick as new, private tanks of yours, with their tests, History, tasks, photos, receipts, livestock, plants, equipment and spending linked as they were; nothing you already have changes. A tank you already have is flagged and left unticked. Overdue tasks in it don't send an alert for being overdue at the time of the backup. To move to another server, build a whole-account backup here and restore it there; the upload has to fit `BODY_SIZE_LIMIT` (64M in the Docker image), so for a bigger backup raise it, or back up tank by tank. Uploaded backups wait in `/data/restores` until restored or cancelled, for a day at most (an older one can't be restored and is removed by the 5-minute scheduler), three per person at a time, and go with the account if it's deleted. This is one person's data; for the whole server, copy the `/data` volume.

**Deleting a tank.** Archiving a tank (its *Settings* tab) is reversible: it moves to *Archived* on Tanks with *Restore*. Once archived, its owner can delete it for good from *Delete…* beside Restore or its Settings tab: the page lists what goes, links a backup of the tank first, and asks for the tank's name. Everything in it goes, with its photos and receipts on disk, reminders, public page and photo links, and the backups built that hold it (the tank's own, and the owner's whole-account ones, shown as expired). It waits while one of those backups is being built. Pages this device kept for offline use are cleared.

**Deleting an account.** Anyone can delete their own account under *Settings › Account › Delete account*, after signing in within the last 15 minutes and typing their email address. It removes their tanks with everything in them (entries, photos, receipts), their settings, tokens, calendar link and push devices, the backups they built, and their invitation, and clears that device's offline data. Tanks shared with them stay with their owners, with the entries they logged; people they shared their own tanks with lose those tanks. The server's only admin can't delete themself until someone else is an admin. Waterline keeps no copy afterwards, but copies of the `/data` volume you make (snapshots, off-site backups) still hold their data until you replace them: if someone asks for their data to be gone, remove it from those too. An admin can also remove someone under *Server settings › People › Remove*, which does the same.

Everything else is set in the app. These are the environment variables left, for the few things the server needs before it starts, or that you may want outside the app:

| Variable | Needed | What it does |
|---|---|---|
| `ORIGIN` | yes | Public URL people open, e.g. `https://tanks.example.com`. Links in emails (Mark done, Snooze, unsubscribe) and public pages use it too |
| `ADDRESS_HEADER` / `XFF_DEPTH` | behind a proxy | e.g. `X-Forwarded-For` and `1`, so failed logins are limited per visitor rather than for everyone at once (the server log warns when `ORIGIN` is https and this isn't set) |
| `DATA_DIR` | optional | Defaults to `/data` in Docker, `./data` locally |
| `BODY_SIZE_LIMIT` | optional | Largest upload. The Docker image sets `64M` so photos fit; outside Docker set it yourself, since Node defaults to 512K |
| `AUTH_SECRET` / `ENCRYPTION_KEY` | optional | Keys for sign-in sessions and for the stored email and Google passwords. The server makes its own in `/data/keys.json` (readable only by it); set these to keep them outside the data folder. If you set them before, keep them: changing them signs everyone out, and saved passwords need entering again |
| `LOCAL_ADMIN_PASSWORD_HASH` | optional | A way back in if the admin password is lost: create one with `hash-password` in the container's console (or `npm run hash-password`); it opens the local admin login alongside the password set in the app |
| `AUTH_OIDC_ISSUER` / `AUTH_OIDC_ID` / `AUTH_OIDC_SECRET` | optional | Sign-in with your own OpenID Connect provider: see [Your own sign-in provider](#your-own-sign-in-provider-openid-connect) |
| `AUTH_OIDC_NAME` | optional | What its button says after "Sign in with", e.g. `Pocket ID` (default `single sign-on`) |
| `AUTH_OIDC_TRUST_EMAIL` | optional | `true` accepts addresses the provider doesn't mark as verified. Only if people can't choose their own address there: accounts are matched by address |
| `GOOGLE_SIGN_IN` | optional | `off` turns Google sign-in off, whatever is saved in the app |
| `LOCAL_ADMIN_LOGIN` | optional | `off` turns the local admin login off, `LOCAL_ADMIN_PASSWORD_HASH` included. Remove it to get back in if the other ways stop working |
| `UPDATE_CHECK_URL` | optional | Where the check for new versions looks, e.g. a fork's `https://raw.githubusercontent.com/<you>/waterline/main/CHANGELOG.md` |
| `STOCK_PHOTOS` | optional | `off` stops species photos from Wikimedia Commons (also a switch in Server settings) |
| `SPECIES_CARE` | optional | `off` stops the species care data from FishBase (also a switch in Server settings) |
| `BARCODE_LOOKUP` | optional | `off` stops the lookup of scanned barcodes on Open Products Facts and UPCitemdb (also a switch in Server settings); scanning still reads the number and finds equipment already added from it |
| `DEVICE_POLLING` | optional | `off` hides Read a device under Settings › Sensors and stops the server reading the devices already added, and the smart plugs equipment runs from (Pause and Resume then don't switch them) |
| `SPECIES_CARE_URL` | optional | A FishBase snapshot folder to read instead of the latest on Source Cooperative (a mirror, or `file:///…` for tests) |

Servers set up before these settings moved into the app keep working: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAIL`, `ALLOWED_EMAILS`, `OPEN_SIGNUP` and `LOCAL_ADMIN_USERNAME` apply until the same setting is saved in Server settings, and `EMAIL_SCHEDULER=off` and `UPDATE_CHECK=off` still turn those off.

### Your own sign-in provider (OpenID Connect)

Pocket ID, Authentik, Keycloak and any other OpenID Connect provider work beside Google sign-in, or instead of it. It's set up with environment variables only:

1. At the provider, create a client (confidential, authorization code) with the redirect URI `<ORIGIN>/auth/callback/oidc`.
2. Set its details on the server and restart it:

   ```yaml
   environment:
     ORIGIN: https://tanks.example.com
     AUTH_OIDC_ISSUER: https://id.example.com # exactly as "issuer" in <issuer>/.well-known/openid-configuration
     AUTH_OIDC_ID: the-client-id
     AUTH_OIDC_SECRET: the-client-secret
     AUTH_OIDC_NAME: Pocket ID
     ADMIN_EMAIL: you@example.com # the admin's address at the provider
     # only this provider:
     GOOGLE_SIGN_IN: 'off'
     LOCAL_ADMIN_LOGIN: 'off'
   ```

*Who can sign in* applies to it as to Google: only the admin until you change it in Server settings, or with `ALLOWED_EMAILS` or `OPEN_SIGNUP=true` (anyone the provider lets through). People are matched to the account they already have by email address the first time, so the provider has to send `email` and `email_verified: true`; after that by their ID there, so a changed address keeps the account. Turning a way to sign in off doesn't end the sessions it started: *Server settings › People › Sign out everywhere* does.

If `LOCAL_ADMIN_LOGIN=off` leaves nobody able to sign in as the admin, the server's log says so and what to set; the password isn't turned back on by itself.

### Unraid

1. In the Unraid terminal, create the data folder. The container runs as uid 1000, so it needs to own it:

   ```bash
   mkdir -p /mnt/cache/appdata/waterline/data && chown 1000:1000 /mnt/cache/appdata/waterline/data
   ```

   Use your pool's path (`/mnt/cache/...`) rather than `/mnt/user/...`: SQLite's WAL mode doesn't get along with Unraid's FUSE share layer.

2. **Docker › Add Container**:
   - Repository: `ghcr.io/fiala06/waterline:latest`
   - Port: container `3000` → any free host port
   - Path: container `/data` → `/mnt/cache/appdata/waterline/data`
   - Variable: `ORIGIN`. Behind a reverse proxy, also `ADDRESS_HEADER=X-Forwarded-For` and `XFF_DEPTH=1`. Everything else is set in the app on first start.
   - WebUI (under *Show more settings*): your `ORIGIN` URL. On plain HTTP, `http://[IP]:[PORT:3000]/` follows IP and port changes, but `ORIGIN` must still match the address you open.

3. With HTTPS, point your reverse proxy (Nginx Proxy Manager, SWAG, Cloudflare Tunnel…) at `http://<unraid-ip>:<host port>`. Either way, open the `ORIGIN` URL and always use that one: any other address loads, but saving fails the cross-site check.

**Updates:** each release publishes a new `:latest` image, and Unraid's Docker tab shows *update ready* for the container. Applying it keeps everything in `/data`; database migrations run on start. When a new version is released, admins also see *↑ Update to 1.9* under their name in the app's menu and in the alerts; after updating, everyone gets the highlights of what's new since they last looked once on the dashboard, and the full list is in **Settings › What's new**.

To run two versions side by side (say `:latest` and a pinned `:1.5`), create two containers with different names, host ports, data folders and `ORIGIN` values. Never point two containers at the same data folder.

### Troubleshooting

**Settings › Server settings › Logs** shows what went wrong: emails that didn't send, imports that couldn't be read, sign-in problems, and pages that failed, each with the reference its error page showed. Choose *What the server does too* to also see sign-ins, emails sent, imports and changes to settings, or *Everything, for 24 hours* while you track something down. **Download** gives a text file to share when asking for help, with email addresses shortened. Entries are kept for 30 days, and the container's log (`docker compose logs waterline`) has the same lines.

### AI assistants (MCP)

Each person can let an AI assistant, like Claude or ChatGPT, read their tanks, and picks which ones. It's off until they connect one, and each connection can be disconnected in **Settings › AI assistant** at any time. Assistants can read readings, History, livestock, plants, trends and photos, and can't change anything. Waterline stores no AI keys and calls no AI service: the assistant asks.

- **By signing in (OAuth):** in claude.ai, ChatGPT or another app with custom connectors, add a connector with the address `<ORIGIN>/mcp`. The app registers itself, sends you to Waterline to sign in and pick the tanks, and renews its access on its own (access tokens last an hour, refresh tokens 60 days of use). Waterline follows the MCP authorization spec: `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, dynamic client registration at `/oauth/register`, and PKCE (S256) always.
- **Claude Code** signs in the same way: `claude mcp add --transport http waterline <ORIGIN>/mcp`, then `/mcp` › Authenticate in Claude Code. Settings › AI assistant has the steps for claude.ai (also Claude Desktop and mobile), ChatGPT, Claude Code and other apps, with the address filled in.
- **With a token:** for scripts and apps that can't sign in, make an access token in Settings › AI assistant and send it as `Authorization: Bearer <token>`.
- **JSON API:** the same data as JSON: `GET <ORIGIN>/api/v1/tanks`, then `/api/v1/tanks/<id>/summary` (Markdown), `readings`, `history`, `livestock`, `trends`, `photos`, and `/api/v1/photos/<id>?size=small|large`.
- **Tables for dashboards and spreadsheets:** flat rows across every tank the token reads, in your units and time zone: `GET <ORIGIN>/api/v1/overview` (one row per tank: last test, days since the last water change, readings OK, near and out of range, tasks overdue and due this week, livestock and plants), `/api/v1/reading-rows` (one row per reading, with its target and status), `/api/v1/water-changes`, `/api/v1/tasks` and `/api/v1/spending`, or the same under `/api/v1/tanks/<id>/` for one tank. Add `?tank_id=<id>` for one tank, `?days=` to reach further back, `?parameter=no3` on reading rows (which give at most `?limit=` rows, 1000 if left out, newest first, with `total` and `?offset=` for the rest), and `?format=csv` for a CSV to open in Excel, Google Sheets or Power BI. Over MCP they're `get_overview`, `get_reading_rows`, `get_water_changes`, `get_tasks` and `get_spending`, ready for a dashboard in claude.ai.
- **Sensors and controllers:** a sensor token from **Settings › Sensors** may only add readings: `POST <ORIGIN>/api/v1/tanks/<id>/readings` with `{ "parameter": "temp", "value": 25.4, "unit": "°C", "at": "…" }` (or `{ "readings": [...] }`), for temperature probes, ESPHome, Node-RED, Home Assistant or a controller. Sensor readings are kept apart from water tests, one a minute per parameter, for a year: a thin line on Charts, on a parameter's chart and the all-parameters one (hover or tap it to read a sample, its time and status) and a Live value on the tank (Last once the sensor has gone quiet for half an hour, or three times its usual gap), never an alert by themselves, unless **Parameters & targets** makes the sensor the parameter's reading: then the newest of its latest reading and the latest test is the reading everywhere, and an alert goes once it has read out of range for 15 minutes (once for the whole stretch, which ends when it has read in range for 15 minutes, and at most once every 6 hours per parameter). A device with its own web page, like an Apollo probe or anything else running ESPHome with its web server on, or a Shelly (Gen2 or later) with a temperature sensor on it, needs no token: **Settings › Sensors › Read a device** takes its address, lists its sensors, and the server asks it for them every 5 minutes (and once on the spot), with no Home Assistant in between. Both of ESPHome's ways of naming a sensor are read: by object id (`/sensor/temperature_probe`, firmware up to 2026.8) and by name (`/sensor/Temperature%20Probe`, or `/sensor/<sub-device>/<name>`, since), and a device added on older firmware keeps being read after it's updated. The server has to reach the device's address, so the two share a network; `DEVICE_POLLING=off` turns it off. A device reads up to 32 sensors, the server doesn't follow a device (or an ntfy topic) that redirects it elsewhere, and only admins are told exactly why a device couldn't be read.
- The assistant has to reach your server, so one running in the cloud (claude.ai, ChatGPT) needs Waterline on a public HTTPS address.

### Security notes

- A new server can only be set up with the setup code from its log, and sign-in is closed by default: only the admin, the people or domains the admin lists, or everyone with a Google account if the admin chooses that.
- The local admin login and the setup code allow 5 failed tries per address every 15 minutes.
- With `AUTH_OIDC_*` set, sign-in uses PKCE, state and nonce, and refuses an address the provider doesn't say is verified (unless `AUTH_OIDC_TRUST_EMAIL=true`).
- The Google client secret, email passwords, ntfy access tokens and the Web Push key are stored encrypted, never sent back to the browser.
- Species care ranges come from [FishBase](https://www.fishbase.org) (CC BY-NC 4.0, non-commercial use): each server downloads the snapshot rfishbase publishes on Source Cooperative, keeps what matches the species list in `/data/species-care.json`, and shows it with FishBase's credit. Nothing of it is in this repository. Turn it off in Server settings, or with `SPECIES_CARE=off`.
- Species photos are looked up by the server on Wikipedia and Wikimedia Commons (only freely licensed ones), kept in `/data/stock` and shown with their credit; the browser never contacts Wikimedia. Turn them off in Server settings, or with `STOCK_PHOTOS=off`.
- A scanned barcode is looked up by the server, never the browser, on [Open Products Facts](https://world.openproductsfacts.org) (open data) and then [UPCitemdb](https://www.upcitemdb.com)'s free lookup (100 a day for the server's address), once per barcode, and the answer is kept in the database. Only the barcode's number is sent. The barcode reader itself is WebAssembly served from this server. Turn the lookup off in Server settings, or with `BARCODE_LOOKUP=off`.
- Push notifications go only to the browsers' own push services (Google, Mozilla, Apple, Microsoft), encrypted for each device, and to the ntfy topic each person chose.
- The profile photo in the account menu is copied from Google at each Google sign-in into `/data/avatars` and shown only to its owner, so browsers never load it from Google. A photo someone uploads in Settings › Profile is kept there too, resized to 192px without its metadata (location included), and Google sign-ins don't replace it.
- `AUTH_DEV_LOGIN=true` is for tests only. The server refuses to start with it when `NODE_ENV=production` (as in the Docker image).
- Every response sends `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: same-origin`, plus HSTS when `ORIGIN` is https. Only this site may post forms to it.
- A tasks calendar link (Settings › Calendar) works for anyone who has it, like a share link: it shows task names, tanks and due dates only, and making a new one or turning it off ends the old one.
- Signing out clears the app's cached pages and photos on that device (browsers that support `Clear-Site-Data`).
- AI assistant access reads only the tanks it was given, never writes, and is refused once disconnected. Tokens and sign-in codes are stored hashed. `/mcp` and `/api/v1` accept only a token, never the session cookie, and refuse requests from other sites' pages. An app connecting by signing in is sent back only to an address it registered (https, or http on the same computer), must use PKCE, and each sign-in code works once, for 10 minutes; registration allows 20 apps an hour per address.

## Tests

```bash
npm run check      # types + Svelte
npm test           # unit tests: units, status, trends, time zones, imports, money, email, MCP and more
npm run test:e2e   # Playwright on Chromium, at a phone and a desktop size: the core flow and each feature
npm run test:e2e:browsers  # the essentials on an iPhone and desktop Safari (WebKit) and Firefox
npm run test:perf  # performance budgets for the main pages (seeds the demo account)
node scripts/bundle-size.mjs  # after a build: the gzipped JavaScript against its budget
```

The first time, install the Playwright browser with `npx playwright install chromium` (and `webkit firefox` for the other engines) (or point the tests at a Chromium already on the machine with `PW_CHROMIUM=/path/to/chrome`). The core flow (`e2e/core-flow.test.ts`) is sign in → setup → create tank → log test → dashboard → complete task. `SCREENSHOTS=1 npx playwright test e2e/readme-screenshots.test.ts --project=desktop` retakes the screenshots at the top of this README from the demo account, in both themes. `AUDIT=1 npx playwright test e2e/audit.test.ts --project=desktop` also checks every screen, at phone and desktop sizes in both themes, for accessibility problems, small tap targets and overflow, and writes what it finds to `test-results/audit.json`.

**Accessibility.** `e2e/a11y.test.ts` runs axe (WCAG 2.2 AA) on every push, over the screens people use most: sign-in and setup, the dashboard, logging a test or a note, History, Charts, tank settings and sharing, Photos, Tasks, Alerts, Settings and Server settings, and the public tank page, with Quick add and the keyboard shortcuts open, on a phone and a desktop, in light and dark. A serious or critical finding fails the build, naming the screen, the rule and the element. `A11Y_SURVEY=1 npx playwright test e2e/a11y.test.ts` lists every finding instead. An exception goes in the test's `EXCEPT` list, for one rule on one element, with the reason.

axe can't judge everything, so before a release with new screens, also check by hand:
- **Keyboard only:** every control is reached with Tab in reading order, with a visible focus outline; Esc closes dialogs and returns focus to what opened them; nothing traps focus.
- **Screen reader** (VoiceOver on iPhone or Mac, TalkBack on Android): headings and landmarks make sense out of context; every button and field says what it is; statuses read as words (`✓ OK`, `✕ High`), not colours; the toast after saving is announced.
- **Phone:** tap targets at least 44 px; nothing scrolls sideways at 320 px wide or with the text size turned up to 200%; the numeric keypad opens for readings.
- **Motion and colour:** with *Reduce motion* on, nothing slides or animates needlessly; the status of a reading is clear in grayscale.

**Performance.** `e2e/perf.test.ts` loads the pages people use most (sign-in, the dashboard, Charts, History, Photos and the public tank page) with the demo account's months of data, three times each in a fresh Chrome, and takes the middle run: largest contentful paint, layout shift, time to the server's first byte, and the JavaScript and whole page downloaded. It also times a tap on Quick add until its dialog is painted. `scripts/bundle-size.mjs` adds up the app's JavaScript, gzipped, and its largest file. The budgets are in [`e2e/perf-budgets.json`](e2e/perf-budgets.json): over `warn` is flagged ▲ in the report, over `fail` fails the build. CI runs both for every release and every Monday (not on an ordinary push) and writes the table into the run's summary (and `test-results/perf.json`). When a page grows on purpose, raise its budget in the same commit and say why.

## Releases

Each release is a section of [`CHANGELOG.md`](CHANGELOG.md), written for the people who use the app: the app shows it under **Settings › What's new** (the newest three releases open, older ones folded by version), and the first names once on the dashboard after an update. To release, bump `version` in `package.json` and add a `## <version> · <date>` section with a few lines, each starting with its name in bold and linking the page it's on (see the top of the changelog); a unit test fails if the two don't match. The *update available* note admins see comes from the changelog on `main`.

There's one branch, `main`. Every push (and pull request) runs the type check, the unit tests and the end-to-end tests in Chromium; changes wait under `## Unreleased` in the changelog. The rest (the smoke tests in Safari and Firefox, the performance budgets, and the Docker image with its scan) runs for a release, every Monday, and when started by hand from Actions › CI › Run workflow. When `main` reaches a version that hasn't been released yet, the workflow ([`ci.yml`](.github/workflows/ci.yml)) publishes that build as `:latest`, `:<version>` and `:<major>.<minor>`, tags it `v<version>`, and makes a [GitHub release](https://github.com/Fiala06/waterline/releases) with the version's changelog section as its notes and the image's SBOM. Before that, the image is scanned for known vulnerabilities, and CodeQL, dependency review and a production `npm audit` run for the release, for any change of dependencies, and weekly: see [`SECURITY.md`](SECURITY.md) for what blocks a release and how to record an exception. Ideas and planned work are [issues](https://github.com/Fiala06/waterline/issues), grouped into a milestone for the next release; a commit that finishes one says `Closes #N`, and the issue closes when it reaches `main`.

## Stack

SvelteKit 2 (Svelte 5, adapter-node) · TypeScript · Drizzle ORM + better-sqlite3 · Auth.js · Nodemailer and the Mailgun HTTP API · web-push (Web Push) and ntfy · sharp (photos) · satori + resvg (share images) · a hand-written service worker (offline) · Vitest + Playwright. Values are stored metric (L, °C, cm, dGH) and converted for display in `src/lib/units.ts`; parameter status rules are in `src/lib/status.ts`. Database migrations are in `drizzle/` (`npm run db:generate` after changing `src/lib/server/db/schema.ts`) and run on start.

## Documentation

| File | What's in it |
|---|---|
| [`CHANGELOG.md`](CHANGELOG.md) | What's new in each release, as the app shows it |
| [`CLAUDE.md`](CLAUDE.md) | Ground rules and conventions for working on the code |
| [`design_handoff_waterline_redesign/`](design_handoff_waterline_redesign/README.md) | The current design: tokens, the desktop workspace and phone layouts, each screen, and the HTML prototypes |
| [`design_handoff_waterline/`](design_handoff_waterline/README.md) | The original design: screens' behavior and the HTML design files |
| [`DATA_MODEL.md`](design_handoff_waterline/DATA_MODEL.md) | The database tables |
| [`BUILD_PLAN.md`](design_handoff_waterline/BUILD_PLAN.md) | The order the first version was built in |
| [`design-brief.md`](design-brief.md) | The original brief the design answered |
| [`SECURITY.md`](SECURITY.md) | Reporting a vulnerability, and the security checks in CI |
| [`SPECIES_SOURCES.md`](src/lib/server/data/SPECIES_SOURCES.md) | Where the bundled species list comes from, and its license |

## License

The code is under the [MIT License](LICENSE). The IBM Plex Mono font in `static/fonts/` is under the SIL Open Font License ([`IBMPlexMono-OFL.txt`](static/fonts/IBMPlexMono-OFL.txt)). The bundled species list (`src/lib/server/data/species.json`) is shared under CC BY-SA 4.0, because of its Wikipedia sources; see [`SPECIES_SOURCES.md`](src/lib/server/data/SPECIES_SOURCES.md).
