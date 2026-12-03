/** The markets Elijah trades. Always shown first in the quick-pick chips. */
export const MY_MARKETS = ["XAUUSD", "NAS100", "GBPUSD"];

/** Quick-pick chips: his markets first, then other recent tickers, up to 6. */
export function recentTickers(trades: { ticker: string }[], markets = MY_MARKETS) {
  const seen: string[] = [...markets];
  for (const t of trades) if (!seen.includes(t.ticker)) seen.push(t.ticker);
  return seen.slice(0, 6);
}
