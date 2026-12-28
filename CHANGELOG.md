# Changelog

What's new in Waterline, newest first. The app shows this list under Settings › What's new, and the first lines of a release once on the dashboard after an update, so write for the people who use it.

How to write a line:
- Start with the feature's name in bold, then say in a sentence or two what it does for the keeper and where to find it.
- Link the place it lives: `[Settings › Calendar](/settings#calendar)`, `[Charts](/charts)`. A tank's page is `/tanks/current/…` (such as `/tanks/current/spending`), which opens it for the tank you're on. The line's first link is also where its name leads from the dashboard's What's new. Links to other sites are `https://…`; any other kind is shown as plain text. GitHub's release notes show the words without the in-app links.
- Plain words, no internals: what someone sees and can do, not how it's built.

A release heading is `## <version> · <date>`, with the version in `package.json` (a test checks the newest release matches it). Anything under another heading, like `## Unreleased`, isn't shown.

## Unreleased

- **Sign in with your own provider.** A server can offer sign-in with Pocket ID, Authentik, Keycloak or another OpenID Connect provider, beside Google or instead of it, and can turn Google sign-in and the local admin login off. The server's owner sets it up with environment variables (the README has the steps), and it shows under [Settings › Server settings › Sign-in](/settings/server#sign-in).

## 1.26.0 · 2026-12-08

