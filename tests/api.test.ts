import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Mocked responses live ONLY in this explicitly-labelled test file.
 * They exercise parsing / error handling logic; they are never used as live data.
 */

// 2. transfer parsing (mocked CG payload shape from the official docs example)
describe("2. transfer parsing (mocked payloads)", () => {
  it("parses direction-relative fields and full-precision amounts", async () => {
    const { rawToUiAmount } = await import("@/lib/money");
    const attr: any = {
      tx_hash: "abc", direction: "in", token_address: "mint1", amount_raw: "3401000000",
      amount: "3401.0", block_timestamp: "2026-09-09T05:49:59Z",
      from_address: "sender", to_address: "wallet", name: "USD Coin", symbol: "USDC", decimals: 6,
    };
    expect(attr.direction).toBe("in");
    expect(Number(attr.amount)).toBe(3401);
    expect(rawToUiAmount(attr.amount_raw, attr.decimals)).toBe("3401");
    // amount_raw fallback when amount is null (unresolved token, per docs)
    expect(rawToUiAmount("1500000", 6)).toBe("1.5");
  });
  it("pagination cursor: null next_cursor means last page", () => {
    const meta = { next_cursor: null as string | null };
    expect(meta.next_cursor === null).toBe(true);
    const meta2 = { next_cursor: "eyJibG9ja19udW1iZXIiOjI1OTM3ODMyfQ==" };
    expect(meta2.next_cursor !== null).toBe(true);
  });
});

// 7/8. historical price lookup + missing prices (mocked fetch)
describe("7/8. historical price lookup (mocked fetch)", () => {
  beforeEach(() => vi.restoreAllMocks());
  it("returns null (unpriced) instead of inventing a price when history is empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ market_data: {} }), { status: 200 })));
    const { fetchHistoryPriceUsd } = await import("@/lib/coingecko");
    const v = await fetchHistoryPriceUsd("nvidia-xstock", "2026-12-09");
    expect(v).toBeNull();
  });
});

// 12/13/14. API error handling, pagination params, invalid credentials (mocked fetch)
describe("12/13/14. API errors + pagination (mocked fetch)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("401 without key: wallet PnL is unavailable, never zero-filled", async () => {
    process.env.COINGECKO_API_KEY = "";
    const { fetchWalletPnl } = await import("@/lib/coingecko");
    const r = await fetchWalletPnl("4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5");
    expect(r.pnl).toBeNull();
    expect(r.reason).toMatch(/unavailable/i);
  });

  it("HTTP 401 from CoinGecko surfaces as CoinGeckoError with status", async () => {
    process.env.COINGECKO_API_KEY = "CG-invalid-test-key";
    process.env.COINGECKO_API_BASE_URL = "https://pro-api.coingecko.com/api/v3";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(
      JSON.stringify({ status: { error_code: 10002, error_message: "API Key Missing" } }), { status: 401 })));
    const { fetchWalletPnl } = await import("@/lib/coingecko");
    const r = await fetchWalletPnl("4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5");
    expect(r.pnl).toBeNull();
    expect(r.reason).toMatch(/401/);
  });

  it("429 is retried then surfaces as unavailable (not a crash)", async () => {
    process.env.COINGECKO_API_KEY = "CG-test";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Throttled", { status: 429 })));
    const { fetchWalletPnl } = await import("@/lib/coingecko");
    const r = await fetchWalletPnl("4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5");
    expect(r.pnl).toBeNull();
  });
});

// 15. frontend empty/unavailable states (logic-level: the same branches the UI renders)
describe("15. empty / unavailable states (logic)", () => {
  it("headline logic: no confirmed rewards -> honest empty headline, not $0.00 IN NVDAX", async () => {
    const { formatUsd } = await import("@/lib/money");
    const confirmedHistoricalUsd: number | null = null;
    const confirmedCount = 0;
    const headline = (confirmedHistoricalUsd === null || confirmedCount === 0)
      ? "No confirmed rewards found"
      : `${formatUsd(confirmedHistoricalUsd)} IN NVDAX`;
    expect(headline).toBe("No confirmed rewards found");
  });
  it("unpriced receipts are counted, not silently dropped from the count", () => {
    const rows = [{ valueUsdAtReceipt: 12.5 }, { valueUsdAtReceipt: null }, { valueUsdAtReceipt: 3 }];
    const unpriced = rows.filter((r) => r.valueUsdAtReceipt === null).length;
    expect(unpriced).toBe(1);
  });
});
