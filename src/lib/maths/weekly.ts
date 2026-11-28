import { addDays, londonDay } from "./dates";

/**
 * Most new trades allowed in one week (Monday to Sunday, UK time).
 * Change this one number to change the limit everywhere in the app.
 */
export const MAX_TRADES_PER_WEEK = 3;

/** The Monday (YYYY-MM-DD) of the UK week that `day` falls in. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

export type WeekLimit = { used: number; max: number; left: number; full: boolean; over: boolean; from: string; to: string };

/** How many trades were opened this UK week, against the weekly limit. */
export function weeklyTrades(trades: { opened_at: string }[], now: Date, max = MAX_TRADES_PER_WEEK): WeekLimit {
  const from = weekStart(londonDay(now));
  const to = addDays(from, 6);
  const used = trades.filter((t) => {
    const day = londonDay(t.opened_at);
    return day >= from && day <= to;
  }).length;
  return { used, max, left: Math.max(max - used, 0), full: used >= max, over: used > max, from, to };
}
