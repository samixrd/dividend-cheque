/** Convert a raw integer amount string to a ui amount string using BigInt (no float drift). */
export function rawToUiAmount(amountRaw: string, decimals: number): string {
  let raw: bigint;
  try { raw = BigInt(amountRaw); } catch { return "0"; }
  const neg = raw < 0n;
  if (neg) raw = -raw;
  const div = 10n ** BigInt(decimals);
  const whole = raw / div;
  const frac = (raw % div).toString().padStart(decimals, "0").replace(/0+$/, "");
  const out = frac ? `${whole}.${frac}` : `${whole.toString()}`;
  return neg ? `-${out}` : out;
}

export function parseAmount(amount: string): number {
  const n = Number(amount);
  return Number.isFinite(n) ? n : 0;
}

export function formatUsd(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const formatted = abs >= 1000
    ? abs.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : abs.toFixed(digits);
  return `${sign}$${formatted}`;
}

export function formatAmount(amount: string, maxDigits = 8): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return amount;
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toLocaleString("en-US", { maximumFractionDigits: maxDigits });
}

/**
 * Reward-offset gate. An offset % is only meaningful when the reward total and the
 * PnL use compatible definitions AND periods. CoinGecko wallet PnL is all-time;
 * reward totals cover a retrieved transfer window. Offset is therefore only
 * calculated when the reward window provably reaches back to (or before) the
 * wallet's earliest observed trade activity — otherwise the periods differ and
 * we return an explicit reason instead of a blended number.
 */
export function computeOffset(args: {
  confirmedHistoricalUsd: number | null;
  pnl: { totalRealizedUsd: number; totalUnrealizedUsd: number } | null;
  rewardWindowStart: string | null; // ISO of earliest retrieved window
  earliestObservedTrade: string | null; // ISO, null if scan cap reached / no trades seen
  tradesScanExhaustive: boolean;
}): { available: boolean; percent: number | null; basis: string | null; reason: string } {
  const { confirmedHistoricalUsd, pnl, rewardWindowStart, earliestObservedTrade, tradesScanExhaustive } = args;
  if (pnl === null) return { available: false, percent: null, basis: null, reason: "Wallet PnL unavailable (requires a CoinGecko Analyst key), so no offset can be calculated." };
  if (confirmedHistoricalUsd === null || confirmedHistoricalUsd <= 0)
    return { available: false, percent: null, basis: null, reason: "No confirmed rewards with a historical valuation, so there is nothing to offset against." };
  const totalPnl = pnl.totalRealizedUsd + pnl.totalUnrealizedUsd;
  if (totalPnl >= 0)
    return { available: false, percent: null, basis: null, reason: `Wallet PnL is not negative (realized + unrealized = ${totalPnl.toFixed(2)} USD), so a loss-offset percentage does not apply.` };
  const compatible = tradesScanExhaustive && rewardWindowStart !== null && earliestObservedTrade !== null
    && rewardWindowStart <= earliestObservedTrade;
  if (!compatible)
    return {
      available: false, percent: null, basis: null,
      reason: `Periods differ: rewards retrieved from ${rewardWindowStart ?? "—"} (transfer window) vs CoinGecko PnL, which is all-time. An offset % mixing those bases would be misleading, so it is not calculated.`,
    };
  const percent = (confirmedHistoricalUsd / Math.abs(totalPnl)) * 100;
  return {
    available: true, percent,
    basis: `Confirmed rewards valued at receipt (${rewardWindowStart} → present) vs all-time CoinGecko wallet PnL (realized + unrealized). Indicative comparison, not audited net profit.`,
    reason: "Calculated: reward window reaches the wallet's earliest observed trade activity, so the PnL (all-time) and reward periods are compatible.",
  };
}

/** Dedupe transfers by id, falling back to a composite key. */
export function dedupeKey(t: { id?: string; txHash: string; mint: string; fromAddress: string | null; toAddress: string; amountRaw: string; timestamp: string }): string {
  return t.id && t.id.length > 0 ? t.id : [t.txHash, t.mint, t.fromAddress ?? "", t.toAddress, t.amountRaw, t.timestamp].join("|");
}
