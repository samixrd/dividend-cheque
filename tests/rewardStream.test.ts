import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseRewardsSection, parsePendingPart, fetchRewardStream, StreamFetchError } from "@/lib/rewardStream";

/**
 * Fixture tests for Reward Stream parsers/loader (mocked fetch).
 * Live-prod verification is separate (scripts/stream-probe.py + production checks).
 */
const NVDA = { mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", symbol: "NVDAX", decimals: 8 };

describe("Reward Stream parsers", () => {
  it("valid overview: totals + counts parsed, decimals fallback works", () => {
    const s = parseRewardsSection(
      { distributedRaw: "37980143", payoutCount: 1, walletsPaid: 1, lastPayoutAt: "2026-12-10T11:55:18.628Z" },
      NVDA, null
    );
    expect(s?.distributedTokens).toBeCloseTo(0.37980143);
    expect(s?.payoutCount).toBe(1);
    expect(s?.walletsPaid).toBe(1);
    expect(s?.pending).toBeNull();
    expect(s?.owedTokens).toBeNull();
  });

  it("explicit zeros stay zero; missing fields stay null (never coerced)", () => {
    const p = parsePendingPart({ queuedRaw: "0", queuedTokens: 0, inFlightRaw: "0", strandedRaw: "0" });
    expect(p?.queued).toEqual({ raw: "0", tokens: 0 });
    expect(p?.undistributed).toBeNull(); // absent in fixture -> null, not zero
    const s = parseRewardsSection({}, NVDA, p);
    expect(s?.distributedTokens).toBeNull();
    expect(s?.payoutCount).toBeNull();
  });

  it("owed total only when all three owed stages present", () => {
    const full = parsePendingPart({ undistributedRaw: "10", undistributedTokens: 1, queuedRaw: "20", queuedTokens: 2, inFlightRaw: "30", inFlightTokens: 3, strandedRaw: "99", strandedTokens: 9 });
    const s = parseRewardsSection({ distributedRaw: "100", distributedTokens: 10 }, NVDA, full);
    expect(s?.owedTokens).toBe(6); // stranded excluded per docs
    const partial = parsePendingPart({ undistributedRaw: "10", undistributedTokens: 1 });
    const s2 = parseRewardsSection({ distributedRaw: "100", distributedTokens: 10 }, NVDA, partial);
    expect(s2?.owedTokens).toBeNull();
  });

  it("malformed inputs parse to nulls instead of throwing", () => {
    expect(parseRewardsSection(null, NVDA, null)).toBeNull();
    expect(parsePendingPart("nope")).toBeNull();
    const s = parseRewardsSection({ distributedRaw: "abc" }, NVDA, null);
    expect(s?.distributedTokens).toBeNull();
  });
});

describe("fetchRewardStream (mocked upstream)", () => {
  beforeEach(() => vi.restoreAllMocks());
  const MINT = "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr";
  function mock(statusByPath: Record<string, number>) {
    vi.stubGlobal("fetch", vi.fn(async (url: any) => {
      const u = String(url);
      for (const [frag, st] of Object.entries(statusByPath)) {
        if (u.includes(frag)) return new Response(JSON.stringify({ error: "x" }), { status: st });
      }
      if (u.endsWith("/rewards")) return new Response(JSON.stringify({
        mint: MINT, mode: "reward", quote: NVDA, basis: "ledger",
        rewards: { distributedRaw: "37980143", distributedTokens: 0.37980143, payoutCount: 1, walletsPaid: 1, lastPayoutAt: "2026-12-10T11:55:18.628Z" },
        base: null, generatedAt: "2026-12-10T16:03:50.538Z",
      }), { status: 200 });
      if (u.includes("/pending")) return new Response(JSON.stringify({
        mint: MINT, mode: "reward", quote: NVDA,
        pending: { queuedRaw: "0", queuedTokens: 0, inFlightRaw: "0", inFlightTokens: 0, strandedRaw: "0", strandedTokens: 0, undistributedRaw: "0", undistributedTokens: 0 },
        base: null, generatedAt: "2026-12-10T16:03:51.339Z",
      }), { status: 200 });
      if (u.includes("/payouts")) return new Response(JSON.stringify({
        rows: [{ signature: "sig111", holder: "holder111", assetMint: NVDA.mint, amountRaw: "37980143", amountTokens: 0.37980143, createdAt: "2026-12-10T11:55:18.628Z", priceUsd: 134.47, priceSource: "claim" }],
        page: { nextCursor: null },
      }), { status: 200 });
      return new Response("{}", { status: 404 });
    }));
  }

  it("valid end-to-end parse (quote section + recent rows)", async () => {
    mock({});
    const s = await fetchRewardStream(MINT);
    expect(s.quote?.distributedTokens).toBeCloseTo(0.37980143);
    expect(s.quote?.pending?.queued?.tokens).toBe(0);
    expect(s.recent).toHaveLength(1);
    expect(s.recent[0].signature).toBe("sig111");
  });

  it("404 (no launch record) surfaces as not_found StreamFetchError", async () => {
    mock({ "/rewards": 404 });
    await expect(fetchRewardStream(MINT)).rejects.toMatchObject({ code: "not_found", status: 404 });
  });

  it("429 surfaces as rate_limited (retryable by caller)", async () => {
    mock({ "/rewards": 429 });
    await expect(fetchRewardStream(MINT)).rejects.toMatchObject({ code: "rate_limited" });
  });
});
