"""Probe 3: scan depth of global payouts feed + per-token endpoint + on-chain mint check."""
import json, urllib.request, urllib.error, time

API = "https://stonkfun.xyz"
KNOWN_TX = "5LepmKX2aGVKksHnS9ciGd8qXqTy4dq5sTsknsJnpmj17RoJv3fA3tBYcxgZAaKREq8KecYAVikkQCkMEFbAKHU6"
KNOWN_TS = "2026-12-10T11:55:03Z"

def get(path):
    req = urllib.request.Request(API + path, headers={"accept": "application/json", "User-Agent": "dividend-cheque-lineage-probe/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:300]

def rpc(method, params):
    for url in ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"]:
        try:
            req = urllib.request.Request(url, data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode(),
                                         headers={"Content-Type": "application/json"})
            return json.loads(urllib.request.urlopen(req, timeout=30).read())["result"]
        except Exception:
            time.sleep(1)
    return None

# 1. Scan global feed backwards looking for KNOWN_TX (cap 60 pages)
cursor = None; found = None; pages = 0; oldest = None
while pages < 60:
    qs = "limit=100" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    st, body = get(f"/api/v2/rewards/payouts?{qs}")
    if not isinstance(body, dict):
        print(f"page {pages} HTTP {st} {str(body)[:150]}"); break
    rows = body.get("rows", [])
    if not rows: break
    oldest = rows[-1].get("createdAt")
    for r in rows:
        if r.get("signature") == KNOWN_TX:
            found = r; break
    pages += 1
    if found: break
    cursor = body.get("page", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.3)
print(f"scan: pages={pages} rows~{pages*100} oldest_on_last_page={oldest}")
print(f"FOUND known tx row: {found}")

# 2. Per-token endpoint for a fresh launchMint from feed head
st, head = get("/api/v2/rewards/payouts?limit=1")
lm = head["rows"][0]["launchMint"] if isinstance(head, dict) and head.get("rows") else None
print(f"\nper-token test launchMint={lm}")
if lm:
    st, body = get(f"/api/v2/tokens/{lm}/rewards/payouts?limit=3")
    print(f" per-token payouts HTTP {st}: {str(body)[:500]}")
    st, body = get(f"/api/v2/tokens/{lm}/rewards")
    print(f" per-token rewards HTTP {st}: {str(body)[:400]}")
    # 3. On-chain mint config corroboration
    info = rpc("getAccountInfo", [lm, {"encoding": "jsonParsed"}])
    parsed = (((info or {}).get("value") or {}).get("data") or {}).get("parsed", {}).get("info", {})
    print(f" on-chain mint info: decimals={parsed.get('decimals')} extensions={json.dumps(parsed.get('extensions'))[:600]}")
