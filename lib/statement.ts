import type { ChequeResult, ValuedTransfer } from "./types";
import type { RewardStream } from "./rewardStream";

/**
 * Evidence-Backed Reward Statement model — pure builders over already-loaded
 * analysis data (no new upstream calls for payout records). Reward Stream
 * appendix entries are attached by the caller from explicitly fetched legacy
 * snapshots and are kept strictly separate from wallet-specific totals.
 */
export interface StatementRecord {
  timestamp: string;
  assetSymbol: string;
  assetName: string;
  assetMint: string;
  amount: string;
  amountRaw: string;
  decimals: number;
  sender: string | null;
  recipient: string;
  classification: string;
  classificationReason: string | null;
  historicalPriceUsd: number | null;
  historicalValueUsd: number | null;
  priceSource: string | null;
  priceObservedAt: string | null;
  txHash: string;
  solscanUrl: string;
  lineageStatus: string;
  generatingMint: string | null;
  generatingSymbol: string | null;
  generatingName: string | null;
  lineageReason: string | null;
  evidenceUrl: string | null;
}

export interface StatementModel {
  product: string;
  title: string;
  wallet: string;
  generatedAt: string;
  selectedWindowDays: number;
  coverage: { from: string | null; to: string; source: string; note: string };
  summary: {
    totalObserved: number;
    confirmedCount: number;
    potentialCount: number;
    unclassifiedCount: number;
    verifiedLineageCount: number;
    unknownLineageCount: number;
    confirmedHistoricalUsd: number | null;
    potentialHistoricalUsd: number | null;
    unpricedConfirmedCount: number;
    byAsset: Array<{ symbol: string; mint: string; classification: string; count: number; historicalUsd: number | null; unpricedCount: number }>;
  };
  records: StatementRecord[];
  streamAppendix: Array<{ mint: string; symbol: string | null; generatedAt: string | null; fetchedAt: string; distributedTokens: number | null; payoutCount: number | null; walletsPaid: number | null }>;
  methodology: string[];
  limitations: string[];
  attribution: { coingecko: string; lineage: string };
}

const priceSourceLabel: Record<string, string> = {
  "coingecko-range-nearest": "CoinGecko market_chart/range (nearest point to receipt)",
  "coingecko-history-date": "CoinGecko daily history price for receipt date",
  unavailable: "Unavailable — no historical price found",
};

