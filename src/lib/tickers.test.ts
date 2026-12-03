import { describe, expect, it } from "vitest";
import { recentTickers } from "./tickers";

describe("recentTickers", () => {
  it("always offers gold, NAS100 and GBPUSD first", () => {
    expect(recentTickers([]).slice(0, 3)).toEqual(["XAUUSD", "NAS100", "GBPUSD"]);
  });
  it("keeps XAUUSD even with lots of other recent tickers", () => {
    const old = ["SPY", "QQQ", "AAPL", "NVDA", "MSFT", "TSLA"].map((ticker) => ({ ticker }));
    const chips = recentTickers(old);
    expect(chips).toContain("XAUUSD");
    expect(chips).toHaveLength(6);
  });
  it("doesn't repeat a market you've traded", () => {
    expect(recentTickers([{ ticker: "XAUUSD" }]).filter((t) => t === "XAUUSD")).toHaveLength(1);
  });
});
