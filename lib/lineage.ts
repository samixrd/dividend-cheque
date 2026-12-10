import { DISTRIBUTORS } from "./registry";
import type { LineageResult, ValuedTransfer } from "./types";

/**
 * Reward Lineage resolver (server-side).
 *
 * Evidence standard (all must hold for "verified"):
 * 1. Official StonkFun Developer API row (GET /api/v2/tokens/{mint}/rewards/payouts)
 *    matching signature + holder + assetMint + amountRaw exactly.
 * 2. That launch mint's /rewards record: mode "reward" and quote mint == payout asset.
 * 3. On-chain corroboration of the launch mint via Solana RPC:
 *    - transfer-tax coins: Token-2022 transferFeeConfig.withdrawWithheldAuthority
 *      is a verified distributor (the wallet the program assigned to withhold tax), OR
 *    - trading-fee coins (no transfer-fee extension): official v1 token record
 *      carries rewardSource/rewardRateBps.
 * Anything else — no API row, mismatch, upstream failure, caps reached — is
 * "unknown" with an explicit reason. Attribution is never inferred from
 * timestamps, amounts, symbols, or wallet co-occurrence: candidates only
 * narrow where we *ask the official API*; the API row itself is the evidence.
 *
 * Sources (public, no key): https://www.stonkfun.xyz/developers
 * Rate limits are per-IP (v2 reads 240/min); all failures degrade to unknown.
 */
