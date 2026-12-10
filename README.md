# Dividend Cheque

**Your memecoin says it pays you in Nvidia. Paste a wallet and see that cheque — minus what it cost you.**

Dividend Cheque is a Solana wallet companion for holders of reward-bearing tokens (StonkFun launchpad coins).
Paste any public Solana wallet (or connect Phantom/Solflare, read-only) and it prints a personalised,
historically-valued reward cheque:

- **Rewards received** — confirmed holder payouts (tokenized stocks such as NVDAx, SPYx, TSLAx…)
  valued in USD at the moment each one actually arrived.
- **Reward breakdown** — date, asset, amount, distributor, value at receipt, Solscan link per payout.
- **Trading performance** — CoinGecko wallet PnL (realized + unrealized, all-time, Solana) with an explicit methodology.
- **Reward offset %** — calculated *only* when the reward window and the PnL period are provably
  compatible; otherwise the reason it is withheld is printed instead of a blended number.
- **Tear-off stub**, canonical share link (`/dashboard?w=<wallet>&days=90`; legacy `/?w=…` links redirect there), and receipt-image export.

A transfer is not automatically a dividend. Incoming transfers are classified deterministically as
**confirmed reward** (known reward asset *and* sender is the verified StonkFun distributor wallet),
**potential reward** (reward asset, unverified sender), or **unclassified incoming** — never merged silently.

