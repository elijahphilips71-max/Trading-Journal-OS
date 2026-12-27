import { addDays, londonDay } from "./dates";
import { round } from "./round";
import { weekStart } from "./weekly";

/** Backtests to aim for each week (Monday to Sunday, UK time). */
export const BACKTESTS_PER_WEEK = 10;
/** Enough backtests for a rough first look at whether the rules work. */
export const BACKTEST_GOAL = 50;
/** Biggest result either way that looks like a real one, not a typo. */
export const MAX_BACKTEST_R = 50;

/** The fields of a backtest the maths needs. `r` is null when there was no trade. */
export type BacktestResult = { r: number | null; rulesFollowed: boolean | null };

export type BacktestStats = {
  /** Every rep, including "no trade". */
  tests: number;
  taken: number;
  noTrade: number;
  wins: number;
  losses: number;
  /** 0–100, of trades taken. Break-even counts as neither win nor loss. */
  winRate: number | null;
  avgR: number | null;
  totalR: number;
  /** 0–100, of tests where the rules question was answered. */
  rulesFollowedPct: number | null;
};

export function backtestStats(tests: BacktestResult[]): BacktestStats {
  const rs = tests.flatMap((t) => (t.r == null ? [] : [t.r]));
  const answered = tests.filter((t) => t.rulesFollowed != null);
  const wins = rs.filter((r) => r > 0).length;
  const total = rs.reduce((s, r) => s + r, 0);
  return {
    tests: tests.length,
    taken: rs.length,
    noTrade: tests.length - rs.length,
    wins,
    losses: rs.filter((r) => r < 0).length,
    winRate: rs.length ? round((wins / rs.length) * 100, 1) : null,
    avgR: rs.length ? round(total / rs.length, 2) : null,
    totalR: round(total, 2),
    rulesFollowedPct: answered.length ? round((answered.filter((t) => t.rulesFollowed).length / answered.length) * 100, 1) : null,
  };
}

/** Stats for each group, biggest group first. */
export function backtestGroups<T extends BacktestResult>(tests: T[], keyOf: (t: T) => string): (BacktestStats & { key: string })[] {
  const groups = new Map<string, T[]>();
  for (const t of tests) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t]);
  return [...groups].map(([key, list]) => ({ key, ...backtestStats(list) })).sort((a, b) => b.tests - a.tests || a.key.localeCompare(b.key));
}

/** How many backtests were logged this UK week. */
export function backtestsThisWeek(tests: { created_at: string }[], now: Date): number {
  const from = weekStart(londonDay(now));
  const to = addDays(from, 6);
  return tests.filter((t) => {
    const day = londonDay(t.created_at);
    return day >= from && day <= to;
  }).length;
}
