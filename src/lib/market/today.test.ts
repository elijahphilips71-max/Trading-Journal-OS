import { describe, expect, it } from "vitest";
import { eventsOn, jobsReportDay } from "./events";
import { ukClock, nyTime } from "./time";
import { dayBanner, dayTimeline, marketSession, tradeVerdict } from "./today";

describe("New York times in UK time", () => {
  it("handles both clocks", () => {
    expect(ukClock(nyTime("2026-11-30", "09:30"))).toBe("14:30"); // both on winter time
    expect(ukClock(nyTime("2026-06-15", "09:30"))).toBe("14:30"); // both on summer time
    expect(ukClock(nyTime("2026-03-16", "09:30"))).toBe("13:30"); // US changed, UK not yet
    expect(ukClock(nyTime("2026-10-26", "09:30"))).toBe("13:30"); // UK changed back, US not yet
  });
});

describe("market session", () => {
  it("knows holidays, weekends and half days", () => {
    expect(marketSession("2026-11-26").open).toBe(false);
    expect(marketSession("2026-11-28").open).toBe(false);
    const half = marketSession("2026-11-27");
    expect(half.open && ukClock(half.closeAt)).toBe("18:00");
    const normal = marketSession("2026-11-30");
    expect(normal.open && ukClock(normal.closeAt)).toBe("21:00");
  });
});

describe("news days", () => {
  it("finds the jobs report and Fed days", () => {
    expect(jobsReportDay("2026-12")).toBe("2026-12-04");
    expect(jobsReportDay("2026-07")).toBe("2026-07-02"); // 3 July is a market holiday
    expect(eventsOn("2026-12-09").map((e) => e.title)).toEqual(["Fed interest rate decision"]);
    expect(eventsOn("2026-12-08")).toEqual([]);
    expect(eventsOn("2026-12-10").map((e) => e.title)).toEqual(["US inflation report (CPI)"]);
    expect(eventsOn("2027-01-27").map((e) => e.title)).toContain("Fed interest rate decision");
    expect(eventsOn("2027-10-27")).toEqual([]); // strategy-only meeting, no decision
  });
});

describe("timeline and verdict", () => {
  it("reddens the window around the Fed", () => {
    const segs = dayTimeline("2026-12-09", eventsOn("2026-12-09"));
    const news = segs.find((s) => s.tone === "bad" && s.label.startsWith("Fed"));
    expect(news && `${ukClock(news.start)}-${ukClock(news.end)}`).toBe("18:45-19:30");
    for (let i = 1; i < segs.length; i++) expect(segs[i].start.getTime()).toBe(segs[i - 1].end.getTime());
  });

  it("gives one plain answer", () => {
    const base = { earningsSoon: [], bias: null, ukTime: ukClock };
    expect(tradeVerdict({ ...base, day: "2026-11-26", events: [] }).title).toBe("Sit out");
    const jobs = tradeVerdict({ ...base, day: "2026-12-04", events: eventsOn("2026-12-04") });
    expect(jobs.title).toBe("Sit out");
    expect(jobs.why).toContain("US jobs report at 13:30 UK");
    expect(tradeVerdict({ ...base, day: "2026-12-09", events: eventsOn("2026-12-09") }).why).toContain("Fed interest rate decision at 19:00 UK");
    expect(tradeVerdict({ ...base, day: "2026-12-01", events: [], earningsSoon: ["NVDA"] }).why).toContain("Skip NVDA");
    expect(tradeVerdict({ ...base, day: "2026-12-01", events: [] }).title).toBe("Trade day");
  });
});

describe("home screen banner", () => {
  const banner = (day: string) => dayBanner(day, eventsOn(day), ukClock);

  it("stays hidden on normal days and weekends", () => {
    expect(banner("2026-12-01")).toBeNull();
    expect(banner("2026-11-28")).toBeNull();
  });

  it("names the news and its UK time", () => {
    const cpi = banner("2026-12-10");
    expect(cpi?.title).toBe("No-trade day");
    expect(cpi?.reasons).toEqual([expect.objectContaining({ label: "US inflation report (CPI)", ukTime: "13:30" })]);
    expect(banner("2026-12-09")?.reasons[0]).toMatchObject({ label: "Fed interest rate decision", ukTime: "19:00" });
  });

  it("flags holidays and half days", () => {
    expect(banner("2026-11-26")).toMatchObject({ tone: "bad", reasons: [{ label: "US market holiday: Thanksgiving", ukTime: null }] });
    expect(banner("2026-12-24")).toMatchObject({ tone: "warn", reasons: [{ label: "Half day (Christmas Eve)", ukTime: "18:00" }] });
  });
});

describe("UK news for GBPUSD", () => {
  it("knows the Bank of England and ONS dates, in UK time", () => {
    const boe = eventsOn("2026-12-17");
    expect(boe.map((e) => [e.title, ukClock(e.at), e.markets.join(",")])).toEqual([["Bank of England rate decision", "12:00", "GBPUSD"]]);
    expect(eventsOn("2026-12-16").map((e) => e.title)).toEqual(["UK inflation report (CPI)"]);
    expect(ukClock(eventsOn("2027-03-24")[0].at)).toBe("07:00"); // UK still on winter time
    expect(eventsOn("2027-06-17").map((e) => ukClock(e.at))).toEqual(["12:00"]); // summer time
  });

  it("lists US news as moving all three markets", () => {
    expect(eventsOn("2026-12-10")[0].markets).toEqual(["Gold", "NAS100", "GBPUSD"]);
  });

  it("flags only GBPUSD on UK news days", () => {
    const b = dayBanner("2026-12-17", eventsOn("2026-12-17"), ukClock);
    expect(b).toMatchObject({ tone: "warn", title: "No GBPUSD trades today", reasons: [{ ukTime: "12:00", markets: "GBPUSD" }] });
    const v = tradeVerdict({ day: "2026-12-17", events: eventsOn("2026-12-17"), earningsSoon: [], bias: null, ukTime: ukClock });
    expect(v.key).toBe("careful");
    expect(v.why).toContain("Skip GBPUSD: Bank of England rate decision at 12:00 UK.");
    // UK news doesn't redden the US session timeline.
    expect(dayTimeline("2026-12-17", eventsOn("2026-12-17")).some((s) => s.label.startsWith("Bank"))).toBe(false);
  });

  it("still says no-trade day when US news lands too", () => {
    expect(dayBanner("2026-12-09", eventsOn("2026-12-09"), ukClock)?.reasons[0].markets).toBe("Gold, NAS100 and GBPUSD");
  });
});
