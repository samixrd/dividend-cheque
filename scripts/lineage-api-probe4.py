"""Probe 5: find ground-truth launchMint for a known recent payout via global feed scan.
Rate-aware (honours 429 with backoff), then cross-checks candidate-set membership."""
import json, urllib.request, urllib.error, time

API = "https://stonkfun.xyz"
TARGET = "5LepmKX2aGVKksHnS9ciGd8qXqTy4dq5sTsknsJnpmj17RoJv3fA3tBYcxgZAaKREq8KecYAVikkQCkMEFbAKHU6"
DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"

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

cursor = None; found = None; pages = 0; rows_seen = 0; oldest = None
while pages < 400:
    qs = "limit=100" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    st, body = get(f"/api/v2/rewards/payouts?{qs}")
    if not isinstance(body, dict):
        print(f"page {pages} HTTP {st} {str(body)[:150]}"); break
    rows = body.get("rows", [])
    rows_seen += len(rows)
    if rows: oldest = rows[-1].get("createdAt")
    for r in rows:
        if r.get("signature") == TARGET:
            found = r; break
    pages += 1
    if found: break
    cursor = body.get("page", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.3)
print(f"scan pages={pages} rows={rows_seen} oldest={oldest}")
print(f"FOUND: {found}")

if found:
    lm = found["launchMint"]
    print(f"launchMint={lm} holder_ok={found.get('holder') == DEMO}")
    # membership in demo PnL candidates (from probe3 logic, quick single collection)
    env = {}
    for line in open(".env.local"):
        if "=" in line:
            k, v = line.strip().split("=", 1); env[k] = v
    req = urllib.request.Request(
        env.get("COINGECKO_API_BASE_URL", "https://pro-api.coingecko.com/api/v3") + f"/onchain/wallets/{DEMO}/pnl?networks=solana&per_page=100&page=1",
        headers={"x-cg-pro-api-key": env["COINGECKO_API_KEY"], "accept": "application/json"})
    pnl = json.loads(urllib.request.urlopen(req, timeout=30).read())
    addrs = [s["address"] for s in pnl["data"]["attributes"]["token_stats"]]
    print(f"launchMint in PnL page1 (top100 realized): {lm in addrs}")
    st, tok = get(f"/api/v2/tokens/{lm}/rewards")
    print(f"per-token rewards: {str(tok)[:350]}")
