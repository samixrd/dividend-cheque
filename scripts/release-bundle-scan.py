"""Scan production JS bundles referenced by the homepage for key material."""
import urllib.request, re, sys

BASE = "https://dividend-cheque.vercel.app"
req = urllib.request.Request(BASE + "/", headers={"User-Agent": "Mozilla/5.0"})
html = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
srcs = sorted(set(re.findall(r'src="(/_next/static/[^"]+\.js)"', html)))
print(f"JS bundles referenced: {len(srcs)}")
KEY_RE = re.compile(rb"CG-[A-Za-z0-9]{15,}")
bad = []
for s in srcs:
    data = urllib.request.urlopen(BASE + s, timeout=60).read()
    hit = bool(KEY_RE.search(data))
    print(f"{'LEAK' if hit else 'clean'} {s} ({len(data)} bytes)")
    if hit: bad.append(s)
print("RESULT:", "FAIL" if bad else "PASS (no key material in production frontend bundles)")
sys.exit(1 if bad else 0)
