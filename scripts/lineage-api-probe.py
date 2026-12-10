"""Phase A probe 2: StonkFun official API payout->launchMint mapping verification.
No API key needed (official public API). Prints evidence, never secrets."""
import json, urllib.request, urllib.error, time

API = "https://stonkfun.xyz"
DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"
KNOWN_TX = "5LepmKX2aGVKksHnS9ciGd8qXqTy4dq5sTsknsJnpmj17RoJv3fA3tBYcxgZAaKREq8KecYAVikkQCkMEFbAKHU6"
NVDA = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh"

def get(path):
    req = urllib.request.Request(API + path, headers={"accept": "application/json", "User-Agent": "dividend-cheque-lineage-probe/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read()), r.headers.get("X-RateLimit-Remaining")
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:400]
        return e.code, body, None

# 1. Global recent payouts — is our known signature in the newest page?
st, body, rem = get("/api/v2/rewards/payouts?limit=100")
print(f"global payouts HTTP {st} ratelimit-remaining={rem}")
if isinstance(body, dict):
    rows = body.get("rows", [])
    print(f" rows={len(rows)} first={rows[0] if rows else None}")
    hit = [r for r in rows if r.get("signature") == KNOWN_TX]
    print(f" known-tx in newest page: {hit or 'not present (may be older than page)'}")
    if rows: print(f" newest createdAt={rows[0].get('createdAt')} knownTxTime=2026-12-10T11:55:03Z")

# 2. Try holder filter variants
for qs in [f"holder={DEMO}", f"holderAddress={DEMO}", f"wallet={DEMO}", f"signature={KNOWN_TX}"]:
    st, body, _ = get(f"/api/v2/rewards/payouts?limit=5&{qs}")
    desc = ""
    if isinstance(body, dict):
        rows = body.get("rows", [])
        desc = f"rows={len(rows)} first={rows[0] if rows else None}"
    else:
        desc = str(body)[:160]
    print(f"filter ?{qs[:28]}… HTTP {st} -> {desc}")
    time.sleep(0.5)

# 3. OpenAPI spec: check payouts params
st, spec, _ = get("/api/public/v1/openapi.json")
if isinstance(spec, dict):
    paths = spec.get("paths", {})
    for p in ["/api/v2/rewards/payouts", "/api/v2/tokens/{mint}/rewards/payouts"]:
        # spec may key by /v2/... or full path
        for k in paths:
            if "rewards/payouts" in k:
                params = [pr.get("name") for pr in paths[k].get("get", {}).get("parameters", [])]
                print(f"openapi {k} params={params}")
                break
else:
    print("openapi fetch:", st, str(spec)[:200])
