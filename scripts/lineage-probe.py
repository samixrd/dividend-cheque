"""Phase A probe: inspect confirmed payout transactions for generating-token evidence.
Reads CoinGecko key from .env.local (never prints it). Solana reads via public RPC."""
import json, urllib.request, urllib.error, time, sys
from collections import Counter

env = {}
for line in open(".env.local"):
    if "=" in line:
        k, v = line.strip().split("=", 1); env[k] = v
KEY, PRO = env["COINGECKO_API_KEY"], env.get("COINGECKO_API_BASE_URL", "https://pro-api.coingecko.com/api/v3")
DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"
NVDA = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh"
DIST = {"5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD", "HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga"}
RPCS = ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"]

def cg(path):
    req = urllib.request.Request(PRO + path, headers={"x-cg-pro-api-key": KEY, "accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

def rpc(method, params):
    for url in RPCS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, data=json.dumps(
                    {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode(),
                    headers={"Content-Type": "application/json"})
                return json.loads(urllib.request.urlopen(req, timeout=30).read())["result"]
            except Exception:
                time.sleep(1.5 * (attempt + 1))
    return None

def analyze_tx(txh, label):
    tx = rpc("getTransaction", [txh, {"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0}])
    if not tx:
        print(f"  {label} {txh[:16]}… RPC unavailable"); return
    meta = tx["meta"]
    if meta.get("err"):
        print(f"  {label} {txh[:16]}… failed tx"); return
    progs = Counter()
    for ix in tx["transaction"]["message"]["instructions"]:
        progs[ix.get("program")] += 1
    for inn in meta.get("innerInstructions") or []:
        for ix in inn["instructions"]:
            progs[ix.get("program")] += 1
    mints = Counter()
    for b in (meta.get("preTokenBalances") or []) + (meta.get("postTokenBalances") or []):
        mints[b["mint"]] += 1
    swap_progs = {p: c for p, c in progs.items() if p and ("swap" in str(p) or "jupiter" in str(p).lower() or "raydium" in str(p).lower())}
    print(f"  {label} tx={txh[:24]}… programs={dict(progs)}")
    print(f"    mints_touched={ {m[:8]: c for m, c in mints.items()} } swap_like={swap_progs or 'none'}")

# 1. Demo wallet confirmed NVDAx payouts from distributor (CoinGecko)
body = cg(f"/onchain/networks/solana/wallets/{DEMO}/transfers?direction=in&token={NVDA}&per_page=20")
rows = [t["attributes"] for t in body.get("data", []) if t["attributes"]["from_address"] in DIST]
print(f"== Confirmed NVDAx payouts to demo wallet (page 1): {len(rows)} ==")
for a in rows[:4]:
    print(f"  {a['block_timestamp']} {a['amount']} NVDAx from {a['from_address'][:8]} tx={a['tx_hash']}")
for a in rows[:3]:
    analyze_tx(a["tx_hash"], "5KX->demo")

# 2. HuBMe batch distribution txs (NVDAx out)
time.sleep(1)
body = cg(f"/onchain/networks/solana/wallets/HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga/transfers?direction=out&token={NVDA}&per_page=10")
rows2 = body.get("data", [])
print(f"\n== HuBMe NVDAx outflows (page 1): {len(rows2)} ==")
seen = set()
for t in rows2:
    a = t["attributes"]
    if a["tx_hash"] in seen: continue
    seen.add(a["tx_hash"])
    print(f"  {a['block_timestamp']} {a['amount']} -> {a['to_address'][:8]} tx={a['tx_hash']}")
    if len(seen) >= 3: break
for txh in list(seen)[:3]:
    analyze_tx(txh, "HuBMe-batch")

# 3. What mints does the distributor sell? Sample distributor trades via CoinGecko trades endpoint
time.sleep(1)
body = cg(f"/onchain/networks/solana/wallets/5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD/trades?per_page=5")
print(f"\n== Distributor trades sample: {len(body.get('data', []))} ==")
for t in body.get("data", [])[:5]:
    a = t["attributes"]
    print(f"  {a.get('block_timestamp')} kind={a.get('kind')} pool={str(a.get('pool_address'))[:8]} dex={a.get('pool_dex')} fromTok={str(a.get('from_token_address'))[:8]} toTok={str(a.get('to_token_address'))[:8]} tx={str(a.get('tx_hash'))[:16]}")
