"""Probe 7: corroborate launchMint B4yKyV49... on-chain + per-token APIs; check demo holder presence."""
import json, urllib.request, urllib.error, time

LM = "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr"
DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"
TX = "23GHTNXzPsWB94bTSDt58CkH4obNs1S24WRPDDcVdRwncsKvXdPMET4r3c3nqZvhtPrRLAFAAWZmDgioWkNjdvXe"

def get(url):
    req = urllib.request.Request(url, headers={"accept": "application/json", "User-Agent": "dividend-cheque-lineage-probe/1.0"})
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

st, r = get(f"https://stonkfun.xyz/api/v2/tokens/{LM}/rewards")
print(f"rewards HTTP {st}: {str(r)[:450]}")
time.sleep(0.5)
st, t = get(f"https://stonkfun.xyz/api/public/v1/tokens/{LM}")
print(f"v1 token HTTP {st}: {str(t)[:600]}")
time.sleep(0.5)
# per-token payouts: find TX + any DEMO rows (first 3 pages)
cursor = None; demo_rows = 0; found_tx = None
for page in range(3):
    qs = "limit=100" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    st, pb = get(f"https://stonkfun.xyz/api/v2/tokens/{LM}/rewards/payouts?{qs}")
    if not isinstance(pb, dict): break
    for row in pb.get("rows", []):
        if row.get("holder") == DEMO: demo_rows += 1
        if row.get("signature") == TX: found_tx = row
    cursor = pb.get("page", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.4)
print(f"per-token: tx_found={found_tx is not None} demo_holder_rows_in_first_pages={demo_rows}")
# on-chain mint
info = rpc("getAccountInfo", [LM, {"encoding": "jsonParsed"}])
parsed = (((info or {}).get("value") or {}).get("data") or {}).get("parsed", {}).get("info", {})
exts = parsed.get("extensions") or []
for e in exts:
    if e.get("extension") == "transferFeeConfig":
        stt = e.get("state", {})
        print(f"on-chain transferFee: authority={stt.get('transferFeeConfigAuthority')} withdrawWithheld={stt.get('withdrawWithheldAuthority')} fee={stt.get('olderTransferFee')}")
    if e.get("extension") == "tokenMetadata":
        md = e.get("state", {})
        print(f"on-chain metadata: name={md.get('name')} symbol={md.get('symbol')}")
print(f"decimals={parsed.get('decimals')}")