- **Undo a deleted entry.** Deleting a water test or any other log entry now shows Undo on the toast, which brings it back with its readings and photos; it can be undone for ten minutes: [History](/history).
- **Log a favorite in one tap.** A Quick log favorite with everything it needs (a water change's amount, a dose's product and amount, a feeding's food, maintenance's tasks) has Log now in Quick add: it's saved at once, marks a due reminder done as the form would, and Undo on the toast takes it back. Open Log to find it: [Settings › Quick log favorites](/settings/favorites).
- **Log again, or pin an entry.** A water change, dose, feeding or maintenance entry's page has Log again, which opens its form filled in the same way, and Pin as favorite, which adds it to your Quick log favorites without typing it again: [History](/history).
- **Several products in one dose.** Log a dose now has + Add another product, a row each with its amount and unit, so macros, micros and carbon dosed together take one trip through the form; each is saved as its own entry, so History, Charts and dosing reminders work as before: [Log a dose](/entries/event/new?category=dosing).
- **Added by mistake.** Livestock or equipment added by mistake can now be taken out altogether, with its History entries, instead of being logged as a loss, rehomed or removed: on an animal's page under Remove from tank, and in an item's Remove dialog: [Livestock](/tanks/current/livestock).
- **One parameter's tests, and what was out of range.** History has a Parameter menu that shows only the tests that read it, and ✕ Out of range to see only the tests with a reading off target; an entry's page has ‹ Newer and Older › to step through the log, and Charts links a parameter's tests and its out-of-range ones in History: [History](/history).
- **Close markers grouped on Charts.** Doses, water changes and other events too close together to tap apart are one marker with how many there are, "3 doses", which lists each with a link to its entry: [Charts](/charts).
- **Gallons or litres, °F or °C, on their own.** Temperature is now chosen apart from volume in [Settings › Units & region](/settings#units), so litres with °F or gallons with °C both work; a new tank's form has gal or L beside its volume, and a new account starts in the units your device's language suggests. A calendar's month and year are menus too, so a date years back is two picks instead of tapping ‹ month by month.
- **Snooze and the task form, simpler.** Snooze now holds only the new dates, Skip this one and Pause until; Done yesterday, Done on a day and Count the logged water change or test moved to the ▾ beside Mark done. A task's form shows its name, how often and when it's next due, with Late is fine for, Push it, Not on water-change day, Ends and For a while under More options, open when one of them is set: [Tasks](/tasks).
- **Tank setup is settings, and routines, plans and pausing are under Tasks.** Tank setup lists Details, Parameters & targets, Source water, Public page, Sharing, Notes and Suggested steps; Notes no longer repeats the Equipment, Livestock and Plants tabs, and Remind me is on it. Maintenance routines, treatment plans and Pause tasks are tabs of [Tasks](/tasks), and in ⌘K.
- **One name for each thing.** The tank summary is Share summary everywhere, a tank's first tab is Overview, a task's button is Mark done, the tank switcher shows ✕ readings out of range and ▲ tasks overdue apart as the sidebar does, and the keyboard shortcuts list + for Quick add.
- **Fewer repeated links.** A tank's More menu keeps only Wish list and Export this tank, the rest being a tab, Tank setup or the sidebar away; Wish list left the Livestock, Plants and Equipment toolbars; and Timeline is now Photo timeline, on [Photos](/photos).

## 1.25.7 · 2026-12-08

- **One way to add livestock.** Add livestock now takes several species at once: tap Add another row for each, with its own kind and count, and they share the date, status and source. Add several is gone; its old address opens Add livestock: [Livestock](/tanks/current/livestock).
- **What you paid goes in Spending.** Adding livestock or equipment has an optional Paid amount, logged as an expense on the day they were added (for equipment, linked to the item so its page shows what it cost), so the price no longer has to go in Source: [Spending](/tanks/current/spending).
- **Edits aren't lost to a stray tap.** After changing an entry, a task, equipment, livestock, targets or a tank's details, tapping Cancel, ✕, Back or another page now asks "Leave without saving?" first, and closing the tab asks too. New log entries keep their draft as before: [Tasks](/tasks).

## 1.25.6 · 2026-12-08

- **Charts are wider on phones.** The plot now runs to the edge of the screen instead of leaving a column for the High, Target and Low labels, which the key under the chart already explains: [Charts](/charts).
- **Settings is sorted by what things are.** Units is now Units & region (it holds currency and time zone too), Appearance comes before the long Notifications list, favorites and test kits are under Logging, Delete account and Server settings are under Account, and send time, one push per tank and quiet hours fold under Advanced: [Settings](/settings).
- **What needs doing comes first on phones.** On a new or cycling tank, Needs attention and Due are now at the top of the Overview, with the Cycling charts and Getting started under them instead of above: [Overview](/).

## 1.25.5 · 2026-12-08

- **Log forms keep the same row of types.** Log water test now offers every kind of entry in the same order as the other log forms, so the row doesn't change under your thumb, and on phones it fades at the edge where there's more to scroll to: [Log a water test](/entries/test/new).
- **A log form no longer lights up History.** On a computer, opening Log from the Overview or Charts used to show History as the active tab, as if the page had changed: [Overview](/).
- **Chart overlays look like switches.** Water change, Dosing and the other event overlays under a chart are chips now, filled when on and outlined when off, instead of struck-out text: [Charts](/charts).
- **"Done early", Pause and Details look tappable.** They're in the accent colour, as the design has them, not the muted grey that read as switched off: [Tasks](/tasks).
- **Tanks fits on a phone screen.** On phones each tank is now a row with a small picture, its name, what needs attention and the last test, so three or four tanks show at once instead of one and a half under tall covers: [Tanks](/tanks).
- **Phone notifications keep up with their library.** The part that sends notifications to your devices is on its current version; nothing changes in how they arrive: [Settings](/settings).

## 1.25.4 · 2026-12-08

- **Tasks opens as a list.** On a computer the edit pane no longer opens by itself for the first task: it appears when you pick a task and closes with Close ✕. On phones the first task no longer has a grey background the others didn't: [Tasks](/tasks).
- **A save on its way says "Saving…".** While an entry or any other form is being sent, its button now reads "Saving…" at full strength instead of only fading, so on slow Wi-Fi beside the tank it's clear the app is working: [Log a water test](/entries/test/new).
- **The tab arrows on phones no longer print over the tabs.** The ‹ and › at the ends of a tank's tab strip have a solid background, so a label ends cleanly at the arrow instead of showing through it: [Overview](/).
## 1.25.3 · 2026-12-08

- **Log forms go back to where you opened them.** Open Log from History, Charts or any other page and Save or Cancel now returns you there instead of to the Overview. The "✓ Saved" message also offers Log another, which opens Quick add again for the next entry: [History](/history).
- **Charts: the year on long ranges, and easier taps.** On 1 year and All the dates along the bottom now say the year ("Oct 2025"). On phones the range buttons, parameter and compare chips and the "Open this test" links are full-size tap targets, a row under Events in range opens its entry, and a range with too few readings offers Show all time: [Charts](/charts).
- **A water test's row shows its readings.** In History each test now lists what was measured under its title ("pH 7.2 · NO₃ 10 · ▲ KH 3"), so you can follow a value down the list without opening each test. Out-of-range readings are bold with their ✕ and only they are red; the note stays on the row too: [History](/history).
- **Four deletes ask first.** Deleting a routine (with all its steps), a source-water test, an entry in a product's stock log, or discarding an entry that couldn't sync now asks before anything is removed, as the other deletes do: [Routines](/tanks/current/routines).
- **A recent product or food fills its amount.** On Log a dose and Log a feeding, tapping a recent product or food now fills in the amount from the last time too, not only the unit. Change it if today's is different: [Log a dose](/entries/event/new?category=dosing).
- **Log service picks the item for you.** "Log service" on a piece of equipment opens the maintenance form with that item already chosen, so the entry is linked to it and its service reminder moves on: [Equipment](/tanks/current/equipment).
- **Tasks keeps to the tank you're on.** Picking a tank in the sidebar or the switcher now filters Tasks and Alerts to it, and "Start a treatment plan" and "Pause tasks" name the tank they're for instead of quietly using the first one: [Tasks](/tasks).
- **More names its tank.** On phones, More's heading is the tank's name rather than "This tank", and tapping it switches tanks. A tank's card on Tanks opens its Overview, like every other link to a tank: [Tanks](/tanks).
- **Quick add's "When" carries to Health, Plant health and Algae.** Pick another day or time in Quick add and those three forms now open on it, as the others already did: [Dashboard](/).
- **An overdue task is listed once on the dashboard.** It's a row under Needs attention, and Due no longer repeats it: Due says how many are up there and lists the rest. Mark all done still finishes them all: [Dashboard](/).
- **Offline, nothing ends on an error page.** Mark done, Snooze, a count change or any other save with no signal now says "You're offline. Not saved." and leaves the page as it was, so you can try again. New log entries are still kept on the device and synced later: [Tasks](/tasks).
- **An entry that couldn't sync says why.** When the server turns down an entry saved offline, the list shows its reason ("Logs can't be in the future.") instead of a general message, and Open to fix puts the entry back in its form with what you typed: [Dashboard](/).
- **A mistyped number is refused, not saved as empty.** A target or a tank's volume typed as "6..5" used to be cleared while the page said it was saved. It now stays as typed with "Enter a number." on its field, and so does a number that could be read two ways, like "1,000". A decimal comma ("6,8") still works: [Parameters & targets](/tanks/current/targets).

## 1.25.2 · 2026-11-29

- **Calibrating at the same rate isn't logged.** Saving a calibration that gives the rate the pump already has no longer adds a "Calibrated" line to History: the page says "Still 2.2 mL/min · nothing changed" and only the calibration date moves on: [Equipment](/tanks/current/equipment).

## 1.25.1 · 2026-11-29

- **Recalculating past doses is harder to miss.** The page now says the Recalculate button comes with the preview, the preview says plainly that nothing has changed yet, and the button sits above the list of entries instead of below it: [Equipment](/tanks/current/equipment).

## 1.25.0 · 2026-11-29

- **Calibrate a doser's pump.** Run the pump for a set time, measure what came out, and Waterline works out its rate (60 s and 2.2 mL is 2.2 mL/min). From then a dose's amount and its run time can't drift apart: change the amount and the run time follows, or change the run time and the amount follows, rounded to whole seconds and showing what that run really delivers. Each dose is logged as its run time at the pump's rate, and so are partial or manual runs a smart plug reports. A doser you haven't calibrated works as before, with a prompt on its card. Open a doser and choose Calibrate the pump: [Equipment](/tanks/current/equipment).
- **Recalculate past doses.** Doses already in History keep the amount they were logged with. If those were wrong, the doser's Calibrate page can restate them at the pump's rate from each one's run time: pick the days, preview every entry with its old and new amount, then confirm. Each entry keeps its old amount beside the new one, and entries with no known run time are left alone: [Equipment](/tanks/current/equipment).
- **The rate where a dose is read.** The tank summary says each doser's rate and when it was calibrated, or that it isn't; the AI assistant's History gives a doser's dose with its run time and rate; and backups carry both: [Share summary](/tanks/current/summary).

## 1.24.6 · 2026-11-29

- **Sensors on the all-parameters chart.** A probe's readings, such as a Shelly temperature probe, now show on the chart of every parameter too, as a thin line in that parameter's colour. Hover or tap near it to read the sensor at that time: [Charts › All parameters](/charts?p=all).

## 1.24.5 · 2026-11-29

- **Read a sensor's line on a chart.** Hover, tap or drag along a probe's grey line, such as a Shelly temperature probe, and the chart reads it out: the temperature, when it was taken and whether it's in range. A hand-logged test near the pointer is still read first: [Charts](/charts).

## 1.24.4 · 2026-11-29

- **A Shelly Pill's temperature probes are found.** Find sensors said a Pill "answered, but reports no sensors" even with a probe plugged in and showing in the Shelly app: the Pill lists its probes in a different place from other Shellys. Waterline looks there too now, so the probe shows up to tick and is read every 5 minutes like any other: [Settings › Sensors › Read a device](/settings/sensors).

## 1.24.3 · 2026-11-29

- **Devices on newer ESPHome are read again.** ESPHome 2026.8 changed how a device names its sensors, by their names instead of short ids, so Find sensors said a device on that firmware "reports no sensors", and a device already added would have stopped answering once its firmware was updated. Both are read now: new and older firmware are found alike, sensors with spaces or accents in their names and those on a sub-device included, and a device you added earlier keeps being read after its update with nothing to set up again: [Settings › Sensors › Read a device](/settings/sensors).

## 1.24.2 · 2026-11-29

- **Read a Shelly's temperature probe.** A Shelly (Gen2 or later) with a temperature sensor on it can now log to a tank by itself, like an ESPHome probe: type its address under Read a device, pick the tank, tick the probe and Waterline reads it every 5 minutes, with no token or script. If the Shelly has a password, give it under "The device asks for a sign-in" and leave the username empty: [Settings › Sensors](/settings/sensors).

## 1.24.1 · 2026-11-26

- **A public page that's easier to read.** A shared tank's page now opens with its cover photo large and recent photos beside it, the latest readings as tiles (anything out of range first, in red), and livestock and plants as cards with their species photos. Charts stay full size only for readings that went near or out of range; the rest are one line each that opens on a tap. The test log, care log and the tank's details show the latest few with "Show all", and on a phone each test is its own block instead of a table that scrolls sideways. With Detail for people helping me on, everything opens and the charts and logs come first: [Public page](/tanks/current/public).

## 1.24.0 · 2026-11-24

- **A sample tank to explore.** Visitors can look around a made-up planted tank before signing in: its readings against targets, water changes on the chart, the care log, reminders and spending, clearly labelled as sample data, with a way to start their own. Server owners turn it on in [Server settings › Public pages](/settings/server#public-pages), and it's linked from the homepage and sign-in.

## 1.23.11 · 2026-11-24

- **Saved means saved, with or without scripts.** Saving a part of Server settings now shows its ✓ message even in a browser with JavaScript off, as every other page already did. Behind the scenes every form reports a problem the same way, so messages appear in the same place across the app: [Server settings](/settings/server).

## 1.23.10 · 2026-11-24

- **Tidier under the hood.** Repeated code across the app is shared now, and the largest screens are split into parts, so fixes land in one place. When some smart plugs are slow to answer, the ones left unread are read first on the next round, and the server does a little less work for each reminder run. Nothing else changes in how the app looks or works: [Settings › What's new](/settings/changelog).

## 1.23.9 · 2026-11-24

- **Know how to join before signing in.** The sign-in page now says whether new keepers can join this server, join by invitation, or have to wait, with a private email link to ask for access when the server owner has added one. Server owners can pause new accounts without locking out anyone who already has one: [Server settings › Who can sign in](/settings/server#who-can-sign-in).

## 1.23.8 · 2026-11-24

- **CO₂ cylinder refills.** A CO₂ system now has Log refill on its card: log each refill of the cylinder (with what it cost, if you like, which goes to Spending), and from the second one Waterline says how long a fill lasts and when the next is likely. Turn on its alert to be told under Alerts when the cylinder is likely running low: [Equipment](/tanks/current/equipment).
- **A lighter app to load.** The list of releases on What's new is now sent with the page instead of being part of the app's code, so the app has less to download. The page opens offline once you've opened it online: [Settings › What's new](/settings/changelog).

## 1.23.7 · 2026-11-24

- **A quicker app as your log grows.** The dashboard, Tanks, Tasks, Charts and the photo viewer each gather what they show at once instead of piece by piece, so they open faster with many tanks, reminders, photos or years of readings: [Dashboard](/).
- **A quicker public page.** Your tank's public page, its download and its share picture do less work for each visitor, so they open faster on a busy server: [Public page](/tanks/current/public).
- **Sensors and dosers stay quick.** Clearing out old sensor samples, a doser's recent doses on Equipment and deleting a PAR reading no longer look through every tank's records: [Equipment](/tanks/current/equipment).
- **No pause while sizes are counted.** Server settings and Import & export count the size of your data and backups without holding up the app for everyone else, which matters most on a NAS with many photos: [Import & export](/settings/export).
- **Restoring big backups.** Restoring a backup with many photos saves each photo as it goes instead of holding them all in memory; a restore that fails still adds nothing: [Import & export](/settings/export).

## 1.23.6 · 2026-11-24

- **Buttons named as they read.** For people who use speech input, the account button, the parts of Server settings and the public page's Download data button are named by what they show, so saying what's on screen selects them: [Server settings](/settings/server).
- **Updates under the hood.** The parts Waterline is built with are on their latest releases, among them the database driver, the email sender and what draws the share image; nothing changes in how the app looks or works: [Settings › What's new](/settings/changelog).

## 1.23.5 · 2026-11-24

- **Opening a plant works again.** Choosing a plant on the Plants tab opens its sheet again, instead of stopping the page with an error: [Plants](/tanks/current/plants).
- **Lists with repeated names.** Two identical lights on Equipment, two doses at the same time, two tests in the same minute on a compared chart, or two rows of the same fish no longer stop the page with an error, and Worth checking says a repeated line once: [Equipment](/tanks/current/equipment).
- **Check again, on a shared tank.** Someone who can log on a tank shared with them can save an Observation with its "Remind me to check again" reminder, instead of getting an error after it was saved: [History](/history).
- **Entries save whatever happened to their reminder.** A water test or entry whose reminder was deleted in the meantime, say while it waited offline, still saves with its photos and alerts: [History](/history).
- **Maintenance and its reminder.** Logging maintenance on an item marks its service reminder done once, tied to the entry, and the next date counts from your own day rather than UTC's: [Tasks](/tasks).
- **Keyboard shortcuts.** Ctrl+Enter (⌘↵) saves the form you're in or the page's log form, never the first button on the dashboard or a page behind an open sheet. Someone who can only view a shared tank isn't offered log keys or the palette's log actions: [Dashboard](/).
- **Cycling from Tank setup.** Ticking or unticking "This tank is still cycling" in Tank setup now notes the cycle's start or end in History, so a restarted cycle only counts its own tests: [Tank setup](/tanks/current/settings).
- **Safer admin sign-in.** The limit on wrong admin passwords can't be got round by sending many at once, and a failed sign-in no longer writes the typed username to the server log: [Server settings](/settings/server).
- **Fresh share images.** The picture shown when your public page is shared now updates when readings are edited, targets, units or the start date change, and as "tested today" gets older: [Public page](/tanks/current/public).
- **Offline pages after signing out.** Pages kept for offline use are cleared when your session ends, even when the app opens on the homepage instead of sign-in, and with Wi-Fi up but no way through, a kept page shows after a few seconds instead of a long wait: [Settings › Data](/settings#data).
- **Email doesn't hold things up.** A mail server that stalls mid-send now gives up after 30 seconds, so reminders, dose logging and device readings carry on: [Server settings](/settings/server).
- **Spending on your own tanks.** An expense's tank picker lists only your own tanks, not ones shared with you, which can't take one: [Spending](/tanks/current/spending).
- **Removed stays removed.** Removing someone from a shared tank a second time can no longer bring back the Undo, so a person removed long ago can't be let back in without accepting a new invitation: [Sharing](/tanks/current/sharing).
- **Sensor alerts only to people who can sign in.** Someone removed from the server or no longer allowed to sign in stops getting a sensor's out-of-range alerts, as they already did for water tests and reminders: [Alerts](/settings#notifications).
- **Invitation and sign-in pages aren't kept offline.** The homepage, About this server, invitation and share links, first start and an app's sign-in page are no longer saved on your device for offline use, so an old copy is never shown: [Settings › Data](/settings#data).
- **Water-test spreadsheets open cleanly in Excel.** The water-tests CSV from Export and from a public page now opens in Excel with "°F", "CO₂" and other symbols as they should look: [Export](/settings/export).
- **A lighter record of sent emails.** The server now forgets which reminders and alerts it sent after 90 days, so that record stops growing and reminders stay quick to work out; a task that's still overdue isn't alerted again: [Server settings](/settings/server).
- **Clearer when you've been signed out.** If your session ends while a page is open, species searches and photos stop quietly instead of loading the sign-in page in their place, and the sign-in page is never kept on your device as a photo: [Sign in](/signin).
- **Public pages keep to your switches.** A public page no longer names your other tanks when fish move between them (it says "another tank"), shows the tank's size and water volume only with Equipment on, and with Readings off its charts don't show the latest status and search engines aren't told when you last tested: [Public page](/tanks/current/public).
- **Who changed livestock, plants and equipment.** On a shared tank, History now says who added or removed livestock, plants and equipment, trimmed plants or changed counts, as it already did for tests and other entries: [History](/history).
- **Out-of-range alerts try again.** If the email or push for an out-of-range water test can't be sent when you save it, it's tried again later, as reminders are, instead of being lost: [Alerts](/settings#notifications).
- **A limit on invitation emails.** One person can email up to 20 share invitations an hour, so the server's email can't be used to send many; past that, the tank is still shared and the invite link is there to copy and send yourself: [Sharing](/tanks/current/sharing).

## 1.23.4 · 2026-11-21

- **About this server.** A page anyone can open, linked from sign-in, the homepage and Settings: who runs this server, what it keeps, which outside services it uses as it's set up now, how to download or delete your data, and how to get help. Admins add who runs it, a private contact and their terms in Server settings › About this server: [About this server](/about).

## 1.23.3 · 2026-11-21

- **A homepage for your server.** Admins can turn on a product homepage in Server settings › Public pages: people who follow a link to your server and aren't signed in see what Waterline does, with a screenshot, Sign in, a link to run their own, and a line you write on who can join. It's off unless you turn it on: [Server settings](/settings/server#public-pages).

## 1.23.2 · 2026-11-21

- **Plant care.** A plant's sheet now shows a care profile for about 80 common aquarium plants: light, CO₂, growth, placement, how to propagate it, whether it feeds through its roots, and a temperature range with your tank's latest temperature beside it. It's general guidance to start from, not a rule: [Plants](/tanks/current/plants).

## 1.23.1 · 2026-11-21

- **Shrimp tank.** A new freshwater or planted tank can be a Shrimp tank: temperature, pH, GH, KH and TDS are tracked and kept in view on the water test, and pH, GH, KH and TDS start without targets, since Neocaridina and Caridina want different water. An existing tank can turn it on or off in Parameters & targets without losing any targets, parameters or readings: [Parameters & targets](/tanks/current/targets).
- **Product stock.** A saved product can track what's left in the bottle: say how much there is, and doses you log in mL under its name are taken off, with refills added. The page says whether it's measured or estimated, and can tell you under Alerts when it runs low, if you turn that on: [Products](/settings/products).
- **Clearer Delete buttons.** Delete buttons now say what they delete: Delete expense on an expense, and Delete task or Delete routine on a task, in the Tasks pane too: [Tasks](/tasks).

## 1.23.0 · 2026-11-21

- **Source water.** Tank setup has a Source water page: name the water you use for changes (tap, well, RO or a remineralized mix), log its tests, and see each one beside the tank's latest readings and targets, in the tank's units, with a ▲ where the source is outside the tank's target. Source tests never count as the tank's readings, raise alerts or show on shared pages, and they're in backups: [Tank setup](/tanks/current/source-water).
- **Move livestock to another tank.** An animal's page has Move to another tank: move all or some of a group, or a pet, to another of your tanks, in the tank or in quarantine there. You confirm it first; both tanks' lists and History change together, it's never logged as a loss or a purchase, and a pet keeps its name, notes and history: [Livestock](/tanks/current/livestock).
- **Spending filters and CSV.** A tank's Spending list now filters by words, category and dates all at once, says how many expenses and how much the filters show, and has Download CSV for what's shown. Settings › Import & export downloads every expense on your own tanks, archived ones too, as one CSV: [Spending](/tanks/current/spending).
- **Search History.** History has a search box: find an old filter-media swap, a symptom you wrote down or a fertilizer by name in notes, products, foods, equipment, species and the parameters a test read, with or without accents. It works with the category and the date range, which can now be dates of your own (From and To), and links keep the search: [History](/history).
- **Top off.** Log the water you add for what evaporated as a Top off, with how much and the source water. It has its own place in History (with a Top-offs filter) and never counts as a water change, so it doesn't mark your water-change reminder done or reset when the last change was. A task named like "Top off the tank" becomes a top-off reminder, and logging a top-off marks it done: [Quick add](/entries/event/new?category=top_off).
- **Delete an archived tank.** A test tank, a duplicate or one you've retired for good can now be deleted once it's archived: Delete… beside Restore on Tanks, or on its Settings tab, lists what goes, offers a backup of it first, and asks you to type its name. Archiving on its own still keeps everything: [Tanks](/tanks).
- **Paused reminders say so.** A paused task's page, and the water-change step on Getting started, now say its reminders are paused and until when, instead of promising an email or push that won't go. The same goes for a task with no next date or on an archived tank. Once the pause ends, they show when the next reminder goes again: [Tasks](/tasks).
- **Backups leave out ntfy.** A full backup now keeps your notification choices but not your ntfy topic's address or its access token, as What's in a full backup always said. A backup you built or downloaded before this update still holds them, so keep it private (backups waiting on the page are removed within a day anyway): [Import & export](/settings/export).
- **Uploaded backups don't linger.** A backup you upload to restore is kept for a day at most: after that Restore asks you to choose it again, and the server removes it even if you never come back. It also goes straight away if you delete your account: [Import & export](/settings/export).

## 1.22.7 · 2026-11-21

- **Restore a backup.** A full backup can now come back: Settings › Import & export › Restore a backup shows what's in a backup, from this server or another, and adds the tanks you pick as new, private tanks with everything in them linked as before. Nothing you have now changes. Backups now also hold your wish list, maintenance routines, plans and PAR readings, and the page lists exactly what's in a backup and what's left out: [Import & export](/settings/export).

- **Delete your account.** Settings › Data now has Delete account: it says what goes (your tanks and everything in them, your settings and backups) and what stays (tanks others share with you, and what you logged on them), suggests a backup first, and asks you to type your email address after a recent sign-in. Signing in again later starts a fresh, empty account: [Settings › Data](/settings#data).

## 1.22.6 · 2026-11-21

- **How your reminders reach you.** The water-change reminder on a new tank's Getting started list, and every task's own page, now say when the next reminder goes and how: by email (and to which address), by push to your devices or ntfy, whether this device gets push, or in Waterline only. Each line says why when it's off, with a link to set it up, and the last send is shown as sent, since Waterline can't see whether it arrived: [Tasks](/tasks).
- **Offline entries, told straight.** The banner for entries saved on your device now says "Syncing…" only while they're really on their way. When your phone says it's online but Waterline can't be reached, it says so, keeps trying every 30 seconds, and has Try now; nothing is lost, and each entry is saved once when it gets through: [Dashboard](/).

## 1.22.5 · 2026-11-21

- **Add expense from Log.** Quick add now has an Expense tile beside the other kinds, on your phone's Log button and under More… on a computer, and the search (⌘K) has Add expense: it opens the tank's expense form, on the day you picked, with its receipt photo or PDF. It's offered on tanks you own: [Spending](/tanks/current/spending).
- **Cycling, as measured.** While a tank cycles, the dashboard now says what your tests showed and when, such as "Ammonia and nitrite read 0 on the last 3 tests, Nov 16 to Nov 20", instead of declaring the tank cycled or telling you when to add fish: zero readings alone can't show that. Only this cycle's tests count, so readings from before you marked the tank running don't carry over, and with livestock already in the tank, high ammonia or nitrite stays ✕ High instead of ▲ Cycling: [Dashboard](/).
- **Each expense keeps its currency.** Changing your currency in Settings no longer relabels what you've already spent: past purchases stay in the currency you entered them in, new ones use your new choice, and totals in more than one currency show each one, such as "$12.99 + €5.00", instead of adding them up. Wish list prices and the purchases they become work the same way: [Spending](/tanks/current/spending).
- **Water changes no bigger than the tank.** A water change logged in gallons or litres can no longer be more than the tank's water volume, just as a percentage stops at 100%: the form says so as you type, nothing is saved, and the whole tank reads as 100%. The same goes for water changes in a history spreadsheet and the percentage in a favorite or routine step; with no tank volume set, any amount is still taken: [Log a water change](/entries/event/new?category=water_change).
- **Security updates.** Waterline now runs on the newest Node.js 22 release, which fixes several known vulnerabilities; nothing changes in how the app looks or works: [Settings › What's new](/settings/changelog).

## 1.22.4 · 2026-11-17

- **Security updates.** The parts of Waterline that send its emails and serve its pages were updated with their latest security fixes; nothing changes in how the app looks or works: [Settings › What's new](/settings/changelog).

## 1.22.3 · 2026-11-17

- **Safer spreadsheet downloads.** A note or name that starts with a minus, such as "-2 snails", now opens in Excel or LibreOffice as the words you typed instead of being run as a formula, in your exports and in the data people download from a public page: [Settings › Export](/settings/export).
- **Smart plug problems, said once.** When a Shelly plug can't be used, anyone who isn't the server's admin now sees one message, that Waterline couldn't use a Shelly plug at that address, as with ESPHome devices; admins still see exactly what went wrong: [Equipment](/tanks/current/equipment).
- **Taking back an import needs a say in the tank.** Someone removed from a shared tank, or who can now only view it, can no longer undo the livestock or plants they added to it: [Livestock](/tanks/current/livestock).
- **Leaving a tank sticks.** When someone leaves a tank you share with them, Undo on the Sharing page no longer brings them back, and Undo after Remove works for 10 minutes; to have them back, share the tank again and they say yes: [Sharing](/tanks/current/sharing).
- **Sign out everywhere, everywhere.** It now also holds for sessions that began before Waterline kept when each one started, which could otherwise carry on after it: [Server settings › People](/settings/server/people).
- **Semicolons in your calendar.** A task with a semicolon in its name or note, such as "Water change; 25%", now shows whole in your calendar app instead of being cut short or garbled: [Settings › Calendar](/settings#calendar).
- **Pet names stay private on health entries.** With Pet names and photos off, a health entry on your public page or on a shared photo now names the species, such as "Betta", never the pet: [Public page](/tanks/current/public).

## 1.22.2 · 2026-11-11

- **Log forms, tidied behind the scenes.** The forms for water changes, doses, feedings and the other kinds were reorganised so they're easier to improve; nothing changes in how they look or work: [Log a note](/entries/event/new?category=note).

## 1.22.1 · 2026-11-11

- **The log types are one row.** At the top of a log form, Water change, Dose, Feeding and the other kinds now sit in one row you swipe sideways, as they do on the water test, instead of two or three rows, so the form starts higher; the kind you're logging is scrolled into view: [Log a note](/entries/event/new?category=note).

## 1.22.0 · 2026-11-11

- **One push per tank.** When several of a tank's tasks are due together, your phone gets one notification, such as "Riverbed 40 · 4 tasks due", with Open and Snooze all, instead of one for each. Turn it off under [Settings › Notifications](/settings#notifications) to get them one by one.
- **Push a task at its own time.** A task can be pushed at a time of its own, 30 minutes before the tank's lights come on, or when they go off, rather than at your daily send time: choose **Push it** on the task. Your calendar link shows it at that time too: [Tasks](/tasks).
- **Quiet hours.** Pick hours when nothing is pushed, such as 10 PM to 7 AM. A reminder that falls inside them goes out once when they end: [Settings › Notifications](/settings#notifications).

## 1.21.13 · 2026-11-11

- **Remove a whole school at once.** After a − or + on Livestock, type the new count straight in, or press **Remove all**, then choose Loss, Rehomed or Recount as before, instead of one tap per animal: [Livestock](/tanks/current/livestock).
- **Remove an animal from its own page.** An animal's or group's page has **Remove from tank**, logged as a loss or rehomed; it moves to past livestock, where Restore brings it back: [Livestock](/tanks/current/livestock).
- **Rename a plant.** A plant's sheet has its name to change, for a cultivar or a better guess at what it is, and History notes the rename: [Plants](/tanks/current/plants).
- **Tidier settings and forms.** A few lists lost a grey box the browser drew around them (a product's strength, a sensor's tanks, a shared tank's reminders), the Sensors page now matches AI assistant, its Copy buttons are easier to tap, and Save fades the same way on every form while it's saving: [Settings › Sensors](/settings/sensors).

## 1.21.12 · 2026-11-11

- **Tank setup is shorter on a phone.** The list of setup sections (Parameters & targets, Public page, Sharing, Notes & routines and the rest) now comes first, above the tank's details, so changing a target is one tap away. The page no longer repeats the specs, notes and routines under the form; they're on Notes & routines: [Tank setup](/tanks/current/settings).

## 1.21.11 · 2026-11-11

- **The water change is listed once on Overview.** When a water change is due, it's in Needs attention and no longer in Due as well: [Overview](/).
- **Buttons say when they open a form.** Done on a water change or test reminder now reads **Log water change** or **Log test**, as it opens the log form, on Overview, Tasks and Alerts: [Tasks](/tasks).
- **The tank header leads with the last test.** On a computer, the line above the tank's name starts with when it was last tested, so a narrow window cuts off the tank's details instead: [Overview](/).
- **Tasks are easier to read on a phone.** Snooze and Mark done now sit under the task's name and schedule, which get the row's full width: [Tasks](/tasks).

## 1.21.10 · 2026-11-11

- **Chart readings fit their box on a phone.** Pointing at a reading on a chart shows its status, such as ✕ 0.25 over target, on a line of its own under the date when both don't fit, instead of running past the edge of the box: [Charts](/charts).

## 1.21.9 · 2026-11-10

- **Shared tanks wait for a yes, and you can leave one.** Sharing a tank with someone who already has an account now sends them an invitation to accept, as it does for someone new, instead of adding the tank to their list straight away. A tank someone shared with you has **Leave tank** under its card, which takes it out of your list and stops its reminders: [Tanks](/tanks).
- **You decide whether sharing a tank lets new people in.** When only invited people, or the people you list, can sign in, sharing a tank with someone new no longer lets them onto the server unless you turn on **Sharing a tank invites people too**. Otherwise they need an invitation from an admin first, and the Sharing page says so. A tank an admin shares still invites them: [Server settings › Who can sign in](/settings/server#who-can-sign-in).
- **Tank setup lists the same sections on a phone.** On a phone, the list at the bottom of Tank setup now has every section the desktop shows, Notes & routines included, in the same order: [Tank setup](/tanks/current/settings).
- **Public page saves say so everywhere.** Saving a tank's public page now shows ✓ Public page saved even in a browser with scripts off, as other settings do: [Public page](/tanks/current/public).

## 1.21.8 · 2026-11-10

- **Moving around the app is quicker.** Going from page to page, or between a tank's tabs, no longer gathers every tank's tasks, readings and alerts again each time, which kept a server with many tanks or several people busy. They're refreshed when you change tank, save something, or come back to the app after a while: [Tanks](/tanks).
- **Photos and pages load faster.** A tank's cover on its public page and on the Tanks cards, and the photos side by side when comparing on Timeline, now load a smaller copy instead of the full-size photo, and the page no longer jumps as they arrive. The app's typeface is fetched with the page, so a first visit doesn't flash a different font: [Tanks](/tanks).

## 1.21.7 · 2026-11-10

- **Failed reminders are retried sensibly.** An email or notification that couldn't be sent, to an address that refuses mail say, used to be tried again every 5 minutes for good. It's now tried again after 15 minutes, then 30, an hour and so on, and given up after 6 tries, with one line in the log to say so. An email that didn't go no longer leaves working Mark done and Snooze links behind: [Server settings › Logs](/settings/server/logs).

## 1.21.6 · 2026-11-10

- **Late doses and reminders aren't skipped.** A doser's dose set for the last few minutes before midnight could be missed every day; it's now logged just after midnight, for its own day. A weekly digest the server missed on Monday now comes on Tuesday instead of not at all: [Equipment](/tanks/current/equipment).
- **A refused save keeps what you typed.** If Equipment or a water test can't be saved, the form comes back as you filled it in, with the note, even without scripts. A plant's sheet stays open with its error, and the first field that needs fixing is brought into view: [Plants](/tanks/current/plants).
- **Undo a plant's Remove.** Removing a plant now offers Undo in the message that follows, and History drops the removal: [Plants](/tanks/current/plants).
- **Asked first.** Resetting a tank's targets to the defaults, deleting a PAR reading, a favorite, a product or a test kit, and making a new calendar link or turning it off now ask before they go ahead: [Parameters & targets](/tanks/current/targets).
- **Easier with a screen reader.** The ⌘K palette now says which row is highlighted as you arrow through it, each chart has a table of its readings, and Charts' event lanes are one stop each for Tab, moved along with the arrow keys: [Charts](/charts).
- **Alerts open at once.** Opening an alert no longer waits for it to be marked read first: [Alerts](/alerts).

## 1.21.5 · 2026-11-10

- **⌘↵ saves the form.** ⌘↵ (Ctrl+Enter on Windows and Linux) now saves the form you're in, as the shortcuts sheet always said, including the water test, where Enter moves on to the next reading: [Log water test](/entries/test/new).
- **Mark done counts once.** A quick double tap on Mark done used to mark the task done twice, with two entries in History. The button now waits for the first tap to finish: [Tasks](/tasks).
- **Charts opens on your range.** Charts now opens on the time range you chose last time, as History does: [Charts](/charts).
- **Filters keep your place.** Choosing a filter on History, Tasks or Alerts, or picking the first photo to compare on Timeline, no longer jumps back to the top of the page: [Timeline](/timeline).
- **Tank setup fits a phone.** On a planted tank with a fertilizer routine, Tank setup was wider than a phone's screen. The routine's schedule now goes under its name: [Tank setup](/tanks/current/settings).
- **Favorites and Sharing easier to find.** Favorites is now in the Settings menu beside Products and Test kits, and on a phone Tank setup links to Sharing: [Settings › Favorites](/settings/favorites).

## 1.21.4 · 2026-11-10

- **Calendar titles with a semicolon.** A task or tank named like "Dose; trim" was written into the calendar feed in a way strict calendar apps could cut short or refuse. Semicolons and every kind of line break are now written the way calendars expect: [Settings › Calendar](/settings#calendar).
- **Only your own tanks to pick for an assistant.** An AI assistant reads the tanks you own, but tanks shared with you were offered too, so a token could be made that saw nothing. The pickers now list your own tanks, and say so when none is picked: [Settings › AI assistant](/settings/assistant).
- **An assistant sees an entry's older photos.** Asking an assistant for History left out a photo taken before the days asked for, even when it was attached to an entry inside them. Every entry now comes with all its photos: [Settings › AI assistant](/settings/assistant).
- **Assistant apps get an answer to a bad request.** A malformed request from a connected app got no reply, so the app could wait for good, and unreadable sign-in details from an app were logged as a server error. Both now get a proper refusal: [Settings › AI assistant](/settings/assistant).
- **A failed photo upload leaves nothing behind.** If photos added from the gallery couldn't be stored (a full disk, say), History kept an empty note for each day. Now nothing is added and the page says so, so trying again doesn't repeat the days that had saved: [Photos](/photos).
- **Two tanks with the same name in ⌘K.** With two tanks, favorites or routines sharing a name, the palette could drop a row or highlight the wrong one. The same went for tasks with the same name on a public tank page. Each now has its own row: [Tanks](/tanks).
- **"Not serviced since" shows your date.** A filter serviced in the evening west of UTC was shown as serviced the next day on the setup review. It now uses your time zone: [Review tank setup](/tanks/current/review).

## 1.21.3 · 2026-11-10

- **Reminder links act as you.** Mark done and Snooze in a reminder email or notification now work as the person the reminder was sent to. On a shared tank they stop working once that person is removed or can only view, and History shows who marked a task done: [Tasks](/tasks).
- **Sign-in limits that hold up.** The limit on wrong local admin passwords now counts a whole IPv6 network as one visitor, and wrong passwords arriving from many addresses at once make every try wait a little, up to half a minute, without locking the admin out. Behind a reverse proxy with `ADDRESS_HEADER` unset, the server log now says so: [Server settings › Logs](/settings/server/logs).
- **Connecting an app can't bounce you elsewhere.** If an app's request to connect is wrong, Waterline now shows the problem on its own page instead of sending you on to the app's address: [Settings › AI assistant](/settings/assistant).
- **Exports open safely in spreadsheets.** A note or name that starts with =, +, - or @ could run as a formula when water-tests.csv was opened in Excel or LibreOffice. Such cells are now written so they show as text, and import back as you typed them: [Settings › Export](/settings/export).
- **History in pages.** A long History, with All time chosen, used to load every entry on each visit. It now shows 100 at a time with **Show older** at the bottom, so it opens quickly however long you've kept the tank; the count at the top is still the whole range's: [History](/history).
- **Photos don't fill your phone.** The app used to keep every photo you'd opened at full size on the device, for good. It now keeps only thumbnails for offline use, up to a limit, and clears the full-size ones it had kept. Entries logged offline are also better protected from the browser clearing storage: [Photos](/photos).
- **A cancelled share takes its invitation back.** Sharing a tank with someone not yet on the server invites them to it. Cancelling that share before they accept now withdraws the invitation too, so they can't sign in afterwards: [Sharing](/tanks/current/sharing).
- **Parameter names in any alphabet import correctly.** Custom parameters named in Cyrillic, Chinese or another non-Latin script were matched to the wrong spreadsheet columns on import. Each column is now matched by its own name: [History](/history) › Import.

## 1.21.2 · 2026-11-09

- **Decimal commas import right.** A spreadsheet that writes 0,025 or 1,025 no longer imports as 25 or 1025. A file with semicolons, or with any number like 7,25 in it, is read with the comma as the decimal mark throughout, and a lone value that could be read either way and would land far outside the target is flagged in the preview instead of guessed: [History](/history) › Import.
- **Everyone who should hear about a bad test does.** On a shared tank, a water test with a reading out of range now alerts everyone the tank alerts, not just the person who logged it, and says who logged it. Who that is stays under the tank's [Sharing](/tanks/current/sharing).
- **A sensor at its limit alerts once.** A heater cycling just over and under its target used to send an alert on every cycle. A reading or two back in range no longer counts as the end of it (15 minutes in range does), and a sensor alerts for a parameter at most once every 6 hours: [Settings › Sensors](/settings/sensors).
- **Doser runs aren't logged twice.** A dose from a doser on a smart plug could show twice in History when the plug's own report and Waterline's check of it landed together. It's logged once: [Equipment](/tanks/current/equipment).
- **Scan a barcode opens the camera.** On Chrome, Edge and Android the scanner never asked for the camera and said it wasn't allowed. It asks now, and scans live: [Equipment](/tanks/current/equipment) › Scan barcode.
- **Hovering doesn't switch tanks.** Passing the mouse over another tank in the sidebar could quietly make it the current tank, so Tasks, Quick add or a shortcut key then worked on the wrong one, and hovering a History range could change the range you'd saved. Now only going there changes it: [History](/history).
- **Saved when the server can't be reached.** A log entry saved while the phone had Wi-Fi but no way through to Waterline used to end on an error page. It's now kept on the device and synced later, as when you're offline: [Log a water test](/entries/test/new).
- **Sync keeps trying, and says when it can't.** An entry waiting to sync is no longer given up on because you were signed out meanwhile or the server was restarting: it goes on the next sync. One the server really refused now shows at the top of every page with Retry and Discard, whichever tank you're on: [Dashboard](/).
- **A device that stops answering doesn't hold everything up.** A probe or smart plug that goes quiet used to slow the server's 5-minute round for everyone, and could stall reminders and alerts. Now a device that can't be reached is given up on at once until the next round, several are read at a time, a device reads 32 sensors at most, and a problem in one part of the round no longer stops the rest: [Settings › Sensors](/settings/sensors).
- **Devices and ntfy stay where you pointed them.** Reading a device, and sending to an ntfy topic, no longer follows a redirect to another address, and an answer far too long to be a reading isn't taken in. When a device or ntfy server can't be read, admins still see exactly why; everyone else sees one general message: [Settings › Sensors](/settings/sensors).
- **Backups don't linger.** A backup's file is now removed when its build fails and when the person is removed from the server, and anything left in the exports folder that nobody can download is cleared on start and every few minutes. Share images older than 30 days are cleared too, and drawn again when needed: [Settings › Export](/settings/export).
- **Imports hold to 500 rows.** Importing a list, and Add several, now refuse more than 500 rows in one go, as the file preview already did, and adding to a species already in the tank stops at 10,000: [Livestock](/tanks/current/livestock).
- **A lock-out locks everything.** Taking someone off the list of who may sign in, or revoking their invitation, now also stops their AI assistant tokens and connected apps, their sensor tokens, their calendar link and their reminders, until they're let back in. **Sign out everywhere** under [Server settings › People](/settings/server/people) also ends that person's AI assistant tokens, connected apps and calendar link, so nothing set up on a stolen account keeps working; they make new ones under Settings. Sensors keep reporting.
- **Backups survive a deleted photo.** Deleting a photo while a backup was being packed could stop the whole server. Now that backup fails with a message and the next one builds: [Settings › Export](/settings/export).
- **Local admin sign-in limit.** The pause after 5 wrong passwords could be sidestepped by a differently written address. Every attempt now counts, and each wrong one is noted in [Server settings › Logs](/settings/server/logs).
- **AI assistant requests have a size.** An assistant can send at most 20 requests in one batch and 1 MB at a time, so one connection can't slow Waterline down for everyone: [Settings › AI assistant](/settings/assistant).

## 1.21.1 · 2026-11-05

- **Dosing from a smart plug.** A doser that runs whenever it has power, on a Shelly plug with its schedule in the Shelly app, now has each run logged as a dose: when it ran, for how long, and how much it put in (worked out from the doser's dose setting), in History and on [Charts](/charts) with Dosing. Off between doses isn't counted as paused, Pause switches the plug's schedule off until you resume it, and **Run for…** on any item's card runs its plug for so many seconds or minutes, then the plug switches itself off. Link the plug from the item's page under [Equipment](/tanks/current/equipment).
- **Long equipment details fit.** A long detail on a piece of equipment, such as a light's spectrum copied from the box, now wraps inside its card on the [Equipment](/tanks/current/equipment) tab instead of running over the card beside it.

## 1.21.0 · 2026-11-05

- **Smart plugs.** Equipment that runs from a Shelly plug (Gen2 or later, such as the Plug US Gen4) can be tied to it: open the item from [Equipment](/tanks/current/equipment) and choose Link a smart plug. Waterline checks the plug every 5 minutes, shows whether it's on and what it draws on the item's card, and pauses the item while the plug is off, so it waits in Needs attention until it's back on. Turn off and Turn on on the card and the dashboard switch the plug itself, after asking first, and History notes each change.
- **Pause equipment.** Switching something off for a while, like a doser? Tap Pause on it under [Equipment](/tanks/current/equipment). It stays in Needs attention on the [Overview](/tanks/current) with how long it's been off and a Resume button, so you don't forget to turn it back on, and History notes both. A paused doser logs no doses until it's back on, and a single dose you paused on a doser shows there too, with its own Resume.

## 1.20.0 · 2026-10-20

- **Auto dosing.** Have a dosing pump? Add it under [Equipment](/tanks/current/equipment) as a Doser, with what it puts in on its own: the product, how much, at what time, how long the pump runs and on which days. Waterline logs each dose in History at its time (from the next one after you set it up), marked as the doser's, so the last dose, trends, the Dose → ppm calculator and the tank's summary count it, and a dosing reminder for the same product is marked done by it. The doser's card on the Equipment tab shows each dose with when the next is and marks them on The day, the doser's page lists what it has logged, and any change to its doses is kept in History. Pause a dose while a tank is treated, and it says so.

## 1.19.3 · 2026-10-19

- **Alerts is a page.** The bell now opens [Alerts](/alerts), a page like Tasks, instead of a box floating over whatever you were doing. It lists every reading out of range and overdue task across your tanks, newest first, each with its tank, target and when, a sparkline of the last readings, and what to do about it right there: Log test (or Open chart for a sensor's reading), Snooze ▾ and Mark done. Filter it to one tank or to Unread, mark one or all read (or unread again), and opening an alert marks it read on the way. Admins see the update notice there too. On a computer, `G` then `N` goes to it; on a phone it's the bell at the top and More › Alerts.

## 1.19.2 · 2026-10-18

- **No more suggestions to dose.** Suggested steps in Needs attention on the [Overview](/tanks/current) never tell you to dose a product anymore: nitrate at 0 no longer offers Dose now, and the green spot algae note just says it often comes with low phosphate. The water changes for ammonia or nitrite stay, and you can still switch any step off under [Tank setup › Suggested steps](/tanks/current/suggestions).

## 1.19.1 · 2026-10-18

- **Dose now names the right product.** When nitrate reads 0, the suggested step in Needs attention on the [Overview](/tanks/current) now names only a fertilizer that adds nitrogen (such as Thrive or Easy Green), never a water conditioner like Prime, bacteria, a medicine or a fertilizer without nitrogen. A tank dosed only with those isn't told to dose, and when the app can't tell which of your products adds nitrogen it says to dose a fertilizer with nitrogen instead of naming one. A product saved under Settings › Products with a strength of nitrate counts.

## 1.19.0 · 2026-10-17

- **Every parameter on one chart:** On [Charts](/charts?p=all), pick All (at the top of the parameter list) to see every parameter you test on a single chart. pH, nitrate, temperature and the rest have no scale in common, so each is drawn against its own target: one shared band is the target, with High above it and Low below. Hover or tap for every reading in that test with its value and status, tap a parameter's key to take its line off the chart or put it back, and the latest of each is listed beside it.

## 1.18.0 · 2026-10-16

- **Suggested steps from your readings.** When a water test reads something keepers usually act on, Needs attention on the [Overview](/tanks/current) and the test's own page suggest a step, which happens only when you tap it: ammonia or nitrite in a cycled tank offers water changes every 2 days until it reads 0, nitrate at 0 in a dosed tank offers Dose now with your usual product, and low phosphate with green spot algae logged lately says why. Switch any off for a tank under [Tank setup › Suggested steps](/tanks/current/suggestions), where each says where it comes from.
- **Until a reading clears.** [Pause tasks](/tasks) can now end sooner, when a test reads a parameter in range ("Paused until ammonia reads 0"), and so can water changes every 2 days from a suggested step. The test that clears it picks them back up, and History says why.

## 1.17.2 · 2026-10-16

- **Tasks that follow a water change.** A task's Repeat on [Tasks](/tasks) can now be After a log: the day of, or a day or more after, a water change, a dose (of one product, or any), maintenance or a water test. Logging it, from any form or a task's Done, sets the task's date, so macros the day after the water change move with it when the water change does; until then the task waits under Waiting. Moving or deleting that log moves the task with it. A task that repeats on its own can be kept off water-change day too: due the day one is logged, it moves to the next day.

## 1.17.1 · 2026-10-16

- **Tap a last reading.** On [Log water test](/entries/test/new), tap the last reading beside a parameter (Last 7.2) to fill that one field with it, when only some readings match last time's.
- **Tab and Enter to the next reading.** On [Log water test](/entries/test/new), Tab or Enter after a reading goes straight to the next one, past a kit's Start and Steps; Shift+Enter goes back. Enter no longer saves the test halfway through: after the last reading it moves on to the note.

## 1.17.0 · 2026-10-16

- **Treatment plans.** Start a plan from [Tasks](/tasks) (Start a treatment plan) or when you [log algae](/tanks/current/algae): a blackout, a spot treatment, a liquid carbon or medication course, or a new tank's water changes. Each starter is a place to begin: keep, rename or re-time its steps, and pick the routines it holds back (a blackout pauses ferts and feeding), seeing every date before it starts. Its steps are tasks like any other, the plan shows where it stands ("Day 3 of 19") with Extend and End early, and History notes when it starts and ends.

## 1.16.2 · 2026-10-16

- **A day late is fine.** A task's form on [Tasks](/tasks) now has Late is fine for: up to 3 days. Within them a late task reads ▲ Due yesterday rather than ✕ Overdue, with no overdue alert and no red mark on the tank. A new tank's water change starts with a day.
- **Just this one.** Changing the next date of a task on a fixed calendar or on set days now asks Just this one (only that one moves; the schedule stays) or From now on (the schedule moves). A moved one says where it moved from.

## 1.16.1 · 2026-10-16

- **Several done at once.** On [Tasks](/tasks), Select several puts a box on each task; tick the ones you did and tap Done (or Done yesterday), with one Undo for all of them. On the [dashboard](/), when two or more tasks are due, Mark all done does them in one tap. A water change or test that opens its form, and the setup review, still get their own Done.
- **Treatment courses for algae.** [Log algae](/tanks/current/algae) now has Save and start a treatment course: a task every other day for two weeks (change it as you like), linked to the entry. Any task can be a course with an end, not just doses. A course on [Tasks](/tasks) shows where it stands ("Day 3 of 15"), its page has End early (with Undo), and the algae entry links to its course. When a course from an algae entry is done, Waterline asks how the algae looks now and opens Log algae.

## 1.16.0 · 2026-10-16

- **More often for a while.** Fighting algae or ammonia? Open a task on [Tasks](/tasks) and tick More often until a date, then back to this: say every 3 days until the end of the month, and it goes back to its usual cadence by itself on that day. The row shows "every 3 days until Oct 30 · then every 7 days", and History notes when it starts and when it's back.
- **Pause tasks.** A blackout, a trip, a dose held back until ammonia reads 0: Pause tasks for a while on [Tasks](/tasks) (or Pause until… in a task's Snooze menu) holds the tasks you tick until a day. Paused tasks aren't due and send no reminders; they're listed under Paused with Resume, and on their day they pick up again, moved on by the days they were paused (a course ends that much later). History notes the pause and the resume, and Undo takes a pause back.

## 1.15.3 · 2026-10-16

- **Your products in water changes.** On [Log water change](/entries/event/new?category=water_change), What went in now suggests the products you saved under [Settings › Products](/settings/products) as well as what the tank has used before, so a remineraliser or conditioner you haven't logged on that tank yet is there to pick.

## 1.15.2 · 2026-10-16

- **Done is in History.** Marking a task done on [Tasks](/tasks), the dashboard, or from an email or notification now leaves an entry in [History](/history): a maintenance task as Maintenance (and a filter's or other item's service task marks it serviced), anything else as "Done: …". Undo takes it out again.
- **Done yesterday.** Forgot to tap Done? In a task's Snooze menu on [Tasks](/tasks), Done already? has Done yesterday and Done on a day…, so the next one counts from the day you really did it.
- **Early water changes count.** Log a water change or test a little before its reminder is due (up to half its cadence early, such as a day early on every 3 days) and Also mark the reminder done is ticked for you, with the next one counted from the day you logged. Further ahead, the box is there to tick. If you left it unticked, the reminder's Snooze menu on [Tasks](/tasks) offers Count the water change on that day instead of Skip.
- **How it repeats, and when it was last done.** Each task on [Tasks](/tasks) now says how its schedule counts ("every 3 days after done", or "every 7 days · on schedule" for one that keeps its days) and when you last did it. Open a task to see the last few times it was done or skipped, each opening its entry in History.
- **Do it today, and a clearer Snooze.** A task's Snooze menu on [Tasks](/tasks) now offers Tomorrow, In 2 days, This weekend and Next week, each with its date, and Undo after snoozing. A task that isn't due yet can be brought forward with Do it today (or an earlier date), without changing the schedule after it. On phones, Snooze is on every task, not only overdue ones.
- **Every task due today on the dashboard.** Due on the [dashboard](/) now lists everything due today or overdue, however many, then the next three, with +N more to see the rest on Tasks.
- **A dose you log counts for its routine.** Log a dose by hand and, when it's the product of one of your dosing routines, Also mark the reminder done is there (ticked when it's due), so the routine moves on without dosing or ticking it twice. Each dosing routine on [Tasks](/tasks) and the tank's page also shows the last dose logged, such as "last 2 pumps · Oct 14".

## 1.15.1 · 2026-10-16

- **Due matches Tasks.** In Due on the [dashboard](/), a water change that's due now shows with the tank's other tasks, as it does on the [Tasks](/tasks) page, instead of only as the Water change row in Needs attention.

## 1.15.0 · 2026-10-14

- **Public page, built for getting help.** A tank's [public page](/tanks/current/public) now reads top to bottom the way someone diagnosing a problem needs it: your question first ("What I'm asking about", a new box in the page's settings), then what needs attention with its target and what it was before, then every parameter on one shared timeline with your water changes, doses and changes to the tank (new equipment, plants, losses) marked on it, so a spike the day the light changed stands out. Under that: the full water test log as a table, your setup with the light and CO₂ hours, your routine over the period (water changes, average size and gap, dosing per product), livestock with any losses, and the care log by day.
- **Detail for people helping me.** A new switch on the [public page](/tanks/current/public) settings adds the times of tests and care, the notes on entries, observations, feeding and your maintenance schedule. Off by default: without it the page says the day, never the time, as before.
- **Copy for a forum, download the data.** The public page has Copy summary for a forum post (the page as plain text with a link back) and Download data (CSV) of the tests over the range a visitor picked. Neither includes anything the page doesn't show.
- **What's due stands out.** In Due on the [dashboard](/), a task that isn't due yet now steps back, its name in grey and its Done early muted, so an overdue task or one due today is what you see first.

## 1.14.3 · 2026-10-14

- **Not cycling.** The [dashboard](/)'s "New tank? High ammonia or nitrite is normal while it cycles" now has a second answer, Not cycling, for an established tank with a one-off spike. It goes and doesn't come back for that tank; Mark as cycling works as before.
- **History's details readable.** In [History](/history) on a desktop, an entry's details on the right no longer draw a long value over its label: an item's name or a setting's change now takes its own room and wraps when long.

## 1.14.2 · 2026-10-14

- **Share images readable again.** The picture shown when a [public page](/tanks/current/public) or a photo link is shared on Snapchat, Facebook, Discord and the like drew every letter as a box in 1.14.1. It reads again, and the images already made are redrawn.

## 1.14.1 · 2026-10-14

- **Dividers that line up.** In a tank's parameters on the [dashboard](/), a parameter with a sensor's "● Live" line under its value no longer has its divider sitting lower than the rest of its row.
- **Public page: newest first.** The timeline on a tank's public page now runs newest first, with the latest six photos shown and the rest behind "Show earlier", and the log shows its latest eight entries with the rest of the range behind "Show more" instead of one long list. Set it up under [Public page](/tanks/current/public).
- **Public page: more to tap.** The cover photo opens full size, each reading under Latest readings that has a chart opens it, and the plants are listed as tags like the livestock. Latest readings now say when the latest test was taken ("Today, 7:12 PM"); the log and timeline still say only the day.
- **A sensor on the public page.** A parameter a probe reports now shows "● Live · 9:30 AM" on its tile under Latest readings (with its value, where the tile shows your latest test), and its chart draws the probe's line even before there are two water tests to plot.

## 1.14.0 · 2026-10-14

- **Read a device with no Home Assistant.** A probe with its own web page, like an Apollo temperature probe or anything else running ESPHome with its web server on, can now be read by Waterline itself: under [Settings › Sensors › Read a device](/settings/sensors), give its address, and Find sensors lists what it reports with the parameter guessed for each (°C or °F is the temperature, the board's own sensors left out). Start reading reads it on the spot and then every 5 minutes, with no token, automation or reflash. Each device shows how its last read went ("✓ OK · read 3:11 PM", or what went wrong), with Read now and Remove beside it. The server has to reach the device, so the two share a network; a device that asks for a sign-in takes a username and password, kept encrypted.
- **The probe as the tank's reading.** Under [Parameters & targets](/tanks/current/targets), a parameter a sensor reports gets a switch, "The sensor's reading is the reading". With it on, the newest of the sensor's latest reading and your latest test is the parameter's reading everywhere: the [dashboard](/) card and its ✓ OK or ✕ Low, the alerts bell, Charts' Latest, the summary, the public page and what an AI assistant reads. Out-of-range alerts by email and push go as they would for a test, once the sensor has read out of range for 15 minutes, and once per stretch; a sensor gone quiet doesn't alert on its last reading. Off, which is how every parameter starts, readings from sensors stay beside your tests as before.
- **Live, or Last.** A sensor's reading on the [dashboard](/), in a tank's parameters and on [Charts](/charts) now reads "● Live" in ink only while the sensor keeps reporting: within half an hour, or three times its usual gap for one that reports more slowly. Once it has gone quiet, the reading turns into a muted "○ Last 74 °F · Yesterday, 3:11 PM", so a probe that has stopped is easy to spot. A sensor's very first reading now shows as a dot on the chart instead of waiting for the second.
- **Examples for the right tank.** On [Settings › Sensors](/settings/sensors), the curl, Home Assistant and ESPHome examples now carry the id of the tank your newest sensor token writes to, instead of the first tank in the list, and a row of tank names above them switches the examples to another tank. Before, copying an example for a token made for a second tank sent its readings to the wrong tank.
- **History says what you changed on equipment.** Editing a light's intensity, a heater's setting or a model name used to leave an entry that said only "Adjusted". The entry in [History](/history) now says what changed, "Adjusted Twinstar 300S V · Intensity 60% → 80%", and its page lists each setting before and after, the brand and model included.

## 1.13.4 · 2026-10-13

- **What a piece of equipment cost.** An expense on [Spending](/tanks/current/spending) can now say which item it was for, and the item's page under [Equipment](/tanks/current/equipment) lists those expenses with their total, each opening the expense and its receipt, with Add expense right there to log the purchase with the item filled in. The Item line of an equipment entry in [History](/history) opens the item too.

## 1.13.3 · 2026-10-13

- **Scan a barcode to add equipment.** On a tank's [Equipment](/tanks/current/equipment) tab, Scan barcode points your phone's camera at the barcode on a new filter's, heater's or light's box and looks it up: Add to tank opens the Add equipment form with the brand, model and type filled in, and the barcode stays with the item, so scanning the same box again finds it instead of adding it twice. Without a camera, or on a page without scripts, take a photo of the barcode or type the number under it. The lookup asks Open Products Facts and UPCitemdb from the server, once per barcode; admins can turn it off under [Server settings › Features](/settings/server#barcode-lookup), and scanning still finds what's already added.

## 1.13.2 · 2026-10-12

- **Your data as tables.** An AI assistant you've connected in [Settings › AI assistant](/settings/assistant) can now read your tanks as ready-made tables: every tank at a glance (last test, days since the last water change, readings out of range, tasks overdue), every reading with its target and status, water changes with their percent and volume, open tasks with how many days until each is due, and spending. They make dashboards and charts easy to build, across all your tanks at once, and the same tables come as CSV from the JSON API for a spreadsheet.
- **A blank "days" means the usual window.** An assistant or script asking the JSON API or MCP for readings or history with `days` left blank now gets the usual 90 or 30 days back, instead of only the last day.
- **Save in view on Tasks.** On a computer, the Edit task pane's Save and Delete now stay at the foot of the window while the form scrolls, instead of waiting below the fold on [Tasks](/tasks).

## 1.13.1 · 2026-10-08

- **Planted tanks, low-tech or CO₂.** Adding a planted tank now asks how it's grown (low-tech, CO₂ injected, or not sure) and what water fills it. Low-tech and not-sure tanks start with the tests that matter for them, the basics and phosphate; a CO₂-injected tank also tracks CO₂, potassium and iron, with CO₂ in view on the water test. Anything left off waits in [Parameters & targets](/tanks/current/targets) to turn on, and the choice can be changed under Growing setup in [Tank setup](/tanks/current/settings#growing) without touching your parameters.
- **Even buttons on a water test.** On a computer, Copy at the foot of a water test in [History](/history) is now the same size as Edit and Delete beside it.

## 1.13.0 · 2026-10-07

- **Maintenance routines.** Your usual sequence as one routine, like Sunday maintenance: a 40% water change, a dose, a trim, a test. Build it a step at a time (or from your Quick log favorites) under [Maintenance routines](/tanks/current/routines) on the tank's Notes & routines page, then Run walks you through the steps one at a time, each opening its form filled in and coming back for the next, with Skip for any step; every step you log is an ordinary entry in History. Run from Quick add or ⌘K too.
- **Customize this dashboard.** At the foot of a tank's [dashboard](/), a few light choices kept on your account for that tank: which parameter Trends opens on, up to three parameters listed first in Tank parameters, and whether Trends, Recent, In the tank, the growing setup rows or live sensor readings are shown. Nothing changes until you choose, and Reset to defaults brings the dashboard back as it comes.
- **Compare parameters on one chart.** On [Charts](/charts), Compare… beside the parameter's name draws up to two more on the same chart (nitrate with phosphate, pH with CO₂, GH with KH), each on its own scale: a dashed line with its own axis on the right, a dotted one for the third, and the legend names each with its unit. The target band stays the main parameter's, the tooltip shows the other readings from the same test, and the comparison is in the address so it can be shared. A chip with × takes one off again.
- **Worth checking, not a diagnosis.** When a plant's latest health entry is a symptom (melting, yellowing, pinholes, algae on it, stunted), its sheet on [Plants](/tanks/current/plants) lists the things keepers usually look at for it, each with what your own records say: the latest reading of the nutrient in question (or "no readings yet"), the last dose, the light hours, whether CO₂ is injected, and photos to compare, each a tap away. An algae entry does the same for its kind (green spot, hair, black beard, diatoms, cyanobacteria…). Missing data is said to be missing, and the note under each list says more than one can be true, and none might be.
- **What changed?** [Charts](/charts) now sums up a reading's latest move in a line ("Nitrate fell from 18 → 7 ppm over 12 days") and lists what was logged in that stretch, in date order, each opening its entry: water changes, doses, maintenance, feedings, livestock and plant changes, observations. It says what happened in the same time, not what caused the move, and shows nothing when the readings are too few or the move too small to mean anything.
- **Guidance that knows your tank.** The next step under a reading out of range on the [dashboard](/) now uses what the app knows: with RO water, low GH or KH says to add a little more remineralizer (and opens the GH / KH calculator); on tap or well water it says to check what that reads first; with CO₂ injected, a low pH is read as the CO₂ at work and a low CO₂ reading on a tank without injection is called normal; a tank with shrimp is asked to move things slowly. High nitrate, phosphate, TDS, potassium or iron opens the water change calculator with that reading picked. The plain advice stays where the tank's details aren't set.
- **Quick log favorites.** Pin what you log most, like a 40% water change, your fertilizer dose or a feeding, and it's one tap from Log: Quick add (and ⌘K) lists your favorites first, each opening its form filled in, and nothing is saved until you save it. Favorites can be for one tank or every tank, and routines that dose or feed something can be pinned in one tap. Manage them in [Settings › Quick log favorites](/settings/favorites).
- **A planted tank's growing setup, together:** [Tank setup](/tanks/current/settings) for a planted tank now has a Growing setup section with the substrate, the lights' and CO₂'s times, the photoperiod and the fertilizer routines, with Add a dosing routine right there. The dashboard's In the tank lists the same at a glance (Light · 8 h/day, CO₂ · on 1 h before the lights, Fertilizer · Thrive 5 mL · every 3 days · Thu, Substrate · Aquasoil), each line opening where it's changed. Nothing shows for what isn't set.
- **A plant's health, over time:** On [Plants](/tanks/current/plants), Health (and Log health › in a plant's sheet) logs what a plant is doing (thriving, new growth, melting, yellowing, pinholes, algae on it, stunted, removed) with a note and photos. Each plant's sheet shows its journal, its status follows the latest entry, and the entries are in History and backups.
- **Algae, logged on the tank:** Algae on [Plants](/tanks/current/plants) or in Quick add logs which kind (green spot, hair, black beard, diatoms…), how much and where, with photos. It shows in History and, with the Algae switch on [Charts](/charts), as a mark on any trend, so you can line it up with light, dosing or water changes.
- **Choose what's marked on a chart:** On [Charts](/charts), the legend now has a switch for each kind of event in range (water changes, dosing, CO₂ changes, light changes, plant trims, other maintenance), each with its own mark, so you can line a trend up with what you did to the tank. Water changes show by default; your choice is remembered on the device.
- **Getting started with a new tank:** The [dashboard](/) of a new tank now lists what to do next (the first water test, livestock, plants, the light schedule, the water-change reminder, a photo), ticks each off as you do it, and talks a cycling tank through the cycle. Hide it when you've seen enough; Tank setup brings it back.
- **Parameters grouped by purpose:** [Parameters & targets](/tanks/current/targets) now lists a tank's parameters under Core, Water chemistry, Plant nutrients, CO₂ and Custom, and says beside each whether it's recommended for every tank of that kind, optional, or advanced, so the planted preset no longer reads as a list you must test in full.
- **When to test each parameter:** The ⓘ beside a parameter on [Parameters & targets](/tanks/current/targets) and on the water test now also says when a test is worth doing for your kind of tank, and the optional ones say Optional beside their default, so you can see which tests matter weekly and which can wait.
- **Tank setup, by name:** The tank's Setup tab, the Setup list beside its pages, More › Setup & targets on phones and the ⌘K entry now say Tank setup, so a tank's own settings read apart from your [account settings](/settings) and the server's.
- **Shortcuts on the installed app:** Once Waterline is added to your Home Screen or installed on a computer, pressing and holding its icon (or right-clicking it) offers Log water test, Log water change, [Tasks](/tasks) and [Photos](/photos) straight away, and the install sheet shows what the app looks like before you add it.
- **Add several reads every list the same way:** On [Livestock](/tanks/current/livestock) › Add several, a pasted line like `Otocinclus x 5` or `Amano shrimp, 3` now adds 5 and 3 even when the page runs without scripts; before, only `5 Otocinclus` was counted there, and the rest was taken as one fish's name.

## 1.12.14 · 2026-10-07

- **Quicker behind the scenes:** A backup with years of tests and tasks is put together in fewer steps, the daily digest sorts each tank's tasks once, and an admin's preview of removing someone counts their photos in one go. Nothing changes in what you see.
- **Charts from a sensor alone:** A parameter only a probe reports, like temperature from a controller, now shows its chart on [Charts](/charts) and in the [dashboard](/)'s trend with the sensor's line and Live value, without waiting for two hand-logged tests. When the chart is empty, it now says whether a longer range would show readings.
- **Checked on iPhone and Firefox too:** Every release is now tested on an iPhone's Safari and on Firefox as well as Chrome and Android: signing in, logging a test, Quick add, photos, the charts, the date picker and the public page.
- **Clearer links in Server settings:** The FishBase and license links in [Server settings](/settings/server) are now underlined, so they stand out from the text around them without relying on colour. Every release is now checked for accessibility problems on a phone and a computer, in light and dark.
- **Photos and receipts saved safely:** Saving photos, receipts and profile pictures no longer holds up other people's pages while the files are written, and a save that fails part-way leaves nothing half done: the photos all go in or none do, and a replaced receipt is kept until its new one is in place. Removing someone from [People](/settings/server/people) now also clears their receipts and profile pictures from the server.
- **Photos found faster:** A tank's [Photos](/photos), its Timeline and the photos on History's entries are now looked up directly, so they stay quick as a tank collects years of pictures.
- **Sensor charts keep the spikes:** On [Charts](/charts), a sensor's line now has a faint band showing the lowest and highest readings behind each point, so a brief spike still shows on a 90-day or yearly chart instead of being averaged away. Long ranges also open many times faster.
- **Quicker with many tanks:** Every page now gathers the sidebar's tanks, their alerts and your role on each in the same few steps however many tanks you have, so a long [tank list](/tanks) no longer slows each page down.
- **Offline data on this device:** [Settings › Data](/settings#data) now says what Waterline keeps on your phone or computer so it works without signal, and Remove clears it, warning first if entries are still waiting to sync. What's kept belongs to one person: another account signing in on the device, or a session signed out from the server, clears the pages and photos, and an entry logged offline only ever syncs to the account that logged it.

## 1.12.13 · 2026-10-07

- **Shared tanks keep to each person's role:** On a tank shared with you, viewing no longer lets you log a trim on [Plants](/tanks/current/plants), and only the owner can move or change the tank's expenses on [Spending](/tanks/current/spending) or tick off its [Wish list](/tanks/current/wishlist) with Add to tank.
- **Sharing keeps one place per person:** On a tank's [Sharing](/tanks/current/sharing), someone who already has access can't be invited or sent an invitation again, and Undo after removing someone you've since invited again keeps the newer invitation. Before, either could give one person two places on a tank, with whichever role came first; any doubles are now settled to one, with the higher role.
- **Security updates:** The part of Waterline that reads your photos, and another it's built with, have been updated to fix known vulnerabilities, and each release is now checked for known vulnerabilities before it's published. How it works is in [SECURITY.md](https://github.com/Fiala06/waterline/blob/main/SECURITY.md).
- **A quicker timeline:** A tank's [Timeline](/timeline) and its public page now read only what they show, so they open as quickly for a tank kept for years as for a new one.
- **A quicker dashboard with years of readings:** The [dashboard](/) and tank pages now find each parameter's latest test and sensor reading directly, so they stay quick however much history a tank builds up, even with a sensor reporting every minute.
- **A stronger admin password:** Setting the local admin's password on [Server settings](/settings/server) or at first run now needs at least 12 characters and refuses ones people try first, like a keyboard run or the username with a few digits. A few unrelated words with spaces works well; a password already set keeps working.
- **Sensor readings stored together:** A sensor's batch of readings is now stored in one go, so it's quicker and two batches arriving at once can never both store a reading for the same minute.
- **No stale pages after an update:** Pages Waterline keeps for offline use now belong to the version that made them, so after an update the app never opens on an old version's page; the old copies are cleared when the new version starts.
- **AI assistant sign-ins renew safely:** An AI assistant connected through sign-in can renew its access with each refresh token once only; a second use is refused and noted in the server's [Logs](/settings/server/logs), and the connection carries on for the one holding the newest token.
- **Nothing lost joining the admin's accounts:** When the admin's Google account from before 1.8.3 is joined to the local admin's account, it now brings everything with it: saved test kits and access to tanks other keepers share (keeping the higher role) as well as tanks, products and devices, and History still shows who logged each entry. Before, test kits and shared-tank access were deleted.

## 1.12.12 · 2026-10-05

- **Calculators in the sidebar:** On a computer, [Calculators](/calculators) now has its own link in the sidebar, under Tasks, opening the calculators for the tank you're on.
- **Sort your lists:** On a tank's [Livestock](/tanks/current/livestock) and [Plants](/tanks/current/plants), tap a column heading to sort by it, and again to turn the order round (▲ / ▼ shows which way). On a phone, and on [Equipment](/tanks/current/equipment), [Spending](/tanks/current/spending)'s expenses and [Photos](/photos), a Sort by menu does the same: newest or oldest, most or fewest, A–Z and more. Each visit starts in the usual order.
- **The volume calculator remembers your measurements:** On [Calculators › Tank volume](/calculators#volume), Save as the tank's water volume now keeps the glass, substrate depth and gap below the rim with the tank, and a changed length, width or height too, so they're all still filled in next time instead of going blank.

## 1.12.11 · 2026-10-05

- **Charts show only the tank you're on:** A tank's [Charts](/charts) no longer show the same reading from your other tanks under the chart, which was easy to mistake for this tank's. Switch tanks to see theirs.
- **Light and CO₂ times in the summary:** [Share summary](/tanks/current/summary) now lists when the lights and CO₂ are on ("Lights: 10:00–18:00 (8 h a day)", "CO₂: 09:00–17:00"), from the light's schedule or the times on the tank's Setup, along with the glass; before, it only gave the photoperiod.
- **Every reading under Tank parameters:** On a tank's [Overview](/), the section that was In range is now Tank parameters and lists every parameter you test, so the full picture is in one place. A reading that also sits in Needs attention stays here too, with its status beside the name ("Nitrate ✕ High", "KH ▲ Near low"); the header still counts how many are in range.

## 1.12.10 · 2026-10-05

- **Charts show what's good, high and low:** Every chart on [Charts](/charts), the Overview's Trends and the public page now leaves room above and below the target and tints high and low a faint red, so the target is always a band you can see. On Charts the zones are named at the right edge (✕ High, ✓ Target, ✕ Low) with the latest value beside its point, and ammonia and nitrite get a “✓ 0 is best” line, with ▲ Trace up to their limit. Readings at 0 now sit just above the bottom axis instead of hidden under it.

## 1.12.9 · 2026-10-04

- **Your saved products when dosing:** [Log › Dose](/entries/event/new?category=dosing) now offers the products saved under [Settings › Products](/settings/products) as well as the ones you've dosed before, so a new product is there to tap right away, and Manage products › takes you to the list.

## 1.12.8 · 2026-10-04

- **Skip a task:** On [Tasks](/tasks), the Snooze menu now ends with Skip this one, which shows when the next one is. It moves a repeating task straight to its next date without marking it done, notes "Skipped" in History, and the toast's Undo puts it back.
- **The Snooze menu closes properly:** On a computer, closing the Snooze menu on [Tasks](/tasks) (Esc, or clicking beside it) now takes it off the screen; before, it closed but stayed drawn over the page.

## 1.12.7 · 2026-10-04

- **What to do about a reading:** Under each reading out of range on a tank's [Overview](/), Needs attention now says what to do next in a line, like "Change 30–50% of the water with conditioned water, feed lightly and test again tomorrow" for ammonia, with reef wording in a reef.
- **Any ammonia or nitrite is worth a look:** Ammonia and nitrite should read 0, so a reading above 0 now shows as ▲ Near high on the [Overview](/) and as you log a test, instead of ✓; over their target it's still ✕ High.
- **A friendlier pH target for new tanks:** New freshwater and planted tanks aim for pH 6.0–7.8, so ordinary tap water around 7.6 no longer reads ✕ High. Existing tanks keep their targets; change them under [Targets](/tanks/current/targets).
- **A shorter water test:** [Log water test](/entries/test/new) leads with what a starter kit or test strip covers (pH, ammonia, nitrite, nitrate, GH, KH, temperature), plus anything you've tested before; the rest wait under "6 more parameters" until you need them.
- **The water change calculator starts sensibly:** On [Calculators](/calculators), Water change now starts "Down to" below your latest reading, so it no longer opens on "A water change can't get there".
- **Everyday calculators first:** [Calculators](/calculators) lead with tank volume, water change, heater size and substrate; dosing, CO₂ and RO water minerals sit under Advanced, each with what it's for in plain words.
- **Is the new tank cycling?** A tank under 8 weeks old with ammonia or nitrite over target asks on its [Overview](/) whether it's still cycling, with Mark as cycling; a cycling tank's Overview explains the cycle in two lines.
- **The setup review says what it's for:** "Review tank setup" in Due and [Tasks](/tasks) now reads "Check the tank's details, equipment, targets and livestock are still right."
- **More tabs, clearly:** On a phone, the tank's tabs show a › (and ‹) where more tabs are off-screen; tap it to scroll to them.

## 1.12.6 · 2026-10-04

- **The public page shows no photo twice:** With the Timeline on, the [public page](/tanks/current/public)'s Photos keep only the photos the timeline doesn't carry (close-ups taken out of it); the section goes when there are none, so a visitor scrolls past each photo once.
- **Sensor readings on the public chart:** When Latest readings are public, the public page's chart draws a tank's sensor readings as the thin line under the tests, as [Charts](/charts) does, with Sensor in the legend.
- **The same count ceiling when a count changes:** Changing an animal's count on [Livestock](/tanks/current/livestock) or in a livestock log entry now stops at 10,000 too ("Enter a whole number from 0 to 10,000."), as adding one does; 0 still records a loss.

## 1.12.5 · 2026-10-03

- **The public page's lightbox closes on a tap beside the photo:** On a tank's [public page](/tanks/current/public), tapping the dark area around an opened photo closes it, as Esc and ✕ do; it only closed from the ✕ before.

## 1.12.4 · 2026-10-03

- **Photos on the public page open in a lightbox:** On a tank's [public page](/tanks/current/public), a photo from Photos or the Timeline now opens on the spot, on a dark stage with its date, ‹ › (or the arrow keys) through the rest, Esc or a tap outside to close, and a Full size link; before, it left the page for the bare image file.
- **The public chart is the same chart as yours:** The public page's chart now draws every reading as a point (red when out of range), the min and max of the target band, the Date axis, and the tank's water changes as markers to tap for what changed ("Nitrate 19 → 15 ppm"), as [Charts](/charts) does; it still shows dates only, never times. Water changes appear when the Log is on.
- **A shorter public timeline:** The public page's Timeline takes a third of the room it did: a small photo with the date and the day's facts on one line and the readings under it, the gaps between photos as one slim line, only the latest six shown with "Show N earlier" for the rest, and a second photo from the same day doesn't repeat its readings.
- **Sensible livestock counts everywhere:** Adding livestock from the [Log form](/entries/event/new?category=livestock) now applies the same 1–10,000 limit as the Livestock page, imports and the wish list, so an accidentally enormous count cannot be saved.

## 1.12.3 · 2026-10-03

- **The summary knows the new things too:** [Share summary](/tanks/current/summary) (and what an AI assistant reads) now carries each equipment item's schedule ("runs 08:00–12:00, 14:00–18:00 · 8 h"), what the tank goes without on purpose, the latest reading from each sensor, a reef's PAR readings by spot, and the wish list as Planned to add, beside the species care it already had.

## 1.12.2 · 2026-10-03

- **Uploading photos is one step:** On [Photos](/photos), Upload adds the photos as soon as you've chosen them, each on the day it was taken (today when a photo doesn't say, and the toast tells you: "✓ 2 photos added · dated today"); there's no second Save to forget. The empty tab says the same with an Upload photos button, and Change date in a photo's viewer still fixes a date afterwards.
- **The reminder box on a log form says what it does:** Under [Log water change](/entries/event/new?category=water_change) and Log water test, the box now reads "Also mark the reminder “Water change 25%” done", with where the reminder stands under it ("Due today · next Oct 10", "Not due until Oct 6 · next would be Oct 13"). It's ticked by itself when the reminder is due or you came from Mark done, and left for you to tick when you're doing it early.
- **% or gallons, the way you logged it last:** [Log water change](/entries/event/new?category=water_change) opens in % or in your volume unit, with the amount filled in, the way the tank's last water change was logged; the first one still starts at 25%.

## 1.12.1 · 2026-10-03

- **Sign out everywhere signs them out for good:** [Server settings › People](/settings/server/people) › Sign out everywhere used to hold only for a second, because a session's start time moved with every request; it now stays put, so the person is asked to sign in again on their next request, whenever that is.
- **A cover from the photos you already have:** On [Tank details](/tanks/current/settings), Choose from photos lists the tank's photos under the cover; pick one and it shows at once, ready to drag into place and save with the rest. Change cover still takes a new upload, and Set as cover in a photo's viewer works as before.
- **Logging a water change clears its reminder again:** When a water change you'd started earlier and left unsaved came back on [Log water change](/entries/event/new?category=water_change), it unticked "Also complete task", so the change was logged but the reminder stayed due. What comes back no longer touches that box: it's ticked whenever the reminder is due today or you came from Mark done.

## 1.12.0 · 2026-10-03

- **Species care ranges and what to check:** The server downloads care data for the fish in the species list from FishBase (temperature, pH and hardness ranges, adult size, whether it schools), by itself the first time it runs or with Download now under [Server settings › Features](/settings/server#species-care); FishBase is CC BY-NC, so the data is never part of Waterline itself, lives in `/data`, and is credited where it's shown. [Livestock](/tanks/current/livestock) gets a Worth checking list where a tank's targets fall outside a species' range ("Your tank's temperature target (26–30 °C) is outside the Neon tetra's range (20–26 °C)"), a schooling species is kept in fewer than six, or two species are a well-known bad match (bettas and guppies, angelfish and neon tetras, loaches and pet snails: a short, cautious list). The same shows under the species as you add livestock, on an animal's page with its ranges, in the Share summary and to an AI assistant. Without internet, or with the switch off, nothing changes.
- **Tank timeline:** [Timeline](/timeline) (Timeline on [Photos](/photos), in the tank's More ▾ menu and in More on a phone) lines up a tank's photos by the day they were taken, month by month, each with the day since setup, how many animals and plants were in the tank and the nearest water test's readings with their ✓ ▲ ✕ status. Between two photos it says how long passed and what changed ("+6 Otocinclus · 3 water changes · trimmed Rotala · nitrate 20 → 10 ppm"). Compare picks two photos for a before and after, side by side and with a slider, with the readings of each and everything that happened in between. A close-up that doesn't show the tank is left out from its photo page. The tank's [public page](/tanks/current/public) gets a Timeline switch, which follows the page's readings, pet names, livestock and activity switches.
- **Wish list:** Every tank has a [Wish list](/tanks/current/wishlist) (Wish list on the Livestock, Plants and Equipment tabs, in the tank's More ▾ menu, and in More on a phone) for the fish, inverts, corals, plants and equipment you plan to add, picked from the species list, with how many, a note, a price and a link to the shop. The heading adds it up ("Planned · 3 · about $62"). Add to tank puts an item in Livestock, Plants or Equipment today with the usual History entry, and logs the purchase in [Spending](/tanks/current/spending) at its price or what you paid; it then sits under Added to the tank. Delete has Undo. People a tank is shared with see the list, only the owner changes it.
- **Readings from sensors and controllers:** [Settings › Sensors](/settings/sensors) makes a token for a temperature probe, ESPHome, Node-RED, Home Assistant or a controller like an Apex, which may only add readings to the tanks you pick, with copy-and-paste examples. They post to the API and their readings stay apart from your water tests: a thin line under the tests in [Charts](/charts) with the latest as Live, and "● Live 25.4 °C · 2 min ago" on the tank's readings. One reading a minute per parameter is kept, for a year, and they never raise an alert by themselves. An AI assistant's readings tool sees the latest sensor value too.
- **Test kits with timers:** [Settings › Test kits](/settings/test-kits) keeps each kit's steps, one per line, with its shakes and waits ("Shake 30 s", "Wait 5 min"); API's Freshwater Master and GH & KH kits are there as presets to start from. On [Log water test](/entries/test/new), Start beside a parameter walks the steps; a timed step counts down in the row while you do the other readings, several at once, and chimes and buzzes when time's up. The screen stays awake while a timer runs.
- **Share a tank with someone:** [Setup › Sharing](/tanks/current/sharing) (also Share with someone in the tank's More ▾ menu) invites a partner, a classroom helper or a fish-sitter by email, as Can log care (tests, water changes, dosing, notes, photos and tasks done) or Can view. They accept from the email, or straight away when they're on the server already, and the tank sits beside their own. Only you change setup, targets and sharing or archive it. People with access lists everyone with a role to change and Remove (with Undo), and Reminders & alerts says whether task reminders and out-of-range alerts go to everyone who can log or only to you. Once a tank is shared, [History](/history) says who logged each entry.
- **Invite people to your server:** [Server settings › People](/settings/server/people) sends an invitation to an email address: an email with an Accept link (or a link to copy when email isn't set up), good for 7 days, which the person accepts by signing in with Google as that address. Who can sign in gets a fourth choice, Invited people only, and invitations also count beside a list. The same page lists everyone on the server with how they sign in, when they joined and were last seen and how many tanks they have, with Make admin, Sign out everywhere and Remove (after a confirmation that says what goes), and every invitation with Resend and Revoke. Each change is in the Logs.
- **Lights, CO₂ and pumps on a schedule:** Any item on [Equipment](/tanks/current/equipment) can run On a schedule: as many on / off periods a day as it needs (a light with a midday siesta, CO₂ an hour before the lights, a wavemaker at night), and lights can ramp up and down. The tab draws the day as a timeline with the time now marked, and each card says "● On now · off at 12:00" or "○ Off · on at 14:00". The light's schedule sets the tank's lights times and photoperiod in [Tank details](/tanks/current/settings) and on the dashboard, and every change to a schedule is kept in [History](/history), so algae or a pH swing can be traced to it. Reef tanks get PAR readings on the Equipment tab, placed on a map of the tank seen from above.
- **Calculators:** [Calculators](/calculators) (in the tank's More ▾ menu, `⌘K`, and More on a phone) works out the tank's volume from its size, with Save as the tank's water volume; how much water to change to bring nitrate (or any reading) down to a target, in % and in your volume unit; what a dose of a product adds in ppm and the dose for a target, from a strength you can save with a product under [Settings › Products](/settings/products); the heater size for the tank and room; how much substrate to buy; CO₂ from pH and KH, with the pH to aim for; and the baking soda, gypsum and Epsom salt to bring RO water up to a GH and KH. Everything starts from the tank's size, volume and latest readings, in your units, and [Tank details](/tanks/current/settings) and Log a dose link to the one that helps there.
- **Photos keep the date they were taken:** A photo you add is dated when it was taken, read from the photo itself, not when you uploaded it, so last month's photos land in last month in [Photos](/photos) and History. On the Photos page, Upload shows a Taken date set from the photos (or today), and photos from different days each keep their own, as one note per day. On a log entry, a photo from another day offers "Use the photo's date" for the entry. Opening a photo shows when it was taken, and Change date fixes it. The photo's other details (camera, location) are still not kept.
- **Equipment reminders keep their name:** Renaming an item on [Equipment](/tanks/current/equipment) renames its service reminder in [Tasks](/tasks) too, without moving its due date or clearing a snooze.

## 1.11.1 · 2026-10-03

- **Bigger charts on a computer:** In [Charts](/charts), up to a 1440px-wide window the latest reading, averages and events move under the chart, so the chart gets the full width. The charts of the same reading in your other tanks are now wide and tall enough to read.
- **Copy a water test:** Open a water test in [History](/history) and Copy puts its readings on the clipboard as plain text, one a line ("pH 7.8", "Nitrate 40 ppm") under the tank and the time, without the statuses, ready to paste into a message.
- **No heater, on purpose:** On a tank's [Equipment](/tanks/current/equipment), Goes without marks a tank as having no filter, heater, light or CO₂, so it reads as a choice, not something missing. It shows with the equipment on the tank's page, its public page and the setup review, and goes by itself when you add one.
- **Water tests open on the public page:** On a tank's [public page](/tanks/current/public), tapping a water test in the Log shows its readings, each with its status. Its note stays private, and nothing opens when the page hides readings.
- **Targets from the water test:** On [Log water test](/entries/test/new), Edit targets and parameters opens the tank's targets, where you change a parameter's range or which ones you test. Save there brings you straight back to your test, with what you'd typed still in it.
- **Older History is never out of sight:** [History](/history) still opens on the last 30 days, but it now says how many older entries there are ("70 entries · 183 older") and ends with Show all time. A range with nothing in it says so and offers the same. The range you pick is remembered, so choosing All time once keeps it.

## 1.11.0 · 2026-10-03

- **Readings and tasks apart in the menu:** Beside each tank in the side menu, readings out of range show as `✕ 1` in red and overdue tasks as `▲ 1`, both when there are both; hovering spells it out ("1 reading out of range · 1 task overdue"). Searching with `⌘K` shows the same.
- **Snooze any task:** In [Tasks](/tasks), every task has Snooze ▾, not only those due within a day; one that isn't due yet moves back from its due date.
- **The water change once:** On the [dashboard](/), when Needs attention lists the water change with Done, Due no longer lists the same task again.
- **Change since the last test:** In [Charts](/charts), the Change figure says since when ("+17 since Sep 29"), the date of the reading before, instead of a count of days.
- **Share summary:** The tank's Get help button and the `⌘K` action are now Share summary, which opens the same summary page to copy for a forum, a friend, your fish store or an AI chat. More on a phone still says Get help.
- **Notes & routines in Setup:** The page with a tank's specs, pinned note, latest notes and routines is now [Notes & routines](/tanks/current) in the Setup menu, instead of Tank details under More, and the same sections sit at the end of [Setup › Details](/tanks/current/settings#details-more) under the form, with Edit scrolling up to it. Setup › Reminders is now Remind me, as the page is.
- **Tank tabs on a phone:** Every tank page on a phone shows the row of tabs (Overview, Charts, History, Photos, Livestock, Plants, Equipment, Spending, Setup) with the current one scrolled into view, so each is one tap away.
- **Alerts read everywhere:** Which alerts you've marked read in the bell is kept on your account, so a phone and a computer agree.
- **Spending by category or month:** On [Spending](/tanks/current/spending), tapping a category bar or a month bar shows only those expenses, with a "Showing: Equipment · clear" line over the list.
- **Day and since, once each:** The tank header says "Day 201 · since Mar 2026"; the tank's Setup pages say "since Mar 2026".
- **Plants without a pointless column:** The Added column on [Plants](/tanks/current/plants) shows only when the plants were added on different days.
- **Set as cover, with Undo:** On a photo, Set as cover says "✓ Cover set" with an Undo that puts the cover before back.
- **Preview page waits for the page:** On [Public page settings](/tanks/current/public), Preview page is greyed out while the page is off, with "Turn the page on first" when you hover it.
- **Hover only with a mouse:** Buttons and rows no longer stay in their hover state after a tap on a phone or tablet.
- **Service reminders on equipment:** Each item on [Equipment](/tanks/current/equipment) can have a Service reminder: every 2 weeks, monthly, every 3 or 6 months, or your own number of days, set when you add or edit it. Its card says "Service due in 12 days" or "✕ Service overdue 3 days", and logging a service (or Serviced today on the setup review) marks it done, so it's due again a cadence later.
- **Lights and CO₂ times:** [Tank details](/tanks/current/settings) has Lights on / off and CO₂ on / off; the photoperiod is worked out from the lights' times ("8 h"). The dashboard's In the tank shows "Lights 08:00–16:00 · CO₂ 07:00–15:00", and the setup review lists them.
- **A tank that's still cycling:** Tick "This tank is still cycling" when adding a tank or in [Tank details](/tanks/current/settings). While it is, ammonia and nitrite above target show as ▲ Cycling rather than ✕ High, the [dashboard](/) opens with a Cycling panel (ammonia, nitrite and nitrate side by side, and a line on which stage the cycle is at), and its public page says Cycling. Once ammonia and nitrite have read 0 for three tests it suggests Mark as running, which adds a "Cycle complete" note to History.
- **Test every:** [Parameters & targets](/tanks/current/targets) has a Test every column (3 days, a week, 2 weeks, a month, 3 months). A reading older than that shows "▲ – 23 days ago · due" on its [dashboard](/) tile, and a "Due a test: KH (23 days), GH (40 days)" line under In range opens the water test.
- **TDS, conductivity and ORP:** New tanks start with TDS (ppm) and Conductivity (µS/cm) targets on freshwater, planted and brackish presets, so a daily TDS pen reading or a remineralised RODI mix has a place on the water test, and reef tanks get ORP (mV). A tank you already have keeps its own list; add them from [the tank's settings](/tanks/current/settings), where Reset to defaults picks them up too.
- **Log a feeding by hand:** Feeding is one of the types on the [log form](/entries/event/new?category=feeding), beside Test, Water change and the others: the food (recent ones one tap away), the amount and its unit (pinches, cubes, mL, g or your own word). History shows it as "Fed 2 pinches of Micro pellets", the same as a feeding routine's Done writes.
- **What went into a water change:** Under the amount and source water, Add conditioner or remineraliser takes the product, the amount and its unit (recent products suggested); History and the entry show it, as in "Water change · 25% · Tap · Prime 2.5 mL".
- **Every log type in one row:** The log form's types sit in one wrapping row (Test, Water change, Dose, Feeding, Maintenance, Note, Observation, Livestock / plants, Equipment, Health), the current one in red, instead of four and a More. Health leads to the health entry. On a computer the Quick add sheet from More… under Log water test ▾ lists only the types the menu doesn't (Feeding, Maintenance, Livestock / plants, Equipment, Observation, Health, Import a spreadsheet); on a phone the Log button still has every kind.
- **Fish health:** Log what you see on an animal and how it's going: open Health on the [Livestock](/tanks/current/livestock) tab or Log health on an animal's page, tick the animals, pick the symptoms (white spots, clamped fins, not eating, gasping and more), name the treatment and say how it stands: watching, treating, recovered or lost. Losing one animal can take 1 off its count at the same time. Each animal's page keeps its health timeline, and an animal still being watched or treated shows ▲ Under treatment there and in the Livestock table. The entries are in History too.
- **Treatment courses:** A recurring task or routine can now end: in [Tasks](/tasks), set Ends to a date or to a number of times ("5 doses"), and the list says what's left ("3 doses left · ends Oct 9"). The last one marked done finishes it, with a note in History. From a health entry, Save and start a treatment course opens a dosing routine already filled in with the treatment, every other day for ten days.
- **Locked down a little more:** The app now tells browsers to run scripts only from your server (and Google's tag when analytics is on), never to show Waterline inside another site's frame, and that it doesn't use the camera, microphone or location. Check the link works refuses internal addresses. Two libraries with known problems are updated.
- **Easier to read:** Red text (links, the active tab, ✕ states) is a deeper red in the light theme and a lighter one in the dark theme, and buttons' red is a shade darker, so every word meets the contrast guideline; faint hints are a little darker too. Keyboard users get a Skip to content link, the Plants table reads correctly to a screen reader, and the Copy buttons on the AI assistant page are easier to tap.
- **The bottom bar gets out of the way:** On a phone, the bar with Overview, Charts, Log, History and More slides away while you scroll down a page and comes back as soon as you scroll up or reach the top. Log's label sits under its button instead of behind it.
- **Sheets stay put on a phone:** With Log, Snooze or any other sheet open, scrolling no longer moves the page behind it; only the sheet scrolls.
- **More of the tank on its public page:** Visitors to a [public page](/tanks/current/public) now choose how much to see: the trend chart over 30 days, 90 days, 1 year or all time, for every tested parameter rather than three, and the log for the last week, the last month or everything. The owner's switches still decide what's shown at all.
- **Check the link works:** On a tank's [Public page settings](/tanks/current/public), Check the link works fetches your public address from the server and says whether it answered with the page, or why not: a wrong Public site URL, a proxy sending visitors elsewhere, a 404, no DNS, a refused connection or a certificate problem. It can't see a firewall between the internet and your server, so it also suggests opening the link on a phone with Wi-Fi off.

## 1.10.0 · 2026-10-03

- **A new look, and a tank workspace:** Waterline has a fresh design: one typeface throughout, square corners, and red kept for what matters. On a computer, your tanks sit in a menu on the left (press `[` to keep it open or let it tuck away), and each tank is a workspace with tabs for [Overview](/), [Charts](/charts), [History](/history), [Photos](/photos), [Livestock](/tanks/current/livestock), [Plants](/tanks/current/plants), [Equipment](/tanks/current/equipment), [Spending](/tanks/current/spending) and [Setup](/tanks/current/settings). Log water test is one click or the `T` key away from anywhere, with the other log types under its ▾; `W`, `D` and `N` log a water change, a dose or a note. Press `⌘K` (or `/`) to jump to any tank, tab or action, `?` for every shortcut, `G` then a letter to switch tabs. The bell lists readings out of range and overdue tasks across your tanks. On a phone, the bottom bar has Overview, Charts, a big Log button, History and More.
- **Review tank setup:** Every 3 months, a Review tank setup task comes up in [Tasks](/tasks) and on the dashboard, in case something changed and wasn't updated: a new light timer, a heater swapped, fish rehomed. It shows the tank's details, equipment, target ranges, and livestock and plants, each with Still right or Edit. A filter or pump not serviced in 6 months gets a Serviced today button. All still right finishes it, with an entry in History. Change how often, or turn it off, in [the tank's settings](/tanks/current/settings#review).

## 1.9.1 · 2026-10-01

- **Due, without the nudge:** On the [dashboard](/), a task that isn't due yet says how soon ("In 3 days", "Tomorrow") and its button is a quiet Done early, so only what's due today or overdue asks to be marked done.
- **In range, one tile each:** On the [dashboard](/), each reading that's fine has its own tile, its name above its value, so they no longer run together.
- **A still waterline again:** The line under the tank's photo is back to the plain line.

## 1.9.0 · 2026-10-01

- **A living waterline:** The line under the tank's photo on the [dashboard](/) ripples, slowly.
- **Charts that draw themselves:** Trend lines on the [dashboard](/) and in [Charts](/charts) draw in the first time you see them, and water changes on the timeline are little drops.
- **A splash for Mark done:** Finishing a task on [Tasks](/tasks) or the dashboard gets a quick check and a splash.
- **Good news, out loud:** When nothing needs attention, the [dashboard](/) celebrates: ammonia and nitrite at 0 for a run of tests, the tank's 100th day and birthdays, a pet's anniversary with you, and round numbers of water tests.
- **A little humour:** Empty pages wink at you, a missing page has a fish that swam off, and being offline means waiting to be back on dry land. The animations stay still when your device is set to reduce motion.

## 1.8.8 · 2026-10-01

- **The water test fits its window:** On a computer, the second column of the water test (Ammonia, Nitrate, KH…) no longer runs past the window's edge when a reading shows its status.
- **Drops to ppm in one tap:** With hardness in ppm, a GH or KH on the water test that looks like a drop count, such as 7, or 80 for 8 drops × 10, offers the ppm it comes to (× 17.9) as a Use 125 ppm button. What you typed stays until you tap it. Change hardness in [Settings › Units](/settings#units).

## 1.8.7 · 2026-09-30

- **Hardness from drop kits:** With hardness in degrees ([Settings › Units](/settings#units)), GH and KH on the water test say "1 drop = 1° on API/JBL/Tetra kits", and readings show to a tenth (8.4 dGH from a ppm reading). With hardness in ppm, a round 80 or 90 gets a gentle "Entering drops?" hint, since a degree is about 17.9 ppm, not 10.

## 1.8.6 · 2026-09-30

- **Move your cover photo into place:** In a tank's [Settings](/tanks/current/settings), drag the cover photo to choose which part of it shows, then Save changes. The dashboard, the Tanks list and the public page show it the same way. Arrow keys move it too.
- **Snooze works on Wednesdays:** On a Wednesday, the Snooze sheet on [Tasks](/tasks) didn't open, because In 3 days and Next weekend were the same Saturday. Next weekend is now the one after it on those days.
- **Google's own logo:** The Sign in with Google button on the sign-in page shows Google's four-color G instead of a plain letter in a circle.

## 1.8.5 · 2026-09-28

- **Server settings, easier to find your way:** [Server settings](/settings/server) now goes in the order you set a server up: sign-in, email, public pages, features, then logs and the version. On a computer its parts are listed in the Settings menu, and on a phone at the top of the page.
- **A link to every section:** Each heading in [Settings](/settings) and Server settings has its own link (#), so a shared address like [Server settings › Species photos](/settings/server#species-photos) opens right at it. Tapping # copies the link.
- **Sign out from your photo:** Sign out is no longer at the bottom of the Settings menu on a computer. It's in the menu under your photo, as it was already.

## 1.8.4 · 2026-09-28

- **Cultivars get their own photo:** A plant like Java fern 'Trident' on the [Plants tab](/tanks/current/plants) shows a photo of that cultivar from Wikimedia Commons, or none until you add your own, instead of the plain Java fern's.
- **Which version you have:** [What's new](/settings/changelog) starts with the version installed on this server and when it came out, and marks its release ✓ Installed.

## 1.8.3 · 2026-09-28

- **Species photos now come in:** In 1.8.2 no plant or animal got its species photo, because of a change in how Wikipedia links its photos. Open the [Plants tab](/tanks/current/plants) or the [Livestock tab](/tanks/current/livestock) and they arrive within a minute.
- **When species photos don't come:** [Server settings](/settings/server) now says how many species photos were found and, when this server couldn't reach Wikipedia, why. Look again now tries straight away, and the reason goes in the Logs too.
- **Google sign-in keeps your tanks:** When the admin first signs in with their Google account, it opens the same account as the local admin login, with all its tanks, instead of a new empty one. If 1.8.2 already made a second account, the next sign-in joins the two. After you save Google sign-in in [Server settings](/settings/server), it tells you to enter your own Google account as the admin's, so Google doesn't turn you away.
- **In range, closer together:** On the [dashboard](/), each reading's value sits right beside its name, instead of across a wide gap next to the next reading.

## 1.8.2 · 2026-09-28

- **Photos of your plants and livestock:** Each plant on the [Plants tab](/tanks/current/plants) and each species on the [Livestock tab](/tanks/current/livestock) now shows a photo: a photo of its species from Wikimedia Commons, with its credit, until you add your own. Add yours from the plant's card, or open one in [Photos](/photos) and choose Use as the photo for. An admin can turn species photos off in [Server settings](/settings/server).
- **In range, easier to see:** On the [dashboard](/), the readings that are fine sit in a card like Needs attention, each with its ✓ and its unit, instead of fading into the page.

## 1.8.1 · 2026-09-28

- **Add several at once:** Stocking a tank? On the tank's [Livestock](/tanks/current/livestock/several) or [Plants](/tanks/current/plants/several) tab, choose Add several, search the species list and tick everything that's going in, with a count for each fish and invert, or where each plant goes, then add them all in one go. Undo takes the whole lot back.
- **Import spending:** Bring in past purchases from a spreadsheet (date, what, amount, category and a note) on the tank's [Spending tab](/tanks/current/spending) with Import from a spreadsheet, with a template and a preview first. Undo takes the import back.
- **Fix an import's words on the page:** When a spreadsheet uses a word Waterline doesn't know, like "New" or "Struggling" for a plant's status, the preview lists each one with how many rows have it. Choose what it means and every row with it is fixed, with no need to change the file and start again. For livestock, plants and spending, from [Livestock](/tanks/current/livestock), [Plants](/tanks/current/plants) or [Spending](/tanks/current/spending).
- **Floating plants:** Water lettuce, frogbit and other plants on the surface can be Floating, with their own group at the top of the tank's [Plants tab](/tanks/current/plants). Spreadsheets can say Floating too.
- **Import, in the same place:** Import from a spreadsheet is below the list on every tab, and below the empty box when there's nothing yet.

## 1.8.0 · 2026-09-28

- **Dosing and feeding routines:** Save what you dose and feed, how much and when, like "Thrive S, 1 pump, Mon, Wed, Fri" or "Micro pellets, 2 pinches, every day". They're on the tank's [Overview](/tanks/current) under Routines, and in [Tasks](/tasks) and the dashboard's Due list; tap Done and the dose or feeding is logged in [History](/history), with Undo if you tapped too soon. Routines remind you on the day, not days ahead.
- **Tank settings from the dashboard:** A gear button at the top of the [dashboard](/) opens the tank's [settings](/tanks/current/settings), for its name, volume, photo and more.
- **Exact tank sizes:** A 2.5 gallon tank now shows as 2.5 gal on the dashboard, in Tanks and everywhere else, instead of being rounded to 3.
- **Tasks on set days:** Any task can repeat on chosen days of the week, like every Sunday, with On days when you [add a task](/tasks/new).

## 1.7.0 · 2026-09-28

- **Push notifications:** Get task reminders, overdue alerts and out-of-range alerts on your phone or computer, even with Waterline closed, with Mark done and Snooze right on the notification. Turn it on for each device in [Settings › Notifications](/settings#push), or use the [ntfy](https://ntfy.sh) app instead. Each kind of notice has its own Email and Push switches, so you can have alerts pushed and the digest by email. On iPhone, add Waterline to your Home Screen first.

## 1.6.1 · 2026-09-28

- **What's new links to each feature:** Each line in [Settings › What's new](/settings/changelog), and on the dashboard after an update, now says where the feature lives and links straight to it. A link to a tank's page opens it for the tank you're on.
- **Nothing missed after skipping updates:** If you update past a few versions at once, the dashboard's What's new card covers everything since you last looked, not just the newest release.
- **What's new, easier to scan:** [Settings › What's new](/settings/changelog) shows the newest releases in full and folds older ones away by version; tap one to read it. An admin several versions behind sees the newest three in the update note, with the rest on GitHub.

## 1.6.0 · 2026-09-28

- **A fresh dashboard:** Your tank's photo now runs across the top of the [dashboard](/), with its name on it, and the first thing you see is what needs attention: readings out of range or near a limit, each with a small line of recent readings against its target, and the water change once it's due. Everything that's fine sits below in a compact list; tap any reading for its chart. To change the photo, open one in [Photos](/photos) and choose Set as cover.

## 1.5.0 · 2026-09-28

- **Tasks in your calendar:** See your tasks in Google Calendar, Apple Calendar or Outlook, each on the day it's due, with overdue ones on today. Make a private link in [Settings › Calendar](/settings#calendar), for all your tanks or just one, and add it to your calendar app; it keeps itself up to date.

## 1.4.4 · 2026-09-28

- **Quick add, tidier:** In Quick add (the + button), the other kinds of entry and importing are one grid of matching tiles, each with its icon, and the time shows beside the tank, so you can see when an entry will be logged.

## 1.4.3 · 2026-09-27

- **Steps for each assistant:** [Settings › AI assistant](/settings/assistant) has step-by-step instructions for claude.ai (and Claude Desktop and mobile), ChatGPT, Claude Code and other apps, with the address to copy.

## 1.4.2 · 2026-09-27

- **Connect claude.ai or ChatGPT by signing in:** Add Waterline as a custom connector with your server's address; you'll sign in to Waterline and pick the tanks it can read, with nothing to copy. It then shows in [Settings › AI assistant](/settings/assistant), where you can disconnect it at any time.

## 1.4.1 · 2026-09-27

- **Chart markers, easier to tap:** On [Charts](/charts) and the dashboard, the water change and dose markers are easier to tap, always open the one you meant, and work with the keyboard and screen readers.

## 1.4.0 · 2026-09-27

- **Connect an AI assistant:** Ask Claude, ChatGPT or another assistant about your tanks. It can read the readings, History, livestock and photos of the tanks you choose, and can't change anything. Set it up in [Settings › AI assistant](/settings/assistant); Waterline stores no AI keys.
- **Spending:** See what each tank costs: this month, this year and all time, by category, and month by month. Open the tank's [Spending tab](/tanks/current/spending) and choose Add expense. Buying a saved product again? Log it in one step from [Settings › Products](/settings/products). Your currency is in [Settings › Units](/settings#units).
- **Receipts:** Attach a photo or PDF receipt when you [add an expense](/tanks/current/spending/new). Receipts are part of your [backup](/settings/export).
- **More trends:** The [dashboard](/) points out what keeps happening, like "KH drifts down about 1 dKH a week between water changes" or "pH dips about 0.2 after dosing Excel", and only when it happens most times. The daily or weekly digest email lists them under Worth a look ([Settings › Notifications](/settings#notifications)).
- **Compare tanks:** Under the chart in [Charts](/charts), see the same parameter in your other tanks over the same dates.
- **Notes on the tank's page:** The tank's [Overview](/tanks/current) shows its pinned note and the latest notes, with Add note right there.
- **Remind me:** A one-off reminder about a tank in two taps (tomorrow, in 3 days, next week, in 2 weeks, or a date), from the dashboard's Due list or [the tank's page](/tanks/current/remind).
- **Custom parameters, again:** Adding a custom parameter in the tank's [Targets](/tanks/current/targets) offers the ones you made for your other tanks, with their unit and targets.
- **Where it came from, editable:** An animal's page on the [Livestock tab](/tanks/current/livestock) has its Source (the store or breeder), to fix or fill in later.

## 1.3.0 · 2026-09-27

- **Pet names and photos:** Give any animal a name on the [Livestock tab](/tanks/current/livestock). Naming one of a group gives it its own entry ("Pepper · Corydoras") and a page for its profile photo, notes, history and every photo it's in. Tag pets in any photo in [Photos](/photos) under In this photo. Public pages show the species only, and hide photos with pets in them, unless you turn on Pet names and photos in the tank's [Public page](/tanks/current/public) settings.
- **Importing, easier:** When a spreadsheet's columns have other names, pick which is which on the preview instead of renaming them. One file can also hold several kinds of entry, with a Type column saying what each row is. Start from [History](/history) or [Settings › Import & export](/settings/export); every import can be undone in one step.
- **Your own profile photo:** Add one from your camera or photos in [Settings › Profile](/settings#profile), with a preview before it's saved. Signing in with Google doesn't replace it; Use my Google photo switches back, and Remove photo shows your initials.

## 1.2.0 · 2026-09-27

- **Works behind more proxies:** Signing in no longer ends in *502 Bad Gateway* when Waterline runs behind nginx, such as Nginx Proxy Manager, with its default settings.
- **Account menu:** Tap your profile photo or initials in the top corner for [Settings](/settings), What's new and signing out.
- **Logs for troubleshooting:** [Settings › Server settings › Logs](/settings/server/logs) shows what went wrong, like emails that didn't send, imports that couldn't be read and sign-in problems. A page that fails shows a reference to look up there, and you can download the log to share.
- **Easier-to-read charts:** [Charts](/charts) show the parameter and its unit up the side and dates along the bottom. Hover or tap the line, or use the arrow keys, to see a reading's value, status, date and time.

## 1.1.0 · 2026-09-27

- **Import History from a spreadsheet:** Bring in past water tests, water changes, doses, maintenance, observations and notes, with a template for each and a preview before anything is added. Start from [History](/history), Quick add or [Settings › Import & export](/settings/export); any import can be undone in one step.
- **Import livestock, plants and equipment:** From a spreadsheet, on the tank's [Livestock](/tanks/current/livestock), Plants and Equipment tabs.
- **Latest readings in one row:** On a computer, the [dashboard](/) shows every reading in one row, each with a small line of its recent readings. Hover a short name like NH₃ to see the full name.
- **Spotting trends:** A note under the [dashboard](/)'s chart when a reading has risen or fallen in each of your last tests, or is on course to pass its target.
- **Faster water tests:** On a [water test](/entries/test/new), Use last readings fills in your previous test, Also log a water change saves both at once, and you can add a parameter without leaving the test.
- **Quicker backdating:** The date and time picker offers 1 hour ago, This morning and Yesterday evening.
- **Saved product links:** Keep links to what you buy again in [Settings › Products](/settings/products): one tap to reorder, and a Reorder link when you dose one.
- **Tips:** An ⓘ beside each parameter, and beside a few less obvious fields, explains what it is.
- **Summary for an AI assistant:** A tank's readings, care log and stocking as text to paste into a chat, from the tank's [summary](/tanks/current/summary) or [Settings › Import & export](/settings/export).
- **Easier to set up:** A new server needs only its address. The first page asks for a setup code from the server's log; Google sign-in, who can sign in, the admin's login and a few switches are in [Settings › Server settings](/settings/server).
- **What's new:** This list, in [Settings › What's new](/settings/changelog), and a note on the dashboard after each update.
- **Smaller things:** A log entry you leave unsaved is kept for when you come back; species search finds the names people use; saving works with ad blockers turned on; new category icons, with one for plants; and now and then a small fish swims through the logo.

## 1.0.0 · 2026-09-26

- **First release:** Log water tests at the tank and see each parameter against its target at a glance on the [dashboard](/).
- **Tanks:** Each with its own parameters and targets, set up for freshwater, planted, brackish or reef, in [Tanks](/tanks).
- **History, charts and photos:** Everything logged, in [History](/history), [Charts](/charts) and [Photos](/photos): tests, water changes, dosing, maintenance, livestock, equipment, observations and notes.
- **Tasks and reminders:** Water changes and upkeep in [Tasks](/tasks), with email one at a time or in a daily or weekly digest, and alerts when a reading is out of range ([Settings › Notifications](/settings#notifications)).
- **Livestock, plants and equipment:** For each tank, on its [Livestock](/tanks/current/livestock), Plants and Equipment tabs, with a built-in species list.
- **A public page:** Share a tank from its [Public page](/tanks/current/public) settings, and share single photos from [Photos](/photos).
- **Your data and the app:** A full backup or a CSV of water tests in [Settings › Import & export](/settings/export), and an app for your home screen that logs offline and syncs later.