> Informational receipt only — not financial advice, not an audited profit statement.
> Price & PnL data provided by [CoinGecko API](https://www.coingecko.com/en/api).

Built for **Long Tail — CoinGecko API × Solana Hackathon 2026** (Consumer Apps track), Dec 2026.

## Quick start

```bash
npm install
cp .env.example .env.local   # then set COINGECKO_API_KEY (see below)
npm run dev                  # http://localhost:3000
```

**Site structure:** `/` is the public landing page (product story, methodology, FAQ);
`/dashboard` is the application (wallet analysis, cheque, payout history with filters/sorting/pagination,
PnL panel, methodology view). Both share the shadcn/ui design system in `components/ui/` (Tailwind v4 tokens in
`app/globals.css`, paper-cheque styles in `app/cheque.css`). Legacy share links `/?w=…` redirect to `/dashboard?w=…`.

Try the built-in **demo wallet** button: a real public wallet (`4EjLEerv…85FfP5`) that received
multiple NVDAx payouts from the verified StonkFun reward wallet. Its cheque is computed live —
e.g. a 3.01247013 NVDAx payout on 2026-12-09 (plus QQQx/GOOGLx/METAx/TSLAx payouts) — nothing is staged.

### CoinGecko API key

- **Analyst plan (or above)** unlocks the wallet endpoints this app uses for transfers/PnL:
  `GET /onchain/networks/solana/wallets/{address}/transfers`, `GET /onchain/wallets/{address}/pnl`,
  `GET /onchain/wallets/{address}/balances`, `GET /onchain/networks/solana/wallets/{address}/trades`.
  Hackathon builders can claim complimentary Analyst access (until 31 Dec 2026) via the
  [Superteam listing form](https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data).
- The key is **server-side only** (`COINGECKO_API_KEY`, sent as `x-cg-pro-api-key` from
  `lib/coingecko.ts`). It is never shipped to the browser, printed, or committed `.env.local` is gitignored.
- **Without a key the app still works honestly:** transfers fall back to a read-only Solana RPC
  balance-delta scan, pricing uses CoinGecko's public endpoints, and PnL/offset are shown as
  *unavailable* with the reason — no numbers are invented.

### Environment

| Variable | Default | Purpose |
|---|---|---|
| `COINGECKO_API_KEY` | — | Analyst key (server-only) |
| `COINGECKO_API_BASE_URL` | `https://pro-api.coingecko.com/api/v3` | Pro API base |
| `SOLANA_RPC_URL` | `https://api.mainnet-beta.solana.com` | RPC fallback |
| `NEXT_PUBLIC_APP_URL` | request origin | Canonical share/Blink links |

## How CoinGecko API is used

| Endpoint | Used for | Plan |
|---|---|---|
| `GET /onchain/networks/solana/wallets/{address}/transfers?direction=in` | Incoming SPL transfers, in ≤30-day cursor-paginated windows (docs constraint) | Analyst+ |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | All-time realized/unrealized USD, per-token stats | Analyst+ |
| `GET /onchain/networks/solana/wallets/{address}/trades` | Earliest observed trade — only to gate the reward-offset period check | Analyst+ |
| `GET /onchain/wallets/{address}/balances?networks=solana` | Validated in `scripts/validate-feasibility.mjs` (not in the cheque path) | Analyst+ |
| `GET /coins/solana/contract/{mint}/market_chart/range` | Nearest intraday price to each receipt timestamp | Public/paid |
| `GET /coins/{id}/history?date=DD-MM-YYYY` | Daily-price fallback for receipt valuation | Public/paid |
| `GET /simple/token_price/solana?contract_addresses=…` | Current USD price (stub "worth now") | Public/paid |
| `GET /coins/solana/contract/{mint}` | Mint → CoinGecko coin-id resolution | Public/paid |

## How Solana is used

- **Read-only wallet connection** via injected Phantom/Solflare (`window.solana`); the connected
  public key is the wallet whose history is queried. No seed phrase, private key, or signature
  request for messages/transactions.
- **On-chain data:** CoinGecko wallet transfers are Solana SPL-token transfers (sender, recipient,
  mint, amount, block timestamp). The no-key fallback reads Solana RPC directly
  (`getSignaturesForAddress` + `getTransaction` token-balance deltas).
- **Reward identification is on-chain-verifiable:** the StonkFun reward wallet
  `5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD` and payout wallet
  `HuBMeYW3aDn8BH65fo8xxbP4oiexyup8udzKyccgi8Ga` (Bitquery Research, 22 Sep 2026:
  *"StonkFun's own API names it as the address that collects tax on reward coins and pays holders"*).
  StonkFun reward coins withhold a 1%/3% Token-2022 transfer tax; the reward wallet sweeps, sells,
  and pays holders pro-rata in the pair asset (e.g. NVDAx). Payout transactions we inspected contain
  pure transfers — they do **not** name the generating memecoin, so no per-coin PnL is attributed
  to rewards without evidence (see Limitations).
- **Solana Actions / Blink (link-type):** `GET /api/actions/cheque?w=…` returns a link-type Action
  (plus `/.well-known/actions.json` discovery) that opens the cheque — no transaction is faked or
  requested. Normal share links are never labelled Blinks.

## Reward Lineage

New in the maturity release: for confirmed payouts, Dividend Cheque now attempts to attribute the
**generating token** — the coin whose holders were paid — using only public, reproducible evidence
(full investigation in [`LINEAGE.md`](LINEAGE.md)).

**How a lineage is verified (all must hold):**

1. An exact row in StonkFun's official payout ledger
   (`GET /api/v2/tokens/{launchMint}/rewards/payouts`) matching **signature + holder + asset mint + raw amount**.
2. That launch mint's official rewards record: `mode: "reward"` with quote == the payout asset.
3. On-chain corroboration of the launch mint via Solana RPC: for transfer-tax coins, the Token-2022
   `transferFeeConfig.withdrawWithheldAuthority` is a verified distributor; for trading-fee coins,
   the official token record carries `rewardSource`.

Anything else is labelled **Unknown** with the reason — attribution is never inferred from timestamps,
amounts, symbols, or wallet co-occurrence. Candidate coins are discovered from StonkFun's official
recent-launches index (by payout asset), ask-the-API only; a bounded global-feed scan covers very
recent payouts. Search coverage (candidates checked) is disclosed per result.

**Worked, reproducible example:** payout `23GHTNXz…` (0.37980143 NVDAx → `4eCzkf…6WLA`, 2026-12-10)
resolves to generating token **NVIDIA DOGE (NVDGE)** — transfer-tax 1% — via the official ledger row
plus on-chain mint config. Direct distributor transfers that never entered the ledger (e.g. the public
demo wallet's 5KX-direct payouts) correctly remain **Unknown**.

**What it cannot do (yet):** attribute payouts absent from the official ledger; search beyond the
disclosed candidate caps; prove lineage for potential/unclassified transfers (not evaluated).
CoinGecko's role is unchanged — transfers, token identity and USD pricing. CoinGecko data never
proves payout origin; lineage evidence is the StonkFun ledger + Solana mint state.

Demonstrate it: analyze wallet `4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA`, open Payout History →
Details on the NVDAx row → “Reward lineage: Verified source” (NVDGE) with evidence links.

## Reward Stream

For a payout with **Verified** lineage, the payout detail sheet can load the generating token's
protocol-wide distribution snapshot from StonkFun's official API (server-side, 60s cache):

- `GET /api/v2/tokens/{mint}/rewards` — lifetime distributed (raw + token amount), payout count,
  unique wallets paid, last payout time. Quote-asset and own-token (`base`) sections reported separately.
- `GET /api/v2/tokens/{mint}/rewards/pending` — **undistributed** (in pot, not yet allocated),
  **queued** (allocated, funding not landed), **in-flight** (in distribution wallet), **stranded**
  (undeliverable, awaiting admin). Per official docs, owed = undistributed+queued+in-flight;
  stranded is excluded. Stages are shown separately using those exact meanings.
- `GET /api/v2/tokens/{mint}/rewards/payouts` — recent distribution rows (signature, holder, amount, time).

Semantics that matter: this is a **snapshot** (`generatedAt` shown), not monitoring. Amounts are
**protocol-wide** — they are not the connected wallet's balance or entitlement, and are never added to
personal totals. Explicit `"0"` renders as 0; absent fields render as *Unavailable* (never coerced to
zero). CoinGecko plays no role in stream amounts; USD values elsewhere remain CoinGecko-sourced and labelled.

## Evidence-Backed Reward Statement

From any analyzed wallet, **Generate Reward Statement** produces a portable accounting document from
the records already loaded (no extra payout-history requests; Reward Stream appendix snapshots are
fetched on demand for verified generating tokens, ≤5):

- **PDF** — print-ready statement via the browser print dialog (cream-paper editorial layout, repeated
  table headers, page headers/footers via print CSS). This is the user-facing deliverable.
- **CSV** — machine-readable itemized records (27 columns incl. classification reason, price source /
  observation time, lineage fields, evidence links).
- **JSON evidence manifest** — full structured statement (`dividend-cheque-reward-statement/v1`):
  identity, coverage window vs selected period, summary, itemized records, stream appendix, methodology.

The statement contains: wallet + generation/coverage timestamps, classification counts, lineage
verified/unknown counts, historical USD totals per classification (unpriced records counted, never $0),
per-asset subtotals (token denominations never summed together), itemized payouts with sender/recipient,
price source + observation time, signatures and Solscan links, verified-attribution evidence list,
protocol-wide stream appendix (separate from wallet totals), and methodology/limitations.
It covers only **retrieved** records within the selected window and pagination caps — not claimed as
complete lifetime history, tax advice, or a certified statement. USD figures are **Data by CoinGecko API**;
origin evidence is the StonkFun ledger + Solana state (see Reward Lineage) — never conflated.

## Methodology & limitations (printed in-app too)

- **Confirmed reward** = reward-asset mint (verified xStocks list, symbols spot-checked against
  CoinGecko contract lookup) **and** sender ∈ verified distributor wallets. **Potential** = reward
  asset from any other sender. Everything else = unclassified.
- **Historical valuation:** nearest CoinGecko `market_chart/range` point to the receipt timestamp;
  fallback CoinGecko daily `history` price for the receipt date (coin id resolved from the mint).
  Receipts with no price are excluded from totals and counted as unpriced. Current value uses
  `simple/token_price`. xStocks report scaled UI amounts; amounts shown are those UI amounts.
- **PnL:** CoinGecko all-time Solana wallet PnL. It is wallet-wide trading PnL — *not* the cost of
  receiving rewards. Tokens received free and later sold show ~$0 buy cost, so their sale proceeds
  appear as realized PnL of the reward asset itself (flagged in the UI).
- **Reward offset %** is calculated only when: confirmed rewards exist, total PnL (realized +
  unrealized) is negative, the trades scan is exhaustive, and the reward-retrieval window starts
  on/before the wallet's earliest observed trade. Otherwise the withholding reason is shown.
- Transfer windows are cursor-paginated with a 3-page cap per 30-day window; caps are reported.
  Pricing is capped at 250 receipts per cheque; extras are counted and excluded.

## Tests & validation

```bash
npm test            # 30 unit tests (mocked payloads ONLY inside tests/)
npm run build       # production build
npm run validate    # LIVE feasibility gate -> validation/evidence.json (never prints the key)
```

`npm run validate` proves, against a real wallet: key/ping 200, wallet transfers 200 with cursor,
distributor NVDAx payouts to the demo wallet, three real transfers valued at receipt timestamps,
all registry mints resolving on CoinGecko, and wallet PnL/balances retrieval — plus its limitations.

## Repository layout

```
app/                  Next.js app: page (cheque UI), api/cheque, api/actions (Blink link)
lib/
  registry.ts         verified distributors + reward assets + demo wallet (with evidence comments)
  classify.ts         deterministic reward classification
  cheque.ts           assembly: transfers -> pricing -> PnL -> offset gate
  coingecko.ts        server-only CoinGecko client (key never leaves the server)
  solanaRpc.ts        read-only RPC fallback (no-key mode)
  money.ts            BigInt decimal conversion, formatting, offset gate, dedupe
  validate.ts         base58 Solana address validation
scripts/
  validate-feasibility.mjs   live P1 gate -> validation/evidence.json
  find-demo-wallet.py        distributor-outflow tracing used to find the demo wallet
tests/                vitest suites (validation, classification, decimals, offset gate, API errors)
screenshots/          product screenshots
validation/           live evidence JSON (no secrets)
```

## Status (honest)

**Core product** (pre-existing functionality): Reward Accounting, CoinGecko historical valuation,
Confirmed/Potential/Unclassified handling, wallet PnL context with gated offset, cheque + PNG export +
share links, methodology transparency.

**New hackathon capabilities:** Reward Lineage (verified generating-token attribution),
Reward Stream (protocol-wide distribution snapshots), Evidence-Backed Reward Statement
(PDF via print / CSV / JSON manifest).

- ✅ Working end-to-end with an Analyst key: connect/paste → CoinGecko transfers → historical
  valuation → cheque (typed headline, breakdown, stub, share link, PNG export) → PnL + gated offset.
- ✅ Working without a key in degraded, labelled mode (RPC transfers + public pricing, PnL unavailable).
- ⚠️ Generating-token PnL: CoinGecko PnL is wallet-wide/all-time, so the app shows wallet PnL +
  reward-asset PnL rows and gates the offset — it does not attribute PnL to a specific memecoin
  without evidence. (Lineage attribution is separate official-ledger evidence, above.)
- ⚠️ Link-type Blink implemented and JSON-verified locally; rendering in a specific wallet's Blink
  client was not verified in-wallet.
- Demo video & public deployment: see `SUBMISSION.md` checklist (manual steps).

## Attribution

Price and PnL data provided by CoinGecko. Reward-mechanism wallet tracing references
Bitquery Research (Sep 2026). Not financial advice.
