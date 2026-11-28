"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CheckIcon } from "@/components/icons";

export type ChecklistProps = {
  /** UK day the ticks belong to. They clear themselves the next day. */
  day: string;
  riskLow: string;
  riskHigh: string;
  balance: string;
  /** e.g. "No-trade day: US inflation report (CPI) at 13:30 UK", or null on a normal day. */
  newsWarning: string | null;
  /** A softer note, e.g. "No GBPUSD trades today: Bank of England rate decision at 12:00 UK." */
  newsHint?: string | null;
  week: { used: number; max: number; full: boolean };
};

type Item = { key: string; text: string; hint: string };

function items(p: ChecklistProps): Item[] {
  return [
    { key: "bias", text: "Daily and 4-hour charts agree on my bias", hint: "Bias = the direction the market is leaning. Both charts must point the same way." },
    { key: "liquidity", text: "I've marked the liquidity", hint: "Liquidity = the obvious old highs and lows, where lots of stop orders sit." },
    { key: "sweep", text: "Price swept liquidity against my bias", hint: "For a buy: price dipped under an old low, then snapped back up." },
    { key: "structure", text: "Change in structure on the 1H or 4H", hint: "For a buy: after the sweep, a candle closed above the last swing high." },
    { key: "entry", text: "Limit entry at the FVG or order block", hint: "FVG (fair value gap) = the gap the big move left. Order block = the last candle before that move. Set a limit order there, don't chase." },
    { key: "stop", text: "Stop goes beyond the sweep", hint: "For a buy: just under the lowest point of the sweep." },
    { key: "target", text: "Target is the opposite liquidity, at 2R or more", hint: "2R = you could win at least twice what you risk. If the old high is closer than that, skip it." },
    { key: "risk", text: `Risk is 1–2%: ${p.riskLow}–${p.riskHigh}`, hint: `That's on your ${p.balance} paper account. The log form works out your position size for you.` },
    {
      key: "news",
      text: "No big news today for this market",
      hint: p.newsWarning ?? p.newsHint ?? "Nothing big built in for today. Glance at Trade today? to be sure.",
    },
    {
      key: "week",
      text: `Under my ${p.week.max} trades this week`,
      hint: p.week.full ? `You've already taken ${p.week.used}. Your rule says wait until Monday.` : `You've taken ${p.week.used} of ${p.week.max} so far (Mon–Sun).`,
    },
  ];
}

const storeKey = (day: string) => `osj-checklist-${day}`;
const EVENT = "osj-checklist";
// Fallback when the browser blocks storage (private mode): ticks last until the page closes.
const memory = new Map<string, string>();

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? "[]";
  } catch {
    return memory.get(key) ?? "[]";
  }
}

function write(key: string, value: string) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function parse(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function PreTradeChecklist(p: ChecklistProps) {
  const list = items(p);
  const key = storeKey(p.day);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "[]");
  const ticked = parse(raw);
  const save = (next: string[]) => write(key, JSON.stringify(next));
  const toggle = (k: string) => save(ticked.includes(k) ? ticked.filter((x) => x !== k) : [...ticked, k]);

  const done = list.filter((i) => ticked.includes(i.key)).length;
  const all = done === list.length;
  const blocked = !!p.newsWarning || p.week.full;

  return (
    <>
      <div className="card">
        <span className="font-bold">Step 3: tick every box before you enter</span>
        <span className="muted" style={{ lineHeight: 1.5 }}>
          Go through this with the chart open. If you can&apos;t honestly tick one, skip the trade. Missing a trade costs nothing.
        </span>
        {blocked && (
          <div className="notice bad" role="status">
            {p.newsWarning ?? `You've used your ${p.week.max} trades this week. No new trades until Monday.`}
          </div>
        )}
        <div className="flex flex-col">
          {list.map((i, n) => {
            const on = ticked.includes(i.key);
            return (
              <button
                type="button"
                key={i.key}
                className="check"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(i.key)}
                style={{ alignItems: "flex-start", padding: "10px 0", borderTop: n ? "1px solid var(--border)" : undefined }}
              >
                <span className={`box ${on ? "on" : ""}`} style={{ marginTop: 1 }}>
                  {on && <CheckIcon />}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{i.text}</span>
                  <span className="muted text-[12px]" style={{ lineHeight: 1.45 }}>
                    {i.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card" role="status">
        <div className="row">
          <span className="font-bold">{all ? "Every box ticked" : `${list.length - done} still to tick`}</span>
          <span className="num text-[13px]">
            {done} / {list.length}
          </span>
        </div>
        <div className="bar">
          <div style={{ width: `${Math.max((done / list.length) * 100, 1.5)}%`, background: all ? "var(--gain)" : undefined }} />
        </div>
        <span className="muted" style={{ lineHeight: 1.5 }}>
          {all
            ? "This is an A+ setup. Place the limit order and the stop together, then log it."
            : "Not an A+ setup yet. Wait for the missing boxes or let this one go."}
        </span>
        <div className="flex flex-wrap gap-2.5">
          {all && (
            <Link className="btn pri" href="/log">
              Log this trade
            </Link>
          )}
          <button type="button" className="btn sec" onClick={() => save([])} disabled={done === 0}>
            Clear ticks
          </button>
        </div>
      </div>
    </>
  );
}
