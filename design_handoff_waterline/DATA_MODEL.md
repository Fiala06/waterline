# Waterline — data model (SQLite)

The tables as built. The source of truth is `src/lib/server/db/schema.ts`, with its migrations in `drizzle/`; keep this file in step when a migration adds a table or column.

All measurements are stored metric (L, °C, cm, hardness in dGH); timestamps are UTC ISO strings, shown in the user's time zone. Dates without a time (due dates, expense dates) are `YYYY-MM-DD` in the user's time zone. `?` marks a column that can be null.

```
── People ─────────────────────────────────────────────────────────────────────
users            id, google_sub?, oidc_id? ("<issuer> <sub>"), email, display_name, is_admin,
                 unit_system(imperial|metric: volume and length), hardness_unit(dgh|ppm),
                 temp_unit?(f|c; null follows unit_system), time_zone,
                 theme(system|dark|light), currency (ISO 4217), setup_done,
                 seen_version (last What's new dismissed), alerts_seen JSON (alert keys marked
                 read, the same on every device),
                 avatar_choice(google|own|none), avatar_at?, own_avatar_at?,
                 last_seen_at? (to the quarter hour), sessions_revoked_at? (Sign out everywhere:
                 sessions from before are no longer good), created_at
invites          id, email, token_hash, invited_by?, created_at, expires_at (7 days),
                 accepted_at?, accepted_user_id?, revoked_at? (an invitation to the server;
                 accepted by signing in with Google or the server's other provider as that address; revoking locks it out)
notification_prefs user_id, task_reminders, overdue_alerts, out_of_range_alerts,
                 delivery(individual|daily|weekly), lead_days, send_time,
                 notify_email?, unsubscribed_at? (those three switches are email's);
                 push_task_reminders, push_overdue_alerts, push_out_of_range_alerts,
                 ntfy_url? (an ntfy topic's address), ntfy_token_enc?,
                 push_grouped (one push per tank for the tasks due together, #180),
                 quiet_start?, quiet_end? ('HH:MM' both or neither: nothing pushed between)
push_subscriptions id, user_id, endpoint (unique), p256dh, auth, label ("Chrome on Android"),
                 created_at, last_sent_at? (a device that gets Web Push)

── Tanks and what's logged ────────────────────────────────────────────────────
tanks            id, user_id, name, type(freshwater|planted|brackish|reef),
                 nominal_volume_l?, actual_volume_l?, length_cm?, width_cm?, height_cm?,
                 glass_thickness_cm?, substrate_depth_cm?, rim_gap_cm? (the Tank volume
                 calculator's other measurements, kept for next time),
                 start_date?, notes?, cover_photo_id?, cover_x, cover_y (the cover's focus, 0–100,
                 50 50 the middle), spec_brand?, spec_model?, glass?,
                 substrate?, water_source?, growing_style?(low_tech|co2|simple) (a planted
                 tank's: chosen on Add tank, it decides which parameters start tracked; changing
                 it later leaves them alone), shrimp (#319: temp, pH, GH, KH and TDS tracked and in
                 view on the water test; pH, GH, KH and TDS start without targets), photoperiod_h? (the hours between lights_on and
                 lights_off when both are set), lights_on?, lights_off?, co2_on?, co2_off?
                 ("HH:MM": the lighting and CO₂ schedule), cycling (still cycling: ammonia and
                 nitrite above target show as ▲ Cycling, the dashboard follows the cycle, and
                 Mark as running clears it with a "Cycle complete" note), cycling_ask_dismissed
                 (the keeper answered the dashboard's "New tank?" with Not cycling: it isn't asked
                 again), suggestions_off (json: rule ids from src/lib/suggestions.ts switched off
                 for this tank, #179), checklist?(hidden|shown)
                 (the dashboard's getting-started checklist: hidden by the owner, or shown again
                 from Tank setup; unset, it shows while the tank is new), without_equipment JSON
                 (what it goes without on purpose, of filter|heater|light|co2: ["heater"]; adding
                 one takes it off), review_checks JSON
                 remind_to(all|owner), alert_to(all|owner) (a shared tank: whom its reminders and
                 out-of-range alerts go to),
                 (the setup review: when each part was last checked, {details, equipment,
                 targets, livestock}), archived_at?, created_at
tank_parameters  id, tank_id, key (ph|nh3|no2|no3|gh|kh|temp|… or custom), name, unit,
                 decimals, min?, max?, test_every_days? (Test every: a reading older than this
                 is due on the dashboard), tracked, sort, is_custom, sensor_record (the sensor's
                 reading is this parameter's reading: the newest of its latest sample and its
                 latest test, graded and alerted on like a test)

tests            id, tank_id, taken_at, note?, edited_at?, client_id? (offline dedupe),
                 import_id?, logged_by? (who logged it on a shared tank)
test_readings    test_id, parameter_id, value, prev_value? (before the last edit: "was 40")

events           id, tank_id, category(water_change|dosing|maintenance|livestock|
                 equipment|observation|note|feeding|health|top_off), occurred_at, note?, data JSON, edited_at?,
                 client_id?, import_id?, logged_by? (who logged it on a shared tank)
                 -- data examples:
                 -- water_change {percent, volume_l, source: tap|rodi|mix}
                 -- dosing {product, amount, unit, task_id? (logged by a routine's Done)}
                 -- dosing {product, amount, unit: mL, auto: true, doser_id, dose_id} (#196: logged by
                 --         Waterline at a doser's dose time; its routine is marked done)
                 -- feeding {food, amount?, unit?, task_id?}
                 -- top_off {volume_l?, source?: tap|rodi|mix, task_id?} (#316: water added for
                 --         evaporation; never a water change, no percent)
                 -- maintenance {actions:[...], equipment_id?}
                 -- livestock {action: added|removed|moved|status|named|moved_out|moved_in, livestock_id, delta,
                 --            reason: loss|rehomed|recount}
                 -- livestock moved_out {to_tank_id, to_tank, to_livestock_id, count} / moved_in
                 --            {from_tank_id, from_tank, from_livestock_id, status, count} (#317: between
                 --            the keeper's own tanks; a whole entry keeps its id, its profile photo stays behind)
                 -- livestock {action: added|removed|renamed, kind: plant, plant_id, name, previous?}
                 --            (a plant planted, removed or renamed)
                 -- equipment {action: installed|replaced|adjusted|removed, equipment_id,
                 --            changes:{field:[old,new]}}
                 -- equipment {action: without|without_off, type, item} ("No heater in this tank")
                 -- equipment {action: schedule, equipment_id, item, schedule, was} (its periods changed)
                 -- equipment {action: doses, equipment_id, item, doses, was} (#196: a doser's doses changed)
                 -- equipment {action: par, par_id, item: "PAR", spot, value} (a PAR reading)
                 -- equipment {action: refilled, equipment_id, item} (#368: a CO₂ cylinder refilled;
                 --            how long a fill lasts is worked out from these)
                 -- observation {tags:[...], recheck_at?}
                 -- observation {kind: plant, plant_ids, plants:[names], observation: thriving|
                 --              new_growth|melting|yellowing|pinholes|algae|stunted|removed|other,
                 --              tags:[]} (a plant's health journal; sets the plant's status)
                 -- observation {kind: algae, algae, severity: light|moderate|heavy, area?,
                 --              tags:["Algae"]} (algae on the tank)
                 -- note {system: tank_created|tank_archived|tank_restored} (the tank's own)
                 -- note {system: setup_reviewed, changed:[parts], prev_checks} (All still
                 --       right on the setup review; prev_checks lets Undo put the checks back)
                 -- note {system: tasks_paused, task_ids, until} / {system: tasks_resumed, task_ids}
                 -- note {system: cadence_temp, task_id, interval_days, until} / {system: cadence_back, task_id}
                 -- note {system: course_finished, task_id, early?, prev_next_due?, prev_snoozed_until?}
                 --       ("Finished: …" at a course's last Done; "Finished early: …" from End early,
                 --       which Undo reopens)
                 -- note {system: task_done, task_id, task_done: true} ("Done: …", a task's
                 --       Done when nothing else logged it; Undo deletes it)
                 -- maintenance {actions:[task name], equipment_id?, prev_serviced_at?, task_id,
                 --       task_done: true} (a maintenance task's Done; with an item it's
                 --       serviced, and Undo puts last_serviced_at back)
photos           id, tank_id, event_id?, test_id?, path, thumb_path, width, height, taken_at
                 (from the photo's details, the day picked on upload, or its entry's date),
                 taken_at_set (the keeper changed it in the viewer: it no longer follows the entry),
                 in_timeline (off: left out of the tank's timeline, e.g. a close-up)
photo_livestock  photo_id, livestock_id (pets tagged in a photo)

water_sources    id, tank_id, name, kind(tap|well|ro|mix), note?, created_at (#315: the tank's
                 source water; its tests are never the tank's readings)
source_tests     id, source_id, tank_id, taken_at, note?, readings JSON [{parameter_id, value}]
                 (each in its tank parameter's stored unit), created_at

── Tasks ──────────────────────────────────────────────────────────────────────
tasks            id, tank_id, name, kind(water_change|test|maintenance|other|dosing|feeding|
                 top_off: a top-off reminder, told by its name; Done logs a top_off entry (#316)|
                 review: the setup review, one per tank, every 30/91/182 days or none when off;
                 done on its page, not by Mark done),
                 recurring, interval_days?, schedule_mode(completion|fixed|weekdays|after),
                 weekdays? ("1,3,5", 0 = Sunday), next_due?, ends_on? (no occurrences after
                 this day), snoozed_until? (this occurrence moved, later or sooner; also "Just this
                 one" from the form, #173), grace_days (0–3, #175: days late it can be and
                 still read ▲ Due, not ✕ Overdue),
                 temp_interval_days?, temp_until? (#171: every temp_interval_days for what's
                 done before temp_until, then interval_days again; History notes the start
                 and the return), temp_until_param? (#179: or sooner, once a test reads
                 this tank parameter in range, 0 for ammonia and nitrite), paused_from?,
                 paused_until? (#172: not due or notified until paused_until; then resumed
                 with its dates moved on), paused_until_param? (#179: or sooner, the same
                 way; History notes why it resumed), from_event_id? (#174:
                 the algae or health entry a treatment course was started from), plan_run_id? (#177:
                 a step of a treatment plan), trigger_kind?(water_change|dosing|maintenance|test),
                 trigger_offset_days?, trigger_product?, trigger_entry_id? (#178, schedule_mode
                 after: due trigger_offset_days after the latest such log, a dose of
                 trigger_product or any; next_due is null while it waits; trigger_entry_id is
                 the event or test it counts from, so editing its date moves it and deleting
                 it sets it waiting again; a follower's own log triggers nothing),
                 avoid_water_change (#178: due the day a water change is logged, it moves to
                 the next day by snoozed_until), equipment_id? (the item's service reminder: the
                 equipment form sets its cadence, and a logged service completes it),
                 open_form_on_done, product?, amount?, amount_unit? (a dosing or feeding
                 routine: Done logs the dose or feeding, and Undo removes it),
                 remind_at? (#180: when on its day it's pushed, and its time in the calendar
                 feed: null at the send time, before_lights, lights_off, or 'HH:MM'), created_at
plan_runs        id, tank_id, template (a starter's key, src/lib/plans.ts), name, started_on,
                 ends_on, ended_at?, ended_early, paused_task_ids (json: the tank's tasks it
                 held back, resumed when it ends early), from_event_id? (#177: a treatment
                 plan; its steps are tasks with plan_run_id; History notes plan_started,
                 plan_extended and plan_ended)
task_completions id, task_id, completed_at, event_id?,
                 prev_next_due?, prev_snoozed_until? (to undo),
                 skipped (Skip this one: passed over, not done; event_id is its
                 "Skipped" note in History, removed again by Undo)

── What's in the tank, and what it costs ──────────────────────────────────────
equipment        id, tank_id, type(filter|heater|light|co2|pump|skimmer|doser|other), brand?,
                 model?, specs JSON, schedule? JSON ({periods:[{on,off}], rampMin?}: when it
                 runs; null runs all day; a light's sets the tank's lights times and photoperiod),
                 installed_at?, last_serviced_at?, notes?, removed_at?, paused_at? (switched off
                 for a while on purpose, until Resume: in Needs attention meanwhile), barcode? (the product
                 barcode it was scanned from, as a GTIN), refill_alert (a CO₂ cylinder: an alert when it's
                 likely running low, from its refills; off until turned on), flow_ml_per_min? (#371: a
                 doser's pump rate, mL a minute, from a timed run the keeper measured; null until
                 calibrated), calibrated_at? (YYYY-MM-DD, the keeper's day), import_id?, created_at
auto_doses       id, tank_id, equipment_id (a doser), product, amount_ml, at ("HH:MM" in the
                 owner's time zone), seconds? (how long the pump runs), weekdays? ("1,3,5";
                 null is every day), paused, last_logged_on? (YYYY-MM-DD: the day of the last
                 dose Waterline logged, so a day's dose is logged once and one set up after its
                 time starts tomorrow), position, created_at (#196: what a doser doses on its
                 own; the scheduler logs each in History at its time as a dosing entry with
                 auto: true, and the doser's page and the Equipment tab show them; on a
                 calibrated doser (#371) seconds is always set and amount_ml is what that run
                 delivers at the pump's rate: seconds × flow_ml_per_min ÷ 60. Such an entry also
                 has seconds and rate (mL/min), and amount_was once the keeper recalculated it.
                 Equipment events: calibrated {rate, rate_was, changes, doses?, list?} and
                 recalculated {count, rate, from, to}; a doses event keeps list [{dose_id,
                 product, amountMl, at, seconds}], what the doser was set to then)
par_readings     id, tank_id, spot, x, y (0–100 across and front to back), value (µmol/m²/s),
                 note?, measured_at, created_at
livestock        id, tank_id, kind(fish|invert|coral), common_name, scientific_name?,
                 count, status(in_tank|quarantine), added_at?, source?, removed_at?,
                 nickname? (a pet: one animal, its own entry), notes?, photo_id?,
                 import_id?, created_at
plants           id, tank_id, name, scientific_name?, position(background|midground|
                 foreground|epiphyte|floating), status(thriving|melting|algae|other),
                 last_trimmed_at?, removed_at?, import_id?, photo_id? (the keeper's own), created_at
test_kits        id, user_id, name, param_key (ph|nh3|no2|no3|gh|kh|temp or custom:<name>),
                 steps JSON [{text, seconds?}] (a test's steps, timed ones run on the form),
                 created_at
products         id, user_id, name, url, note?, strength_mg_per_ml?, strength_of? (its strength for
                 the Dose → ppm calculator: mg per mL of what it adds), low_ml?, low_alert (#318: below
                 low_ml it's running low; an alert only when low_alert is on), created_at (saved reorder links)
product_stock    id, product_id, at, kind(set|refill), ml, note?, created_at (#318: what's left is the
                 latest set + refills since − doses logged in mL under the product's name since)
quick_favorites  id, user_id, tank_id? (null: every tank), label, kind(test|water_change|dosing|
                 feeding|maintenance|note), fields JSON (what the form opens with, as typed:
                 amountMode, amount, source, product, unit, food, actions[]), position, created_at
                 (Quick log favorites: pinned on Quick add, one tap to a form filled in, never saved
                 on its own)
dashboard_prefs  id, user_id, tank_id, trend_param_id?, priority JSON [parameter ids listed first],
                 hidden JSON [trends|recent|inTank|growing|live], created_at; unique (user_id, tank_id)
                 (a keeper's choices for a tank's dashboard; no row means the defaults)
maintenance_routines id, tank_id, name, steps JSON [{kind(test|water_change|dosing|feeding|
                 maintenance|note), label, fields}], position, created_at (a named sequence of log
                 steps, run one at a time; each logged step is an events/tests row like any other)
expenses         id, tank_id, date, amount_cents, currency (ISO 4217: the owner's preference
                 when it was added, kept when the preference changes, never converted; rows
                 saved before it existed took the owner's preference as it was at the upgrade),
                 category(livestock|plants|equipment|
                 consumables|other), what, note?, product_id?, equipment_id? (the item it
                 was for), receipt_path?,
                 receipt_type?(image/jpeg|application/pdf), import_id?, created_at

── Sharing ────────────────────────────────────────────────────────────────────
public_pages     tank_id, enabled, slug, show_readings, show_charts, show_photos,
                 show_activity, show_livestock, show_equipment, show_description,
                 show_timeline (photos in date order with the day, readings and changes between,
                 following the readings, pet names, livestock and activity switches),
                 show_pet_names, show_details (times, notes on entries, observations and the
                 schedule, for people helping diagnose), description?, question? (the keeper's
                 question to helpers), display_name, indexable, seo_title?,
                 seo_description?, og_photo_id?, og_plain, view_count
public_page_views tank_id, day, views
tank_members     id, tank_id, email, user_id? (once accepted), role(log|view), token_hash,
                 invited_by?, created_at, expires_at (7 days), accepted_at?, revoked_at? (removed,
                 cancelled, or left by the member; always pending until accepted on the link, or
                 by signing up when the share came before the account), left_at? (left by the
                 member themselves: the owner's Undo of Remove never brings them back, and it
                 only works for 10 minutes after a Remove)
                 (people a tank is shared with: "log" logs tests, water changes, dosing, notes,
                 photos and tasks done; "view" is read-only; only the owner changes setup;
                 one active row (accepted, not revoked) per tank and user_id, unique; removed
                 and expired rows stay as history)
photo_shares     id (slug), photo_id, include_note, include_tank, created_at, revoked_at?

── Data in and out ────────────────────────────────────────────────────────────
imports          id, user_id, tank_id, kind(livestock|plants|equipment|tests|
                 water_changes|dosing|maintenance|observations|notes|history|expenses),
                 file_name?, summary, created_at, undone_at?
exports          id, user_id, scope(tank|account), tank_id?, format(zip|csv), status,
                 progress, progress_text?, file_path?, file_name?, size?, summary?,
                 error?, created_at, expires_at?
assistant_tokens id, user_id, name, token_hash (SHA-256), hint (last 4), kind(assistant|sensor:
                 may only add readings), tank_ids JSON,
                 created_at, last_used_at? (read-only access for an AI assistant);
                 connected by signing in: client_id?, expires_at?, refresh_hash?,
                 refresh_expires_at?, prev_refresh_hash? (the refresh token it replaced:
                 a second use of it is refused as a replay and logged)
oauth_clients    id (client_id), name, redirect_uris JSON, secret_hash?, created_at
                 (apps that registered to connect by signing in)
calendar_feeds   token (the secret in /cal/<token>.ics), user_id (one each), created_at,
                 last_fetched_at?
oauth_codes      code_hash, client_id, user_id, redirect_uri, code_challenge (PKCE S256),
                 tank_ids JSON, expires_at, used_at? (one-time, 10 minutes)

── Server ─────────────────────────────────────────────────────────────────────
server_settings  singleton: email_provider?(mailgun|smtp), mailgun_api_key_enc?,
                 mailgun_domain?, mailgun_region(us|eu), smtp_host?, smtp_port?,
                 smtp_secure, smtp_user?, smtp_password_enc?, sender?,
                 google_client_id?, google_client_secret_enc?, admin_email?,
                 signup_mode?(admin|list|invited|open), allowed_emails?, share_invites (whether
                 sharing a tank lets a new address sign in, with list or invited; admins' shares do),
                 signup_paused (#299: with open, nobody new makes an account; people who have one,
                 the list, admins' invitations and admins' shares still sign in),
                 local_admin_username?, local_admin_password_hash?,
                 allow_public_pages, public_home_enabled, landing_enabled, landing_access? (#300: the product
                 homepage at /welcome for signed-out visitors, and the admin's line on who can join), sample_enabled
                 (#301: the made-up sample tank at /sample, never saved), about_operator?,
                 about_contact?, about_terms?, about_updated_at? (#302: the admin's words on /about), public_base_url?, ga4_id?,
                 consent_banner, search_console_tag?, scheduled_emails, update_check,
                 log_level(warn|info), log_debug_until?, stock_photos, species_care (care ranges
                 from FishBase, downloaded by the server into DATA_DIR/species-care.json),
                 barcode_lookup (what a scanned barcode is, asked by the server of Open Products
                 Facts and UPCitemdb), vapid_public_key?, vapid_private_key_enc? (Web Push keys,
                 made on first use)
stock_photos     name (the scientific name looked up), status(ok|none|failed), file?,
                 width?, height?, author?, license?, license_url?, page_url?, reason?,
                 fetched_at (species photos from Wikimedia Commons, kept in DATA_DIR/stock)
barcode_lookups  code (the GTIN scanned), status(ok|none|failed), title?, brand?, category?,
                 source?(Open Products Facts|UPCitemdb), source_url?, reason?, fetched_at (what a
                 product barcode is, asked once by the server when equipment is scanned, and kept)
sensor_readings  id, tank_id, parameter_id, value (stored units), at, source (the token's name),
                 token_id? (readings from probes and controllers, apart from tests: one a minute
                 per parameter, kept a year, never an alert by themselves; charts show each span's
                 average with its lowest and highest)
device_polls     id, user_id, tank_id, name (the readings' source), url (scheme, host, port, path),
                 kind (esphome | shelly: how it's spoken to), username?, password_enc?, sensors JSON
                 [{objectId (ESPHome's object id, or the name id where the device sends no object
                 id; a Shelly's "temperature_100"), nameId? ("<name>" or "<sub-device>/<name>", what
                 ESPHome 2026.1.3+ reads a sensor by: kept when found or first answered), name,
                 parameter (key or custom name), unit?}], created_at, last_polled_at?, last_ok_at?,
                 last_error? (devices with
                 their own web page, ESPHome's web server or a Shelly's RPC API (Gen2 and later, its
                 temperature and humidity sensors), that the scheduler reads every 5 minutes
                 and stores as sensor_readings with no token: Settings › Sensors › Read a device)
equipment_plugs  id, equipment_id (unique), tank_id, url (scheme, host, port, path), name?,
                 password_enc? (the Shelly app's password; user admin), switch_id (0), on?, watts?,
                 last_polled_at?, last_ok_at?, last_error?, hook_token? (unique: the plug reports
                 each switch to /plug-hook/<token>/on|off, webhooks set up on it when linked),
                 report_url? (Waterline's address for the plug, when not ORIGIN), hooks_at?,
                 hooks_error?, run_started_at?, run_planned_s? (Run for…), auto_off_s? (its auto-off),
                 paused_schedule_ids JSON (its schedules Pause switched off), created_at (a Shelly
                 plug, Gen2+ RPC API, an item runs from: off pauses the item and on resumes it, and
                 Pause and Resume switch it; a doser's is off between runs, and each run is a dosing
                 event with seconds and by: plug; not in backups)
sensor_hours     tank_id, parameter_id, hour ('YYYY-MM-DDTHH', UTC), n, total, lo, hi
                 (each hour of sensor samples in sum, primary key tank+parameter+hour; kept by
                 triggers on sensor_readings: a sample adds to its hour, a deleted one takes away,
                 and the hour goes with its last sample; lo/hi stay until then. Charts with spans
                 of an hour or more read these instead of the samples)
wishes           id, tank_id, kind(fish|invert|coral|plant|equipment), name, scientific_name?,
                 count, equipment_type?, note?, price_cents?, currency (of the price, as on
                 expenses), url?, created_at, added_at?
                 (the wish list; Add to tank writes the livestock, plant or equipment row,
                 its event and, when asked, the expense, then sets added_at)
deleted_entries  id (the entry's), tank_id, kind(test|event), deleted_by, deleted_at, snapshot JSON
                 (a test or event just deleted, kept ten minutes for the toast's Undo: the row,
                 its readings, its photos' rows, whose files stay on disk until it goes, and
                 what pointed at it: covers, share images, pets' and plants' photos, task
                 completions, courses and plans from it, routines counting from it. Only the
                 person who deleted it can restore it; the scheduler clears it after that,
                 with the photo files. Not in backups)
action_tokens    token_hash, task_id, action(done|snooze), due, expires_at, used_at?,
                 user_id? (who the reminder went to: the link acts as them)
email_log        id, user_id, key, created_at, error?, attempts, retry_at? (so nothing is
                 sent twice; pushes are "push:<key>"; a failed send is tried again at
                 retry_at, waiting longer each time, and given up after 6 tries)
logs             id, created_at, level(error|warn|info|debug), area, message, details?,
                 user_id?, ref?
```

Everything that belongs to a tank is deleted with it, and everything that belongs to a user with them. `import_id` ties rows to the import that added them, so an import is undone in one step.

Indexes: `tests(tank_id, taken_at)`, `test_readings(parameter_id)`, `sensor_readings(tank_id, parameter_id, at)`, `sensor_readings(at)`, `sensor_readings(parameter_id)`, `sensor_readings(token_id)` (where set), `task_completions(task_id, completed_at)`, `events(tank_id, occurred_at)`, `photos(tank_id, taken_at, id)`, `photos(event_id)`, `photos(test_id)`, `deleted_entries(deleted_at)`, `tasks(next_due)`, `expenses(tank_id, date)`, `public_pages(slug)`, `assistant_tokens(token_hash)`, `assistant_tokens(refresh_hash)`, plus one per `tank_id` or `user_id` foreign key.
