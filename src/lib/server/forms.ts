// Form parsing shared by several actions.
import { fail } from "@sveltejs/kit";
import type { Refusal } from "$lib/forms";
import { TANK_TYPES, type TankType } from "./db/schema";
import { scheduleHours } from "$lib/equipment";
import { GROWING_STYLES, type GrowingStyle } from "$lib/types";
import { isDate, isTime, isValidTimeZone, utcToZoned, zonedToUtc } from "$lib/time";
import { parseNumber, toStored, type UnitPrefs } from "$lib/units";

export const str = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();

export function optStr(form: FormData, key: string, max = 2000): string | null {
  const s = str(form, key).slice(0, max);
  return s === "" ? null : s;
}

export function num(form: FormData, key: string, opts?: { commaDecimal?: boolean }): number | null {
  return parseNumber(form.get(key), opts);
}

/** What a number field says when its text isn't a number (#384). */
export const NOT_A_NUMBER = "Enter a number.";

/** Something was typed in a number field, and it isn't a number: refuse it, don't save it as empty. */
export const notNumber = (form: FormData, key: string, opts?: { commaDecimal?: boolean }) =>
  str(form, key) !== "" && num(form, key, opts) == null;

export interface FieldErrors {
  [field: string]: string;
}

/**
 * Turn a form down (#269), in the one shape every page reads with `refusal()`
 * from $lib/forms: a message for the whole form, or errors by field, and what
 * was typed. `refuse('par', { value: 'Enter the PAR reading.' })`,
 * `refuse('name', 'Enter a name.')`; both at once with
 * `refuse('entry', { message: 'Pick a valid date and time.', errors })`.
 */
export function refuse(
  form: string,
  errors: FieldErrors | string | { message: string; errors: FieldErrors },
  values: Record<string, unknown> = {},
  status = 400,
) {
  const refused: Refusal =
    typeof errors === "string"
      ? { form, message: errors, errors: {}, values }
      : typeof errors.errors === "object" // a field's error is always a string
        ? { form, message: String(errors.message ?? ""), errors: errors.errors as FieldErrors, values }
        : { form, message: "", errors: errors as FieldErrors, values };
  return fail(status, { refused });
}