export function buildStatementModel(
  result: ChequeResult,
  opts: { streams?: Array<{ mint: string; symbol: string | null; stream: RewardStream | null; error?: string }>; classifyReason?: (t: ValuedTransfer) => string }
): StatementModel {
  const confirmed = result.confirmed;
  const potential = result.potential;
  const unclassified = result.unclassified;
  const sumPriced = (rows: ValuedTransfer[]) => {
    const vals = rows.map((r) => r.valueUsdAtReceipt).filter((v): v is number => v !== null);
    return vals.length ? vals.reduce((s, v) => s + v, 0) : null;
  };
  const byAssetMap = new Map<string, StatementModel["summary"]["byAsset"][number]>();
  for (const t of [...confirmed, ...potential]) {
    const k = `${t.classification}|${t.mint}`;
    const cur = byAssetMap.get(k) ?? {
      symbol: t.symbol, mint: t.mint, classification: t.classification,
      count: 0, historicalUsd: null as number | null, unpricedCount: 0,
    };
    cur.count++;
    if (t.valueUsdAtReceipt !== null) cur.historicalUsd = (cur.historicalUsd ?? 0) + t.valueUsdAtReceipt;
    else cur.unpricedCount++;
    byAssetMap.set(k, cur);
  }
  const toRecord = (t: ValuedTransfer): StatementRecord => ({
    timestamp: t.timestamp,
    assetSymbol: t.symbol,
    assetName: t.name,
    assetMint: t.mint,
    amount: t.amount,
    amountRaw: t.amountRaw,
    decimals: t.decimals,
    sender: t.fromAddress,
    recipient: t.toAddress,
    classification: t.classification,
    classificationReason: opts.classifyReason ? opts.classifyReason(t) : null,
    historicalPriceUsd: t.priceUsdAtReceipt,
    historicalValueUsd: t.valueUsdAtReceipt,
    priceSource: priceSourceLabel[t.priceSource] ?? t.priceSource,
    priceObservedAt: t.priceObservedAt,
    txHash: t.txHash,
    solscanUrl: `https://solscan.io/tx/${t.txHash}`,
    lineageStatus: t.lineage?.status ?? "unknown",
    generatingMint: t.lineage?.generatingMint ?? null,
    generatingSymbol: t.lineage?.generatingSymbol ?? null,
    generatingName: t.lineage?.generatingName ?? null,
    lineageReason: t.lineage?.reason ?? null,
    evidenceUrl: t.lineage?.evidenceUrl ?? null,
  });

  const records = [...confirmed, ...potential, ...unclassified].map(toRecord);
  const verifiedCount = [...confirmed, ...potential].filter((t) => t.lineage?.status === "verified").length;

  return {
    product: "Dividend Cheque",
    title: "Reward Activity Statement",
    wallet: result.wallet,
    generatedAt: result.generatedAt,
    selectedWindowDays: result.days,
    coverage: {
      from: result.window.from,
      to: result.window.to,
      source: result.sources.transfers === "coingecko-analyst" ? "CoinGecko Analyst wallet transfers (Solana)" : "Solana RPC fallback scan (labelled)",
      note: result.sources.transfersNote,
    },
    summary: {
      totalObserved: confirmed.length + potential.length + unclassified.length,
      confirmedCount: confirmed.length,
      potentialCount: potential.length,
      unclassifiedCount: unclassified.length,
      verifiedLineageCount: verifiedCount,
      unknownLineageCount: confirmed.length + potential.length - verifiedCount,
      confirmedHistoricalUsd: sumPriced(confirmed),
      potentialHistoricalUsd: sumPriced(potential),
      unpricedConfirmedCount: confirmed.filter((t) => t.valueUsdAtReceipt === null).length,
      byAsset: [...byAssetMap.values()].sort((a, b) => (b.historicalUsd ?? 0) - (a.historicalUsd ?? 0)),
    },
    records,
    streamAppendix: (opts.streams ?? []).map((s) => ({
      mint: s.mint,
      symbol: s.symbol,
      generatedAt: s.stream?.generatedAt ?? null,
      fetchedAt: s.stream?.fetchedAt ?? "unavailable",
      distributedTokens: s.stream?.quote?.distributedTokens ?? null,
      payoutCount: s.stream?.quote?.payoutCount ?? null,
      walletsPaid: s.stream?.quote?.walletsPaid ?? null,
    })),
    methodology: [
      result.sources.pricing,
      "Classification: confirmed = known reward asset + verified distributor sender; potential = reward asset from another sender; unclassified = everything else. Categories are never merged.",
      "Lineage: Verified only when an official StonkFun ledger row matches signature+holder+asset+raw amount exactly and the launch mint's on-chain reward configuration corroborates. Otherwise Unknown with reason.",
      "Historical USD totals sum only records with an actual historical price; unpriced records are counted separately and never treated as $0.",
      "Token amounts are never summed across different assets; USD totals aggregate priced records per classification as labelled.",
    ],
    limitations: [
      ...result.limitations,
      "This statement covers only the records retrieved within the selected window and pagination caps above — it is not established as complete lifetime wallet history.",
      "This is an informational accounting aid, not tax advice, a tax filing, a certified financial statement, or an investment recommendation.",
    ],
    attribution: {
      coingecko: "Data by CoinGecko API (transfers, historical/current USD pricing, wallet PnL context). CoinGecko does not prove payout origin.",
      lineage: "Source attribution evidence: StonkFun official payout ledger + Solana on-chain mint configuration (see per-record evidence links).",
    },
  };
}

const CSV_COLUMNS = [
  "timestamp", "asset_symbol", "asset_name", "asset_mint", "amount", "amount_raw", "decimals",
  "sender", "recipient", "classification", "classification_reason",
  "historical_price_usd", "historical_value_usd", "price_source", "price_observed_at",
  "tx_hash", "solscan_url", "lineage_status", "generating_mint", "generating_symbol",
  "generating_name", "lineage_reason", "evidence_url",
] as const;

function csvCell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function statementToCsv(model: StatementModel): string {
  const header = CSV_COLUMNS.join(",");
  const rows = model.records.map((r) => [
    r.timestamp, r.assetSymbol, r.assetName, r.assetMint, r.amount, r.amountRaw, r.decimals,
    r.sender, r.recipient, r.classification, r.classificationReason,
    r.historicalPriceUsd, r.historicalValueUsd, r.priceSource, r.priceObservedAt,
    r.txHash, r.solscanUrl, r.lineageStatus, r.generatingMint, r.generatingSymbol,
    r.generatingName, r.lineageReason, r.evidenceUrl,
  ].map(csvCell).join(","));
  return [header, ...rows].join("\n") + "\n";
}

export function statementToJson(model: StatementModel): string {
  return JSON.stringify({
    product: model.product,
    title: model.title,
    wallet: model.wallet,
    generatedAt: model.generatedAt,
    selectedWindowDays: model.selectedWindowDays,
    coverage: model.coverage,
    summary: model.summary,
    records: model.records,
    streamAppendix: model.streamAppendix,
    methodology: model.methodology,
    limitations: model.limitations,
    attribution: model.attribution,
    format: "dividend-cheque-reward-statement/v1",
  }, null, 2);
}
