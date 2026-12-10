import urllib.request, re, sys

BASE = sys.argv[1] if len(sys.argv) > 1 else "https://dividend-cheque.vercel.app"
h = urllib.request.urlopen(BASE + "/", timeout=60).read().decode("utf-8", "replace")
for pat in ["og:title", "og:description", "twitter:card", 'property="og:image"', 'rel="canonical"']:
    m = re.search(r"<(?:meta|link)[^>]*" + re.escape(pat) + r"[^>]*>", h)
    print(pat, "=>", (m.group(0)[:190] if m else "MISSING"))
