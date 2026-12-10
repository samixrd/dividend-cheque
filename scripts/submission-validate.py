"""Submission sprint: time + lineage-validate both demonstration wallets against a base URL."""
import json, urllib.request, time, sys

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://dividend-cheque.vercel.app").rstrip("/")
WALLETS = [
    ("PRIMARY (verified lineage expected)", "4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA"),
    ("SECONDARY (unknown expected)", "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"),
]
for label, w in WALLETS:
    t0 = time.time()
    req = urllib.request.Request(f"{BASE}/api/cheque?w={w}&days=30")
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            d = json.loads(r.read())
    except Exception as e:
        print(f"{label}: REQUEST FAILED {e} after {time.time()-t0:.1f}s"); continue
    el = time.time() - t0
    conf = d["confirmed"]
    ver = [t for t in conf if (t.get("lineage") or {}).get("status") == "verified"]
    print(f"\n== {label} {w} elapsed={el:.1f}s confirmed={len(conf)} potential={len(d['potential'])} histUsd={d['totals']['confirmedHistoricalUsd']}")
    print(f"   lineage verified={len(ver)}/{len(conf)} unknown={len(conf)-len(ver)} pnl={d['sources']['pnl']} transfers={d['sources']['transfers']}")
    for t in conf:
        l = t.get("lineage") or {}
        print(f"   {t['timestamp']} {t['amount']} {t['symbol']} -> {l.get('status')} {l.get('generatingSymbol','')} searched={l.get('searchedCandidates')}")
