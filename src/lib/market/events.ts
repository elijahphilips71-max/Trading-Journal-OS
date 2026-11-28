import { isMarketHoliday } from "./holidays";

/**
 * Big scheduled US news days, built in so the app works without a paid data feed.
 * Times are New York time. Update the Fed dates once a year from federalreserve.gov
 * and the CPI dates from bls.gov/schedule/news_release/cpi.htm.
 */
export type MarketEvent = {
  day: string;
  /** New York time, HH:MM. */
  timeNy: string;
  title: string;
  impact: "High" | "Medium" | "Low";
  explain: string;
  /** True when the date follows the usual pattern rather than an official list. */
  estimated?: boolean;
};

/** Fed (FOMC) interest rate decisions, announced at 2pm New York time. */
export const FOMC_DECISIONS = [
  "2026-01-28", "2026-03-18", "2026-04-29", "2026-06-17", "2026-07-29", "2026-09-16", "2026-10-28", "2026-12-09",
  // 2027 (Fed list of 12 Nov 2026). The October 2027 meeting has no rate decision.
  "2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09", "2027-07-28", "2027-09-15", "2027-11-17",
];

/** US inflation (CPI) releases, 8:30am New York time. Official BLS dates. */
export const CPI_RELEASES = [
  "2026-11-10", "2026-12-10",
  "2027-01-13", "2027-02-11", "2027-03-10", "2027-04-13", "2027-05-12", "2027-06-10",
  "2027-07-14", "2027-08-11", "2027-09-14", "2027-10-14", "2027-11-10", "2027-12-10",
];

const CPI = {
  timeNy: "08:30",
  title: "US inflation report (CPI)",
  impact: "High" as const,
  explain: "Shows how fast prices are rising in the US. It comes out before the market opens and often moves the whole market.",
};

const FED = {
  timeNy: "14:00",
  title: "Fed interest rate decision",
  impact: "High" as const,
  explain: "The US central bank sets interest rates. Prices can jump both ways in seconds, then the Fed chair speaks 30 minutes later.",
};

const JOBS = {
  timeNy: "08:30",
  title: "US jobs report",
  impact: "High" as const,
  explain: "How many jobs the US added last month. It comes out before the market opens, so the first hour can be wild.",
};

/** The jobs report usually comes out on the first Friday of the month (a day earlier if that Friday is a market holiday). */
export function jobsReportDay(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const toFriday = (5 - first.getUTCDay() + 7) % 7;
  const friday = new Date(Date.UTC(y, m - 1, 1 + toFriday));
  let day = friday.toISOString().slice(0, 10);
  if (isMarketHoliday(day)) day = new Date(friday.getTime() - 86400000).toISOString().slice(0, 10);
  return day;
}

export function eventsOn(day: string): MarketEvent[] {
  const out: MarketEvent[] = [];
  if (jobsReportDay(day.slice(0, 7)) === day) out.push({ day, ...JOBS, estimated: true });
  if (CPI_RELEASES.includes(day)) out.push({ day, ...CPI });
  if (FOMC_DECISIONS.includes(day)) out.push({ day, ...FED });
  return out;
}
