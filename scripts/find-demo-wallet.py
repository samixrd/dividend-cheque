"""Scan verified StonkFun distributor wallets for payouts of known xStocks.

Evidence source for distributor addresses:
- Bitquery investigation 2026-09-22 (https://bitquery.io/investigations/is-stonkfun-dumping-on-holders)
  names reward wallet 5KXDF6...K6tD (StonkFun's own API names it) and payout
  wallet from Sep 20 HuBMeY...i8Ga.
"""
import json, urllib.request, time, sys
from collections import Counter

RPC = "https://solana-rpc.publicnode.com"
KNOWN = {
 "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh":"NVDAx",
 "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W":"SPYx",
 "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB":"TSLAx",
 "Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ":"QQQx",
 "XsvNBAYkrDRNhA7wPHQfX3ZUXZyZLdnCQDfHZ56bzpg":"HOODx",
 "Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu":"METAx",
 "XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX":"MSFTx",
 "XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN":"GOOGLx",
}
DIST = {
 "HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga",
 "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD",
 "5CEbueQnq1Ym2uSSx2xXds3jQAqT1BDnkA59RZobSPAG",
 "458aGtmE9UzRhA94hz743NyRv8p7zxNbjcgxV1m8Ukre",
 "H6qoWz4hxRb9a65nMXv1ERZWHmbG3foFZoK6CEm7acRQ",
}

def rpc(m, p):
    for a in range(5):
        try:
            req = urllib.request.Request(RPC, data=json.dumps(
                {"jsonrpc":"2.0","id":1,"method":m,"params":p}).encode(),
                headers={"Content-Type":"application/json"})
            return json.load(urllib.request.urlopen(req, timeout=30))["result"]
        except Exception as e:
            print("retry", e, flush=True); time.sleep(2*(a+1))
    raise SystemExit("rpc failed")

def scan(wallet, limit):
    sigs = rpc("getSignaturesForAddress", [wallet, {"limit": limit}])
    cnt = Counter(); ex = {}
    for i, s in enumerate(sigs):
        if s.get("err"): continue
        tx = rpc("getTransaction", [s["signature"],
             {"encoding":"jsonParsed","maxSupportedTransactionVersion":0}])
        time.sleep(0.25)
        if not tx: continue
        meta = tx["meta"]
        pre = {(b["accountIndex"], b["mint"]): float(b["uiTokenAmount"]["uiAmountString"] or 0)
               for b in meta.get("preTokenBalances") or []}
        post = {(b["accountIndex"], b["mint"]): float(b["uiTokenAmount"]["uiAmountString"] or 0)
                for b in meta.get("postTokenBalances") or []}
        owners = {}
        for b in (meta.get("postTokenBalances") or [])+(meta.get("preTokenBalances") or []):
            owners[b["accountIndex"]] = b.get("owner")
        for (idx, mint) in set(pre)|set(post):
            d = post.get((idx,mint),0)-pre.get((idx,mint),0)
            owner = owners.get(idx)
            if d > 0 and owner and owner not in DIST and mint in KNOWN:
                key = (owner, mint)
                cnt[key] += 1
                ex.setdefault(key, []).append((s["signature"], round(d,8), s.get("blockTime")))
        if i % 25 == 0: print(f"  {wallet[:6]} scanned {i}/{len(sigs)}", flush=True)
    return cnt, ex

total = Counter(); examples = {}
for w in ["HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga",
          "5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD"]:
    print("=== scanning", w, flush=True)
    c, e = scan(w, int(sys.argv[1]) if len(sys.argv) > 1 else 100)
    total.update(c)
    for k, v in e.items(): examples.setdefault(k, []).extend(v)

print("\n=== CONFIRMED-REWARD CANDIDATES (distributor -> holder, xStock mint) ===")
by_owner = Counter()
for (owner, mint), n in total.items(): by_owner[owner] += n
for owner, n in by_owner.most_common(15):
    rows = [(m, total[(owner,m)]) for (o,m) in total if o == owner]
    print(f"{owner}  payouts={n}  {rows}")
    for (o,m), v in examples.items():
        if o == owner: print("   ", KNOWN[m], v[:4])
