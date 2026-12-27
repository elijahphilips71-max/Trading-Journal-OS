"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createBacktest, deleteBacktest, updateBacktest, type BacktestInput } from "@/app/actions/backtests";
import { ImageDrop } from "@/components/ImageDrop";
import { CheckIcon } from "@/components/icons";
import { rMultiple } from "@/lib/format";
import { uploadScreenshot } from "@/lib/images";
import { BIASES, type Backtest, type Bias } from "@/lib/types";

type Props = { userId: string; markets: string[]; market: string; today: string; test?: Backtest; shotUrl?: string | null };

const QUICK_R = [-1, 0, 2, 3];
const BIAS_LABEL: Record<Bias, string> = { bullish: "Bullish (up)", bearish: "Bearish (down)", unclear: "Unclear" };

type Result = "none" | "other" | number | null;

function startResult(t?: Backtest): Result {
  if (!t) return null;
  if (t.r_multiple == null) return "none";
  return QUICK_R.includes(t.r_multiple) ? t.r_multiple : "other";
}

export function BacktestForm({ userId, markets, market: firstMarket, today, test, shotUrl }: Props) {
  const router = useRouter();
  const [market, setMarket] = useState(test?.market ?? firstMarket);
  const [bias, setBias] = useState<Bias | null>(test?.bias ?? null);
  const [result, setResult] = useState<Result>(startResult(test));
  const [otherR, setOtherR] = useState(startResult(test) === "other" ? String(test?.r_multiple) : "");
  const [rules, setRules] = useState<boolean | null>(test?.rules_followed ?? null);
  const [chartDate, setChartDate] = useState(test?.chart_date ?? "");
  const [lesson, setLesson] = useState(test?.lesson ?? "");
  const [savedShot, setSavedShot] = useState(test?.screenshot_path ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const shot = preview ?? (savedShot ? shotUrl : null);

  function pick(r: Result) {
    setResult(r);
    setError("");
  }

  function submit() {
    setError("");
    setSaved("");
    if (result === null) return setError("Pick a result. If the setup wasn't there, choose No trade.");
    const typed = otherR.trim().replace(/[−–]/g, "-").replace(/r$/i, "");
    const r = result === "none" ? null : result === "other" ? Number(typed) : result;
    if (result === "other" && (!typed || !Number.isFinite(r))) return setError("Type the result as a number, like 2.5 or -1.");

    start(async () => {
      try {
        let screenshotPath = savedShot;
        if (file) {
          screenshotPath = await uploadScreenshot(userId, "backtests", file);
          // If saving fails after this, trying again won't upload it twice.
          setSavedShot(screenshotPath);
        }
        const input: BacktestInput = { market, chartDate: chartDate || null, bias, r, rulesFollowed: rules, lesson, screenshotPath };
        const res = test ? await updateBacktest(test.id, input) : await createBacktest(input);
        if (!res.ok) return setError(res.error);
        if (test) return router.push("/backtest");
        // Ready for the next one: keep the market, clear the rest.
        setSaved(`Saved: ${market}, ${r == null ? "no trade" : rMultiple(r)}. Ready for the next one.`);
        setBias(null);
        setResult(null);
        setOtherR("");
        setRules(null);
        setChartDate("");
        setLesson("");
        setSavedShot(null);
        setFile(null);
        window.scrollTo({ top: 0 });
      } catch (e) {
        setError(e instanceof Error && e.message.startsWith("Upload failed") ? e.message : "Couldn't save. Check your connection and try again.");
      }
    });
  }

  function remove() {
    if (!test) return;
    if (!armed) {
      setArmed(true);
      setTimeout(() => setArmed(false), 4000);
      return;
    }
    start(async () => {
      const res = await deleteBacktest(test.id);
      if (!res.ok) return setError(res.error);
      router.push("/backtest");
    });
  }

  const chip = (on: boolean) => ({ type: "button" as const, className: `chip ${on ? "on" : ""}`, style: { minHeight: 44 }, "aria-pressed": on });

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {saved && (
        <div className="notice ok flex items-center gap-2.5" role="status">
          <CheckIcon size={18} />
          <span className="flex-1">{saved}</span>
          <Link href="/backtest" className="inline-flex min-h-11 items-center">See results</Link>
        </div>
      )}

      <div className="card">
        <span className="h2">Market</span>
        <div className="chips">
          {markets.map((m) => (
            <button key={m} {...chip(market === m)} onClick={() => setMarket(m)}>
              {m}
            </button>
          ))}
        </div>
        <span className="h2">Your bias</span>
        <span className="muted text-xs">Which way you thought price was heading, before you pressed play.</span>
        <div className="chips">
          {BIASES.map((b) => (
            <button key={b} {...chip(bias === b)} onClick={() => setBias(bias === b ? null : b)}>
              {BIAS_LABEL[b]}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <span className="h2">Result</span>
        <span className="muted text-xs" style={{ lineHeight: 1.45 }}>
          R is your risk on the trade. Stopped out = −1R. Made twice what you risked = +2R.
        </span>
        <div className="chips">
          <button {...chip(result === "none")} onClick={() => pick("none")}>
            No trade
          </button>
          {QUICK_R.map((r) => (
            <button key={r} {...chip(result === r)} onClick={() => pick(r)}>
              <span className="num">{r === 0 ? "0R" : `${r > 0 ? "+" : "−"}${Math.abs(r)}R`}</span>
            </button>
          ))}
          <button {...chip(result === "other")} onClick={() => pick("other")}>
            Other
          </button>
        </div>
        {result === "other" && (
          <div className="field">
            <label htmlFor="r">Result in R (use − for a loss)</label>
            <input id="r" autoComplete="off" placeholder="e.g. 2.5" value={otherR} onChange={(e) => setOtherR(e.target.value)} />
          </div>
        )}
        <span className="h2">Did you follow your rules?</span>
        <div className="chips">
          <button {...chip(rules === true)} onClick={() => setRules(rules === true ? null : true)}>
            Yes
          </button>
          <button {...chip(rules === false)} onClick={() => setRules(rules === false ? null : false)}>
            No
          </button>
        </div>
      </div>

      <div className="card">
        <div className="field">
          <label htmlFor="ls">One lesson (optional)</label>
          <textarea id="ls" maxLength={2000} placeholder="What would you do the same or differently?" value={lesson} onChange={(e) => setLesson(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cd">Date on the chart (optional)</label>
          <input id="cd" type="date" max={today} value={chartDate} onChange={(e) => setChartDate(e.target.value)} />
        </div>
        {shot ? (
          <div className="flex flex-col gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview or signed URL */}
            <img src={shot} alt="Backtest chart" className="w-full rounded-xl border border-[var(--border)]" />
            <button
              type="button"
              className="btn sec self-start"
              onClick={() => {
                setFile(null);
                setSavedShot(null);
              }}
            >
              Remove screenshot
            </button>
          </div>
        ) : (
          <ImageDrop onImage={setFile} title="Add a chart screenshot (optional)" disabled={pending} />
        )}
      </div>

      {error && (
        <div className="notice bad" role="alert">
          {error}
        </div>
      )}
      <button className="btn pri" disabled={pending}>
        {pending ? "Saving…" : test ? "Save changes" : "Save backtest"}
      </button>
      {test && (
        <button type="button" className="btn danger" disabled={pending} onClick={remove}>
          {armed ? "Tap again to delete" : "Delete"}
        </button>
      )}
    </form>
  );
}
