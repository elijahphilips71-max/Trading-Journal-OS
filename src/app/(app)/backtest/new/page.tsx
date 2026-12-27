import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { listBacktests } from "@/lib/backtests";
import { requireOnboarded } from "@/lib/data";
import { recentTickers } from "@/lib/journal";
import { BACKTESTS_PER_WEEK, backtestsThisWeek, londonDay } from "@/lib/maths";
import { BacktestForm } from "../BacktestForm";

export const metadata: Metadata = { title: "Log a backtest" };

export default async function NewBacktestPage() {
  const { supabase, userId } = await requireOnboarded();
  const tests = await listBacktests(supabase);
  if (!tests) redirect("/backtest");
  const now = new Date();
  const markets = recentTickers(tests.map((t) => ({ ticker: t.market })));
  return (
    <>
      <PageHeader title="Log a backtest" back="/backtest" />
      <main className="page">
        <div className="notice" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <span className="num">{backtestsThisWeek(tests, now)}</span> of <span className="num">{BACKTESTS_PER_WEEK}</span> done this week. Only the result is
          needed, and it never counts in your real stats.
        </div>
        <BacktestForm userId={userId} markets={markets} market={tests[0]?.market ?? markets[0]} today={londonDay(now)} />
      </main>
    </>
  );
}
