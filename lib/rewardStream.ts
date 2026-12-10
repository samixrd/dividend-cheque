import { rawToUiAmount } from "./money";

/**
 * Reward Stream — protocol-wide distribution snapshot for a verified generating token.
 * Source: StonkFun official Developer API (public, no key, server-side only):
 *   GET /api/v2/tokens/{mint}/rewards          lifetime totals (quote + base assets)
 *   GET /api/v2/tokens/{mint}/rewards/pending  undistributed/queued/inFlight/stranded
 *   GET /api/v2/tokens/{mint}/rewards/payouts  recent payout rows
 * Semantics per official docs: undistributed+queued+inFlight = what holders are owed;
 * stranded is excluded from that sum. Amounts prefer the API's *Tokens fields;
 * raw amounts are converted with the asset's decimals when *Tokens is absent.
 * Missing fields parse to null (unavailable) — never coerced to zero.
 * This is a point-in-time snapshot (generatedAt), NOT monitoring.
 */
export interface StreamAmount { raw: string; tokens: number | null }
export interface StreamSection {
  assetMint: string;
  assetSymbol: string;
  distributedTokens: number | null;
  distributedRaw: string | null;
  payoutCount: number | null;
  walletsPaid: number | null;
  lastPayoutAt: string | null;
  pending: { undistributed: StreamAmount | null; queued: StreamAmount | null; inFlight: StreamAmount | null; stranded: StreamAmount | null } | null;
  owedTokens: number | null;
}
export interface StreamActivityRow {
  signature: string; holder: string; assetMint: string;
  amountTokens: number | null; amountRaw: string | null;
  createdAt: string | null; priceUsd: number | null; priceSource: string | null;
}
export interface RewardStream {
  mint: string;
  mode: string | null;
  basis: string | null;
  generatedAt: string | null;
  fetchedAt: string;
  cached: boolean;
  quote: StreamSection | null;
  base: StreamSection | null;
  recent: StreamActivityRow[];
  evidence: { rewards: string; pending: string; payouts: string };
}

export class StreamFetchError extends Error {
  status: number;
  code: "not_found" | "rate_limited" | "timeout" | "upstream";
  constructor(status: number, code: StreamFetchError["code"], message: string) {
    super(message); this.status = status; this.code = code;
  }
}

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}
function amount(rawV: unknown, tokensV: unknown, decimals: number | null): StreamAmount | null {
  const raw = str(rawV) ?? (rawV != null ? String(rawV) : null);
  if (raw === null) return null;
  let tokens = num(tokensV);
  if (tokens === null && decimals !== null && /^-?\d+$/.test(raw)) {
    const ui = Number(rawToUiAmount(raw, decimals));
    tokens = Number.isFinite(ui) ? ui : null;
  }
  return { raw, tokens };
}

export function parseRewardsSection(rewards: any, asset: any, pendingPart: any): StreamSection | null {
  if (!rewards || !asset) return null;
  const decimals = num(asset.decimals);
  // pendingPart is already parsed by parsePendingPart: {undistributed|queued|inFlight|stranded: StreamAmount|null}
  const owedParts = pendingPart
    ? [pendingPart.undistributed, pendingPart.queued, pendingPart.inFlight]
    : [];
  const owedTokens = pendingPart && owedParts.every((p: any) => p && num(p.tokens) !== null)
    ? owedParts.reduce((s: number, p: any) => s + num(p.tokens)!, 0)
    : null;
  return {
    assetMint: String(asset.mint ?? ""),
    assetSymbol: String(asset.symbol ?? "?"),
    distributedTokens: amount(rewards.distributedRaw, rewards.distributedTokens, decimals)?.tokens ?? null,
    distributedRaw: str(rewards.distributedRaw),
    payoutCount: num(rewards.payoutCount),
    walletsPaid: num(rewards.walletsPaid),
    lastPayoutAt: str(rewards.lastPayoutAt),
    pending: pendingPart ?? null,
    owedTokens,
  };
}

