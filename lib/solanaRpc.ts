import type { RawTransfer } from "./types";
import { REWARD_ASSET_BY_MINT } from "./registry";

/**
 * Read-only Solana RPC fallback for incoming SPL transfers, used only when no
 * CoinGecko Analyst key is configured (wallet endpoints then return 401).
 * Method: signature history for the wallet -> parsed transactions -> token
 * balance deltas owned by the wallet. Sender is resolved best-effort from the
 * transfer instruction feeding the wallet's token account; when it cannot be
 * resolved, fromAddress is null and classification can never be "confirmed".
 */
const rpcUrl = () => process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function rpc<T>(method: string, params: unknown[], retries = 3): Promise<T> {
  let last: unknown;
  for (let a = 0; a <= retries; a++) {
    try {
      const res = await fetch(rpcUrl(), {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (res.status === 429 && a < retries) { await sleep(800 * (a + 1)); continue; }
      const json: any = await res.json();
      if (json?.error) throw new Error(`Solana RPC ${method}: ${JSON.stringify(json.error).slice(0, 200)}`);
      return json.result as T;
    } catch (e) { last = e; if (a < retries) await sleep(600 * (a + 1)); }
  }
  throw last instanceof Error ? last : new Error("Solana RPC failed");
}

interface Sig { signature: string; blockTime: number | null; err: unknown }

export async function fetchIncomingTransfersRpc(wallet: string, maxSignatures = 120): Promise<RawTransfer[]> {
  const sigs = await rpc<Sig[]>("getSignaturesForAddress", [wallet, { limit: maxSignatures }]);
  const processSig = async (s: Sig): Promise<RawTransfer[]> => {
    if (s.err || !s.blockTime) return [];
    let tx: any;
    try { tx = await rpc<any>("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }], 1); }
    catch { return []; }
    if (!tx?.meta) return [];
    const found: RawTransfer[] = [];
    const meta = tx.meta;
    const pre = new Map<string, any>(); const post = new Map<string, any>();
    const ownerByIndex = new Map<number, string | null>();
    for (const b of meta.preTokenBalances ?? []) { pre.set(`${b.accountIndex}:${b.mint}`, b); ownerByIndex.set(b.accountIndex, b.owner ?? null); }
    for (const b of meta.postTokenBalances ?? []) { post.set(`${b.accountIndex}:${b.mint}`, b); ownerByIndex.set(b.accountIndex, b.owner ?? null); }

    // Best-effort sender resolution: spl-token transferChecked whose destination
    // account belongs to the wallet; sender token account -> its owner.
    const acctKeys: string[] = (tx.transaction?.message?.accountKeys ?? []).map((k: any) => (typeof k === "string" ? k : k.pubkey));
    const senderByDestIdx = new Map<number, string | null>();
    const walk = (ixs: any[]) => {
      for (const ix of ixs ?? []) {
        if (ix?.program !== "spl-token") continue;
        const p = ix.parsed;
        if (!p || (p.type !== "transferChecked" && p.type !== "transfer")) continue;
        const destIdx = acctKeys.indexOf(p.info?.destination);
        const srcIdx = acctKeys.indexOf(p.info?.source);
        const srcOwner = srcIdx >= 0 ? ownerByIndex.get(srcIdx) : null;
        if (destIdx >= 0) senderByDestIdx.set(destIdx, srcOwner ?? (srcIdx >= 0 ? acctKeys[srcIdx] : null));
      }
    };
    walk(tx.transaction?.message?.instructions);
    for (const inn of meta.innerInstructions ?? []) walk(inn.instructions);

    const keys = new Set([...pre.keys(), ...post.keys()]);
    for (const key of keys) {
      const [idxStr, mint] = key.split(":");
      const idx = Number(idxStr);
      if (ownerByIndex.get(idx) !== wallet) continue;
      const preAmt = Number(pre.get(key)?.uiTokenAmount?.uiAmountString ?? 0);
      const postB = post.get(key);
      const postAmt = Number(postB?.uiTokenAmount?.uiAmountString ?? 0);
      const delta = postAmt - preAmt;
      if (!(delta > 0)) continue;
      const known = REWARD_ASSET_BY_MINT[mint];
      const decimals = postB?.uiTokenAmount?.decimals ?? known?.decimals ?? 6;
      found.push({
        id: `${s.signature}:${mint}:${idx}`,
        txHash: s.signature,
        mint,
        symbol: known?.symbol ?? "(SPL token)",
        name: known?.name ?? mint.slice(0, 8),
        decimals,
        amount: String(delta),
        amountRaw: String(Math.round(delta * 10 ** decimals)),
        timestamp: new Date(s.blockTime * 1000).toISOString(),
        fromAddress: senderByDestIdx.get(idx) ?? null,
        toAddress: wallet,
        direction: "in",
      });
    }
    return found;
  };
  // Bounded concurrency: public RPCs rate-limit aggressive parallelism.
  const out: RawTransfer[] = [];
  for (let i = 0; i < sigs.length; i += 5) {
    const batch = sigs.slice(i, i + 5);
    const results = await Promise.all(batch.map(processSig));
    for (const r of results) out.push(...r);
  }
  out.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  return out;
}
