import { z } from "zod";

// IRS standard mileage rates, in dollars per mile. Each rate applies from its
// effective date until the next one starts. The last rate carries forward, so
// a new year keeps using it until a newer rate is added in Settings.
export type MileageRate = { effectiveFrom: string; rate: number };

export const DEFAULT_MILEAGE_RATES: readonly MileageRate[] = [
  { effectiveFrom: "2026-01-01", rate: 0.725 },
  { effectiveFrom: "2026-07-01", rate: 0.76 },
];

export const MAX_MILEAGE_RATE = 5;

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export const mileageRatesSchema = z.array(z.object({
  effectiveFrom: z.string().refine(isCalendarDate, "Enter a valid effective date"),
  rate: z.number().finite()
    .positive("Rate must be greater than $0")
    .max(MAX_MILEAGE_RATE, `Rate must be $${MAX_MILEAGE_RATE} per mile or less`),
}).strict())
  .min(1, "Keep at least one mileage rate")
  .max(100, "Too many mileage rates")
  .refine(rates => new Set(rates.map(r => r.effectiveFrom)).size === rates.length,
    "Each effective date can be used only once");

const sortRates = (rates: readonly MileageRate[]) =>
  [...rates].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

/** Parse the stored setting. Returns the first problem found, or sorted rates. */
export function validateMileageRates(value: unknown):
  { ok: true; rates: MileageRate[] } | { ok: false; error: string } {
  let candidate = value;
  if (typeof value === "string") {
    try { candidate = JSON.parse(value); }
    catch { return { ok: false, error: "Mileage rates must be valid JSON" }; }
  }
  const parsed = mileageRatesSchema.safeParse(candidate);
  return parsed.success
    ? { ok: true, rates: sortRates(parsed.data) }
    : { ok: false, error: parsed.error.issues[0].message };
}

/** Rates from the settings store; the built-in rates if none are saved. */
export function readMileageRates(stored: string | undefined): MileageRate[] {
  const result = stored ? validateMileageRates(stored) : null;
  return result?.ok ? result.rates : sortRates(DEFAULT_MILEAGE_RATES);
}

/** Today in the user's own time zone (toISOString would give the UTC date). */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The date that decides the rate: the expense date, or for prepaid/undated
 * items the report's submitted date, or today while the report is a draft.
 */
export function mileageDate(itemDate: string | undefined, dateSubmitted: string | undefined, today = localToday()): string {
  if (itemDate && isCalendarDate(itemDate)) return itemDate;
  if (dateSubmitted && isCalendarDate(dateSubmitted)) return dateSubmitted;
  return today;
}

/** Latest rate in effect on `date`; the earliest known rate for older dates. */
export function rateForDate(rates: readonly MileageRate[], date: string): number {
  const sorted = sortRates(rates);
  let current = sorted[0].rate;
  for (const entry of sorted) if (entry.effectiveFrom <= date) current = entry.rate;
  return current;
}

/** Miles times rate, rounded to the cent (nudged past binary-fraction error). */
export function mileageAmount(miles: number, rate: number): number {
  return Math.round(miles * rate * 100 + 1e-6) / 100;
}

const sameCents = (a: number, b: number) => Math.abs(a - b) < 0.0051;

/**
 * The rate a stored amount was actually calculated with. Saved amounts are
 * never recalculated, so this may differ from today's rate for the date.
 */
export function rateUsed(miles: number, amountUsd: number, dateRate: number, rates: readonly MileageRate[]): number {
  const known = [dateRate, ...rates.map(r => r.rate), ...DEFAULT_MILEAGE_RATES.map(r => r.rate)];
  return known.find(rate => sameCents(mileageAmount(miles, rate), amountUsd))
    ?? Math.round((amountUsd / miles) * 10000) / 10000;
}

/** $0.725, $0.76, $0.70: at least two decimals, up to four. */
export function formatRate(rate: number): string {
  return `$${rate.toFixed(4).replace(/0{1,2}$/, "")}`;
}
