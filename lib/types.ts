export type TransferSource = "coingecko-analyst" | "solana-rpc-fallback";

export interface RawTransfer {
  id: string;
  txHash: string;
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  amount: string; // ui amount, full precision string
  amountRaw: string;
  timestamp: string; // ISO
  fromAddress: string | null;
  toAddress: string;
  direction: "in" | "out";
}

export type Classification = "confirmed_reward" | "potential_reward" | "unclassified_incoming";

export interface LineageResult {
  status: "verified" | "unknown";
  reason: string;
  generatingMint?: string;
  generatingSymbol?: string;
  generatingName?: string;
  mechanism?: string;
  evidenceUrl?: string;
  tokenUrl?: string;
  searchedCandidates?: number;
  resolvedAt?: string;
}

export interface ValuedTransfer extends RawTransfer {
  classification: Classification;
  distributorLabel?: string;
  priceUsdAtReceipt: number | null;
  priceObservedAt: string | null;
  priceSource: "coingecko-range-nearest" | "coingecko-history-date" | "unavailable";
  valueUsdAtReceipt: number | null;
  currentPriceUsd: number | null;
  valueUsdCurrent: number | null;
  lineage?: LineageResult;
}

export interface PnlTokenStat {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  realizedPnlUsd: number | null;
  unrealizedPnlUsd: number | null;
  averageBuyPriceUsd: number | null;
  averageSellPriceUsd: number | null;
  totalBuyUsd: number | null;
  totalSellUsd: number | null;
  totalBuyCount: number;
  totalSellCount: number;
  isRewardAsset: boolean;
}

export interface WalletPnl {
  totalRealizedUsd: number;
  totalUnrealizedUsd: number;
  totalTokens: number;
  tokens: PnlTokenStat[];
  methodology: string;
}

export interface ChequeResult {
  wallet: string;
  generatedAt: string;
  days: number;
  window: { from: string | null; to: string };
  sources: {
    transfers: TransferSource;
    transfersNote: string;
    pricing: string;
    pnl: "coingecko-analyst" | "unavailable";
    pnlReason?: string;
  };
  confirmed: ValuedTransfer[];
  potential: ValuedTransfer[];
  unclassified: ValuedTransfer[];
  totals: {
    confirmedHistoricalUsd: number | null;
    confirmedCurrentUsd: number | null;
    potentialHistoricalUsd: number | null;
    confirmedCount: number;
    unpricedConfirmedCount: number;
    byAsset: Array<{
      mint: string;
      symbol: string;
      distributorLabel: string;
      count: number;
      historicalUsd: number;
      currentUsd: number | null;
      unpricedCount: number;
    }>;
  };
  pnl: WalletPnl | null;
  offset: {
    available: boolean;
    percent: number | null;
    basis: string | null;
    reason: string;
  };
  limitations: string[];
}
