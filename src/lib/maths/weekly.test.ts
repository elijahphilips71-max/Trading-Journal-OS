import { describe, expect, it } from "vitest";
import { weekStart, weeklyTrades } from "./weekly";

describe("weekly trade limit", () => {
  it("finds the Monday of the UK week", () => {
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(weekStart("2026-12-03")).toBe("2026-11-30"); // Thursday
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday belongs to the week before
  });

  it("counts only this week's trades, in UK time", () => {
    const now = new Date("2026-12-02T12:00:00Z"); // Wed
    const trades = [
      { opened_at: "2026-11-30T15:00:00Z" }, // Mon
      { opened_at: "2026-11-29T23:30:00Z" }, // Sun night UK: last week
      { opened_at: "2026-12-01T20:00:00Z" }, // Tue
    ];
    expect(weeklyTrades(trades, now, 3)).toMatchObject({ used: 2, left: 1, full: false, from: "2026-11-30", to: "2026-12-06" });
    expect(weeklyTrades([...trades, { opened_at: "2026-12-02T10:00:00Z" }], now, 3)).toMatchObject({ used: 3, left: 0, full: true, over: false });
  });

  it("handles summer time at the week edge", () => {
    // 00:30 UK on Monday 29 June 2026 is 23:30 UTC on Sunday.
    expect(weeklyTrades([{ opened_at: "2026-06-28T23:30:00Z" }], new Date("2026-06-30T12:00:00Z"), 3).used).toBe(1);
  });
});
