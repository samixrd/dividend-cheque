"""Reward Stream feasibility probes: live official StonkFun endpoints (read-only, no key)."""
import json, urllib.request, urllib.error, time

API = "https://stonkfun.xyz"
TOKENS = {
    "NVDGE (verified lineage example)": "B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr",
    "2YPWT4 (high-volume, WXMR quote)": "2YPWT4QK1Why57mxBZGwBAFckBC4nLwEAL2t6CcCQtvw",
    "NVDAx mint itself (not a launch)": "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
    "random valid mint (no launch)": "11111111111111111111111111111111",
}

def get(path):
    req = urllib.request.Request(API + path, headers={"accept": "application/json", "User-Agent": "dividend-cheque-stream-probe/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read()), r.headers.get("X-RateLimit-Remaining")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:250], None

for label, mint in TOKENS.items():
    print(f"\n=== {label} {mint[:12]}… ===")
    for ep in [f"/api/v2/tokens/{mint}/rewards", f"/api/v2/tokens/{mint}/rewards/pending"]:
        st, body, rem = get(ep)
        print(f" {ep.split('/')[-1]} HTTP {st} remaining={rem}: {json.dumps(body)[:650] if isinstance(body, dict) else body}")
        time.sleep(0.4)
    st, body, _ = get(f"/api/v2/tokens/{mint}/rewards/payouts?limit=2")
    if isinstance(body, dict):
        rows = body.get("rows", [])
        print(f" payouts HTTP {st}: rows={len(rows)} first={json.dumps(rows[0])[:350] if rows else '-'} page={body.get('page')}")
    else:
        print(f" payouts HTTP {st}: {str(body)[:200]}")
    time.sleep(0.4)