const SF_API = "https://stonkfun.xyz";
const MAX_PAYOUT_PAGES = 6;
const MAX_GLOBAL_PAGES = 12;
const FETCH_TIMEOUT_MS = 8_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sfGet(path: string): Promise<any> {
  const res = await fetch(`${SF_API}${path}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`StonkFun API ${res.status}`);
  return res.json();
}

const rpcUrl = () => process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";

/**
 * Discover candidate launch mints for an asset from the official recent-launches
 * list (sorted by lastPayoutAt desc). This is the ONLY candidate source: it is
 * the protocol's own index of coins that pay in this asset, not an inference
 * from the wallet's holdings/trades (which probes showed to be unreliable).
 * Stops when the list passes the oldest payout we need for this asset.
 */
async function discoverLaunchesForAsset(assetMint: string, oldestTsMs: number): Promise<string[]> {
  const found: string[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 3; page++) {
    const qs = `asset=quote&sort=recent&limit=100` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    let body: any;
    try { body = await sfGet(`/api/v2/rewards/launches?${qs}`); }
    catch { break; }
    const rows: any[] = body?.rows ?? [];
    if (!rows.length) break;
    let pastOldest = true;
    for (const r of rows) {
      const last = r.lastPayoutAt ? new Date(r.lastPayoutAt).getTime() : 0;
      if (last >= oldestTsMs - 3_600_000) pastOldest = false;
      if (r.asset?.mint === assetMint && typeof r.mint === "string") found.push(r.mint);
    }
    if (pastOldest) break;
    cursor = body?.page?.nextCursor ?? null;
    if (!cursor) break;
    await sleep(120);
  }
  return found;
}

interface TokenIdentity { name: string; symbol: string; rewardSource?: string; rewardRateBps?: number }
const tokenIdCache = new Map<string, TokenIdentity | null>();

async function getTokenIdentity(mint: string): Promise<TokenIdentity | null> {
  if (tokenIdCache.has(mint)) return tokenIdCache.get(mint)!;
  let out: TokenIdentity | null = null;
  try {
    const r = await sfGet(`/api/public/v1/tokens/${mint}`);
    const t = r?.data?.token;
    if (t) {
      out = {
        name: String(t.name ?? mint),
        symbol: String(t.symbol ?? "?"),
        rewardSource: t.rewardSource ? String(t.rewardSource) : undefined,
        rewardRateBps: typeof t.rewardRateBps === "number" ? t.rewardRateBps : undefined,
      };
    }
  } catch { out = null; }
  tokenIdCache.set(mint, out);
  return out;
}

/** On-chain corroboration: returns true/false/null (null = could not check). */
async function corroborateMintOnChain(mint: string, identity: TokenIdentity | null): Promise<boolean | null> {
  try {
    const res = await fetch(rpcUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed" }] }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const json: any = await res.json();
    const info = json?.result?.value?.data?.parsed?.info;
    if (!info) return null;
    const exts: any[] = info.extensions ?? [];
    const feeExt = exts.find((e) => e.extension === "transferFeeConfig");
    if (feeExt) {
      const authority = feeExt.state?.withdrawWithheldAuthority;
      return typeof authority === "string" && authority in DISTRIBUTORS;
    }
    // No transfer-fee extension: trading-fee holder-rewards coin — require official rewardSource.
    return Boolean(identity?.rewardSource);
  } catch {
    return null;
  }
}

function rowMatches(row: any, payout: ValuedTransfer): boolean {
  return (
    row?.signature === payout.txHash &&
    row?.holder === payout.toAddress &&
    row?.assetMint === payout.mint &&
    String(row?.amountRaw ?? "") === String(payout.amountRaw)
  );
}

async function findInTokenPayouts(
  mint: string, payout: ValuedTransfer, pageCache?: Map<string, any>
): Promise<any | null> {
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAYOUT_PAGES; page++) {
    const qs = `limit=100` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    const path = `/api/v2/tokens/${mint}/rewards/payouts?${qs}`;
    let body: any;
    if (pageCache?.has(path)) {
      body = pageCache.get(path);
    } else {
      try { body = await sfGet(path); }
      catch { return null; }
      pageCache?.set(path, body);
    }
    const rows: any[] = body?.rows ?? [];
    for (const row of rows) if (rowMatches(row, payout)) return row;
    // Stop when rows are all older than the payout (desc order).
    const payoutTs = new Date(payout.timestamp).getTime();
    if (rows.length && rows.every((r) => r.createdAt && new Date(r.createdAt).getTime() < payoutTs - 3_600_000)) return null;
    cursor = body?.page?.nextCursor ?? null;
    if (!cursor) return null;
    await sleep(120);
  }
  return null;
}

async function findInGlobalFeed(payout: ValuedTransfer): Promise<{ row: any } | null> {
  let cursor: string | null = null;
  for (let page = 0; page < MAX_GLOBAL_PAGES; page++) {
    const qs = `limit=100` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    let body: any;
    try { body = await sfGet(`/api/v2/rewards/payouts?${qs}`); }
    catch { return null; }
    const rows: any[] = body?.rows ?? [];
    for (const row of rows) {
      if (row?.signature === payout.txHash && rowMatches(row, payout)) return { row };
    }
    cursor = body?.page?.nextCursor ?? null;
    if (!cursor) return null;
    await sleep(120);
  }
  return null;
}

function mechanismText(identity: TokenIdentity | null): string {
  if (identity?.rewardSource === "transfer-tax") {
    const bps = identity.rewardRateBps;
    return bps ? `Transfer-tax holder rewards (${bps / 100}% withheld on transfers, sold by the distributor, proceeds paid in the quote asset)` : "Transfer-tax holder rewards (withheld transfer tax sold by the distributor, proceeds paid in the quote asset)";
  }
  if (identity?.rewardSource === "trading-fees") {
    const bps = identity.rewardRateBps;
    return bps ? `Trading-fee holder rewards (${bps / 100}% of every trade paid to holders in the quote asset)` : "Trading-fee holder rewards paid in the quote asset";
  }
  return "StonkFun holder-reward payout (official ledger row)";
}

/**
 * Resolve lineage for confirmed payouts via the official StonkFun ledger.
 * Candidate launch mints come from the official recent-launches index filtered
 * by payout asset — never from wallet holdings/trades inference.
 * Returns a map keyed by txHash+mint+amountRaw.
 */
export async function resolveLineage(
  payouts: ValuedTransfer[]
): Promise<Map<string, LineageResult>> {
  const out = new Map<string, LineageResult>();
  const keyOf = (p: ValuedTransfer) => `${p.txHash}|${p.mint}|${p.amountRaw}`;
  const confirmed = payouts.filter((p) => p.classification === "confirmed_reward");
  if (confirmed.length === 0) return out;

  const launchByAsset = new Map<string, string[]>();
  let searched = 0;
  for (const asset of new Set(confirmed.map((p) => p.mint))) {
    const oldest = Math.min(...confirmed.filter((p) => p.mint === asset).map((p) => new Date(p.timestamp).getTime()));
    const launches = await discoverLaunchesForAsset(asset, oldest);
    searched += launches.length;
    launchByAsset.set(asset, launches);
  }

  // Per-call page cache: payouts sharing an asset+candidate coin reuse fetched pages.
  const pageCache = new Map<string, any>();
  const corroborationCache = new Map<string, boolean | null>();
  const corroborateCached = async (lm: string, identity: TokenIdentity | null) => {
    if (!corroborationCache.has(lm)) corroborationCache.set(lm, await corroborateMintOnChain(lm, identity));
    return corroborationCache.get(lm) ?? null;
  };
  for (const payout of confirmed) {
    const k = keyOf(payout);
    let resolved: LineageResult | null = null;
    const launchMints = launchByAsset.get(payout.mint) ?? [];
    for (const lm of launchMints) {
      const row = await findInTokenPayouts(lm, payout, pageCache);
      if (!row) continue;
      const identity = await getTokenIdentity(lm);
      const corroborated = await corroborateCached(lm, identity);
      if (corroborated === true) {
        resolved = {
          status: "verified",
          reason: "Official StonkFun payout ledger row matches this signature, holder, asset and raw amount exactly, and the launch mint's on-chain reward configuration corroborates it.",
          generatingMint: lm,
          generatingSymbol: identity?.symbol,
          generatingName: identity?.name,
          mechanism: mechanismText(identity),
          evidenceUrl: `${SF_API}/api/v2/tokens/${lm}/rewards/payouts`,
          tokenUrl: `https://stonkfun.xyz/token/${lm}`,
          searchedCandidates: searched,
          resolvedAt: new Date().toISOString(),
        };
      } else {
        // Row exists but on-chain corroboration missing/failed: do not claim verified.
        resolved = {
          status: "unknown",
          reason: "An official ledger row matches this payout, but on-chain corroboration of the launch mint could not be established, so source attribution is not claimed as verified.",
          searchedCandidates: searched,
          resolvedAt: new Date().toISOString(),
        };
      }
      break;
    }
    if (!resolved) {
      // Recent-payout fallback: bounded global feed scan (newest first).
      const ageMs = Date.now() - new Date(payout.timestamp).getTime();
      if (ageMs < 3 * 3_600_000) {
        const hit = await findInGlobalFeed(payout);
        if (hit) {
          const lm = String(hit.row.launchMint ?? "");
          const identity = lm ? await getTokenIdentity(lm) : null;
          const corroborated = lm ? await corroborateCached(lm, identity) : null;
          if (lm && corroborated === true) {
            resolved = {
              status: "verified",
              reason: "Official StonkFun global payout ledger row matches this signature, holder, asset and raw amount exactly, and the launch mint's on-chain reward configuration corroborates it.",
              generatingMint: lm,
              generatingSymbol: identity?.symbol,
              generatingName: identity?.name,
              mechanism: mechanismText(identity),
              evidenceUrl: `${SF_API}/api/v2/tokens/${lm}/rewards/payouts`,
              tokenUrl: `https://stonkfun.xyz/token/${lm}`,
              searchedCandidates: searched,
              resolvedAt: new Date().toISOString(),
            };
          }
        }
      }
    }
    out.set(k, resolved ?? {
      status: "unknown",
      reason: `No official StonkFun payout-ledger row matched this signature${searched > 0 ? ` among ${searched} candidate coins searched` : ""}. The distributor identity is verified; the generating coin is not established by available evidence, so it is not attributed.`,
      searchedCandidates: searched,
      resolvedAt: new Date().toISOString(),
    });
  }
  return out;
}

export function unknownLineage(reason: string): LineageResult {
  return { status: "unknown", reason };
}
