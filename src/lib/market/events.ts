import { isMarketHoliday } from "./holidays";
import { londonTime, nyTime } from "./time";

/**
 * Big scheduled US and UK news days, built in so the app works without a paid data feed.
 * Update once a year: Fed dates from federalreserve.gov, US CPI from bls.gov/schedule/news_release/cpi.htm,
 * Bank of England from bankofengland.co.uk/monetary-policy/upcoming-mpc-dates and UK figures from ons.gov.uk/releasecalendar.
 */

/** The markets Elijah trades (as CFDs). */
export const MARKETS = ["Gold", "NAS100", "GBPUSD"] as const;
export type Market = (typeof MARKETS)[number];

export type MarketEvent = {
  day: string;
  /** When it comes out, as a real instant (show it in UK time). */
  at: Date;
  title: string;
  /** Which of your markets it moves. */
  markets: readonly Market[];
  impact: "High" | "Medium" | "Low";
  explain: string;
  /** True when the date follows the usual pattern rather than an official list. */
  estimated?: boolean;
};

const US = { zone: "ny" as const, markets: MARKETS };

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
  ...US,
  time: "08:30",
  title: "US inflation report (CPI)",
  impact: "High" as const,
  explain: "Shows how fast prices are rising in the US. It comes out before the market opens and often moves the whole market.",
};

const FED = {
  ...US,
  time: "14:00",
  title: "Fed interest rate decision",
  impact: "High" as const,
  explain: "The US central bank sets interest rates. Prices can jump both ways in seconds, then the Fed chair speaks 30 minutes later.",
};

const JOBS = {
  ...US,
  time: "08:30",
  title: "US jobs report",
  impact: "High" as const,
  explain: "How many jobs the US added last month. It comes out before the market opens, so the first hour can be wild.",
};

/** Bank of England interest rate decisions, 12:00 UK time. Official BoE list. */
export const BOE_DECISIONS = [
  "2026-12-17",
  "2027-02-04", "2027-03-18", "2027-04-29", "2027-06-17", "2027-07-29", "2027-09-16", "2027-11-04", "2027-12-16",
];

/** UK figures from the ONS, 7am UK time. Official dates; the ONS confirms them only a few months ahead. */
export const UK_CPI_RELEASES = ["2026-12-16", "2027-01-20", "2027-02-17", "2027-03-24"];
export const UK_GDP_RELEASES = ["2026-12-11", "2027-01-15", "2027-02-12"];
export const UK_JOBS_RELEASES = ["2026-12-15"];
/** The last day the UK figures above cover. After this, check an economic calendar. */
export const UK_DATES_UNTIL = "2027-03-24";

const UK = { zone: "uk" as const, markets: ["GBPUSD"] as const };

const BOE = {
  ...UK,
  time: "12:00",
  title: "Bank of England rate decision",
  impact: "High" as const,
  explain: "The UK central bank sets interest rates. The pound can jump in seconds.",
};
const UK_CPI = {
  ...UK,
  time: "07:00",
  title: "UK inflation report (CPI)",
  impact: "High" as const,
  explain: "How fast prices are rising in the UK. It moves the pound before London traders are even at their desks.",
};
const UK_GDP = {
  ...UK,
  time: "07:00",
  title: "UK economy report (GDP)",
  impact: "High" as const,
  explain: "Whether the UK economy grew or shrank last month. It can move the pound sharply.",
};
const UK_JOBS = {
  ...UK,
  time: "07:00",
  title: "UK jobs report",
  impact: "High" as const,
  explain: "UK unemployment and pay growth. Pay matters a lot to the Bank of England, so the pound reacts.",
};

type Template = { zone: "ny" | "uk"; time: string; title: string; markets: readonly Market[]; impact: MarketEvent["impact"]; explain: string };

function make(day: string, t: Template, estimated?: boolean): MarketEvent {
  const { zone, time, ...rest } = t;
  return { day, at: zone === "ny" ? nyTime(day, time) : londonTime(day, time), ...rest, ...(estimated ? { estimated } : {}) };
}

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

/** Every built-in news event on a day, earliest first. */
export function eventsOn(day: string): MarketEvent[] {
  const out: MarketEvent[] = [];
  if (UK_CPI_RELEASES.includes(day)) out.push(make(day, UK_CPI));
  if (UK_GDP_RELEASES.includes(day)) out.push(make(day, UK_GDP));
  if (UK_JOBS_RELEASES.includes(day)) out.push(make(day, UK_JOBS));
  if (BOE_DECISIONS.includes(day)) out.push(make(day, BOE));
  if (jobsReportDay(day.slice(0, 7)) === day) out.push(make(day, JOBS, true));
  if (CPI_RELEASES.includes(day)) out.push(make(day, CPI));
  if (FOMC_DECISIONS.includes(day)) out.push(make(day, FED));
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** True when the event moves every market you trade (US news), not just one. */
export const hitsAll = (e: MarketEvent) => MARKETS.every((m) => e.markets.includes(m));

/** "Gold, NAS100 and GBPUSD" or "GBPUSD". */
export function marketList(ms: readonly Market[]) {
  return ms.length <= 1 ? (ms[0] ?? "") : `${ms.slice(0, -1).join(", ")} and ${ms[ms.length - 1]}`;
}
