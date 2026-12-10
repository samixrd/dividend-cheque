"""Probe 11: does /rewards/launches?sort=recent surface B4yKyV (NVDAx asset) near the top?"""
import json, urllib.request, urllib.error, time

API = "https://stonkfun.xyz"
TARGET = "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr"
NVDA = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh"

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

cursor = None; rank = 0; nvda_rank = 0; found = None
for page in range(6):
    qs = "sort=recent&limit=100&asset=quote" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
    st, body = get(f"/api/v2/rewards/launches?{qs}")
    if not isinstance(body, dict):
        print(f"page {page} HTTP {st} {str(body)[:200]}"); break
    rows = body.get("rows", [])
    print(f"page {page}: rows={len(rows)} basis={body.get('basis')} first_lastPayoutAt={rows[0].get('lastPayoutAt') if rows else '-'}")
    for r in rows:
        rank += 1
        asset_mint = (r.get("asset") or {}).get("mint")
        if asset_mint == NVDA:
            nvda_rank += 1
            if r.get("mint") == TARGET:
                found = (rank, nvda_rank, r)
    if found: break
    cursor = body.get("page", {}).get("nextCursor")
    if not cursor: break
    time.sleep(0.4)
print(f"searched rows={rank} nvda_rows={nvda_rank} found={found}")
