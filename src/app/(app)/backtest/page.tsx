import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { JournalTabs } from "@/components/JournalTabs";
import { PageHeader } from "@/components/PageHeader";
import { PlusIcon } from "@/components/icons";
import { listBacktests } from "@/lib/backtests";
import { requireOnboarded } from "@/lib/data";
import { pct, rMultiple, shortDate, tone } from "@/lib/format";
import { BACKTESTS_PER_WEEK, BACKTEST_GOAL, backtestGroups, backtestStats, backtestsThisWeek, type BacktestStats } from "@/lib/maths";
import { SUPABASE_URL } from "@/lib/supabase/env";
import type { Backtest } from "@/lib/types";
import { SetupNeeded } from "./SetupNeeded";

export const metadata: Metadata = { title: "Backtest" };

const STEPS = [
  ["Pick a date", "In TradingView, press Replay and jump to a random day at least 3 months back."],
  ["Bias", "Mark the Daily and 4-hour highs and lows. Decide bullish, bearish or unclear. If it's unclear, log No trade."],
  ["Setup", "Step forward one candle at a time. Wait for the sweep, the change in structure, then the gap or order block."],
  ["Plan", "Set entry, stop and target before the next candle. Under 2R? Skip it. Don't move anything afterwards."],
  ["Play it out", "Run it to your stop or target, then log it here."],
];

export default async function BacktestsPage() {
  const { supabase } = await requireOnboarded();
  const tests = await listBacktests(supabase);

  return (
    <>
      <PageHeader title="Backtest" />
      <main className="page wide">
        <JournalTabs on="backtest" />
        {tests ? <Overview tests={tests} /> : <SetupNeeded editorUrl={editorUrl()} />}
      </main>
    </>
  );
}

function Overview({ tests }: { tests: Backtest[] }) {
  const rows = tests.map((t) => ({ ...t, r: t.r_multiple, rulesFollowed: t.rules_followed }));
  const s = backtestStats(rows);
  const week = backtestsThisWeek(tests, new Date());
  const byRules = backtestGroups(
    rows.filter((r) => r.r != null && r.rulesFollowed != null),
    (r) => (r.rulesFollowed ? "Followed my rules" : "Broke a rule"),
  );

  return (
    <>
      <div className="card">
        <div className="grid gap-3.5 lg:grid-cols-2">
          <Progress label="This week" done={week} goal={BACKTESTS_PER_WEEK} />
          <Progress label="Towards a first look at your win rate" done={s.tests} goal={BACKTEST_GOAL} />
        </div>
        <Link href="/backtest/new" className="btn pri lg:self-start">
          <PlusIcon size={18} />
          Log a backtest
        </Link>
        <span className="muted text-xs" style={{ lineHeight: 1.45 }}>
          Backtests are practice on old charts. They stay out of your balance, your targets and Dad&apos;s view.
        </span>
      </div>

      <details className="card" style={{ display: "block" }} open={tests.length === 0}>
        <summary className="h2 cursor-pointer py-2.5">How to run a backtest (about 10 minutes)</summary>
        <ol className="list" style={{ listStyle: "decimal", marginTop: 8 }}>
          {STEPS.map(([name, text]) => (
            <li key={name}>
              <b>{name}.</b> {text}
            </li>
          ))}
        </ol>
      </details>

      {tests.length === 0 ? (
        <EmptyState title="No backtests yet">Do your first one and your win rate starts here.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Tile label="Win rate" value={pct(s.winRate, { dp: 0 })} hint={`${s.wins} won, ${s.losses} lost, ${s.noTrade} no trade`} />
            <Tile label="Average R" value={rMultiple(s.avgR)} cls={tone(s.avgR)} hint="R = your risk on a trade. Above 0 means the rules made money" />
            <Tile label="Total R" value={rMultiple(s.totalR)} cls={tone(s.totalR)} hint={`From ${s.taken} trade${s.taken === 1 ? "" : "s"} taken`} />
            <Tile label="Rules followed" value={pct(s.rulesFollowedPct, { dp: 0 })} hint="Of the tests where you answered" />
          </div>
          {s.tests < BACKTEST_GOAL && (
            <span className="muted text-xs">These numbers can swing a lot until you have about {BACKTEST_GOAL} tests, so don&apos;t change your rules yet.</span>
          )}

          <div className="grid gap-3.5 lg:grid-cols-2">
            <Groups title="By market" rows={backtestGroups(rows, (r) => r.market)} />
            <Groups title="Do your rules help?" rows={byRules} />
          </div>

          <div className="flex flex-col gap-2.5">
            <span className="h2">All backtests</span>
            {tests.map((t) => (
              <Row key={t.id} test={t} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Progress({ label, done, goal }: { label: string; done: number; goal: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="row">
        <span className="font-semibold">{label}</span>
        <span className="num">
          {done}/{goal}
        </span>
      </div>
      <div className="bar">
        <div style={{ width: `${Math.min(100, (done / goal) * 100)}%`, background: done >= goal ? "var(--gain)" : undefined }} />
      </div>
    </div>
  );
}

function Tile({ label, value, hint, cls = "" }: { label: string; value: string; hint: string; cls?: string }) {
  return (
    <div className="stat">
      <span className="lbl">{label}</span>
      <b className={cls} style={{ fontSize: 17 }}>
        {value}
      </b>
      <span className="muted text-[11px]" style={{ lineHeight: 1.35 }}>
        {hint}
      </span>
    </div>
  );
}

function Groups({ title, rows }: { title: string; rows: (BacktestStats & { key: string })[] }) {
  return (
    <div className="card">
      <span className="h2">{title}</span>
      {rows.length === 0 && <span className="muted text-[13px]">Answer “Did you follow your rules?” on a few tests to see this.</span>}
      {rows.map((g) => (
        <div key={g.key} className="row">
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">{g.key}</span>
            <span className="muted num text-[11px]">
              {g.tests} test{g.tests === 1 ? "" : "s"} · {g.winRate == null ? "no trades taken" : `${pct(g.winRate, { dp: 0 })} won`}
            </span>
          </div>
          <div className="flex flex-col items-end gap-0.5">
            <span className={`num font-semibold ${tone(g.avgR)}`}>{rMultiple(g.avgR)}</span>
            <span className="muted text-[11px]">average</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({ test: t }: { test: Backtest }) {
  const bias = t.bias ? t.bias[0].toUpperCase() + t.bias.slice(1) : null;
  const details = [t.chart_date ? `Chart ${shortDate(t.chart_date, true)}` : `Logged ${shortDate(t.created_at)}`, bias, t.rules_followed === false ? "Broke a rule" : null];
  return (
    <Link href={`/backtest/${t.id}`} className="trow">
      <div className="tk">{t.market.slice(0, 5)}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <b className="truncate">{t.lesson ?? t.market}</b>
        <span className="muted truncate text-xs">{details.filter(Boolean).join(" · ")}</span>
      </div>
      {t.r_multiple == null ? <span className="pill neutral">No trade</span> : <span className={`num font-semibold ${tone(t.r_multiple)}`}>{rMultiple(t.r_multiple)}</span>}
    </Link>
  );
}

/** The SQL editor of this app's own Supabase project. */
function editorUrl() {
  const ref = /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(SUPABASE_URL)?.[1];
  return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : "https://supabase.com/dashboard";
}
