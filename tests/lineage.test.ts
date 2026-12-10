import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveLineage } from "@/lib/lineage";
import type { ValuedTransfer } from "@/lib/types";

/**
 * Fixture-based unit tests ONLY (mocked StonkFun API + Solana RPC responses).
 * Live-prod verification is done separately against the real APIs (see probes).
 */
const WALLET = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5";
const NVDA = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh";
const DIST = "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD";
const LM = "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr";
const TX = "23GHTNXzPsWB94bTSDt58CkH4obNs1S24WRPDDcVdRwncsKvXdPMET4r3c3nqZvhtPrRLAFAAWZmDgioWkNjdvXe";

function payout(over: Partial<ValuedTransfer> = {}): ValuedTransfer {
  return {
    id: "x", txHash: TX, mint: NVDA, symbol: "NVDAx", name: "NVIDIA xStock", decimals: 8,
    amount: "0.37980143", amountRaw: "37980143", timestamp: new Date().toISOString(),
    fromAddress: DIST, toAddress: WALLET, direction: "in",
    classification: "confirmed_reward", distributorLabel: "StonkFun reward wallet",
    priceUsdAtReceipt: 134.47, priceObservedAt: null, priceSource: "coingecko-range-nearest",
    valueUsdAtReceipt: 51.07, currentPriceUsd: 135, valueUsdCurrent: 51.27,
    ...over,
  } as ValuedTransfer;
}

function mockFetch(opts: { authority?: string; row?: boolean; sfFail?: boolean }) {
  vi.stubGlobal("fetch", vi.fn(async (url: any) => {
    const u = String(url);
    const json = (obj: any, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
    if (opts.sfFail && u.includes("stonkfun.xyz")) return json({ error: "throttled" }, 429);
    if (u.includes("/api/v2/rewards/launches")) {
      return json({ rows: [{ mint: LM, asset: { mint: NVDA, symbol: "NVDAX", decimals: 8 }, lastPayoutAt: new Date().toISOString() }], page: { nextCursor: null } });
    }
    if (u.includes("/api/v2/tokens/") && u.endsWith("/rewards")) {
      return json({ mint: LM, mode: "reward", quote: { mint: NVDA, symbol: "NVDAX", decimals: 8 } });
    }
    if (u.includes("/rewards/payouts")) {
      const rows = opts.row === false ? [] : [{
        signature: TX, holder: WALLET, assetMint: NVDA, amountRaw: "37980143",
        amountTokens: 0.37980143, createdAt: new Date().toISOString(),
      }];
      return json({ rows, page: { nextCursor: null } });
    }
    if (u.includes("/api/public/v1/tokens/")) {
      return json({ data: { token: { name: "NVIDIA DOGE", symbol: "NVDGE", rewardSource: "transfer-tax", rewardRateBps: 100 } } });
    }
    if (u.includes("solana") || u.includes("rpc") || u.includes("mainnet-beta") || u.includes("publicnode")) {
      const ext = { extension: "transferFeeConfig", state: { withdrawWithheldAuthority: opts.authority ?? DIST, olderTransferFee: { transferFeeBasisPoints: 100 } } };
      const info = { extensions: [ext] };
      const parsed = { info };
      const data = { parsed };
      const value = { data };
      return json({ result: { value } });
    }
    return json({}, 404);
  }));
}

describe("Reward Lineage resolver (mocked fixtures)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("verified: exact official row + on-chain authority corroboration", async () => {
    mockFetch({});
    const res = await resolveLineage([payout()]);
    const l = res.get(`${TX}|${NVDA}|37980143`);
    expect(l?.status).toBe("verified");
    expect(l?.generatingMint).toBe(LM);
    expect(l?.generatingSymbol).toBe("NVDGE");
    expect(l?.mechanism).toMatch(/Transfer-tax/);
  });

  it("unknown: authority mismatch is never upgraded to verified", async () => {
    mockFetch({ authority: "SomeOtherWallet1111111111111111111111" });
    const res = await resolveLineage([payout()]);
    expect(res.get(`${TX}|${NVDA}|37980143`)?.status).toBe("unknown");
  });

  it("unknown: no matching ledger row", async () => {
    mockFetch({ row: false });
    const res = await resolveLineage([payout()]);
    const l = res.get(`${TX}|${NVDA}|37980143`);
    expect(l?.status).toBe("unknown");
    expect(l?.reason).toMatch(/No official/);
  });

  it("unknown (not crash): StonkFun API failure degrades gracefully", async () => {
    mockFetch({ sfFail: true });
    const res = await resolveLineage([payout()]);
    expect(res.get(`${TX}|${NVDA}|37980143`)?.status).toBe("unknown");
  });

  it("non-confirmed payouts are not evaluated", async () => {
    mockFetch({});
    const res = await resolveLineage([payout({ classification: "potential_reward", txHash: "otherTx11111111111111111111111111111111111111" })]);
    expect(res.size).toBe(0);
  });
});
