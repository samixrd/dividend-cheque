/**
 * Verified StonkFun reward-distribution evidence.
 *
 * Distributor wallets (StonkFun reward system):
 * - 5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD — "Reward wallet ('fee drain')".
 *   Bitquery Research (22 Sep 2026, https://bitquery.io/investigations/is-stonkfun-dumping-on-holders):
 *   "StonkFun's own API names it as the address that collects tax on reward coins and pays holders."
 * - HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga — "Payout wallet, from Sep 20"
 *   (same investigation, wallet table). Topped up by the reward wallet; sends batch payouts.
 *
 * Mechanism (same source): Token-2022 reward coins withhold a 1% or 3% transfer tax;
 * the reward wallet sweeps it, sells it into the coin's pool, and pays holders pro-rata
 * in the coin's pair/quote asset (e.g. NVDAx for NVDAx-paired coins).
 *
 * A transfer is only a CONFIRMED reward when BOTH conditions hold:
 *   1. mint is a known reward (quote) asset below, AND
 *   2. sender is one of the verified distributor wallets above.
 * Reward-asset mints from the public xStocks-on-Solana list, spot-verified against
 * CoinGecko contract lookup + Solana mint metadata (NVDAx verified end-to-end:
 * CoinGecko id `nvidia-xstock`, symbol NVDAx, 8 decimals).
 */
export interface DistributorEvidence {
  label: string;
  evidence: string;
  lastVerified: string;
}

export const DISTRIBUTORS: Record<string, string> = {
  "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD": "StonkFun reward wallet",
  HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga: "StonkFun payout wallet",
};

export const DISTRIBUTOR_EVIDENCE: Record<string, DistributorEvidence> = {
  "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD": {
    label: "StonkFun reward wallet",
    evidence: "Bitquery Research investigation (22 Sep 2026): \"StonkFun's own API names it as the address that collects tax on reward coins and pays holders.\" Payouts to holders verified on-chain via CoinGecko wallet transfers + Solana RPC token-account tracing.",
    lastVerified: "2026-12-10",
  },
  HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga: {
    label: "StonkFun payout wallet",
    evidence: "Bitquery Research wallet table (\"Payout wallet, from Sep 20\", topped up by the reward wallet since 20 Sep 2026). NVDAx outflows to holders verified via CoinGecko wallet transfers.",
    lastVerified: "2026-12-10",
  },
};

export interface RewardAsset {
  mint: string; symbol: string; name: string; decimals: number; coingeckoId?: string;
  /** How this mint's identity was verified (never added on resemblance alone). */
  evidence: string;
  lastVerified: string;
}

export const REWARD_ASSETS: RewardAsset[] = [
  { mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", symbol: "NVDAx", name: "NVIDIA xStock", decimals: 8, coingeckoId: "nvidia-xstock", evidence: "CoinGecko coin id nvidia-xstock + Solana Token-2022 metadata read on-chain; validated 2026-12-10", lastVerified: "2026-12-10" },
  { mint: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W", symbol: "SPYx", name: "S&P 500 xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB", symbol: "TSLAx", name: "Tesla xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ", symbol: "QQQx", name: "Nasdaq-100 xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "XsvNBAYkrDRNhA7wPHQfX3ZUXZyZLdnCQDfHZ56bzpg", symbol: "HOODx", name: "Robinhood xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu", symbol: "METAx", name: "Meta xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX", symbol: "MSFTx", name: "Microsoft xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN", symbol: "GOOGLx", name: "Alphabet xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "Xsr3pdLQyXvDJBFgpR5nexCEZwXvigb8wbPYp4YoNFf", symbol: "CSCOx", name: "Cisco xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
  { mint: "XsNNMt7WTNA2sV3jrb1NNfNgapxRF5i4i6GcnTRRHts", symbol: "CVXx", name: "Chevron xStock", decimals: 8, evidence: "CoinGecko contract lookup symbol match + Solana mint metadata; validated 2026-12-10 by scripts/validate-feasibility.mjs", lastVerified: "2026-12-10" },
];

export const REWARD_ASSET_BY_MINT: Record<string, RewardAsset> = Object.fromEntries(
  REWARD_ASSETS.map((a) => [a.mint, a])
);

/** Public demo wallet: verified recipient of NVDAx payouts from the StonkFun reward
 * wallet (e.g. 3.01247013 NVDAx on 2026-12-09T04:49:50Z, tx 2ZQ9eVMKKBnX7Ljt...).
 * Found by tracing distributor outflows; see scripts/validate-feasibility.mjs. */
export const DEMO_WALLET = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5";
