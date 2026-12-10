"""Probe 4: candidate-search feasibility for demo wallet's known payouts.
Candidates = wallet PnL token_stats (CoinGecko). For each, StonkFun /tokens/{mint}/rewards
quote filter == NVDAx, then /rewards/payouts signature match for known payout txs."""
import json, urllib.request, urllib.error, time

env = {}
for line in open(".env.local"):
    if "=" in line:
        k, v = line.strip().split("=", 1); env[k] = v
KEY, PRO = env["COINGECKO_API_KEY"], env.get("COINGECKO_API_BASE_URL", "https://pro-api.coingecko.com/api/v3")
DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"
NVDA = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh"
TARGETS = {
    "5LepmKX2aGVKksHnS9ciGd8qXqTy4dq5sTsknsJnpmj17RoJv3fA3tBYcxgZAaKREq8KecYAVikkQCkMEFbAKHU6",
}
# add big Dec-9 payout (3.012 NVDAx) signature from earlier probe output prefix is truncated;
# instead discover targets from CoinGecko demo NVDAx-in transfers below.

def cg(path):
    req = urllib.request.Request(PRO + path, headers={"x-cg-pro-api-key": KEY, "accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

def sf(path):
    req = urllib.request.Request("https://stonkfun.xyz" + path, headers={"accept": "application/json", "User-Agent": "dividend-cheque-lineage-probe/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:200]

# targets from CoinGecko
body = cg(f"/onchain/networks/solana/wallets/{DEMO}/transfers?direction=in&token={NVDA}&per_page=20")
targets = {t["attributes"]["tx_hash"]: t["attributes"] for t in body.get("data", [])
           if t["attributes"]["from_address"] == "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD"}
print(f"targets (confirmed NVDAx payouts): {len(targets)}")
for tx_, a in list(targets.items())[:3]:
    print(f"  {a['block_timestamp']} amt={a['amount']} raw={a['amount_raw']} tx={tx_[:20]}…")

# candidates from PnL (all pages)
cands = []
for page in (1, 2, 3, 4):
    b = cg(f"/onchain/wallets/{DEMO}/pnl?networks=solana&per_page=100&page={page}")
    stats = b.get("data", {}).get("attributes", {}).get("token_stats", [])
    if not stats: break
    cands.extend(s["address"] for s in stats)
    time.sleep(0.4)
print(f"PnL candidate tokens: {len(cands)}")

hits = []
checked = 0
for mint in cands:
    if mint == NVDA: continue
    st, r = sf(f"/api/v2/tokens/{mint}/rewards")
    checked += 1
    if st != 200 or not isinstance(r, dict): continue
    if r.get("mode") != "reward": continue
    quote = (r.get("quote") or {}).get("mint")
    if quote != NVDA: continue
    print(f"candidate NVDAx-paired reward coin: {mint} (checked {checked})")
    # paginate its payouts looking for our signatures + holder
    cursor = None
    for _ in range(10):
        qs = "limit=100" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
        st2, pb = sf(f"/api/v2/tokens/{mint}/rewards/payouts?{qs}")
        if not isinstance(pb, dict): break
        for row in pb.get("rows", []):
            if row.get("signature") in targets and row.get("holder") == DEMO:
                hits.append((mint, row))
                print(f"  MATCH launchMint={mint} row={row}")
        cursor = pb.get("page", {}).get("nextCursor")
        if not cursor: break
        time.sleep(0.3)
    time.sleep(0.3)
    if hits and len(hits) >= 2: break
print(f"\nchecked={checked} hits={len(hits)}")
for m, row in hits:
    print(m, row["signature"][:20], row["amountRaw"], "cgRaw=", targets[row["signature"]]["amount_raw"], "match=", row["amountRaw"] == targets[row["signature"]]["amount_raw"])
