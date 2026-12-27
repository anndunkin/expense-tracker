import { isCalendarDate, localToday, mileageDate } from "./mileage";

// Exchange-rate rules for expense items. No foreign currency is saved at
// exactly 1, so that value (the database default) means the rate is missing.
export interface CurrencyItem {
  date?: string | null;
  currency?: string | null;
  amount?: number | null;
  amountUsd?: number | null;
  exchangeRate?: number | null;
  isMileage?: boolean | null;
}

export const isForeign = (i: CurrencyItem) => !!i.currency && i.currency !== "USD" && !i.isMileage;

export const isRateMissing = (i: CurrencyItem) =>
  isForeign(i) && (!i.exchangeRate || i.exchangeRate === 1);

/** Missing a rate and not yet converted, so it is safe to fill in automatically. */
export const isRatePending = (i: CurrencyItem) => isRateMissing(i) && !i.amountUsd;

/** Converts at the given rate. With no rate, USD stays 0 rather than being guessed. */
export function convert(amount: number | null | undefined, rate: number | undefined) {
  if (!rate) return { exchangeRate: 1, amountUsd: 0 };
  return { exchangeRate: rate, amountUsd: Math.round((amount ?? 0) * rate * 100) / 100 };
}

/** The item's own saved rate wins; the looked-up rate is used only when it has none. */
export const rateForAmountEdit = (i: CurrencyItem, lookedUp: number | undefined) =>
  !isForeign(i) ? 1 : isRateMissing(i) ? lookedUp : i.exchangeRate!;

/** First day the European Central Bank published reference rates. */
export const FIRST_RATE_DATE = "1999-01-04";

export const isRateDate = (date: string, today = localToday()) =>
  isCalendarDate(date) && date >= FIRST_RATE_DATE && date <= today;

/**
 * The day whose exchange rate applies: the expense date. Prepaid items follow
 * the same rule as mileage, and future dates use today's rate.
 */
export function rateDay(itemDate: string | null | undefined, dateSubmitted: string | undefined, today = localToday()) {
  const date = mileageDate(itemDate ?? undefined, dateSubmitted, today);
  return date > today ? today : date;
}
