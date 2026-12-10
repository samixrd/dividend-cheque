import { DISTRIBUTORS, REWARD_ASSET_BY_MINT } from "./registry";
import { shortenAddress } from "./validate";
import type { RawTransfer, Classification } from "./types";

/** Human-readable, evidence-based reason for a classification (never invents provenance). */
export function classificationReason(t: RawTransfer, wallet: string): string {
  const from = t.fromAddress ?? "";
  const asset = REWARD_ASSET_BY_MINT[t.mint];
  if (from && from === wallet) {
    return "Sender and recipient are the same wallet (self-transfer), so it cannot be a distributor payout.";
  }
  const distributorLabel = DISTRIBUTORS[from];
  if (asset && distributorLabel) {
    return `${asset.symbol} is a known reward (quote) asset, and the sender ${shortenAddress(from)} is the verified ${distributorLabel.toLowerCase()} — see Methodology for the evidence reference. Both conditions for a confirmed reward are met.`;
  }
  if (asset) {
    return `${asset.symbol} is a known reward asset, but the sender ${from ? shortenAddress(from) : "could not be resolved"} is not a verified StonkFun distributor wallet. It may be a reward via another route, or an ordinary buy/transfer — classified as potential, not confirmed.`;
  }
  return `This token (${t.symbol}) is not in the verified reward-asset registry, so the transfer is unclassified regardless of sender. It is excluded from all reward totals.`;
}

export function classifyTransfer(t: RawTransfer, wallet: string): { classification: Classification; distributorLabel?: string } {
  const from = t.fromAddress ?? "";
  // Self-transfers are not rewards.
  if (from && from === wallet) return { classification: "unclassified_incoming" };
  const distributorLabel = DISTRIBUTORS[from];
  const isRewardAsset = Boolean(REWARD_ASSET_BY_MINT[t.mint]);
  if (isRewardAsset && distributorLabel) return { classification: "confirmed_reward", distributorLabel };
  if (isRewardAsset) return { classification: "potential_reward" };
  return { classification: "unclassified_incoming" };
}
