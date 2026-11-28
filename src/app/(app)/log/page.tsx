import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { ScreenshotAutofill } from "@/components/ScreenshotAutofill";
import { TradeForm } from "@/components/TradeForm";
import { aiConfigured } from "@/lib/ai/coach";
import { requireOnboarded } from "@/lib/data";
import { gbpUsdRate } from "@/lib/fx";
import { accountBalance, listRules, listSetups, listTrades, recentTickers } from "@/lib/journal";
import { londonDay, weeklyTrades } from "@/lib/maths";

export const metadata: Metadata = { title: "Log a trade" };

const MODES = [
  { key: "quick", label: "Quick add" },
  { key: "screenshot", label: "Screenshot" },
  { key: "csv", label: "CSV import" },
] as const;

export default async function LogPage({ searchParams }: PageProps<"/log">) {
  const sp = await searchParams;
  const mode = MODES.some((m) => m.key === sp.mode) ? (sp.mode as string) : "quick";
  const { supabase, profile, userId } = await requireOnboarded();
  const [trades, rules, setups, fx] = await Promise.all([
    listTrades(supabase),
    listRules(supabase),
    listSetups(supabase),
    gbpUsdRate(),
  ]);
  const week = weeklyTrades(trades, new Date());
  const setupParam = typeof sp.setup === "string" ? sp.setup : undefined;
  const formProps = {
    userId,
    balance: accountBalance(profile.starting_balance, trades),
    fx: fx.rate,
    fxLive: fx.live,
    defaultRisk: profile.risk_pct,
    rules,
    setups,
    tickers: recentTickers(trades),
    today: londonDay(new Date()),
  };

  return (
    <>
      <PageHeader title="Log a trade" />
      <main className="page">
        {week.full ? (
          <div className="notice bad" role="status">
            <b>
              You&apos;ve taken {week.used} of your {week.max} trades this week.
            </b>{" "}
            Your rule is no new trades until Monday. If you already took this one, still log it: an honest journal matters more than a clean one.
          </div>
        ) : (
          <div className="notice" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            Trade <span className="num">{week.used + 1}</span> of <span className="num">{week.max}</span> this week (Mon–Sun).
          </div>
        )}
        <nav className="seg" aria-label="How to log">
          {MODES.map((m) => (
            <Link key={m.key} href={`/log?mode=${m.key}`} className={mode === m.key ? "on" : ""} aria-current={mode === m.key ? "page" : undefined}>
              {m.label}
            </Link>
          ))}
        </nav>
        {mode === "quick" && (
          <TradeForm
            mode="new"
            {...formProps}
            prefill={setupParam && setups.some((x) => x.id === setupParam) ? { setupId: setupParam } : undefined}
          />
        )}
        {mode === "screenshot" && <ScreenshotAutofill formProps={formProps} aiOn={aiConfigured()} />}
        {mode === "csv" && (
          <EmptyState title="CSV import is coming">
            Soon you&apos;ll import your TradingView Paper Trading history in one go.
          </EmptyState>
        )}
      </main>
    </>
  );
}
