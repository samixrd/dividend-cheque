import { describe, it, expect } from "vitest";
import { classifyTransfer } from "@/lib/classify";
import type { RawTransfer } from "@/lib/types";

const WALLET = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5";
const NVDAX = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh";
const REWARD_WALLET = "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD";
const PAYOUT_WALLET = "HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga";

function t(over: Partial<RawTransfer>): RawTransfer {
  return {
    id: "x1", txHash: "tx", mint: NVDAX, symbol: "NVDAx", name: "NVIDIA xStock", decimals: 8,
    amount: "1", amountRaw: "100000000", timestamp: "2026-12-09T04:49:50Z",
    fromAddress: REWARD_WALLET, toAddress: WALLET, direction: "in", ...over,
  };
}

describe("5. reward-source classification", () => {
  it("confirmed: reward asset from verified reward wallet", () => {
    const r = classifyTransfer(t({}), WALLET);
    expect(r.classification).toBe("confirmed_reward");
    expect(r.distributorLabel).toBeTruthy();
  });
  it("confirmed: reward asset from verified payout wallet", () => {
    expect(classifyTransfer(t({ fromAddress: PAYOUT_WALLET }), WALLET).classification).toBe("confirmed_reward");
  });
  it("potential: reward asset from unknown sender (a transfer is not a dividend)", () => {
    expect(classifyTransfer(t({ fromAddress: "HTPj8eK8unknownunknownunknown12" }), WALLET).classification).toBe("potential_reward");
    expect(classifyTransfer(t({ fromAddress: null }), WALLET).classification).toBe("potential_reward");
  });
  it("unclassified: non-reward token even from distributor", () => {
    expect(classifyTransfer(t({ mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", symbol: "USDC" }), WALLET).classification).toBe("unclassified_incoming");
  });
  it("unclassified: self-transfer", () => {
    expect(classifyTransfer(t({ fromAddress: WALLET }), WALLET).classification).toBe("unclassified_incoming");
  });
});
