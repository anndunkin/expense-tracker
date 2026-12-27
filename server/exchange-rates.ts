import type { DailyExchangeRate } from "@shared/schema";

const API = "https://api.frankfurter.dev/v2";

/**
 * The European Central Bank reference rate for a date, in dollars per unit.
 * ECB does not publish every currency (AED, for one); those use the service's
 * rate combined from other central banks.
 */
export async function fetchDailyRate(code: string, date: string): Promise<DailyExchangeRate | null> {
  for (const source of ["/providers/ecb", ""]) {
    const res = await fetch(`${API}${source}/rate/${code}/USD?date=${date}`, { signal: AbortSignal.timeout(10_000) });
    if (res.status === 404 || res.status === 422) continue;
    if (!res.ok) throw new Error(`Exchange rate service returned ${res.status}`);
    const data = await res.json() as { date?: unknown; rate?: unknown };
    if (typeof data.rate !== "number" || !Number.isFinite(data.rate) || data.rate <= 0 || typeof data.date !== "string") {
      throw new Error("Unexpected exchange rate response");
    }
    return { currencyCode: code, date, rateDate: data.date, rateToUsd: data.rate };
  }
  return null;
}

/** False while a rate for that very day could still be published. */
export function isRateFinal(rate: DailyExchangeRate, now = Date.now()) {
  return rate.rateDate === rate.date || now - Date.parse(`${rate.date}T00:00:00Z`) >= 2 * 86_400_000;
}
