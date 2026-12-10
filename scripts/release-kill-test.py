"""Phase 6 production kill test. Usage: python scripts/release-kill-test.py https://your-app.vercel.app
Never prints secrets; checks that no key material appears in responses."""
import sys, json, urllib.request, urllib.error, re, time

BASE = (sys.argv[1] if len(sys.argv) > 1 else "").rstrip("/")
DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5"
results = []
def check(name, ok, detail=""):
    results.append((name, ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f" — {detail}" if detail else ""))

def fetch(path, timeout=180):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "dividend-cheque-killtest"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")
    except Exception as e:
        return 0, str(e)

KEY_RE = re.compile(r"CG-[A-Za-z0-9]{15,}")

# 1 homepage
st, html = fetch("/")
check("1. Homepage HTTP 200", st == 200, f"HTTP {st}")
check("15a. No key material in homepage HTML", not KEY_RE.search(html))

# 3 invalid address -> 400
st, body = fetch("/api/cheque?w=not-a-wallet")
check("3. Invalid Solana address -> HTTP 400", st == 400, f"HTTP {st}")
check("15b. No key material in error response", not KEY_RE.search(body))

# 4-10 demo wallet cheque
t0 = time.time()
st, body = fetch(f"/api/cheque?w={DEMO}&days=30")
elapsed = round(time.time() - t0, 1)
d = None
try: d = json.loads(body)
except Exception: pass
check("4. Demo wallet cheque HTTP 200", st == 200 and d is not None, f"HTTP {st} in {elapsed}s")
if d and "error" not in d:
    check("5. Transfers source = coingecko-analyst (Analyst key live)", d["sources"]["transfers"] == "coingecko-analyst", d["sources"]["transfers"])
    check("6. PnL source = coingecko-analyst", d["sources"]["pnl"] == "coingecko-analyst", d["sources"]["pnl"])
    check("7. Incoming transfers retrieved", d["totals"]["confirmedCount"] + len(d["potential"]) + len(d["unclassified"]) > 0,
          f"confirmed={d['totals']['confirmedCount']} potential={len(d['potential'])} unclassified_sample={len(d['unclassified'])}")
    priced = [t for t in d["confirmed"] if t["valueUsdAtReceipt"] is not None]
    check("8. Historical valuations produced", len(priced) > 0 and d["totals"]["confirmedHistoricalUsd"] is not None,
          f"${d['totals']['confirmedHistoricalUsd']} across {len(priced)} priced receipts")
    check("9. Confirmed vs potential kept separate", all(t["classification"] == "confirmed_reward" for t in d["confirmed"]) and all(t["classification"] == "potential_reward" for t in d["potential"]))
    meth = (d["pnl"]["methodology"] if d.get("pnl") else d["sources"].get("pnlReason", ""))
    check("10. PnL methodology / offset restriction visible", bool(meth) and "offset" in json.dumps(d["offset"]).lower(),
          f"offset.available={d['offset']['available']}")
    check("15c. No key material in cheque API response", not KEY_RE.search(body))
    if d["confirmed"]:
        tx = d["confirmed"][0]["txHash"]
        # Solscan bot-blocks non-browser UAs (403); verify with a browser UA as a human would experience.
        req = urllib.request.Request(f"https://solscan.io/tx/{tx}", headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r: st2 = r.status
        except urllib.error.HTTPError as e: st2 = e.code
        except Exception: st2 = 0
        check("11. Solscan tx link reachable (browser UA)", st2 == 200, f"tx {tx[:12]}… HTTP {st2}")
else:
    check("5-10. Cheque fields", False, str(body)[:200])

# 13 canonical share URL (page loads with wallet param)
st, html2 = fetch(f"/?w={DEMO}&days=30")
check("13. Canonical share URL loads (HTTP 200)", st == 200, f"HTTP {st}")

# 14 empty wallet honesty
st, body = fetch("/api/cheque?w=11111111111111111111111111111111&days=30")
try:
    d2 = json.loads(body)
    check("14. Empty wallet -> 0 confirmed (honest)", d2["totals"]["confirmedCount"] == 0, f"confirmed={d2['totals']['confirmedCount']}")
except Exception:
    check("14. Empty wallet -> 0 confirmed (honest)", False, str(body)[:150])

# Blink link action + discovery
st, body = fetch("/api/actions/cheque")
ok = st == 200
try:
    j = json.loads(body); ok = ok and j.get("type") == "link"
except Exception: pass
check("Blink link action responds (link-type)", ok, f"HTTP {st}")
st, _ = fetch("/.well-known/actions.json")
check("Actions discovery responds", st == 200, f"HTTP {st}")

passed = sum(1 for _, ok in results if ok)
print(f"\n{passed}/{len(results)} production checks passed against {BASE}")
sys.exit(0 if passed == len(results) else 1)
