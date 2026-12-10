# Reward Lineage — Feasibility Investigation & Decision

Date: 10 Dec 2026. Method: on-chain forensics (Solana RPC parsed transactions),
CoinGecko Analyst wallet transfers, StonkFun official Developer API
(https://www.stonkfun.xyz/developers — public, no key, server-side calls only),
Bitquery on-chain research (22 Sep 2026).

## Verdict: GO (bounded)

A generating-token relationship **can** be proven for payouts recorded in
StonkFun's official payout ledger, using only public, reproducible evidence.
Coverage is partial by design: anything without an exact ledger match is
labelled **Unknown**, never inferred.

## What is proven (worked example, reproducible)

Payout transaction
`23GHTNXzPsWB94bTSDt58CkH4obNs1S24WRPDDcVdRwncsKvXdPMET4r3c3nqZvhtPrRLAFAAWZmDgioWkNjdvXe`
(2026-12-10T11:55:16Z, 0.37980143 NVDAx → holder `4eCzkfXv…6WLA`):

1. **Official API row** — `GET /api/v2/rewards/payouts` (and
   `GET /api/v2/tokens/B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr/rewards/payouts`)
   returns `{signature: 23GHTNXz…, launchMint: B4yKyV49…, holder: 4eCzkfXv…, assetMint: NVDAx…, amountRaw: "37980143", priceSource: "claim"}` —
   signature, holder, asset and raw amount match the on-chain transfer exactly.
2. **Launch mint record** — `GET /api/v2/tokens/B4yKyV49…/rewards` → `mode: "reward"`,
   quote = NVDAx; `GET /api/public/v1/tokens/B4yKyV49…` → name "NVIDIA DOGE",
   symbol "NVDGE", `rewardSource: "transfer-tax"`, `rewardRateBps: 100`.
3. **On-chain corroboration** — mint `B4yKyV49…` (Token-2022) carries a
   `transferFeeConfig` extension: 100 bps, `withdrawWithheldAuthority =
   5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD` (verified StonkFun reward wallet),
   `tokenMetadata` name/symbol match. Reproduce: Solana RPC `getAccountInfo`
   (jsonParsed) on the mint, or Solscan token page.

Relationship proven: **NVIDIA DOGE (NVDGE) transfer-tax → StonkFun reward wallet
(withdrawn withheld tax, sold) → 0.37980143 NVDAx payout to holder** in tx `23GHTNXz…`.

## What the on-chain evidence ruled out

- Payout transactions themselves touch **only the quote asset** (e.g. NVDAx, or
  NVDAx+wSOL+USDC in HuBMe batches) — no swap, no generating mint in the payout tx.
  Verified on multiple 5KX→holder and HuBMe batch transactions (parsed RPC).
- Tax sales are **separate transactions**; linking sale→payout by time/amount
  would be correlation inference and is explicitly not used.
- The global official feed (`/api/v2/rewards/payouts`) has **no holder/signature
  filter** and flows ~3,300 rows/hour — backwards scanning is only viable for
  very recent payouts (used as a bounded fallback, ≤12 pages, <3h old).

## Coverage limits (honest Unknowns)

- Direct 5KX→holder legs (e.g. every confirmed payout of the public demo wallet
  `4EjLEerv…5FfP5`, incl. tx `5LepmKX2…` 2026-12-10) are **absent from the
  official ledger** (40,000-row scan past their timestamps found no row; the
  ledger records HuBMe-distributed payouts). Those correctly resolve to Unknown.
- Candidate search is capped (≤60 wallet-traded tokens checked against the
  official API; ≤6 payout pages per candidate coin). Misses → Unknown with reason.
- Upstream failures (429/timeout) degrade to Unknown — never to a guess.

## Verification states

- **Verified**: exact official-ledger row (signature+holder+asset+raw amount) **and**
  on-chain mint corroboration (transfer-fee authority is a verified distributor,
  or trading-fee mode with official `rewardSource`).
- **Unknown**: everything else, with the specific reason shown in-product.
- No numeric confidence scores. Classification (confirmed/potential/unclassified)
  and lineage (verified/unknown source) are independent axes and are labelled separately.

## Reproduce it yourself

```bash
# official ledger row for the example (global feed, find signature) or per-token:
curl "https://stonkfun.xyz/api/v2/tokens/B4yKyV49EAXyVDhfgcHGR4wKkh8YiSRjzEkDtmQ2B4yr/rewards/payouts?limit=5"
# on-chain mint config: Solana RPC getAccountInfo(B4yKyV49…, jsonParsed) — see transferFeeConfig
# payout tx: https://solscan.io/tx/23GHTNXzPsWB94bTSDt58CkH4obNs1S24WRPDDcVdRwncsKvXdPMET4r3c3nqZvhtPrRLAFAAWZmDgioWkNjdvXe
python scripts/lineage-api-probe6.py   # in-repo probe used for this evidence
```

CoinGecko's role is unchanged and separate: wallet transfers, token identity and
historical/current USD pricing. CoinGecko data never proves payout origin;
attribution evidence is the StonkFun ledger + Solana mint state above.