export function parsePendingPart(pending: any): any | null {
  if (!pending || typeof pending !== "object") return null;
  return {
    undistributed: pending.undistributedRaw != null ? { raw: String(pending.undistributedRaw), tokens: num(pending.undistributedTokens) } : null,
    queued: pending.queuedRaw != null ? { raw: String(pending.queuedRaw), tokens: num(pending.queuedTokens) } : null,
    inFlight: pending.inFlightRaw != null ? { raw: String(pending.inFlightRaw), tokens: num(pending.inFlightTokens) } : null,
    stranded: pending.strandedRaw != null ? { raw: String(pending.strandedRaw), tokens: num(pending.strandedTokens) } : null,
  };
}

export async function fetchRewardStream(mint: string): Promise<RewardStream> {
  const SF = "https://stonkfun.xyz";
  const get = async (path: string): Promise<any> => {
    let res: Response;
    try {
      res = await fetch(`${SF}${path}`, { headers: { accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === "TimeoutError" || name === "AbortError") throw new StreamFetchError(504, "timeout", "StonkFun API timed out");
      throw new StreamFetchError(502, "upstream", "StonkFun API unreachable");
    }
    if (res.status === 404) throw new StreamFetchError(404, "not_found", "No StonkFun launch record exists for this mint.");
    if (res.status === 429) throw new StreamFetchError(429, "rate_limited", "StonkFun API rate limit reached; retry shortly.");
    if (!res.ok) throw new StreamFetchError(res.status, "upstream", `StonkFun API HTTP ${res.status}`);
    return res.json();
  };

  const [rewardsRes, pendingRes, payoutsRes] = await Promise.all([
    get(`/api/v2/tokens/${mint}/rewards`),
    get(`/api/v2/tokens/${mint}/rewards/pending`).catch((e) => {
      if (e instanceof StreamFetchError && (e.code === "not_found")) throw e;
      return null; // pending is optional enrichment; absence -> null stages, not failure
    }),
    get(`/api/v2/tokens/${mint}/rewards/payouts?limit=5`).catch(() => null),
  ]);

  const quoteAsset = rewardsRes?.quote ?? null;
  const baseAsset = rewardsRes?.base?.asset ?? null;
  const quotePending = parsePendingPart(pendingRes?.pending);
  const basePending = parsePendingPart(pendingRes?.base);
  const recent: StreamActivityRow[] = ((payoutsRes?.rows ?? []) as any[]).map((r) => ({
    signature: String(r.signature ?? ""),
    holder: String(r.holder ?? ""),
    assetMint: String(r.assetMint ?? ""),
    amountTokens: num(r.amountTokens) ?? (r.amountRaw != null && quoteAsset?.decimals != null ? Number(rawToUiAmount(String(r.amountRaw), Number(quoteAsset.decimals))) : null),
    amountRaw: str(r.amountRaw),
    createdAt: str(r.createdAt),
    priceUsd: num(r.priceUsd),
    priceSource: str(r.priceSource),
  })).filter((r) => r.signature.length > 0);

  return {
    mint,
    mode: str(rewardsRes?.mode),
    basis: str(rewardsRes?.basis),
    generatedAt: str(rewardsRes?.generatedAt) ?? str(pendingRes?.generatedAt),
    fetchedAt: new Date().toISOString(),
    cached: false,
    quote: parseRewardsSection(rewardsRes?.rewards, quoteAsset, quotePending),
    base: rewardsRes?.base ? parseRewardsSection(rewardsRes.base, baseAsset, basePending) : null,
    recent,
    evidence: {
      rewards: `${SF}/api/v2/tokens/${mint}/rewards`,
      pending: `${SF}/api/v2/tokens/${mint}/rewards/pending`,
      payouts: `${SF}/api/v2/tokens/${mint}/rewards/payouts`,
    },
  };
}
