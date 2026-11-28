import { US_EARLY_CLOSES, US_MARKET_HOLIDAYS } from "./holidays";
import { hitsAll, marketList, type MarketEvent } from "./events";
import { addMinutes, nyTime } from "./time";
import { isWeekend } from "../playbook";
import type { Verdict } from "../playbook";

export type Session =
  | { open: false; reason: string }
  | { open: true; openAt: Date; closeAt: Date; earlyClose: string | null };

/** US market hours for a day, as real instants (show them in UK time). */
export function marketSession(day: string): Session {
  if (isWeekend(day)) return { open: false, reason: "Weekend. The US market is closed." };
  const holiday = US_MARKET_HOLIDAYS[day];
  if (holiday) return { open: false, reason: `US market holiday: ${holiday}.` };
  const early = US_EARLY_CLOSES[day] ?? null;
  return { open: true, openAt: nyTime(day, "09:30"), closeAt: nyTime(day, early ? "13:00" : "16:00"), earlyClose: early };
}

export type Tone = "best" | "ok" | "quiet" | "bad" | "info";
export type Segment = { key: string; label: string; start: Date; end: Date; tone: Tone; note: string };

/** The trading day split into windows, with news events shifting or reddening them. */
export function dayTimeline(day: string, events: MarketEvent[]): Segment[] {
  const s = marketSession(day);
  if (!s.open) return [];
  const ny = (t: string) => nyTime(day, t);
  let segs: Segment[] = s.earlyClose
    ? [
        { key: "rush", label: "Opening rush", start: ny("09:30"), end: ny("10:00"), tone: "bad", note: "Hands off. Prices jump around while orders flood in." },
        { key: "morning", label: "Morning", start: ny("10:00"), end: ny("12:00"), tone: "best", note: "Half day: quieter than usual. Only clean setups." },
        { key: "last", label: "Last hour (early close)", start: ny("12:00"), end: ny("13:00"), tone: "ok", note: "Market shuts early today." },
      ]
    : [
        { key: "rush", label: "Opening rush", start: ny("09:30"), end: ny("10:00"), tone: "bad", note: "Hands off. Prices jump around while orders flood in." },
        { key: "morning", label: "NY morning", start: ny("10:00"), end: ny("11:30"), tone: "best", note: "Best window. The day's direction usually shows here." },
        { key: "lunch", label: "Lunch lull", start: ny("11:30"), end: ny("13:30"), tone: "quiet", note: "Quiet. Moves are small and fake-outs are common." },
        { key: "afternoon", label: "Afternoon", start: ny("13:30"), end: ny("15:00"), tone: "ok", note: "OK. Volume comes back." },
        { key: "last", label: "Last hour", start: ny("15:00"), end: ny("16:00"), tone: "best", note: "Best for swing trades: you see how the day's candle closes." },
      ];
  segs.push({ key: "after", label: "After close", start: s.closeAt, end: addMinutes(s.closeAt, 30), tone: "info", note: "Journal your trades and plan tomorrow." });

  // Only news that moves every market reshapes the day; UK-only news is flagged for GBPUSD instead.
  for (const e of events) {
    const at = e.at;
    if (e.impact !== "High" || !hitsAll(e)) continue;
    if (at <= s.openAt) {
      // Pre-market news: the opening rush gets even wilder.
      segs = segs.map((g) => (g.key === "rush" ? { ...g, note: `${e.title} came out before the open. Expect big swings. Hands off.` } : g));
      continue;
    }
    // During the day: hands off from 15 minutes before to 30 minutes after.
    const from = addMinutes(at, -15);
    const to = addMinutes(at, 30);
    const out: Segment[] = [];
    for (const g of segs) {
      if (g.end <= from || g.start >= to) {
        out.push(g);
        continue;
      }
      if (g.start < from) out.push({ ...g, end: from });
      out.push({ key: `news-${g.key}`, label: e.title, start: from > g.start ? from : g.start, end: to < g.end ? to : g.end, tone: "bad", note: "Hands off around the news." });
      if (g.end > to) out.push({ ...g, key: `${g.key}-after`, start: to });
    }
    segs = out;
  }
  return segs;
}

export type DayVerdict = { key: "trade" | "careful" | "wait" | "sit_out"; title: string; tone: "ok" | "warn" | "bad"; why: string };

