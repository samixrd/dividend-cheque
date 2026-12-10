"""Probe 9: rank of B4yKyV in wallet's CoinGecko transfer-history mint stream (newest first)."""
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
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

seen = []
cursor = None
for page in range(12):
    qs = "per_page=300" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    b = cg(f"/onchain/networks/solana/wallets/{W}/transfers?{qs}")
    rows = b.get("data", [])
    for r in rows:
        m = r["attributes"]["token_address"]
        if m not in seen: seen.append(m)
    print(f"page {page}: rows={len(rows)} unique_mints_so_far={len(seen)} target_rank={seen.index(TARGET)+1 if TARGET in seen else '-'}")
    cursor = b.get("meta", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.5)
print(f"total unique mints in {page+1} pages: {len(seen)}")
