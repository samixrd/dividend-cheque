"""Probe 8: which candidate source contains B4yKyV for wallet 4eCzk...? balances / trades / pnl pages."""
import json, urllib.request, urllib.error, time

env = {}
for line in open(".env.local"):
    if "=" in line:
        k, v = line.strip().split("=", 1); env[k] = v
KEY, PRO = env["COINGECKO_API_KEY"], env.get("COINGECKO_API_BASE_URL", "https://pro-api.coingecko.com/api/v3")
W = "4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA"
TARGET = "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr"

def cg(path):
    req = urllib.request.Request(PRO + path, headers={"x-cg-pro-api-key": KEY, "accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:250]

# balances
st, b = cg(f"/onchain/wallets/{W}/balances?networks=solana&per_page=100")
if isinstance(b, dict):
    bals = b["data"]["attributes"]["balances"]
    mints = [x["address"] for x in bals]
    print(f"balances HTTP {st} holdings={b['data']['attributes']['total_holdings']} page1={len(mints)} contains_target={TARGET in mints} rank={mints.index(TARGET)+1 if TARGET in mints else '-'}")
    for x in bals[:5]: print(f"  {x['symbol']} {x['address'][:10]}")
else: print("balances:", st, b)
time.sleep(1)
# trades: collect mints newest-first up to 3 pages
seen = []; cursor = None
for page in range(3):
    qs = "per_page=100" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    st, b = cg(f"/onchain/networks/solana/wallets/{W}/trades?{qs}")
    if not isinstance(b, dict): print(f"trades page{page} HTTP {st} {str(b)[:150]}"); break
    rows = b.get("data", [])
    print(f"trades page{page}: {len(rows)} rows")
    for r in rows:
        a = r.get("attributes", {})
        for k in ("from_token_address", "to_token_address"):
            m = a.get(k)
            if m and m not in seen: seen.append(m)
    cursor = b.get("meta", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.6)
print(f"trades unique mints (300 rows): {len(seen)} contains_target={TARGET in seen} rank={seen.index(TARGET)+1 if TARGET in seen else '-'}")
# pnl: which page contains it?
for page in range(1, 8):
    st, b = cg(f"/onchain/wallets/{W}/pnl?networks=solana&per_page=100&page={page}")
    if not isinstance(b, dict): break
    stats = b.get("data", {}).get("attributes", {}).get("token_stats", [])
    addrs = [s["address"] for s in stats]
    if TARGET in addrs:
        print(f"pnl page {page} rank {(page-1)*100+addrs.index(TARGET)+1}")
        break
    time.sleep(0.5)
else:
    print("pnl: target not in first 700")
