import { describe, it, expect } from "vitest";
import { rawToUiAmount, formatUsd, computeOffset, dedupeKey } from "@/lib/money";

describe("3. SPL decimal conversion", () => {
  it("converts raw smallest units with BigInt precision", () => {
    expect(rawToUiAmount("301247013", 8)).toBe("3.01247013");
    expect(rawToUiAmount("1000000", 6)).toBe("1");
    expect(rawToUiAmount("1500000", 6)).toBe("1.5");
    expect(rawToUiAmount("1", 8)).toBe("0.00000001");
    expect(rawToUiAmount("0", 8)).toBe("0");
    expect(rawToUiAmount("123456789012345678901234567890", 6)).toBe("123456789012345678901234.56789");
  });
  it("handles invalid input without throwing", () => {
    expect(rawToUiAmount("notanumber", 6)).toBe("0");
  });
});

describe("4. incoming vs outgoing + 6. duplicate prevention", () => {
  it("dedupes by CoinGecko id when present", () => {
    const a = { id: "solana_1_t_0_in", txHash: "t", mint: "m", fromAddress: "a", toAddress: "b", amountRaw: "1", timestamp: "2026-01-01T00:00:00Z" };
    expect(dedupeKey(a)).toBe("solana_1_t_0_in");
  });
  it("falls back to composite key (tx+mint+parties+amount+time)", () => {
    const a = { txHash: "t", mint: "m", fromAddress: "a", toAddress: "b", amountRaw: "1", timestamp: "2026-01-01T00:00:00Z" };
    expect(dedupeKey(a)).toBe("t|m|a|b|1|2026-01-01T00:00:00Z");
    const b = { ...a, amountRaw: "2" };
    expect(dedupeKey(a)).not.toBe(dedupeKey(b));
  });
});

describe("9. timestamp handling", () => {
  it("preserves ISO timestamps and bucketing by UTC date", () => {
    const iso = "2026-12-09T04:49:50Z";
    expect(iso.slice(0, 10)).toBe("2026-12-09");
    expect(new Date(iso).toISOString()).toBe("2026-12-09T04:49:50.000Z");
  });
  it("orders ISO-Z strings chronologically", () => {
    const xs = ["2026-12-10T00:00:00Z", "2026-12-09T00:00:00Z"];
    expect([...xs].sort().reverse()).toEqual(["2026-12-10T00:00:00Z", "2026-12-09T00:00:00Z"]);
  });
});

describe("10/11. PnL interpretation + reward-offset gate", () => {
  const pnlLoss = { totalRealizedUsd: -80, totalUnrealizedUsd: -20 };

  it("computes offset when periods are compatible and PnL is a loss", () => {
    const r = computeOffset({
      confirmedHistoricalUsd: 10, pnl: pnlLoss,
      rewardWindowStart: "2026-01-01T00:00:00Z", earliestObservedTrade: "2026-03-01T00:00:00Z",
      tradesScanExhaustive: true,
    });
    expect(r.available).toBe(true);
    expect(r.percent).toBeCloseTo(10);
  });
  it("withholds offset when reward window starts after earliest trade (periods differ)", () => {
    const r = computeOffset({
      confirmedHistoricalUsd: 10, pnl: pnlLoss,
      rewardWindowStart: "2026-06-01T00:00:00Z", earliestObservedTrade: "2026-03-01T00:00:00Z",
      tradesScanExhaustive: true,
    });
    expect(r.available).toBe(false);
    expect(r.reason).toMatch(/Periods differ/);
  });
  it("withholds offset when trade scan was capped (earliest activity unproven)", () => {
    const r = computeOffset({
      confirmedHistoricalUsd: 10, pnl: pnlLoss,
      rewardWindowStart: "2026-01-01T00:00:00Z", earliestObservedTrade: "2026-03-01T00:00:00Z",
      tradesScanExhaustive: false,
    });
    expect(r.available).toBe(false);
  });
  it("withholds offset when PnL is unavailable or non-negative", () => {
    expect(computeOffset({ confirmedHistoricalUsd: 10, pnl: null, rewardWindowStart: "2026-01-01T00:00:00Z", earliestObservedTrade: "2026-03-01T00:00:00Z", tradesScanExhaustive: true }).available).toBe(false);
    expect(computeOffset({ confirmedHistoricalUsd: 10, pnl: { totalRealizedUsd: 5, totalUnrealizedUsd: 1 }, rewardWindowStart: "2026-01-01T00:00:00Z", earliestObservedTrade: "2026-03-01T00:00:00Z", tradesScanExhaustive: true }).available).toBe(false);
  });
  it("withholds offset when there are no confirmed rewards", () => {
    const r = computeOffset({ confirmedHistoricalUsd: 0, pnl: pnlLoss, rewardWindowStart: "2026-01-01T00:00:00Z", earliestObservedTrade: "2026-01-02T00:00:00Z", tradesScanExhaustive: true });
    expect(r.available).toBe(false);
  });
});

describe("formatting", () => {
  it("formats USD with sign and thousands separators", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatUsd(-63.14)).toBe("-$63.14");
    expect(formatUsd(null)).toBe("—");
  });
});