export function tradeVerdict(args: {
  day: string;
  events: MarketEvent[];
  /** Tickers with earnings within 2 trading days. null = not known (no data key). */
  earningsSoon: string[] | null;
  bias: Verdict | null;
  ukTime: (d: Date) => string;
}): DayVerdict {
  const s = marketSession(args.day);
  if (!s.open) return { key: "sit_out", title: "Sit out", tone: "bad", why: s.reason };
  if (args.bias?.key === "sit_out") return { key: "sit_out", title: "Sit out", tone: "bad", why: `Your bias says sit out. ${args.bias.why}` };

  const high = args.events.filter((e) => e.impact === "High" && hitsAll(e));
  const pre = high.find((e) => e.at <= s.openAt);
  const during = high.find((e) => e.at > s.openAt);
  const notes: string[] = [];
  for (const e of args.events.filter((x) => x.impact === "High" && !hitsAll(x)))
    notes.push(`Skip ${marketList(e.markets)}: ${e.title} at ${args.ukTime(e.at)} UK.`);
  if (args.earningsSoon?.length) notes.push(`Skip ${args.earningsSoon.join(", ")}: earnings within 2 days.`);
  if (s.earlyClose) notes.push(`Half day (${s.earlyClose}): the market shuts at ${args.ukTime(s.closeAt)} UK.`);
  if (args.bias && args.bias.key !== "buys") notes.push(`Your bias: ${args.bias.title.toLowerCase()}.`);

  // Your plan: sit out days with big scheduled news.
  const big = [pre, during].filter((e): e is MarketEvent => !!e);
  if (big.length) {
    const list = big.map((e) => `${e.title} at ${args.ukTime(e.at)} UK`).join(" and ");
    return {
      key: "sit_out",
      title: "Sit out",
      tone: "bad",
      why: [`${list}. Big news makes prices jump both ways, so your plan is no new trades today.`, ...notes].join(" "),
    };
  }
  if (notes.length) return { key: "careful", title: "Trade carefully", tone: "warn", why: notes.join(" ") };
  return { key: "trade", title: "Trade day", tone: "ok", why: "No big news today. Follow your plan and only take A+ setups." };
}

/** A short plain-English plan for the day. Process only, never what to buy. */
export function gamePlan(v: DayVerdict, bias: Verdict | null, timeline: Segment[], ukTime: (d: Date) => string): string[] {
  if (v.key === "sit_out") return ["No trades today. Use the time to review last week's trades and mark key levels on Gold, NAS100 and GBPUSD."];
  const plan: string[] = [];
  if (!bias) plan.push("Do Step 1 first: check the daily chart and save your bias.");
  const best = timeline.filter((s) => s.tone === "best");
  if (best.length) plan.push(`Look at charts in the best windows: ${best.map((s) => `${ukTime(s.start)}–${ukTime(s.end)}`).join(" and ")} UK.`);
  plan.push("Only enter if every box on your setup checklist is ticked. Set your stop order straight away.");
  plan.push("Log the trade straight after. It takes 20 seconds.");
  return plan;
}

export type DayBanner = {
  /** "bad" = no new trades; "warn" = you can trade, with care. */
  tone: "bad" | "warn";
  title: string;
  reasons: { label: string; ukTime: string | null; explain: string; markets: string }[];
};

const ALL = "Gold, NAS100 and GBPUSD";

/**
 * The home screen banner for a trading day: shown only for US market holidays,
 * half days and high-impact US or UK news. Null on a normal day (or a weekend).
 */
export function dayBanner(day: string, events: MarketEvent[], ukTime: (d: Date) => string): DayBanner | null {
  if (isWeekend(day)) return null;
  const s = marketSession(day);
  if (!s.open)
    return {
      tone: "bad",
      title: "No-trade day",
      reasons: [{ label: s.reason.replace(/\.$/, ""), ukTime: null, explain: "US markets are shut, so prices are thin and jumpy.", markets: ALL }],
    };
  const high = events.filter((e) => e.impact === "High");
  const reasons: DayBanner["reasons"] = high.map((e) => ({ label: e.title, ukTime: ukTime(e.at), explain: e.explain, markets: marketList(e.markets) }));
  if (s.earlyClose)
    reasons.push({ label: `Half day (${s.earlyClose})`, ukTime: ukTime(s.closeAt), explain: "US markets close 3 hours early, at this time UK.", markets: ALL });
  if (!reasons.length) return null;
  if (high.some(hitsAll)) return { tone: "bad", title: "No-trade day", reasons };
  const ukOnly = high.filter((e) => !hitsAll(e));
  if (ukOnly.length) return { tone: "warn", title: `No ${marketList([...new Set(ukOnly.flatMap((e) => e.markets))])} trades today`, reasons };
  return { tone: "warn", title: "Half day: trade with care", reasons };
}
