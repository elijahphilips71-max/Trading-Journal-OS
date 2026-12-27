import Link from "next/link";

/** Switches between paper trades and backtests. On a phone this is the way in to Backtest. */
export function JournalTabs({ on }: { on: "trades" | "backtest" }) {
  return (
    <nav className="seg" aria-label="Paper trades or backtests">
      <Link href="/trades" className={on === "trades" ? "on" : ""} aria-current={on === "trades" ? "page" : undefined}>
        Paper trades
      </Link>
      <Link href="/backtest" className={on === "backtest" ? "on" : ""} aria-current={on === "backtest" ? "page" : undefined}>
        Backtests
      </Link>
    </nav>
  );
}
