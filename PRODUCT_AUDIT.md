# Product Audit — Dividend Cheque (redesign @ a0cf7e4, pre-maturity-sprint)

Date: 10 Dec 2026. Method: code inspection, live API validation, browser interaction checks, responsive audit (51 page-widths), secret scans.

## Production topology (verified)

- Vercel project `samixrds-projects/dividend-cheque`; production branch is **`master`**
  (alias `dividend-cheque-git-master-…`; every `master` push auto-deployed to Production).
- `redesign` diverged from `master` at `757a2a4`; merging is a clean fast-forwardable history (no conflicting changes on master since).
- Production currently serves the pre-V2 build from `master`; V2 lives only on `redesign` previews.

## Strengths (keep)

1. Honest data model: confirmed/potential/unclassified separation, gated PnL offset, unpriced receipts counted not hidden.
2. Real CoinGecko Analyst wiring (transfers, PnL, trades, historical range/history pricing) + labelled Solana-RPC fallback.
3. Verified distributor evidence chain (Bitquery tracing of StonkFun reward/payout wallets) with a real demo recipient.
4. Canonical share links (`/dashboard?w=…`, legacy `/?w=…` redirects), PNG export verified in-browser, Solscan traceability.
5. Security posture already good: server-only key, gitignored env, clean history/bundle scans, no wallet signing.
6. Responsive behaviour measured, not guessed: 51/51 audit clean after calibration fixes.

## Usability problems (ranked)

1. **No transaction-level auditability** — a payout row only links out to Solscan; users can't see *why* classification/pricing was assigned. (HIGH)
2. **Loading stages are timer-driven** — current step can advance ahead of the real backend operation. (MEDIUM)
3. **Generic error handling** — one 502 message for auth failures, rate limits, timeouts; no retry affordance. (HIGH)
4. **Coverage implicit** — window, network, supported transfer types (native SOL excluded upstream), caps and unpriced counts are scattered; no single coverage statement. (MEDIUM)
5. **No social preview metadata** — shared links render generically; no OG/Twitter cards, canonical, sitemap/robots. (MEDIUM)
6. **Demo wallet labelling** — “Try the demo wallet” doesn't disclose it is a public example, not the user's wallet. (LOW)

## Trust signals missing

- Per-transaction evidence (price source + observation time, classification reason, distributor relationship).
- Compact in-context explanations (tooltips) for historical vs current value, wallet-wide PnL scope, offset gate.
- Registry evidence references/dates surfaced in UI (present in code comments only).

## Reliability / performance opportunities

- No request timeouts on CoinGecko fetches (a hung upstream hangs the function); retries exist for 429/5xx.
- Duplicate concurrent analyses for the same wallet+window are not coalesced.
- No API rate limiting on `/api/cheque` (each call can fan out to many CoinGecko requests).
- Muted text `#73736D` on cream is borderline for small-type AA contrast.
- Landing page ships ~50 kB page JS (acceptable; monitor).

## Security risks

1. **Credential (§16 ambiguity resolved by provenance):** the Vercel env was populated *from* the local `.env.local`
   holding the key that was pasted in plaintext chat on 10 Dec. The deployed credential **is** the exposed credential.
   It was never committed (history/bundles clean), but it is not rotation-safe. Owner must rotate or explicitly accept risk.
2. No endpoint rate limiting (see above) — cost/abuse exposure on the Analyst quota (500k calls/mo hackathon grant).
3. Error messages currently echo upstream snippets (truncated) — low risk, but should be classified and sanitized.

## Recommended improvements (this sprint, ranked by user impact)

1. Transaction detail Sheet with full evidence per payout (classification reason, price source/observation, parties, Solscan). [B]
2. Classified API errors (auth / rate-limit / timeout / upstream) + retry action; request timeouts; in-flight coalescing; basic per-IP rate limit. [A, G]
3. Coverage statement (network, window, supported types, caps, unpriced count, source) in dashboard + methodology. [D]
4. OG/Twitter metadata + generated social image, canonical, robots/sitemap. [F, I]
5. Registry evidence fields (`evidence`, `lastVerified`) surfaced in methodology; classification-reason helper with tests. [E]
6. Metric tooltips (historical vs current, wallet-wide PnL, offset gate), contrast fix, skip links, row keyboard activation. [C, H]
7. Demo wallet relabelled as a public live example. [14]

Explicitly **not** doing: backend rewrites, new classification rules, databases, auth, fake data of any kind.
