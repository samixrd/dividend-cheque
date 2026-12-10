import { classifyTransfer } from "./classify";
import {
  fetchIncomingTransfersCG, fetchWalletPnl, fetchEarliestTrade,
  fetchCurrentPricesUsd, fetchRangePriceUsd, fetchHistoryPriceUsd, resolveCoinId, hasAnalystKey,
} from "./coingecko";
import { fetchIncomingTransfersRpc } from "./solanaRpc";
import { resolveLineage, unknownLineage } from "./lineage";
import { computeOffset, dedupeKey, parseAmount } from "./money";
import type { ChequeResult, RawTransfer, ValuedTransfer } from "./types";

const MAX_VALUED = 250; // bound CoinGecko pricing calls per cheque

function windowChunks(days: number): Array<{ from: string; to: string }> {
  const now = new Date();
  const chunks: Array<{ from: string; to: string }> = [];
  let end = now;
  let remaining = days;
  while (remaining > 0) {
    const size = Math.min(30, remaining);
    const start = new Date(end.getTime() - size * 24 * 3600 * 1000);
    chunks.push({ from: start.toISOString(), to: end.toISOString() });
    end = start; remaining -= size;
  }
  return chunks;
}

/** In-flight coalescing: identical concurrent analyses share one upstream pipeline (per server instance). */
const inFlight = new Map<string, Promise<ChequeResult>>();
export function buildCheque(wallet: string, days: number): Promise<ChequeResult> {
  const key = `${wallet}|${days}`;
  const existing = inFlight.get(key);
  if (existing) return existing;
  const p = buildChequeInner(wallet, days).finally(() => { inFlight.delete(key); });
  inFlight.set(key, p);
  return p;
}

