import { DISTRIBUTORS, REWARD_ASSET_BY_MINT } from "./registry";
import type { RawTransfer, Classification } from "./types";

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
