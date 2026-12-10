import { describe, it, expect, beforeEach } from "vitest";
import { classifyApiError, CoinGeckoError } from "@/lib/coingecko";
import { checkRateLimit, resetRateLimits } from "@/lib/rateLimit";
import { classificationReason } from "@/lib/classify";
import { DISTRIBUTORS, DISTRIBUTOR_EVIDENCE, REWARD_ASSETS } from "@/lib/registry";
import type { RawTransfer } from "@/lib/types";

describe("error classification (Improvement A/G)", () => {
  it("401/403 -> auth, non-retryable", () => {
    const a = classifyApiError(new CoinGeckoError(401, "API Key Missing"));
    expect(a.code).toBe("auth");
    expect(a.retryable).toBe(false);
    expect(a.userMessage).toMatch(/authentication failed/i);
  });
  it("429 -> rate_limited, retryable", () => {
    const a = classifyApiError(new CoinGeckoError(429, "Throttled"));
    expect(a.code).toBe("rate_limited");
    expect(a.retryable).toBe(true);
  });
  it("timeout/abort -> timeout, retryable", () => {
    const err = new Error("The operation was aborted due to timeout");
    err.name = "TimeoutError";
    const a = classifyApiError(err);
    expect(a.code).toBe("timeout");
    expect(a.retryable).toBe(true);
  });
  it("5xx -> upstream, retryable; unknown -> upstream", () => {
    expect(classifyApiError(new CoinGeckoError(502, "bad gateway")).code).toBe("upstream");
    expect(classifyApiError(new Error("fetch failed")).code).toBe("upstream");
  });
  it("never echoes secret material in user messages", () => {
    const a = classifyApiError(new CoinGeckoError(401, "key CG-secretvalue123 rejected"));
    expect(a.userMessage).not.toContain("CG-secretvalue123");
  });
});

describe("rate limiter (Improvement G)", () => {
  beforeEach(() => resetRateLimits());
  it("allows up to the limit then blocks with retry-after", () => {
    const t0 = 1_000_000;
    let last: { allowed: boolean; retryAfterSec: number } = { allowed: true, retryAfterSec: 0 };
    for (let i = 0; i < 12; i++) last = checkRateLimit("1.2.3.4", t0);
    expect(last.allowed).toBe(true);
    const blocked = checkRateLimit("1.2.3.4", t0 + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(checkRateLimit("5.6.7.8", t0 + 1000).allowed).toBe(true);
    // Next window resets.
    expect(checkRateLimit("1.2.3.4", t0 + 61_000).allowed).toBe(true);
  });
});

describe("classification reason (Improvement B)", () => {
  const WALLET = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5";
  const NVDAX = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh";
  const base: RawTransfer = {
    id: "x", txHash: "tx", mint: NVDAX, symbol: "NVDAx", name: "NVIDIA xStock", decimals: 8,
    amount: "1", amountRaw: "100000000", timestamp: "2026-12-09T04:49:50Z",
    fromAddress: "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD", toAddress: WALLET, direction: "in",
  };
  it("confirmed: cites verified distributor + reward asset", () => {
    expect(classificationReason(base, WALLET)).toMatch(/verified stonkfun reward wallet/i);
  });
  it("potential: unknown sender is not upgraded", () => {
    const r = classificationReason({ ...base, fromAddress: "SomeUnknownSender1111111111111111" }, WALLET);
    expect(r).toMatch(/not a verified/i);
  });
  it("unclassified: non-registry mint excluded", () => {
    const r = classificationReason({ ...base, mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", symbol: "USDC" }, WALLET);
    expect(r).toMatch(/not in the verified reward-asset registry/i);
  });
  it("self-transfer explained", () => {
    expect(classificationReason({ ...base, fromAddress: WALLET }, WALLET)).toMatch(/self-transfer/i);
  });
});

describe("registry evidence (Improvement E)", () => {
  it("every distributor has evidence + lastVerified matching labels", () => {
    for (const [addr, label] of Object.entries(DISTRIBUTORS)) {
      const ev = DISTRIBUTOR_EVIDENCE[addr];
      expect(ev, addr).toBeTruthy();
      expect(ev.label).toBe(label);
      expect(ev.evidence.length).toBeGreaterThan(40);
      expect(ev.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(Object.keys(DISTRIBUTOR_EVIDENCE)).toEqual(Object.keys(DISTRIBUTORS));
  });
  it("every reward asset carries identity evidence + verification date", () => {
    for (const a of REWARD_ASSETS) {
      expect(a.evidence.length).toBeGreaterThan(30);
      expect(a.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(a.symbol.length).toBeGreaterThan(0);
      expect(a.mint.length).toBeGreaterThanOrEqual(32);
    }
  });
});