async function buildChequeInner(wallet: string, days: number): Promise<ChequeResult> {
  const limitations: string[] = [];
  const chunks = windowChunks(days);
  const windowFrom = chunks.length ? chunks[chunks.length - 1].from : null;

  // --- Transfers: CoinGecko Analyst when keyed, else Solana RPC fallback ---
  let raw: RawTransfer[] = [];
  let source: ChequeResult["sources"]["transfers"] = "solana-rpc-fallback";
  let transfersNote = "";
  let allWindowsExhausted = true;

  if (hasAnalystKey()) {
    try {
      const seen = new Map<string, RawTransfer>();
      for (const c of chunks) {
        const r = await fetchIncomingTransfersCG(wallet, c.from, c.to);
        if (!r.exhausted) allWindowsExhausted = false;
        for (const t of r.transfers) seen.set(dedupeKey(t), t);
      }
      raw = [...seen.values()];
      source = "coingecko-analyst";
      transfersNote = `CoinGecko Analyst wallet transfers (Solana), last ${days} days in ≤30-day windows, cursor-paginated (max 3 pages/window).`;
      if (!allWindowsExhausted) limitations.push("Some transfer windows hit the 3-page cap without exhausting pagination, so the earliest receipts in those windows may be incomplete.");
    } catch (e) {
      // Fall through to RPC fallback with an explicit note — never silently substitute.
      const msg = e instanceof Error ? e.message : String(e);
      try {
        raw = await fetchIncomingTransfersRpc(wallet);
        transfersNote = `CoinGecko wallet transfers failed (${msg.slice(0, 160)}); fell back to read-only Solana RPC balance-delta scan of the latest signatures.`;
        limitations.push("Transfer source is the Solana RPC fallback: only recent signature history is scanned, and senders are resolved best-effort.");
      } catch {
        throw new Error(`Could not retrieve transfers for this wallet. ${msg.slice(0, 200)}`);
      }
    }
  } else {
    raw = await fetchIncomingTransfersRpc(wallet);
    transfersNote = "No CoinGecko Analyst key on the server: transfers read via read-only Solana RPC (signature history + token balance deltas). Pricing still uses CoinGecko. Add an Analyst key for full wallet-transfer coverage and PnL.";
  }

  // Dedupe + classify
  const seen = new Map<string, RawTransfer>();
  for (const t of raw) seen.set(dedupeKey(t), t);
  const all = [...seen.values()].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

  const classified = all.map((t) => {
    const c = classifyTransfer(t, wallet);
    return { t, classification: c.classification, distributorLabel: c.distributorLabel };
  });
  const rewardRelated = classified.filter((c) => c.classification !== "unclassified_incoming");
  const rest = classified.filter((c) => c.classification === "unclassified_incoming");

  // --- Pricing ---
  const toPrice = rewardRelated.slice(0, MAX_VALUED);
  const currentPrices = await fetchCurrentPricesUsd(toPrice.map((c) => c.t.mint));
  const definiteUnpriced = rewardRelated.length - toPrice.length;
  if (definiteUnpriced > 0) limitations.push(`${definiteUnpriced} additional reward-related receipts were not individually priced (cap ${MAX_VALUED} per cheque) and are excluded from totals.`);

  const valued: ValuedTransfer[] = [];
  for (const c of toPrice) {
    const t = c.t;
    const amt = parseAmount(t.amount);
    let price: number | null = null;
    let priceObservedAt: string | null = null;
    let priceSource: ValuedTransfer["priceSource"] = "unavailable";
    // Intraday nearest point first (closest to receipt timestamp), then daily history.
    const obs = await fetchRangePriceUsd(t.mint, t.timestamp);
    price = obs.usd;
    priceObservedAt = obs.observedAt;
    if (price !== null) priceSource = "coingecko-range-nearest";
    else {
      const coinId = await resolveCoinId(t.mint);
      if (coinId) {
        const date = t.timestamp.slice(0, 10);
        price = await fetchHistoryPriceUsd(coinId, date);
        if (price !== null) { priceSource = "coingecko-history-date"; priceObservedAt = `${date} (daily)`; }
      }
    }
    const cur = currentPrices[t.mint] ?? null;
    valued.push({
      ...t,
      classification: c.classification,
      distributorLabel: c.distributorLabel,
      priceUsdAtReceipt: price,
      priceObservedAt,
      priceSource,
      valueUsdAtReceipt: price !== null ? amt * price : null,
      currentPriceUsd: cur,
      valueUsdCurrent: cur !== null ? amt * cur : null,
    });
  }

  const confirmed = valued.filter((v) => v.classification === "confirmed_reward");
  const potential = valued.filter((v) => v.classification === "potential_reward");
  const sumPriced = (rows: ValuedTransfer[], key: "valueUsdAtReceipt" | "valueUsdCurrent") => {
    const vals = rows.map((r) => r[key]).filter((v): v is number => v !== null);
    return vals.length ? vals.reduce((s, v) => s + v, 0) : null;
  };
  const confirmedHist = sumPriced(confirmed, "valueUsdAtReceipt");
  const confirmedCurr = sumPriced(confirmed, "valueUsdCurrent");

  const byAssetMap = new Map<string, ChequeResult["totals"]["byAsset"][number]>();
  for (const v of confirmed) {
    const k = `${v.mint}|${v.distributorLabel ?? ""}`;
    const cur = byAssetMap.get(k) ?? {
      mint: v.mint, symbol: v.symbol, distributorLabel: v.distributorLabel ?? "Verified distributor",
      count: 0, historicalUsd: 0, currentUsd: 0, unpricedCount: 0,
    };
    cur.count++;
    if (v.valueUsdAtReceipt !== null) cur.historicalUsd += v.valueUsdAtReceipt; else cur.unpricedCount++;
    if (v.valueUsdCurrent !== null) cur.currentUsd = (cur.currentUsd ?? 0) + v.valueUsdCurrent;
    byAssetMap.set(k, cur);
  }

  // --- PnL + offset gate (Analyst only) ---
  const { pnl, reason: pnlReason } = await fetchWalletPnl(wallet);
  let earliest: string | null = null; let exhaustive = false;
  if (pnl && hasAnalystKey()) {
    const r = await fetchEarliestTrade(wallet, 3);
    earliest = r.earliest; exhaustive = r.exhaustive;
  }
  const offset = computeOffset({
    confirmedHistoricalUsd: confirmedHist,
    pnl: pnl ? { totalRealizedUsd: pnl.totalRealizedUsd, totalUnrealizedUsd: pnl.totalUnrealizedUsd } : null,
    rewardWindowStart: windowFrom,
    earliestObservedTrade: earliest,
    tradesScanExhaustive: exhaustive,
  });

  // --- Reward lineage (official StonkFun ledger + on-chain corroboration; never inferred) ---
  const lineageMap = confirmed.length
    ? await resolveLineage(confirmed)
    : new Map<string, import("./types").LineageResult>();
  for (const v of [...confirmed, ...potential]) {
    v.lineage = lineageMap.get(`${v.txHash}|${v.mint}|${v.amountRaw}`) ??
      (v.classification === "potential_reward"
        ? unknownLineage("Lineage is evaluated only for confirmed distributor payouts. This transfer's sender is not a verified distributor, so no generating source is attributed.")
        : unknownLineage("No official payout-ledger row matched this signature."));
  }
  const lineageVerified = confirmed.filter((v) => v.lineage?.status === "verified").length;

  limitations.push(
    `Reward lineage: ${lineageVerified} of ${confirmed.length} confirmed payout(s) have a verified generating token via the official StonkFun payout ledger + on-chain mint corroboration; the rest are honestly labelled unknown (payout transactions alone do not name the generating coin, and direct distributor transfers may not appear in the ledger).`,
    "CoinGecko PnL is all-time and wallet-wide; it is not the cost of receiving rewards and not tied to a specific generating coin. Payout transactions do not name the generating memecoin, so no per-coin PnL is attributed to rewards without evidence.",
    "Historical prices: nearest CoinGecko market-chart point to each receipt timestamp where available, otherwise CoinGecko's daily history price for the receipt date. Receipts with no price are excluded from totals and counted as unpriced.",
    "xStocks use scaled UI amounts (multiplier changes over time); amounts shown are the UI amounts reported for each transfer.",
  );

  return {
    wallet,
    generatedAt: new Date().toISOString(),
    days,
    window: { from: windowFrom, to: new Date().toISOString() },
    sources: {
      transfers: source,
      transfersNote,
      pricing: "CoinGecko (market_chart/range nearest point to receipt time; fallback: daily history by CoinGecko coin id resolved from the Solana mint; current: simple/token_price).",
      pnl: pnl ? "coingecko-analyst" : "unavailable",
      pnlReason,
    },
    confirmed,
    potential,
    unclassified: rest.slice(0, 25).map((c) => ({
      ...c.t, classification: c.classification, distributorLabel: undefined,
      priceUsdAtReceipt: null, priceObservedAt: null, priceSource: "unavailable" as const, valueUsdAtReceipt: null,
      currentPriceUsd: null, valueUsdCurrent: null,
      lineage: unknownLineage("Unclassified transfers are not evaluated for reward lineage."),
    })),
    totals: {
      confirmedHistoricalUsd: confirmedHist,
      confirmedCurrentUsd: confirmedCurr,
      potentialHistoricalUsd: sumPriced(potential, "valueUsdAtReceipt"),
      confirmedCount: confirmed.length,
      unpricedConfirmedCount: confirmed.filter((v) => v.valueUsdAtReceipt === null).length,
      byAsset: [...byAssetMap.values()].sort((a, b) => b.historicalUsd - a.historicalUsd),
    },
    pnl,
    offset,
    limitations,
  };
}
