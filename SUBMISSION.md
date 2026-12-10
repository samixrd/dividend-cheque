# Submission checklist — Long Tail: Consumer Apps with CoinGecko Data

Deadline: **15 Dec 2026** (per build directive). Track: Consumer Apps.

## Verified done (evidence in repo)

- [x] Working app end-to-end locally: `npm run build` passes; `/api/cheque` returns a live cheque
      for the demo wallet (confirmed $504.50 historical / $515.87 current on 10 Dec 2026, 19 payouts).
- [x] Live CoinGecko validation: `npm run validate` → 10/10 checks, `validation/evidence.json`.
- [x] Tests: `npm test` → 30/30 passing (see CTO report).
- [x] `.env.example` (no secrets), README with setup + CoinGecko usage + Solana usage.
- [x] Screenshots: `screenshots/01-home.png`, `02-cheque.png`, `03-mobile.png`.
- [x] CoinGecko attribution in footer + README.
- [x] Link-type Blink endpoint + `/.well-known/actions.json` (JSON-verified; in-wallet render unverified).

## Manual actions for the submitter (cannot be automated here)

1. **Deploy** (pick one, set env vars on the host — never commit the key):
   ```bash
   # Vercel (suggested): import repo, set COINGECKO_API_KEY + COINGECKO_API_BASE_URL, deploy.
   # Then verify: curl https://YOUR-APP/api/cheque?w=4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5&days=30
   ```
   Record the real URL in the submission form only after that curl returns `sources.transfers: "coingecko-analyst"`.
2. **Claim/confirm Analyst access** via the Superteam form if the current key expires (complimentary
   access runs to 31 Dec 2026). Key used in dev is in local `.env.local` only — rotate it after the hackathon.
3. **Record ≤3-min demo video** (script below).
4. **Push to a public GitHub repo** (ensure `.env.local`, `cheque-demo.json` are not included —
   `.gitignore` covers `.env*`; check `git status` before pushing).
5. **Submit on Superteam Earn** before the listing deadline with: live app URL, repo URL, video link,
   screenshots/GIF, and the README sections on CoinGecko API + Solana usage.

## 3-minute demo script

1. **(0:00)** "Your memecoin says it pays you in Nvidia. Watch it prove it." — open home page.
2. **(0:15)** Paste the demo wallet `4EjLEerv…` (or click *Try the demo wallet*), 30-day window → *Print my cheque*.
3. **(0:40)** While loading: explain confirmed vs potential vs unclassified; only distributor payouts count.
4. **(1:10)** Cheque types itself: **$504.50 IN NVDAX** (live number will differ slightly — say so).
   Point at the breakdown: real payouts (e.g. 3.01 NVDAx on 9 Dec), each priced at receipt, Solscan links.
5. **(1:50)** Stub: worth now $515.87; trading PnL +$75,814.91 all-time (this wallet is a profitable trader).
   Show the offset box: withheld because PnL isn't negative — *"we never blend mismatched periods into a fake %."*
6. **(2:20)** Share: copy canonical link, open it fresh (auto-prints), export receipt image.
7. **(2:45)** Close on honesty: no-key mode still works via Solana RPC; PnL shows unavailable instead of inventing numbers. "That's the product."

## Known limitations to disclose if asked

- Generating memecoin is not named in payout transactions; PnL is wallet-wide all-time, so no per-coin
  PnL attribution is claimed. Offset % is gated on period compatibility.
- Link-type Blink JSON verified; not yet rendered inside a wallet Blink client.
- Transfer pagination capped (3 pages/30-day window, 250 priced receipts) — caps are reported in-app.