export function parseTankForm(form: FormData, prefs: UnitPrefs) {
  const errors: FieldErrors = {};
  const name = str(form, "name").slice(0, 80);
  if (!name) errors.name = "Give the tank a name.";
  const type = str(form, "type") as TankType;
  if (!TANK_TYPES.includes(type)) errors.type = "Choose a type.";

  const volume = (key: string) => {
    const v = num(form, key);
    if (v == null) {
      if (notNumber(form, key)) errors[key] = NOT_A_NUMBER;
      return null;
    }
    if (v <= 0) errors[key] = "Enter a volume above 0.";
    // a new tank's form picks gal or L for itself (#396)
    const picked = str(form, "volumeUnit");
    const unitSystem = picked === "L" ? "metric" : picked === "gal" ? "imperial" : prefs.unitSystem;
    return toStored(v, "volume", { ...prefs, unitSystem });
  };
  const length = (key: string) => {
    const v = num(form, key);
    if (v == null) {
      if (notNumber(form, key)) errors[key] = NOT_A_NUMBER;
      return null;
    }
    if (v <= 0) errors[key] = "Enter a size above 0.";
    return toStored(v, "length", prefs);
  };
  const photoperiod = () => {
    const v = num(form, "photoperiodH");
    if (v == null) {
      if (notNumber(form, "photoperiodH")) errors.photoperiodH = NOT_A_NUMBER;
      return null;
    }
    if (v < 0 || v > 24) errors.photoperiodH = "Enter 0–24 hours.";
    return v;
  };
  const startDate = optStr(form, "startDate");
  if (startDate && !isDate(startDate)) errors.startDate = "Use a valid date.";
  // the lighting and CO₂ schedule: "HH:MM" or nothing
  const time = (key: string) => {
    const v = optStr(form, key, 5);
    if (v && !isTime(v)) errors[key] = "Use a time like 08:00.";
    return v;
  };
  const lightsOn = time("lightsOn");
  const lightsOff = time("lightsOff");
  // with both lights times set, the photoperiod is the hours between them
  const lightsHours = scheduleHours(lightsOn, lightsOff);
  // a planted tank's growing style (#81) and the water it's filled with; other types have no style
  const waterSource = ["tap", "rodi", "mix", "well"].includes(str(form, "waterSource"))
    ? str(form, "waterSource")
    : null;
  const style = str(form, "growingStyle") as GrowingStyle;
  const growingStyle =
    type === "planted" && GROWING_STYLES.includes(style) ? style : null;

  return {
    errors,
    values: {
      name,
      type,
      nominalVolumeL: volume("nominalVolume"),
      ...(form.has("actualVolume")
        ? { actualVolumeL: volume("actualVolume") }
        : {}),
      ...(form.has("length")
        ? {
            lengthCm: length("length"),
            widthCm: length("width"),
            heightCm: length("height"),
          }
        : {}),
      ...(form.has("startDate") ? { startDate } : {}),
      ...(form.has("notes") ? { notes: optStr(form, "notes") } : {}),
      ...(form.has("specBrand")
        ? {
            specBrand: optStr(form, "specBrand", 60),
            specModel: optStr(form, "specModel", 60),
            glass: optStr(form, "glass", 60),
            substrate: optStr(form, "substrate", 60),
            waterSource,
            // the light's schedule (#25) sets the photoperiod; else the lights' times, else the field
            photoperiodH: form.has("photoperiodFixed")
              ? photoperiod()
              : (lightsHours ?? photoperiod()),
            lightsOn,
            lightsOff,
            co2On: time("co2On"),
            co2Off: time("co2Off"),
            cycling: form.get("cycling") === "on",
          }
        : // the Add tank form: only when ticked (a form without the box leaves it alone)
          form.get("cycling") === "on"
          ? { cycling: true }
          : {}),
      // the Add tank form asks a planted tank both; Tank setup changes them (the style doesn't touch its parameters)
      ...(form.has("growingStyle") ? { growingStyle } : {}),
      // the Add tank form's shrimp tank (#319), for freshwater and planted tanks
      ...(!form.has("specBrand") && form.get("shrimp") === "on" && (type === "freshwater" || type === "planted") ? { shrimp: true } : {}),
      ...(form.has("waterSource") && !form.has("specBrand") ? { waterSource } : {}),
    },
  };
}

/**
 * When a log happened. Empty date/time = now. Future times are rejected
 * (a couple of minutes of clock skew is allowed).
 */
export function parseWhen(
  form: FormData,
  timeZone: string,
): { at: string } | { error: string } {
  const date = str(form, "date");
  const time = str(form, "time");
  if (!date && !time) return { at: new Date().toISOString() };
  const at = zonedToUtc(date, time, timeZone); // Invalid Date unless both are real
  if (Number.isNaN(at.getTime()))
    return { error: "Pick a valid date and time." };
  if (at.getTime() > Date.now() + 2 * 60_000)
    return { error: "Logs can't be in the future." };
  return { at: at.toISOString() };
}

/**
 * The day and time a form opens on: the ones picked in Quick add and carried
 * in the address (?date=&time=, #387), else now in the keeper's time zone.
 */
export function openedWhen(url: URL, timeZone: string): { date: string; time: string } {
  const date = url.searchParams.get("date") ?? "";
  const time = url.searchParams.get("time") ?? "";
  if (isDate(date) && isTime(time)) return { date, time };
  const now = utcToZoned(new Date(), timeZone);
  return { date: now.date, time: now.time };
}

export function parseTimeZone(value: string, fallback: string) {
  return value && isValidTimeZone(value) ? value : fallback;
}

/**
 * The form as posted, to fill it in again after an error: each field's text
 * (the first, when it's sent more than once), or every value for the fields
 * named in `multi`. Files are left out.
 */
export function formValues(form: FormData): Record<string, string>;
export function formValues(form: FormData, multi: readonly string[]): Record<string, string | string[]>;
export function formValues(form: FormData, multi: readonly string[] = []): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const k of new Set(form.keys())) {
    const all = form.getAll(k).filter((v): v is string => typeof v === "string");
    if (!all.length) continue;
    values[k] = multi.includes(k) ? all : all[0];
  }
  return values;
}
