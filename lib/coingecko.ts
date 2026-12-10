import type { RawTransfer, WalletPnl } from "./types";
import { rawToUiAmount } from "./money";
import { REWARD_ASSET_BY_MINT } from "./registry";

/**
 * Server-side CoinGecko client. The API key is read ONLY here (server) and sent
 * as the `x-cg-pro-api-key` header. It is never returned to the client.
 * Analyst-plan wallet endpoints live on pro-api.coingecko.com; pricing endpoints
 * work on the public API too. With no key, pricing still works and wallet
 * endpoints return 401, which callers treat as "unavailable", never as zero.
 */
const apiKey = () => process.env.COINGECKO_API_KEY?.trim() || "";
const proBase = () => (process.env.COINGECKO_API_BASE_URL?.trim() || "https://pro-api.coingecko.com/api/v3").replace(/\/$/, "");
const publicBase = "https://api.coingecko.com/api/v3";
export const hasAnalystKey = () => apiKey().length > 0;

export class CoinGeckoError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export type ApiErrorCode = "auth" | "rate_limited" | "timeout" | "upstream" | "invalid_wallet" | "server_error";

export interface ClassifiedError {
  code: ApiErrorCode;
  status: number;
  retryable: boolean;
  userMessage: string;
}

/** Map any upstream failure to an actionable, sanitized error (never echoes secrets). */
export function classifyApiError(e: unknown): ClassifiedError {
  const status = e instanceof CoinGeckoError ? e.status : 0;
  const name = (e as { name?: string })?.name ?? "";
  const msg = e instanceof Error ? e.message : String(e);
  if (name === "TimeoutError" || name === "AbortError" || /timeout|aborted/i.test(msg) && status === 0) {
    return { code: "timeout", status: 504, retryable: true, userMessage: "The wallet data service timed out. Please retry in a moment — your wallet address was accepted, but the upstream request did not finish." };
  }
  if (status === 401 || status === 403) {
    return { code: "auth", status, retryable: false, userMessage: "CoinGecko authentication failed on the server (the configured API key was rejected). Wallet analysis is unavailable until the server credential is fixed; no data has been fabricated in its place." };
  }
  if (status === 429) {
    return { code: "rate_limited", status, retryable: true, userMessage: "Rate limited by the CoinGecko API. Please wait a few seconds and retry — analysis will resume automatically." };
  }
  if (status >= 500 || status === 0) {
    return { code: "upstream", status: status || 502, retryable: true, userMessage: "The upstream data service returned an error. Please retry shortly; nothing has been estimated in place of a failed request." };
  }
  return { code: "server_error", status, retryable: false, userMessage: "Wallet analysis failed unexpectedly. Please retry; if it persists, the service may be temporarily unavailable." };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function cgFetch(path: string, opts: { pro?: boolean; retries?: number } = {}): Promise<any> {
  const pro = opts.pro ?? hasAnalystKey();
  const base = pro ? proBase() : publicBase;
  const headers: Record<string, string> = { accept: "application/json" };
  if (pro && apiKey()) headers["x-cg-pro-api-key"] = apiKey();
  let lastErr: unknown;
  for (let attempt = 0; attempt <= (opts.retries ?? 2); attempt++) {
    try {
      const res = await fetch(`${base}${path}`, { headers, cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (res.status === 429 || res.status === 502 || res.status === 503) {
        if (attempt < (opts.retries ?? 2)) { await sleep(600 * (attempt + 1) + Math.random() * 300); continue; }
      }
      const text = await res.text();
      let json: any = null;
      try { json = JSON.parse(text); } catch { /* non-json */ }
      if (!res.ok) {
        const msg = json?.status?.error_message || json?.error || text.slice(0, 200);
        throw new CoinGeckoError(res.status, `CoinGecko ${res.status}: ${msg}`);
      }
      return json;
    } catch (e) {
      lastErr = e;
      if (e instanceof CoinGeckoError && e.status !== 429 && e.status < 500) throw e;
      if (attempt < (opts.retries ?? 2)) await sleep(600 * (attempt + 1));
    }
  }
  throw lastErr instanceof Error ? lastErr : new CoinGeckoError(0, "CoinGecko request failed");
}

/** Agent Skill / status helpers. Never logs the key. */
export async function checkKeyStatus(): Promise<{ ok: boolean; status: number }> {
  if (!hasAnalystKey()) return { ok: false, status: 0 };
  try { await cgFetch("/ping", { pro: true, retries: 0 }); return { ok: true, status: 200 }; }
  catch (e) { return { ok: false, status: e instanceof CoinGeckoError ? e.status : 0 }; }
}

export interface TransferWindowResult { transfers: RawTransfer[]; exhausted: boolean }

/**
 * Incoming SPL transfers via CoinGecko Analyst wallet endpoint.
 * Docs constraints: `from`+`to` together, window <= 30 days; omit both = last 7 days.
 * We page each 30-day window with the cursor and report whether pagination exhausted.
 */
export async function fetchIncomingTransfersCG(
  wallet: string, fromISO: string, toISO: string, maxPagesPerWindow = 3
): Promise<TransferWindowResult> {
  const transfers: RawTransfer[] = [];
  let cursor: string | null = null;
  let exhausted = false;
  for (let page = 0; page < maxPagesPerWindow; page++) {
    const qs = new URLSearchParams({
      direction: "in", per_page: "300",
      from: fromISO.slice(0, 16), to: toISO.slice(0, 16),
    });
    if (cursor) qs.set("cursor", cursor);
    const body = await cgFetch(`/onchain/networks/solana/wallets/${wallet}/transfers?${qs}`, { pro: true });
    const rows: any[] = body?.data ?? [];
    for (const row of rows) {
      const a = row.attributes ?? {};
      const decimals = typeof a.decimals === "number" ? a.decimals : (REWARD_ASSET_BY_MINT[a.token_address]?.decimals ?? 6);
      transfers.push({
        id: String(row.id ?? ""),
        txHash: String(a.tx_hash ?? ""),
        mint: String(a.token_address ?? ""),
        symbol: String(a.symbol ?? "?"),
        name: String(a.name ?? a.symbol ?? "?"),
        decimals,
        amount: a.amount != null ? String(a.amount) : rawToUiAmount(String(a.amount_raw ?? "0"), decimals),
        amountRaw: String(a.amount_raw ?? ""),
        timestamp: String(a.block_timestamp ?? ""),
        fromAddress: a.from_address ? String(a.from_address) : null,
        toAddress: String(a.to_address ?? wallet),
        direction: "in",
      });
    }
    cursor = body?.meta?.next_cursor ?? null;
    if (!cursor) { exhausted = true; break; }
    if (rows.length === 0) { exhausted = true; break; }
  }
  return { transfers, exhausted };
}

/** Earliest observed trade timestamp (bounded scan) — used only for the offset-period gate. */
export async function fetchEarliestTrade(wallet: string, maxPages = 3): Promise<{ earliest: string | null; exhaustive: boolean }> {
  let cursor: string | null = null;
  let earliest: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const qs = new URLSearchParams({ per_page: "300" });
    if (cursor) qs.set("cursor", cursor);
    let body: any;
    try { body = await cgFetch(`/onchain/networks/solana/wallets/${wallet}/trades?${qs}`, { pro: true, retries: 1 }); }
    catch { return { earliest, exhaustive: false }; }
    const rows: any[] = body?.data ?? [];
    if (rows.length === 0) return { earliest, exhaustive: true };
    for (const r of rows) {
      const ts = r?.attributes?.block_timestamp;
      if (ts && (earliest === null || ts < earliest)) earliest = String(ts);
    }
    cursor = body?.meta?.next_cursor ?? null;
    if (!cursor) return { earliest, exhaustive: true };
  }
  return { earliest, exhaustive: false };
}

/** Wallet PnL (Analyst). Returns null when unavailable (no key / 401 / error) — never fabricates. */
export async function fetchWalletPnl(wallet: string): Promise<{ pnl: WalletPnl | null; reason?: string }> {
  if (!hasAnalystKey()) return { pnl: null, reason: "No CoinGecko Analyst key configured on the server, so wallet PnL is unavailable. Transfers are read via the Solana RPC fallback and priced with CoinGecko public pricing." };
  try {
    const body = await cgFetch(`/onchain/wallets/${wallet}/pnl?networks=solana&per_page=100&sort=realized_pnl_usd_desc`, { pro: true });
    const a = body?.data?.attributes;
    if (!a) return { pnl: null, reason: "CoinGecko PnL response had no data for this wallet." };
    const num = (v: unknown): number | null => { const n = Number(v); return v == null || !Number.isFinite(n) ? null : n; };
    const tokens = (a.token_stats ?? []).map((t: any) => ({
      address: String(t.address ?? ""),
      name: String(t.name ?? "?"),
      symbol: String(t.symbol ?? "?"),
      decimals: typeof t.decimals === "number" ? t.decimals : 6,
      realizedPnlUsd: num(t.realized_pnl_usd),
      unrealizedPnlUsd: num(t.unrealized_pnl_usd),
      averageBuyPriceUsd: num(t.average_buy_price_usd),
      averageSellPriceUsd: num(t.average_sell_price_usd),
      totalBuyUsd: num(t.total_buy_usd),
      totalSellUsd: num(t.total_sell_usd),
      totalBuyCount: Number(t.total_buy_count ?? 0),
      totalSellCount: Number(t.total_sell_count ?? 0),
      isRewardAsset: Boolean(REWARD_ASSET_BY_MINT[String(t.address ?? "")]),
    }));
    return {
      pnl: {
        totalRealizedUsd: Number(a.total_realized_pnl_usd ?? 0),
        totalUnrealizedUsd: Number(a.total_unrealized_pnl_usd ?? 0),
        totalTokens: Number(a.total_tokens ?? tokens.length),
        tokens,
        methodology: "CoinGecko wallet PnL for Solana: all-time realized + unrealized USD across the wallet's traded tokens (per-token rows sorted by realized PnL, first page of 100). Realized PnL counts sell proceeds against average buy cost, so tokens received without a buy (e.g. rewards) show their sale proceeds as realized PnL — see limitations.",
      },
    };
  } catch (e) {
    const status = e instanceof CoinGeckoError ? e.status : 0;
    return { pnl: null, reason: `CoinGecko PnL unavailable (HTTP ${status}). Wallet-level PnL requires an Analyst key with wallet-endpoint access; the cheque still shows priced reward transfers.` };
  }
}

/* ---------------- Pricing (works with or without a key) ---------------- */

const coinIdCache = new Map<string, string | null>();
export async function resolveCoinId(mint: string): Promise<string | null> {
  if (coinIdCache.has(mint)) return coinIdCache.get(mint)!;
  const known = REWARD_ASSET_BY_MINT[mint]?.coingeckoId;
  if (known) { coinIdCache.set(mint, known); return known; }
  try {
    const body = await cgFetch(`/coins/solana/contract/${mint}`, { retries: 1 });
    const id = body?.id ? String(body.id) : null;
    coinIdCache.set(mint, id);
    return id;
  } catch { coinIdCache.set(mint, null); return null; }
}

export async function fetchCurrentPricesUsd(mints: string[]): Promise<Record<string, number | null>> {
  const out: Record<string, number | null> = {};
  const unique = [...new Set(mints)].filter(Boolean);
  if (unique.length === 0) return out;
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    try {
      const body = await cgFetch(`/simple/token_price/solana?contract_addresses=${chunk.join(",")}&vs_currencies=usd`, { retries: 2 });
      for (const m of chunk) { const v = body?.[m]?.usd; out[m] = typeof v === "number" && Number.isFinite(v) ? v : null; }
    } catch { for (const m of chunk) if (!(m in out)) out[m] = null; }
  }
  return out;
}

const historyCache = new Map<string, number | null>();
/** Daily historical price for a CoinGecko coin id on a YYYY-MM-DD (UTC) date. */
export async function fetchHistoryPriceUsd(coinId: string, dateUTC: string): Promise<number | null> {
  const key = `${coinId}|${dateUTC}`;
  if (historyCache.has(key)) return historyCache.get(key)!;
  const [y, m, d] = dateUTC.split("-");
  try {
    const body = await cgFetch(`/coins/${coinId}/history?date=${d}-${m}-${y}&localization=false`, { retries: 1 });
    const v = body?.market_data?.current_price?.usd;
    const n = typeof v === "number" && Number.isFinite(v) ? v : null;
    historyCache.set(key, n); return n;
  } catch { historyCache.set(key, null); return null; }
}

export interface PriceObservation { usd: number | null; observedAt: string | null }

const rangeCache = new Map<string, PriceObservation>();
/** Nearest intraday price point to a timestamp via market_chart/range on the mint. */
export async function fetchRangePriceUsd(mint: string, tsISO: string): Promise<PriceObservation> {
  const ts = Math.floor(new Date(tsISO).getTime() / 1000);
  if (!Number.isFinite(ts)) return { usd: null, observedAt: null };
  const bucket = `${mint}|${Math.floor(ts / 3600)}`;
  if (rangeCache.has(bucket)) return rangeCache.get(bucket)!;
  try {
    const from = ts - 12 * 3600, to = ts + 12 * 3600;
    const body = await cgFetch(`/coins/solana/contract/${mint}/market_chart/range?vs_currency=usd&from=${from}&to=${to}&precision=full`, { retries: 1 });
    const prices: any[] = body?.prices ?? [];
    let best: number | null = null; let bestDiff = Infinity; let bestAt: string | null = null;
    for (const p of prices) {
      const tMs = Number(p[0]), v = Number(p[1]);
      if (!Number.isFinite(tMs) || !Number.isFinite(v)) continue;
      const diff = Math.abs(tMs / 1000 - ts);
      if (diff < bestDiff) { bestDiff = diff; best = v; bestAt = new Date(tMs).toISOString(); }
    }
    const obs = { usd: best, observedAt: bestAt };
    rangeCache.set(bucket, obs);
    return obs;
  } catch { const obs = { usd: null, observedAt: null }; rangeCache.set(bucket, obs); return obs; }
}
