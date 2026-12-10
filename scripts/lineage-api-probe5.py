"""Probe 6: do official-feed signatures correspond to on-chain distributor payout txs?
Checks newest feed row on-chain; rescans feed window for HuBMe tx 23GHTNXz..."""
import json, urllib.request, urllib.error, time
from collections import Counter

API = "https://stonkfun.xyz"
FEED_SIG = "5QQKeH5ZGsVGt7gDUPPEj4MqUsqdoGdMShFJRb53ohorwSSgNPxAYS6zYXPtbPFoWSkJsY8asQUoRxebtsvLSn37"
FEED_LAUNCH = "2YPWT4QK1Why57mxBZGwBAFckBC4nLwEAL2t6CcCQtvw"
FEED_HOLDER = "HDnsEEpQRcZmPzba1CiJLSdXDS1iK5y6rNMPKnPmbxTv"
HUB_TX = "23GHTNXzPsWB94bTSDt58CkH4obNs1S24WRPDDcVdRwncsKvXdPMET4r3c3nqZvhtPrRLAFAAWZmDgioWkNjdvXe"
KNOWN_TX = "5LepmKX2aGVKksHnS9ciGd8qXqTy4dq5sTsknsJnpmj17RoJv3fA3tBYcxgZAaKREq8KecYAVikkQCkMEFbAKHU6"

def rpc(method, params):
    for url in ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"]:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode(),
                                             headers={"Content-Type": "application/json"})
                return json.loads(urllib.request.urlopen(req, timeout=30).read())["result"]
            except Exception:
                time.sleep(1.5 * (attempt + 1))
    return None

def summarize(txh, label):
    tx = rpc("getTransaction", [txh, {"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0}])
    if not tx:
        print(f"{label}: RPC unavailable"); return
    meta = tx["meta"]
    fee_payer = tx["transaction"]["message"]["accountKeys"][0]
    fee_payer = fee_payer["pubkey"] if isinstance(fee_payer, dict) else fee_payer
    mints = Counter(b["mint"][:8] for b in (meta.get("postTokenBalances") or []))
    owners = sorted({(b.get("owner") or "")[:8] for b in (meta.get("postTokenBalances") or [])})
    print(f"{label}: feePayer={fee_payer[:12]} owners={owners} mints={dict(mints)} blockTime={tx.get('blockTime')}")

print("== feed signature on-chain ==")
summarize(FEED_SIG, "feed-row 5QQKeH")
print("== hub tx on-chain ==")
summarize(HUB_TX, "HuBMe 23GHTNXz")

# Rescan feed window for HUB_TX (fresh scan from newest)
def get(path, retries=4):
    for a in range(retries):
        req = urllib.request.Request(API + path, headers={"accept": "application/json", "User-Agent": "dividend-cheque-lineage-probe/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code == 429 and a < retries - 1:
                time.sleep(3 * (a + 1)); continue
            return e.code, e.read().decode()[:200]
    return 0, "retry-exhausted"

cursor = None; found = None; pages = 0
while pages < 250:
    qs = "limit=100" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    st, body = get(f"/api/v2/rewards/payouts?{qs}")
    if not isinstance(body, dict): break
    for r in body.get("rows", []):
        if r.get("signature") in (HUB_TX, KNOWN_TX):
            found = r; break
    pages += 1
    if found: break
    cursor = body.get("page", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.25)
print(f"rescan pages={pages} found={found}")
