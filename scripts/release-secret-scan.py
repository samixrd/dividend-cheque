"""Release secret scan: git history + tracked files + PNG binaries.
Patterns only; never prints matched secret material (prints file paths / counts)."""
import subprocess, re, glob, sys

KEY_RE = re.compile(r"CG-[A-Za-z0-9]{15,}")
GENERIC_RE = re.compile(r"(?i)(api[_-]?key|secret|private[_-]?key)\s*[:=]\s*['\"]?([A-Za-z0-9_\-]{12,})")

def run(args):
    return subprocess.run(args, capture_output=True, text=True, errors="replace").stdout

fails = 0

# 1. Git history (all commits, full patches)
hist = run(["git", "log", "--all", "-p", "-U0"])
hits = KEY_RE.findall(hist)
print(f"git history: {len(hits)} CG-key-pattern match(es) across all commits")
if hits: fails += 1

# 2. Tracked files at HEAD
tracked = run(["git", "ls-files"]).splitlines()
file_hits = []
for f in tracked:
    try:
        data = open(f, "rb").read().decode("utf-8", "replace")
    except OSError:
        continue
    if KEY_RE.search(data):
        file_hits.append(f)
print(f"tracked files at HEAD: {len(file_hits)} file(s) with CG-key pattern: {file_hits or 'none'}")
if file_hits: fails += 1

# 3. Generic secret assignments (report file:line + var name only, value redacted)
generic = []
for f in tracked:
    if f in (".env.example",) or not re.search(r"\.(ts|tsx|js|mjs|md|json)$", f):
        continue
    try:
        lines = open(f, encoding="utf-8", errors="replace").read().splitlines()
    except OSError:
        continue
    for i, line in enumerate(lines, 1):
        m = GENERIC_RE.search(line)
        if m and "process.env" not in line and "example" not in line.lower() and m.group(2) not in ("your-key-here",):
            generic.append(f"{f}:{i} ({m.group(1)})")
print(f"generic secret-assignment candidates (review manually): {generic if generic else 'none'}")

# 4. PNG binaries
for f in sorted(glob.glob("screenshots/*.png")):
    found = bool(KEY_RE.search(open(f, "rb").read().decode("latin1")))
    print(f"{f}: CG-key pattern present = {found}")
    if found: fails += 1

# 5. .env.local tracked?
tracked_set = set(tracked)
print(f".env.local tracked: {'.env.local' in tracked_set}")
if ".env.local" in tracked_set: fails += 1

print("RESULT:", "FAIL" if fails else "PASS (no key material in history/tracked files/artifacts)")
sys.exit(1 if fails else 0)
