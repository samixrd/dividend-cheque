# Dividend Cheque — Release Record (10 Dec 2026)

No secrets in this file. Key values are never recorded here.

## Artifacts

| Item | Value |
|---|---|
| Product | Dividend Cheque |
| GitHub | https://github.com/samixrd/dividend-cheque (public) |
| Application commit | `17f157d` (MVP; release commits `5984949`, `660c906` add tooling/evidence only — no app-code changes) |
| Production URL | https://dividend-cheque.vercel.app |
| Vercel deployment | `dpl_FiRiifnksv7MwQKotPWhac6qA8UP` (Ready, production) |
| Track | Long Tail — Consumer Apps (CoinGecko × Solana) |

## Release verification (this release)

- Secret scan (`scripts/release-secret-scan.py`): PASS — 0 key-pattern matches in all Git history,
  tracked files at HEAD, and PNG artifacts; `.env.local` untracked/ignored; `.env.example` placeholders only.
- `npm test`: 30/30 PASS. `npm run build`: PASS. `npm run validate`: 10/10 live PASS.
- Production kill test (`scripts/release-kill-test.py https://dividend-cheque.vercel.app`): see run output in release report.
- PNG export: verified in a real browser against production (downloaded receipt PNG, 1.2 MB).
- Env vars on Vercel (production+preview, server-side Sensitive): `COINGECKO_API_KEY`,
  `COINGECKO_API_BASE_URL`, `SOLANA_RPC_URL`. No `NEXT_PUBLIC_*` secret exists.

## Key rotation status

The previously shared-in-chat key was **not rotated** — owner decision (10 Dec 2026) to keep using it.
It exists only in local `.env.local` (gitignored) and Vercel server env; it is not in Git history,
the repo, or frontend bundles. **Recommended before any long-term public use: revoke + rotate in the
CoinGecko dashboard and update both `.env.local` and Vercel env.**

## Superteam submission payload (paste-ready, factual)

- **Product name:** Dividend Cheque
- **Production URL:** https://dividend-cheque.vercel.app
- **GitHub:** https://github.com/samixrd/dividend-cheque
- **Tagline:** Your memecoin says it pays you in Nvidia. Paste a wallet and see that cheque — minus what it cost you.
- **Description:** Dividend Cheque prints a personalised, historically-valued reward receipt for any
  Solana wallet. It separates confirmed StonkFun distributor payouts (e.g. NVDAx) from potential and
  unclassified incoming transfers, values each receipt at arrival time with CoinGecko, shows CoinGecko
  wallet PnL with explicit methodology, and only calculates a reward-offset percentage when the reward
  window and PnL period are provably compatible. Read-only wallet connect (Phantom/Solflare) or paste a
  public address; canonical share links and receipt-image export included. A link-type Solana Action
  endpoint (`/api/actions/cheque`) is included; in-wallet Blink rendering is not claimed as verified.
- **CoinGecko usage:** Analyst wallet transfers/PnL/trades endpoints; market_chart/range + history for
  receipt-time valuation; simple/token_price for current value; contract lookup for token identity.
  See README "How CoinGecko API is used".
- **Solana usage:** Read-only injected wallet connection; Solana SPL transfer data (CoinGecko wallet
  endpoints, with a Solana RPC fallback); verified StonkFun distributor wallets for reward
  identification; link-type Solana Action. See README "How Solana is used".
- **Known limitations:** Generating memecoin is not named in payout transactions, so PnL is wallet-wide
  (all-time) and per-coin attribution is not claimed; offset % is gated on period compatibility;
  Blink in-wallet rendering unverified; pagination/pricing caps are reported in-app.
- **Attribution:** Price & PnL data provided by CoinGecko (shown in app footer + README).

## Pending owner actions (BLOCKED items)

1. Record ≤3-minute demo video per `SUBMISSION.md` script; upload unlisted/public (YouTube/Loom); add URL here.
2. Submit on Superteam Earn (Consumer Apps listing) with the payload above + screenshots in `screenshots/`;
   paste the confirmation/ID here. Personal attestation/consent fields must be completed by the account owner.
3. Optional but recommended: rotate the shared CoinGecko key (see above) and update Vercel env.
