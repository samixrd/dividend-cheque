import json, urllib.request, time, sys

def analyze(wallet, days=30):
    t0 = time.time()
    req = urllib.request.Request(f"http://localhost:3102/api/cheque?w={wallet}&days={days}")
    with urllib.request.urlopen(req, timeout=300) as r:
        d = json.loads(r.read())
    print(f"\n== {wallet[:10]}… elapsed={time.time()-t0:.1f}s confirmed={d['totals']['confirmedCount']} histUsd={d['totals']['confirmedHistoricalUsd']}")
    for t in d["confirmed"]:
        l = t.get("lineage") or {}
        print(f"  {t['timestamp']} {t['amount']} {t['symbol']} lineage={l.get('status')} gen={l.get('generatingSymbol','')} searched={l.get('searchedCandidates')} mech={str(l.get('mechanism',''))[:50]}")
    print(" limitation:", [x for x in d["limitations"] if "lineage" in x.lower()])

analyze("4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA")
analyze("4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5")
