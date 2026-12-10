"""Add production/preview env vars to Vercel from .env.local.
Reads secrets from .env.local and pipes them to `vercel env add` stdin.
Never prints secret values."""
import subprocess, sys, os

env = {}
for line in open(".env.local"):
    line = line.strip()
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()

want = {
    "COINGECKO_API_KEY": env.get("COINGECKO_API_KEY", ""),
    "COINGECKO_API_BASE_URL": env.get("COINGECKO_API_BASE_URL", "https://pro-api.coingecko.com/api/v3"),
    "SOLANA_RPC_URL": env.get("SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com"),
}
for k, v in want.items():
    if not v:
        print(f"SKIP {k}: empty in .env.local"); continue
    for target in (["production"], ["preview"]):
        p = subprocess.run(
            ["cmd", "/c", "npx", "vercel", "env", "add", k, target[0]],
            input=v, capture_output=True, text=True, timeout=120,
        )
        ok = p.returncode == 0
        out = (p.stdout + p.stderr).replace(v, "[redacted]") if v else (p.stdout + p.stderr)
        last = [l for l in out.splitlines() if l.strip()][-1][:160] if out.strip() else ""
        print(f"{'OK ' if ok else 'FAIL'} {k} -> {target[0]}: {last}")
print("done")
