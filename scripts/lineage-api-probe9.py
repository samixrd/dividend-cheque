"""Probe 10: rank of B4yKyV in wallet's Solana RPC signature-history mint stream."""
import json, urllib.request, time

W = "4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA"
TARGET = "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr"
RPCS = ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"]

def rpc(method, params):
    for url in RPCS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode(),
                                             headers={"Content-Type": "application/json"})
                return json.loads(urllib.request.urlopen(req, timeout=30).read())["result"]
            except Exception:
                time.sleep(1.5 * (attempt + 1))
    return None

out = rpc("getSignaturesForAddress", [W, {"limit": 1000}])
print(f"signatures: {len(out) if out else 0}")
seen = []
target_at = None
for i, s in enumerate(out or []):
    if s.get("err"): continue
    tx = rpc("getTransaction", [s["signature"], {"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0}])
    time.sleep(0.15)
    if not tx: continue
    mints = {b["mint"] for b in (tx["meta"].get("preTokenBalances") or []) + (tx["meta"].get("postTokenBalances") or [])}
    # only mints where this wallet is owner are relevant candidate holdings/trades
    owned = {b["mint"] for b in (tx["meta"].get("postTokenBalances") or []) if b.get("owner") == W}
    for m in owned:
        if m not in seen:
            seen.append(m)
            if m == TARGET and target_at is None:
                target_at = (len(seen), i, s["signature"])
    if TARGET in owned and target_at is None:
        target_at = (len(seen), i, s["signature"])
print(f"unique owned mints in window: {len(seen)}")
print(f"TARGET {TARGET[:12]}: {target_at}")
print(f"first 30 owned mints: {[m[:8] for m in seen[:30]]}")
