import { describe, expect, it } from "vitest";
import { backtestGroups, backtestStats, backtestsThisWeek } from "./backtest";

const t = (r: number | null, rulesFollowed: boolean | null = true) => ({ r, rulesFollowed });

describe("backtestStats", () => {
  it("is empty-safe", () => {
    expect(backtestStats([])).toMatchObject({ tests: 0, taken: 0, winRate: null, avgR: null, totalR: 0, rulesFollowedPct: null });
  });

  it("counts no-trade reps as tests but leaves them out of win rate and R", () => {
    expect(backtestStats([t(2), t(-1), t(null), t(-1)])).toMatchObject({
      tests: 4, taken: 3, noTrade: 1, wins: 1, losses: 2, winRate: 33.3, avgR: 0, totalR: 0,
    });
  });

  it("treats 0R as a trade that neither won nor lost", () => {
    expect(backtestStats([t(0), t(3)])).toMatchObject({ taken: 2, noTrade: 0, wins: 1, losses: 0, winRate: 50, avgR: 1.5 });
  });

  it("ignores unanswered rules questions", () => {
    expect(backtestStats([t(2, true), t(-1, false), t(-1, null)]).rulesFollowedPct).toBe(50);
  });
});

describe("backtestGroups", () => {
  it("splits by market, most tested first", () => {
    const rows = [{ ...t(2), m: "NAS100" }, { ...t(-1), m: "XAUUSD" }, { ...t(3), m: "XAUUSD" }];
    const g = backtestGroups(rows, (r) => r.m);
    expect(g.map((x) => [x.key, x.tests, x.totalR])).toEqual([["XAUUSD", 2, 2], ["NAS100", 1, 2]]);
  });
});

describe("backtestsThisWeek", () => {
  it("counts Monday to Sunday in UK time", () => {
    const now = new Date("2026-06-30T12:00:00Z"); // Tuesday, summer time
    const at = (created_at: string) => ({ created_at });
    // 23:30 UTC on Sunday is 00:30 on Monday in the UK.
    expect(backtestsThisWeek([at("2026-06-28T22:30:00Z"), at("2026-06-28T23:30:00Z"), at("2026-06-30T09:00:00Z")], now)).toBe(2);
  });
});
