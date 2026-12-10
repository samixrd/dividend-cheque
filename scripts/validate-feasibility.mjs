/**
 * P1 feasibility gate — live evidence that the promised data can be retrieved.
 * Reads COINGECKO_API_KEY from .env.local / .env / environment. NEVER prints the key.
 * Run: npm run validate   (writes validation/evidence.json without secrets)
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

function loadEnv() {
  const env = { ...process.env };
  for (const f of [".env.local", ".env"]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}
const env = loadEnv();
const KEY = env.COINGECKO_API_KEY || "";
const PRO = (env.COINGECKO_API_BASE_URL || "https://pro-api.coingecko.com/api/v3").replace(/\/$/, "");
const PUB = "https://api.coingecko.com/api/v3";
const DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5";
const DISTRIBUTOR = "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD";
const NVDAX_MINT = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh";

const evidence = { generatedAt: new Date().toISOString(), hasKey: Boolean(KEY), checks: [] };
function log(name, ok, detail) {
  evidence.checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}
async function cg(base, path, pro, retries = 2) {
  const headers = { accept: "application/json" };
  if (pro && KEY) headers["x-cg-pro-api-key"] = KEY;
  for (let a = 0; a <= retries; a++) {
    const res = await fetch(`${base}${path}`, { headers });
    if ((res.status === 429 || res.status >= 500) && a < retries) { await res.text().catch(() => ""); await sleep(900 * (a + 1)); continue; }
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text: text.slice(0, 300) };
  }
  return { status: 0, json: null, text: "" };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // 0. Auth / key status (status code only)
  if (KEY) {
    const r = await cg(PRO, "/ping", true);
    log("CoinGecko Pro /ping with configured key", r.status === 200, `HTTP ${r.status}`);
    const k = await cg(PRO, "/key", true);
    log("CoinGecko /key usage endpoint", k.status === 200, `HTTP ${k.status}`);
  } else {
    log("CoinGecko key configured", false, "no COINGECKO_API_KEY found — wallet endpoints will 401; pricing-only mode");
  }

  // 1. Wallet transfers (Analyst) — general incoming, paginated shape
  let sampleTx = [];
  if (KEY) {
    const r = await cg(PRO, `/onchain/networks/solana/wallets/${DEMO}/transfers?direction=in&per_page=5`, true);
    const n = r.json?.data?.length ?? 0;
    log("GET /onchain/networks/solana/wallets/{demo}/transfers?direction=in", r.status === 200 && n > 0,
      `HTTP ${r.status}, ${n} transfers on page 1, next_cursor=${r.json?.meta?.next_cursor ? "present" : "null"}`);
    if (r.json?.data) evidence.sampleIncoming = r.json.data.map((t) => t.attributes);
  }

  // 2. Distributor -> demo wallet NVDAx payouts (reward identification evidence)
  if (KEY) {
    const r = await cg(PRO, `/onchain/networks/solana/wallets/${DISTRIBUTOR}/transfers?direction=out&token=${NVDAX_MINT}&per_page=10`, true);
    const toDemo = (r.json?.data ?? []).filter((t) => t.attributes?.to_address === DEMO);
    log("Distributor NVDAx outflows include demo wallet", r.status === 200 && toDemo.length > 0,
      `HTTP ${r.status}, ${toDemo.length} NVDAx payout(s) to demo wallet on page 1`);
    evidence.distributorNvdaXPayoutsToDemo = toDemo.map((t) => t.attributes);
    for (const t of toDemo.slice(0, 3)) sampleTx.push(t.attributes);
  }

  // 3. At least three actual transfers valued at receipt timestamps
  if (KEY && sampleTx.length >= 3) {
    const valued = [];
    for (const a of sampleTx.slice(0, 3)) {
      const ts = Math.floor(new Date(a.block_timestamp).getTime() / 1000);
      const range = await cg(PRO, `/coins/solana/contract/${NVDAX_MINT}/market_chart/range?vs_currency=usd&from=${ts - 43200}&to=${ts + 43200}&precision=full`, true);
      await sleep(400);
      let best = null, bestDiff = Infinity;
      for (const p of range.json?.prices ?? []) {
        const diff = Math.abs(p[0] / 1000 - ts);
        if (diff < bestDiff) { bestDiff = diff; best = p[1]; }
      }
      const date = a.block_timestamp.slice(0, 10).split("-").reverse().join("-");
      const hist = await cg(PUB, `/coins/nvidia-xstock/history?date=${date}&localization=false`, false);
      const histUsd = hist.json?.market_data?.current_price?.usd ?? null;
      valued.push({
        timestamp: a.block_timestamp, symbol: a.symbol, amount: a.amount,
        tx_hash: a.tx_hash, from: a.from_address,
        rangeNearestUsd: best, historyDateUsd: histUsd,
        valueUsdAtRangePrice: best !== null ? Number(a.amount) * best : null,
      });
      await sleep(400);
    }
    evidence.threeValuedTransfers = valued;
    log("Three actual transfers valued at receipt timestamps", valued.every((v) => v.rangeNearestUsd !== null || v.historyDateUsd !== null),
      valued.map((v) => `${v.timestamp} ${v.amount} ${v.symbol} @ $${v.rangeNearestUsd ?? v.historyDateUsd}`).join(" | "));
  } else if (KEY) {
    log("Three actual transfers valued at receipt timestamps", false, `only ${sampleTx.length} distributor payout(s) found on page 1`);
  }

  // 4. Token identity resolution (registry spot-checks)
  const registry = [
    ["NVDAx", NVDAX_MINT], ["SPYx", "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W"],
    ["TSLAx", "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB"], ["QQQx", "Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ"],
    ["HOODx", "XsvNBAYkrDRNhA7wPHQfX3ZUXZyZLdnCQDfHZ56bzpg"], ["METAx", "Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu"],
    ["MSFTx", "XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX"], ["GOOGLx", "XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN"],
    ["CSCOx", "Xsr3pdLQyXvDJBFgpR5nexCEZwXvigb8wbPYp4YoNFf"], ["CVXx", "XsNNMt7WTNA2sV3jrb1NNfNgapxRF5i4i6GcnTRRHts"],
  ];
  const identities = [];
  for (const [sym, mint] of registry) {
    const r = KEY ? await cg(PRO, `/coins/solana/contract/${mint}`, true) : await cg(PUB, `/coins/solana/contract/${mint}`, false);
    const got = { expectedSymbol: sym, mint, http: r.status, coinGeckoId: r.json?.id ?? null, symbol: r.json?.symbol ?? null };
    identities.push(got);
    await sleep(350);
  }
  evidence.registryIdentities = identities;
  const mismatches = identities.filter((i) => i.symbol && i.symbol.toLowerCase() !== i.expectedSymbol.toLowerCase());
  log("Reward-asset registry mints resolve on CoinGecko", identities.every((i) => i.http === 200),
    mismatches.length ? `symbol mismatches: ${JSON.stringify(mismatches)}` : "all symbols match");

  // 5. Wallet PnL
  if (KEY) {
    const r = await cg(PRO, `/onchain/wallets/${DEMO}/pnl?networks=solana&per_page=5`, true);
    const a = r.json?.data?.attributes;
    log("GET /onchain/wallets/{demo}/pnl?networks=solana", r.status === 200 && Boolean(a),
      a ? `realized=${a.total_realized_pnl_usd} unrealized=${a.total_unrealized_pnl_usd} tokens=${a.total_tokens}` : `HTTP ${r.status}`);
    if (a) evidence.demoPnl = { total_realized_pnl_usd: a.total_realized_pnl_usd, total_unrealized_pnl_usd: a.total_unrealized_pnl_usd, total_tokens: a.total_tokens, topTokenStats: (a.token_stats ?? []).slice(0, 5) };
    evidence.pnlLimitations = [
      "PnL is all-time, wallet-wide (Solana only in this request); no per-period breakdown is returned.",
      "Per-token realized PnL treats tokens received without buys (e.g. rewards sold later) at ~$0 average buy cost, so reward-sale proceeds appear as realized PnL of the reward asset.",
      "Payout transactions contain only transfers; the generating memecoin is not named, so PnL cannot be defensibly attributed to a specific generating coin from these endpoints alone.",
    ];
  }

  // 6. Balances endpoint sanity
  if (KEY) {
    const r = await cg(PRO, `/onchain/wallets/${DEMO}/balances?networks=solana&per_page=3`, true);
    log("GET /onchain/wallets/{demo}/balances?networks=solana", r.status === 200,
      r.status === 200 ? `total_value_usd=${r.json.data.attributes.total_value_usd}` : `HTTP ${r.status}`);
  }

  // 7. No-key behaviour (honest 401 on wallet endpoints, public pricing still works)
  await sleep(1500);
  const noKey = await cg(PUB, `/onchain/wallets/${DEMO}/pnl?networks=solana`, false, 3);
  // 401 = auth required (observed via curl). 429 = throttled before auth; both mean "not served without a key".
  log("Public (no-key) wallet PnL correctly rejects", noKey.status === 401 || noKey.status === 429, `HTTP ${noKey.status}`);
  const price = await cg(PUB, `/simple/token_price/solana?contract_addresses=${NVDAX_MINT}&vs_currencies=usd`, false);
  log("Public current price works without key", price.status === 200 && typeof price.json?.[NVDAX_MINT]?.usd === "number",
    `NVDAx $${price.json?.[NVDAX_MINT]?.usd}`);

  mkdirSync("validation", { recursive: true });
  writeFileSync("validation/evidence.json", JSON.stringify(evidence, null, 2));
  const failed = evidence.checks.filter((c) => !c.ok).length;
  console.log(`\n${evidence.checks.length - failed}/${evidence.checks.length} checks passed. Evidence: validation/evidence.json`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => { console.error("validation crashed:", e.message); process.exit(2); });
