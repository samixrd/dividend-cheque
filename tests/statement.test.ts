import { describe, it, expect } from "vitest";
import { buildStatementModel, statementToCsv, statementToJson } from "@/lib/statement";
import type { ChequeResult, ValuedTransfer } from "@/lib/types";

/** Labelled fixtures only — live validation is done separately against production APIs. */
function t(over: Partial<ValuedTransfer> = {}): ValuedTransfer {
  return {
    id: "x1", txHash: "txA11111111111111111111111111111111111111111111",
    mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", symbol: "NVDAx", name: "NVIDIA xStock", decimals: 8,
    amount: "1.5", amountRaw: "150000000", timestamp: "2026-12-09T04:49:50Z",
    fromAddress: "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD", toAddress: "Wallet1111111111111111111111111111111",
    direction: "in", classification: "confirmed_reward", distributorLabel: "StonkFun reward wallet",
    priceUsdAtReceipt: 100, priceObservedAt: "2026-12-09T05:00:00.000Z", priceSource: "coingecko-range-nearest",
    valueUsdAtReceipt: 150, currentPriceUsd: 101, valueUsdCurrent: 151.5,
    lineage: { status: "verified", reason: "fixture", generatingMint: "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr", generatingSymbol: "NVDGE", generatingName: "NVIDIA DOGE", evidenceUrl: "https://example.invalid/evidence" },
    ...over,
  } as ValuedTransfer;
}

function result(over: Partial<ChequeResult> = {}): ChequeResult {
  return {
    wallet: "Wallet1111111111111111111111111111111",
    generatedAt: "2026-12-10T12:00:00.000Z",
    days: 30,
    window: { from: "2026-11-10T00:00:00.000Z", to: "2026-12-10T12:00:00.000Z" },
    sources: { transfers: "coingecko-analyst", transfersNote: "fixture", pricing: "fixture pricing", pnl: "unavailable" },
    confirmed: [t()],
    potential: [t({
      id: "x2", txHash: "txB22222222222222222222222222222222222222222222", symbol: "QQQx",
      mint: "Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ", classification: "potential_reward",
      valueUsdAtReceipt: 10, priceUsdAtReceipt: 650, lineage: { status: "unknown", reason: "sender not verified" },
    })],
    unclassified: [t({
      id: "x3", txHash: "txC33333333333333333333333333333333333333333333", symbol: "USDC",
      mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", classification: "unclassified_incoming",
      priceUsdAtReceipt: null, priceObservedAt: null, priceSource: "unavailable", valueUsdAtReceipt: null,
      lineage: { status: "unknown", reason: "not evaluated" },
    })],
    totals: {
      confirmedHistoricalUsd: 150, confirmedCurrentUsd: 151.5, potentialHistoricalUsd: 10,
      confirmedCount: 1, unpricedConfirmedCount: 0, byAsset: [],
    },
    pnl: null,
    offset: { available: false, percent: null, basis: null, reason: "fixture" },
    limitations: ["fixture limitation"],
    ...over,
  } as ChequeResult;
}

describe("Reward Statement model", () => {
  it("summary counts separate classifications and lineage states", () => {
    const m = buildStatementModel(result(), {});
    expect(m.summary.totalObserved).toBe(3);
    expect(m.summary.confirmedCount).toBe(1);
    expect(m.summary.potentialCount).toBe(1);
    expect(m.summary.unclassifiedCount).toBe(1);
    expect(m.summary.verifiedLineageCount).toBe(1);
    expect(m.summary.unknownLineageCount).toBe(1);
    expect(m.summary.confirmedHistoricalUsd).toBe(150);
    expect(m.summary.potentialHistoricalUsd).toBe(10);
  });

  it("missing price is excluded from totals and counted — never zero", () => {
    const r = result({
      confirmed: [t({ valueUsdAtReceipt: null, priceUsdAtReceipt: null, priceSource: "unavailable" })],
      totals: { confirmedHistoricalUsd: null, confirmedCurrentUsd: null, potentialHistoricalUsd: null, confirmedCount: 1, unpricedConfirmedCount: 1, byAsset: [] },
    });
    const m = buildStatementModel(r, {});
    expect(m.summary.confirmedHistoricalUsd).toBeNull();
    expect(m.summary.unpricedConfirmedCount).toBe(1);
    expect(m.records[0].historicalValueUsd).toBeNull();
  });

  it("multiple denominations are never summed into one token amount", () => {
    const m = buildStatementModel(result(), {});
    const symbols = m.summary.byAsset.map((a) => a.symbol);
    expect(symbols).toEqual(expect.arrayContaining(["NVDAx", "QQQx"]));
    for (const a of m.summary.byAsset) {
      expect(a.historicalUsd).toBeTypeOf("number");
    }
  });

  it("stream appendix is separate from wallet totals", () => {
    const m = buildStatementModel(result(), {
      streams: [{ mint: "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr", symbol: "NVDGE", stream: null }],
    });
    expect(m.streamAppendix[0].distributedTokens).toBeNull(); // unavailable, not zero
    expect(m.summary.confirmedHistoricalUsd).toBe(150); // unaffected
  });

  it("empty result produces a valid empty statement (no crash)", () => {
    const m = buildStatementModel(result({
      confirmed: [], potential: [], unclassified: [],
      totals: { confirmedHistoricalUsd: null, confirmedCurrentUsd: null, potentialHistoricalUsd: null, confirmedCount: 0, unpricedConfirmedCount: 0, byAsset: [] },
    }), {});
    expect(m.summary.totalObserved).toBe(0);
    expect(statementToCsv(m).trim().split("\n")).toHaveLength(1);
  });
});

describe("CSV / JSON exports", () => {
  it("CSV header + one row per record, quoting preserved", () => {
    const csv = statementToCsv(buildStatementModel(result(), { classifyReason: () => 'reason, with "quotes"' }));
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("timestamp");
    expect(csv).toContain('"reason, with ""quotes"""');
    expect(csv).toContain("txA11111111111111111111111111111111111111111111");
    expect(csv).toContain("B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr");
  });

  it("JSON manifest round-trips totals and records", () => {
    const parsed = JSON.parse(statementToJson(buildStatementModel(result(), {})));
    expect(parsed.format).toBe("dividend-cheque-reward-statement/v1");
    expect(parsed.summary.confirmedCount).toBe(1);
    expect(parsed.records).toHaveLength(3);
    expect(parsed.attribution.coingecko).toMatch(/Data by CoinGecko API/);
  });

  it("timezone: timestamps preserved verbatim (UTC ISO)", () => {
    const m = buildStatementModel(result(), {});
    expect(m.records[0].timestamp).toBe("2026-12-09T04:49:50Z");
  });
});
