import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { getBacktest, screenshotUrl } from "@/lib/backtests";
import { requireOnboarded } from "@/lib/data";
import { recentTickers } from "@/lib/journal";
import { londonDay } from "@/lib/maths";
import { BacktestForm } from "../BacktestForm";

export const metadata: Metadata = { title: "Backtest" };

export default async function BacktestPage({ params }: PageProps<"/backtest/[id]">) {
  const { id } = await params;
  const { supabase, userId } = await requireOnboarded();
  const test = await getBacktest(supabase, id);
  if (!test) notFound();
  return (
    <>
      <PageHeader title={`${test.market} backtest`} back="/backtest" />
      <main className="page">
        <BacktestForm
          userId={userId}
          markets={recentTickers([{ ticker: test.market }])}
          market={test.market}
          today={londonDay(new Date())}
          test={test}
          shotUrl={await screenshotUrl(supabase, test.screenshot_path)}
        />
      </main>
    </>
  );
}
