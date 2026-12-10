# Dividend Cheque — Judge Demo Script (≤3 minutes)

Record at desktop width (1440px). Dashboard in a clean browser tab/window.
Both wallets below are real public wallets; all figures are computed live — say this out loud once.

## Timed flow (~2:30 target)

**0:00–0:25 · Opening (landing page)**
- On https://dividend-cheque.vercel.app/ — scroll hero slowly.
- Say: *"Reward payouts on Solana are visible on-chain, but their origin is hard to establish. Dividend Cheque tells you what arrived, what it was worth when it landed — and, where the evidence proves it, which token generated it."*
- Point at the labelled illustrative cheque: *"This preview is illustrative. The real thing computes live."*

**0:25–1:20 · Primary demonstration (Verified lineage)**
- Click **Analyze a wallet** → wait for /dashboard; paste `4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA`, 30 days → **Print my cheque**. (~10s: narrate loading stages.)
- Show summary strip + cheque: *"6 confirmed payouts, valued at receipt with CoinGecko."*
- Sidebar → **Payout History** → (already filtered view) click **Details** on the **NVDAx** row (0.37980143, 10 Dec 2026).
- Show Sheet: classification reason ("…sender is the verified StonkFun payout wallet…"), then **Reward lineage — Verified source**: generating token **NVIDIA DOGE (NVDGE)**, transfer-tax 1% mechanism. Click "Mint on Solscan" briefly if time.
- Say: *"The official StonkFun payout ledger row matches this exact signature, holder, asset and amount — and the coin's on-chain transfer-fee authority is the verified reward wallet. CoinGecko supplied the USD valuation; it does not prove origin. Different data, different job."*
- Note the disclaimer line re NVIDIA affiliation if visible.

**1:20–1:50 · Integrity demonstration (Unknown lineage)**
- Dashboard → paste `4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5` (the public demo wallet) → Print. (~15s)
- Open any confirmed payout's Details → **Reward lineage: Unknown source**.
- Say: *"These payouts came directly from the distributor and never entered the official ledger, so we refuse to guess which coin generated them. Confirmed as rewards — source honestly unknown."*

**1:50–2:15 · PnL honesty**
- Scroll to Trading performance: *"Wallet-wide, all-time CoinGecko PnL — labelled as such. The offset percentage is withheld because PnL here isn't negative / periods differ — we print the reason instead of a blended number."*

**2:15–2:40 · Share / close**
- Copy canonical link; open it in a new tab to show it reprints without connecting a wallet. Optionally Export PNG (one click, real download).
- Close: *"Auditable reward accounting: what arrived, what it was worth, and — only where the evidence proves it — where it came from."*

## Facts that must NOT be claimed

- Do not claim CoinGecko proves payout origin (it proves transfers/prices/PnL only).
- Do not present the landing-page cheque figures as a real wallet (labelled illustrative).
- Do not imply NVDGE/NVIDIA DOGE is affiliated with NVIDIA Corporation.
- Do not call the offset "net profit" or attribute wallet-wide PnL to a generating coin.
- Do not claim the Blink is verified in-wallet (link-type action implemented; rendering untested in a wallet client).
- Do not claim lifetime history — window shown is 30 days with disclosed caps.

## Recording checklist

- [ ] Fresh browser profile/incognito; zoom 100%; hide bookmarks bar.
- [ ] Both wallet addresses in a notes file, paste (don't type) them live.
- [ ] Pre-open a second tab with a Solscan token page for B4yKyV49… (backup if network lags).
- [ ] Test-run once immediately before recording; note timings (primary ~8–15s, secondary ~15s).
- [ ] Narrate loading stages; never fast-forward — real computation is the point.
- [ ] End card: production URL + GitHub repo on screen for final 3 seconds.
- [ ] Keep total ≤3:00; re-record the segment, not the whole take, if needed.

## Suggested captures for the submission (already in repo)

- `responsive-shots/L-1440.png` (hero), `D-1440.png` (dashboard) — or retake during recording.
- Sheet screenshot: open the NVDAx Details sheet on the primary wallet and capture it.
