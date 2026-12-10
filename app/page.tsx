import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, ArrowDown, ShieldCheck, BadgeCheck, History, Eye, KeyRound, Ban,
  Database, Link2, Timer, Fingerprint,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { Wordmark } from "@/components/brand";

/**
 * Landing page (`/`).
 * Compatibility: legacy canonical share links (`/?w=<wallet>&days=<n>`) redirect
 * to the dashboard so existing public receipt URLs keep working.
 */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const w = typeof sp.w === "string" ? sp.w : typeof sp.wallet === "string" ? sp.wallet : null;
  if (w) {
    const days = typeof sp.days === "string" ? sp.days : "90";
    redirect(`/dashboard?w=${encodeURIComponent(w)}&days=${encodeURIComponent(days)}`);
  }
  return <Landing />;
}

function StatementCheque() {
  return (
    <div className="relative">
      <span className="absolute -top-3 right-6 z-10 border border-border bg-background px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground">
        ILLUSTRATIVE PREVIEW
      </span>
      <div className="grid overflow-hidden rounded-[3px] border border-[#d9cfb8] bg-[#fffef9] text-[#182333] shadow-[0_30px_70px_rgba(24,35,51,0.12)] sm:grid-cols-[1fr_196px]">
        <div className="p-7 sm:p-9">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-[11px] font-semibold tracking-[0.22em]">DIVIDEND CHEQUE</p>
            <p className="font-mono text-[11px] text-[#73736d]">STATEMENT · SOLANA</p>
          </div>
          <div className="mt-4 border-b border-[#182333]" />
          <div className="mt-[3px] border-b border-[#a78b58]" />

          <p className="mt-7 text-[11px] font-semibold tracking-[0.24em] text-[#a78b58]">CONFIRMED REWARDS RECEIVED</p>
          <p className="mt-2 font-serif text-[52px] leading-none sm:text-[68px]">
            $128.40 <span className="align-baseline font-sans text-xl font-medium text-[#73736d]">in NVDAx</span>
          </p>
          <p className="mt-3 border-b border-[#e4e0d7] pb-5 font-serif text-[15px] italic text-[#73736d]">
            One hundred twenty-eight dollars and forty cents — illustrative figures, not a real wallet result.
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 font-mono text-xs">
            {([
              ["PAYEE", "4EjLEe…X5FfP5"],
              ["PAYOUTS", "14"],
              ["VALUED AT RECEIPT", "$128.40"],
              ["CURRENT ESTIMATE", "$131.02"],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 border-b border-[#efe9dc] pb-2">
                <dt className="text-[10px] tracking-[0.14em] text-[#73736d]">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 space-y-2.5 text-[13px]">
            {[
              ["04 Dec 2026", "0.2140 NVDAx", "$28.55"],
              ["28 Nov 2026", "0.1180 NVDAx", "$15.62"],
              ["21 Nov 2026", "0.0960 NVDAx", "$12.41"],
            ].map(([d, a, v]) => (
              <div key={d} className="flex items-baseline justify-between">
                <span className="font-mono text-xs text-[#73736d]">{d}</span>
                <span className="font-mono">{a}</span>
                <span className="font-mono font-semibold">{v}</span>
              </div>
            ))}
          </div>
        </div>

        <aside className="border-t border-dashed border-[#c9bfa3] bg-[#faf6ec] p-6 sm:border-l sm:border-t-0">
          <p className="text-[10px] font-semibold tracking-[0.24em] text-[#73736d]">TEAR-OFF STUB</p>
          <p className="mt-4 font-mono text-xs">4EjLEe…X5FfP5</p>
          <p className="mt-4 font-serif text-4xl leading-none">$128.40</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#73736d]">confirmed rewards<br />at receipt · 14 payouts</p>
          <dl className="mt-5 space-y-2.5 text-xs">
            <div className="flex justify-between"><dt className="text-[#73736d]">Reward asset</dt><dd className="font-mono font-semibold">NVDAx</dd></div>
            <div className="flex justify-between"><dt className="text-[#73736d]">Worth now</dt><dd className="font-mono font-semibold">$131.02</dd></div>
          </dl>
          <p className="mt-6 border-t border-dashed border-[#c9bfa3] pt-3 font-serif text-[13px] italic leading-snug text-[#73736d]">
            Rewards offset 18.6% of the loss.*
          </p>
        </aside>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        *Illustrative only. In the real product an offset is printed only when the reward window and the PnL period are provably compatible.
      </p>
    </div>
  );
}

function SectionHeading({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: string }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-end">
      <div>
        <p className="font-mono text-[11px] font-medium tracking-[0.24em] text-[#a78b58]">{eyebrow}</p>
        <h2 className="mt-4 font-serif text-4xl leading-[1.05] sm:text-5xl">{title}</h2>
      </div>
      {aside && <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground lg:justify-self-end">{aside}</p>}
    </div>
  );
}

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      {/* ---------- Hero ---------- */}
      <section className="mx-auto w-full max-w-[1320px] px-6 pb-20 pt-14 sm:px-10 lg:px-16 lg:pb-28 lg:pt-24">
        <div className="grid items-center gap-14 xl:grid-cols-12 xl:gap-10">
          <div className="xl:col-span-5">
            <p className="font-mono text-[11px] font-medium tracking-[0.28em] text-[#a78b58]">REWARD ACCOUNTING FOR SOLANA</p>
            <h1 className="mt-6 font-serif text-[clamp(2.75rem,6.5vw,5.75rem)] leading-[0.98] tracking-[-0.01em]">
              Rewards received.
              <br />
              <em className="font-normal">Returns revealed.</em>
            </h1>
            <p className="mt-7 max-w-md text-lg leading-relaxed text-muted-foreground">
              Know what your Solana rewards were worth when they arrived — and what they actually offset.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="px-6">
                <Link href="/dashboard">Analyze a wallet <ArrowRight className="size-4" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="px-6">
                <a href="#how-it-works">See how it works <ArrowDown className="size-4" /></a>
              </Button>
            </div>
            <ul className="mt-10 space-y-2.5 border-t border-border pt-6 text-sm text-muted-foreground">
              <li className="flex items-center gap-2.5"><ShieldCheck className="size-4 shrink-0 text-success" /> Read-only — no seed phrase, private key, or signature</li>
              <li className="flex items-center gap-2.5"><BadgeCheck className="size-4 shrink-0 text-success" /> Confirmed distributor payouts only in the headline total</li>
              <li className="flex items-center gap-2.5"><History className="size-4 shrink-0 text-[#a78b58]" /> Every receipt priced at arrival time with CoinGecko data</li>
            </ul>
          </div>
          <div className="mx-auto w-full max-w-[780px] xl:col-span-7 xl:mx-0 xl:max-w-none xl:pl-6">
            <StatementCheque />
          </div>
        </div>
      </section>

      {/* ---------- Trust / data-source strip ---------- */}
      <section className="border-y border-border" aria-label="Data sources">
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-2 px-6 sm:px-10 lg:grid-cols-4 lg:px-16">
          {[
            ["PRICE & PNL DATA", "CoinGecko API"],
            ["NETWORK", "Solana mainnet"],
            ["VERIFICATION", "Solscan-linked payouts"],
            ["ACCESS", "Read-only · no signatures"],
          ].map(([k, v], i) => (
            <div key={k} className={`px-1 py-6 lg:px-6 ${i > 0 ? "border-l border-border" : "lg:pl-0"} ${i === 2 ? "border-t border-border lg:border-t-0" : ""} ${i === 3 ? "border-t border-border lg:border-t-0" : ""}`}>
              <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground">{k}</p>
              <p className="mt-1.5 text-sm font-semibold">{v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how-it-works" className="mx-auto w-full max-w-[1320px] scroll-mt-24 px-6 py-20 sm:px-10 lg:px-16 lg:py-28">
        <SectionHeading eyebrow="HOW IT WORKS" title="From wallet history to a printed cheque." aside="Three steps, no account, no custody. Everything is computed from public records at the moment you analyze." />
        <div className="mt-14">
          {[
            ["01", "Connect your Solana wallet", "Connect Phantom or Solflare read-only — or paste any public Solana address. The connected pubkey is simply the wallet whose public history gets read."],
            ["02", "Identify and value qualifying rewards", "Incoming SPL transfers are separated by sender and asset. Confirmed distributor payouts are priced in USD at their block timestamps; everything else stays labelled."],
            ["03", "Read your cheque against your trading", "Your confirmed total, payout timeline, and CoinGecko wallet PnL appear side by side — with a reward-offset percentage only when the two accounting periods provably match."],
          ].map(([n, t, b]) => (
            <div key={n} className="grid gap-3 border-t border-border py-8 md:grid-cols-[110px_1fr_1.3fr] md:gap-8 lg:py-10">
              <span className="font-serif text-4xl leading-none text-[#a78b58] lg:text-5xl">{n}</span>
              <h3 className="font-serif text-2xl leading-tight">{t}</h3>
              <p className="max-w-xl leading-relaxed text-muted-foreground">{b}</p>
            </div>
          ))}
          <div className="border-t border-border" />
        </div>
      </section>

      {/* ---------- Product demonstration: historical valuation ---------- */}
      <section id="valuation" className="scroll-mt-24 border-y border-border bg-[#f0ede5]/60">
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-2 lg:px-16 lg:py-28">
          <div>
            <p className="font-mono text-[11px] font-medium tracking-[0.24em] text-[#a78b58]">HISTORICAL VALUATION</p>
            <h2 className="mt-4 font-serif text-4xl leading-[1.05] sm:text-5xl">What it was worth when it landed.</h2>
            <p className="mt-6 max-w-lg leading-relaxed text-muted-foreground">
              Reward coins drip-feed holders small payouts in tokenized stocks. A payout&apos;s value today tells you
              almost nothing — so each receipt is priced at its block timestamp: CoinGecko&apos;s nearest intraday point
              to arrival, with the daily history price as fallback. Receipts without a price are excluded and counted, never estimated.
            </p>
            <ul className="mt-7 space-y-2.5 text-sm text-muted-foreground">
              <li className="flex gap-2.5"><Timer className="mt-0.5 size-4 shrink-0 text-[#a78b58]" /> Nearest CoinGecko price point to each receipt timestamp</li>
              <li className="flex gap-2.5"><Database className="mt-0.5 size-4 shrink-0 text-[#a78b58]" /> Daily history fallback; current value shown separately</li>
              <li className="flex gap-2.5"><Link2 className="mt-0.5 size-4 shrink-0 text-[#a78b58]" /> Every row links to its Solana transaction on Solscan</li>
            </ul>
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-[0_20px_50px_rgba(24,35,51,0.08)]">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <p className="text-sm font-semibold">Payout history</p>
              <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">EXAMPLE · DEMO WALLET</span>
            </div>
            <div className="grid grid-cols-[82px_1fr_auto] gap-3 border-b border-border px-4 py-2.5 font-mono text-[10px] tracking-[0.12em] text-muted-foreground sm:grid-cols-[86px_1fr_auto_auto] sm:px-5">
              <span>DATE</span><span>ASSET</span><span className="hidden text-right sm:block">QUANTITY</span><span className="text-right">AT RECEIPT</span>
            </div>
            {[
              ["09 Dec 2026", "NVDAx", "3.01247013", "$388.65"],
              ["09 Dec 2026", "NVDAx", "0.45660044", "$60.77"],
              ["09 Dec 2026", "NVDAx", "0.22337682", "$29.45"],
              ["09 Dec 2026", "GOOGLx", "0.00634930", "$1.80"],
            ].map(([d, a, q, v]) => (
              <div key={d + q} className="grid grid-cols-[82px_1fr_auto] items-baseline gap-3 border-b border-border/70 px-4 py-3 text-sm last:border-b-0 sm:grid-cols-[86px_1fr_auto_auto] sm:px-5">
                <span className="font-mono text-xs text-muted-foreground">{d}</span>
                <span className="font-semibold">{a}</span>
                <span className="hidden font-mono sm:block">{q}</span>
                <span className="font-mono font-semibold">{v}</span>
              </div>
            ))}
            <p className="px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">Rows from a real public wallet&apos;s confirmed payouts, priced at receipt. Your dashboard computes the same table live for any wallet.</p>
          </div>
        </div>
      </section>

      {/* ---------- Classification ---------- */}
      <section id="classification" className="mx-auto w-full max-w-[1320px] scroll-mt-24 px-6 py-20 sm:px-10 lg:px-16 lg:py-28">
        <SectionHeading eyebrow="REWARD IDENTIFICATION" title="A transfer is not automatically a dividend." aside="Only payouts from a verified distributor count toward your headline total. Everything else remains visible — and separate." />
        <div className="mt-14">
          {[
            { dot: "bg-success", name: "Confirmed reward", def: "Known reward asset (e.g. NVDAx) received from the verified StonkFun reward or payout wallet — the platform wallet that collects the transfer tax and pays holders.", ex: "NVDAx ← StonkFun reward wallet" },
            { dot: "bg-[#a78b58]", name: "Potential reward", def: "A reward-asset transfer from an unverified sender. It may be a reward via another route, or an ordinary buy or transfer. Valued and shown — never added to the confirmed total.", ex: "NVDAx ← unknown sender" },
            { dot: "bg-[#73736d]", name: "Unclassified incoming", def: "Any other incoming SPL transfer — swaps, sales proceeds, plain sends. Listed for completeness, excluded from every reward figure.", ex: "Any token ← anyone" },
          ].map((r) => (
            <div key={r.name} className="grid items-baseline gap-3 border-t border-border py-7 md:grid-cols-[280px_1fr_auto] md:gap-8">
              <p className="flex items-center gap-3 font-serif text-2xl">
                <span className={`size-2 shrink-0 rounded-full ${r.dot}`} aria-hidden="true" />{r.name}
              </p>
              <p className="max-w-2xl leading-relaxed text-muted-foreground">{r.def}</p>
              <p className="font-mono text-xs text-muted-foreground">{r.ex}</p>
            </div>
          ))}
          <div className="border-t border-border" />
        </div>
      </section>

      {/* ---------- PnL transparency ---------- */}
      <section className="border-y border-border bg-[#f0ede5]/60">
        <div className="mx-auto w-full max-w-[1320px] px-6 py-20 sm:px-10 lg:px-16 lg:py-28">
          <SectionHeading eyebrow="PERFORMANCE, HONESTLY FRAMED" title="Two numbers that are easy to confuse." />
          <div className="mt-14 grid gap-10 md:grid-cols-2 md:gap-0">
            <div className="md:pr-12">
              <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-success">SHOWN · WALLET-WIDE PNL</p>
              <div className="mt-6 space-y-4">
                <div className="flex items-baseline justify-between border-b border-border pb-3">
                  <span className="text-sm text-muted-foreground">Realized PnL · all-time</span>
                  <span className="font-mono text-2xl font-semibold text-success">$103,857.20</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-border pb-3">
                  <span className="text-sm text-muted-foreground">Unrealized PnL · all-time</span>
                  <span className="font-mono text-2xl font-semibold text-destructive">−$28,042.29</span>
                </div>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                CoinGecko wallet PnL across every token this wallet traded (example figures from the public demo wallet).
                Its scope and accounting basis are printed next to the numbers, every time.
              </p>
            </div>
            <div className="md:border-l md:border-border md:pl-12">
              <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-muted-foreground">NOT ATTRIBUTED · GENERATING-TOKEN PNL</p>
              <p className="mt-6 leading-relaxed text-muted-foreground">
                Payout transactions contain only transfers — they do not name which memecoin generated a given payout,
                and CoinGecko PnL is wallet-wide. Attributing a PnL figure to a specific generating coin would be invented,
                so we don&apos;t do it.
              </p>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                For the same reason, a <strong className="text-foreground">reward-offset percentage</strong> appears only when the
                reward window provably reaches your earliest observed trading activity and total PnL is negative.
                Otherwise the cheque prints the exact reason it was withheld.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Privacy & security ---------- */}
      <section className="bg-[#182333] text-[#f7f5f0]">
        <div className="mx-auto w-full max-w-[1320px] px-6 py-20 sm:px-10 lg:px-16 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-[0.24em] text-[#a78b58]">PRIVACY &amp; SECURITY</p>
              <h2 className="mt-4 font-serif text-4xl leading-[1.05] sm:text-5xl">Read-only by design.</h2>
            </div>
            <div className="grid gap-8 sm:grid-cols-3">
              {[
                { icon: Eye, title: "Public data only", body: "Analysis reads public on-chain history. No account, no custody, nothing stored about you." },
                { icon: KeyRound, title: "No keys, ever", body: "No seed phrase or private key is requested — pasting an address or connecting a wallet is read-only." },
                { icon: Ban, title: "Nothing to sign", body: "No message signatures and no transaction approvals are needed to print your cheque." },
              ].map((i) => (
                <div key={i.title}>
                  <i.icon className="size-5 text-[#a78b58]" />
                  <h3 className="mt-3 font-semibold">{i.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#f7f5f0]/70">{i.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="mx-auto w-full max-w-[1320px] scroll-mt-24 px-6 py-20 sm:px-10 lg:px-16 lg:py-28">
        <div className="grid gap-10 lg:grid-cols-[380px_1fr] lg:gap-16">
          <div>
            <p className="font-mono text-[11px] font-medium tracking-[0.24em] text-[#a78b58]">FAQ</p>
            <h2 className="mt-4 font-serif text-4xl leading-[1.05] sm:text-5xl">Questions, answered plainly.</h2>
            <Button asChild className="mt-8">
              <Link href="/dashboard">Analyze a wallet <ArrowRight className="size-4" /></Link>
            </Button>
          </div>
          <div>
            {[
              ["What is Dividend Cheque?", "A Solana wallet companion that turns reward-bearing token payouts into a personalised, historically-valued receipt — what arrived, what it was worth at arrival, and how your trading performed alongside it."],
              ["Which Solana wallets are supported?", "Any public Solana address can be pasted. For one-click connect, Phantom and Solflare (injected providers) are supported. Connection is read-only."],
              ["How are rewards identified?", "Deterministically: a known reward asset (such as NVDAx) received from a verified StonkFun distributor wallet is a confirmed reward. Reward-asset transfers from other senders are potential rewards; everything else is unclassified. The categories are never merged."],
              ["How are historical prices calculated?", "Each receipt is priced at its block timestamp using CoinGecko: nearest intraday market-chart point to receipt time, with CoinGecko's daily history price as fallback. Receipts without a price are excluded from totals and counted."],
              ["Why can reward offset be unavailable?", "Because CoinGecko PnL is all-time while rewards cover a retrieved window. If the periods can't be proven compatible (or PnL isn't negative), showing a percentage would mislead — so the app explains the withholding instead of printing a blended number."],
              ["Does connecting a wallet authorize transactions?", "No. Dividend Cheque only reads public wallet history. It never requests a seed phrase, private key, message signature, or transaction approval."],
              ["Can I share my cheque?", "Yes — copy the canonical link (it reprints the cheque for whoever opens it) or export the receipt as a PNG image. Wallet addresses are shortened on the stub."],
            ].map(([q, a]) => (
              <details key={q} className="group border-b border-border py-5 first:border-t">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-medium marker:hidden">
                  {q}
                  <span className="font-serif text-2xl leading-none text-[#a78b58] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-border">
        <div className="mx-auto w-full max-w-[1320px] px-6 py-14 sm:px-10 lg:px-16">
          <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
            <div className="max-w-sm">
              <Wordmark />
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Reward accounting for Solana. An informational receipt — not financial advice, not an audited profit statement.
              </p>
            </div>
            <nav className="flex gap-16 text-sm" aria-label="Footer">
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">PRODUCT</p>
                <p><Link className="hover:text-foreground text-muted-foreground" href="/dashboard">Dashboard</Link></p>
                <p><a className="hover:text-foreground text-muted-foreground" href="#how-it-works">How it works</a></p>
                <p><a className="hover:text-foreground text-muted-foreground" href="#faq">FAQ</a></p>
              </div>
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">RESOURCES</p>
                <p><a className="hover:text-foreground text-muted-foreground" href="https://github.com/samixrd/dividend-cheque" target="_blank" rel="noreferrer">GitHub</a></p>
                <p><a className="hover:text-foreground text-muted-foreground" href="https://docs.coingecko.com/" target="_blank" rel="noreferrer">CoinGecko API docs</a></p>
                <p><a className="hover:text-foreground text-muted-foreground" href="https://solana.com" target="_blank" rel="noreferrer">Solana</a></p>
              </div>
            </nav>
          </div>
          <div className="mt-12 border-t border-border pt-6">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Price &amp; PnL data provided by <a className="underline underline-offset-2 hover:text-foreground" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.
              Wallet data is read from public Solana records / CoinGecko wallet endpoints. Reward-mechanism wallet tracing references Bitquery Research (Sep 2026).
              No keys, seeds, or signatures are ever requested. Built for the Long Tail: CoinGecko API × Solana Hackathon 2026 (Consumer Apps).
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
