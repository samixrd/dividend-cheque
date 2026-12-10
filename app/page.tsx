import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, Wallet, ScanSearch, ReceiptText, History, BadgeCheck, ShieldCheck,
  GitBranch, Scale, CircleDollarSign, Share2, Landmark, Fingerprint, Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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

function IllustrativeCheque() {
  return (
    <div className="relative">
      <div className="cheque" aria-hidden="true">
        <div className="cheque-main">
          <div className="cheque-head">
            <div>
              <div className="payee-org">Dividend Cheque</div>
              <div className="text-xs text-[#6f6a5f]">Holder rewards · Solana · valued at receipt</div>
            </div>
            <div className="cheque-no font-mono">No. 4EJL·FFP5</div>
          </div>
          <div className="headline-label">Rewards received — confirmed payouts only</div>
          <div className="headline-amount">$128.40 IN NVDAX</div>
          <div className="amount-words">Illustrative figures — this preview is not a real wallet result. Open the dashboard and analyze a wallet to see your own.</div>
          <div className="mt-5 space-y-2 text-sm">
            {[
              ["04 Dec", "0.2140 NVDAx", "$28.55"],
              ["28 Nov", "0.1180 NVDAx", "$15.62"],
              ["21 Nov", "0.0960 NVDAx", "$12.41"],
            ].map(([d, a, v]) => (
              <div key={d} className="flex items-center justify-between border-b border-[#e4dcc8] pb-2">
                <span className="text-[#57534a]">{d}</span><span className="font-mono">{a}</span><span className="font-mono font-semibold text-[#14213d]">{v}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-end gap-1.5" aria-hidden="true">
            {[10, 18, 14, 26, 22, 34, 30, 44].map((h, i) => (
              <div key={i} className="w-6 rounded-t-sm bg-[#14213d]/85" style={{ height: `${h * 2}px` }} />
            ))}
            <span className="ml-2 pb-1 text-[11px] uppercase tracking-wider text-[#6f6a5f]">Payouts over time</span>
          </div>
        </div>
        <aside className="cheque-stub">
          <h3>Tear-off stub</h3>
          <div className="stub-wallet">4EjLEe…X5FfP5</div>
          <div><div className="big">$128.40</div>
            <div className="text-xs text-[#6f6a5f]">confirmed rewards at receipt<br />(14 payouts)</div></div>
          <div className="flex justify-between text-sm"><span>Reward asset</span><span className="font-mono font-semibold text-[#14213d]">NVDAx</span></div>
          <div className="flex justify-between text-sm"><span>Worth now</span><span className="font-mono font-semibold text-[#14213d]">$131.02</span></div>
          <div className="perf text-xs text-[#6f6a5f]">Rewards offset 18.6% of the loss.*</div>
        </aside>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">*Illustrative only. In the real product, an offset is shown only when reward and PnL periods are compatible — otherwise the reason is printed instead.</p>
    </div>
  );
}

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid items-center gap-12 xl:grid-cols-2">
          <div>
            <Badge variant="secondary" className="mb-5">CoinGecko × Solana · Long Tail Hackathon</Badge>
            <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.02] tracking-tight">
              Your token rewards.<br />Accounted for.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              See what arrived in your Solana wallet, what those rewards were worth when they landed,
              and how they compare with your token&apos;s performance.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/dashboard">Analyze a wallet <ArrowRight className="size-4" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#how-it-works">See how it works</a>
              </Button>
            </div>
            <ul className="mt-8 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><ShieldCheck className="size-4 text-success" /> Read-only — no seed phrase, no private key, nothing to sign</li>
              <li className="flex items-center gap-2"><BadgeCheck className="size-4 text-success" /> Confirmed rewards only in the headline total — everything else labelled</li>
              <li className="flex items-center gap-2"><History className="size-4 text-chart-2" /> Every payout valued at its receipt time with CoinGecko data</li>
            </ul>
          </div>
          <div>
            <Badge variant="outline" className="mb-3 border-chart-2/60 text-muted-foreground">Illustrative product preview</Badge>
            <IllustrativeCheque />
          </div>
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-20 scroll-mt-20">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-chart-2">How it works</p>
        <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold">From wallet history to a printed cheque</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            { n: "01", icon: Wallet, title: "Connect your Solana wallet", body: "Connect Phantom or Solflare read-only, or paste any public Solana address. We never ask for a seed phrase, private key, or signature." },
            { n: "02", icon: ScanSearch, title: "Identify and value reward transfers", body: "Incoming SPL transfers are classified against verified distributor wallets. Confirmed rewards are priced in USD at the moment each one arrived." },
            { n: "03", icon: ReceiptText, title: "Generate your reward cheque", body: "A personalised receipt with your confirmed total, payout timeline, trading performance, and — only when periods truly match — a reward-offset figure." },
          ].map((s) => (
            <Card key={s.n} className="shadow-none">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="font-serif text-3xl font-bold text-chart-2">{s.n}</span>
                  <s.icon className="size-5 text-muted-foreground" />
                </div>
                <CardTitle className="mt-3 text-lg">{s.title}</CardTitle>
                <CardDescription className="text-sm leading-relaxed">{s.body}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-border bg-card/60 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-chart-2">Features</p>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold">Built for one question: what did holding actually pay?</h2>
          <div className="mt-12 space-y-14">
            {[
              {
                icon: CircleDollarSign, title: "Historical reward valuation",
                body: "Memecoins that pair with tokenized stocks (NVDAx, SPYx, TSLAx…) drip-feed holders small payouts. We price each one at its receipt timestamp — CoinGecko's nearest intraday point, with a daily-history fallback — so a payout's value is what it was worth when it landed, not today.",
                visual: (<div className="space-y-2">{[["09 Dec", "$388.65"], ["09 Dec", "$60.77"], ["09 Dec", "$29.45"]].map(([d, v]) => (<div key={d + v} className="flex justify-between rounded-md border border-border bg-background px-4 py-3 text-sm"><span className="text-muted-foreground">{d} · NVDAx payout</span><span className="font-mono font-semibold">{v} <span className="text-xs font-normal text-muted-foreground">at receipt</span></span></div>))}</div>),
              },
              {
                icon: GitBranch, title: "Reward identification you can audit",
                body: "A transfer is not automatically a dividend. A payout counts as confirmed only when the asset is a known reward token and the sender is a verified StonkFun distributor wallet. Everything else stays visibly separated as potential or unclassified — never silently merged into your total.",
                visual: (<div className="flex flex-wrap gap-2"><Badge className="bg-success/15 text-success border-success/30">Confirmed reward</Badge><Badge variant="outline">Potential reward</Badge><Badge variant="secondary">Unclassified transfer</Badge></div>),
              },
              {
                icon: Scale, title: "Wallet performance, honestly framed",
                body: "CoinGecko wallet PnL (realized + unrealized, all-time) sits alongside your rewards with its scope printed next to it. It is wallet-wide trading performance — not the cost of receiving rewards — and payout transactions don't name the generating coin, so we never attribute PnL to a specific memecoin without evidence.",
                visual: (<div className="space-y-2 text-sm">{[["Realized PnL · all-time", "$103,857.20", "text-success"], ["Unrealized PnL · all-time", "-$28,042.29", "text-destructive"]].map(([l, v, c]) => (<div key={l} className="flex justify-between rounded-md border border-border bg-background px-4 py-3"><span className="text-muted-foreground">{l}</span><span className={`font-mono font-semibold ${c}`}>{v}</span></div>))}<p className="text-xs text-muted-foreground">Example wallet figures from the live demo wallet.</p></div>),
              },
              {
                icon: Share2, title: "A cheque worth sharing",
                body: "Your receipt carries a canonical link that reprints itself for anyone who opens it, plus a one-click PNG export. Wallet addresses are shortened on the stub for privacy, and every line links to its Solana transaction.",
                visual: (<div className="flex flex-wrap gap-2"><Badge variant="outline" className="font-mono font-normal">dividend-cheque.vercel.app/dashboard?w=…</Badge><Badge variant="secondary">PNG export</Badge><Badge variant="secondary">Solscan links</Badge></div>),
              },
            ].map((f, i) => (
              <div key={f.title} className={`grid items-start gap-8 lg:grid-cols-2 ${i % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""}`}>
                <div>
                  <f.icon className="size-6 text-chart-2" />
                  <h3 className="mt-3 font-serif text-2xl font-bold">{f.title}</h3>
                  <p className="mt-3 max-w-lg leading-relaxed text-muted-foreground">{f.body}</p>
                </div>
                <Card className="shadow-none"><CardContent className="pt-5">{f.visual}</CardContent></Card>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Methodology */}
      <section id="methodology" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-20 scroll-mt-20">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-chart-2">Data &amp; methodology</p>
        <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold">How to trust a number on your cheque</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {[
            { icon: Landmark, title: "CoinGecko wallet transfer data", body: "Incoming SPL transfers come from CoinGecko's Analyst wallet endpoints (30-day cursor-paginated windows). Without an Analyst key, the app falls back to a read-only Solana RPC scan and labels it as such." },
            { icon: Timer, title: "Historical token valuation", body: "Each confirmed receipt is priced at its block timestamp: nearest CoinGecko market-chart point to receipt time, falling back to CoinGecko's daily history price for that date. Unpriced receipts are excluded from totals and counted — never estimated." },
            { icon: Fingerprint, title: "Verified reward-source classification", body: "Confirmed means: known reward asset (xStocks such as NVDAx) AND sender is the verified StonkFun reward/payout wallet. Reward-asset transfers from anyone else are potential rewards; all other incoming transfers are unclassified." },
            { icon: Scale, title: "PnL scope & offset eligibility", body: "CoinGecko PnL is all-time and wallet-wide. A reward-offset percentage is calculated only when confirmed rewards exist, total PnL is negative, and the reward window provably reaches your earliest observed trade — otherwise the app prints why it was withheld instead of blending mismatched periods." },
          ].map((m) => (
            <Card key={m.title} className="shadow-none">
              <CardHeader>
                <m.icon className="size-5 text-chart-2" />
                <CardTitle className="mt-2 text-base">{m.title}</CardTitle>
                <CardDescription className="leading-relaxed">{m.body}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>

        <Card className="mt-8 border-chart-2/40 bg-accent/40 shadow-none">
          <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-start">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" />
            <div>
              <h3 className="font-semibold">Privacy &amp; security</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Wallet connection is read-only. Analyzing a public address needs no private key, no seed phrase,
                and no transaction approval. We never request signatures, store your wallet, or expose API keys in the browser.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border bg-card/60 scroll-mt-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 lg:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-chart-2">FAQ</p>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold">Questions, answered plainly</h2>
          <div className="mt-10 space-y-3">
            {[
              ["What is Dividend Cheque?", "A Solana wallet companion that turns reward-bearing token payouts into a personalised, historically-valued receipt — what arrived, what it was worth at arrival, and how your trading performed alongside it."],
              ["Which Solana wallets are supported?", "Any public Solana address can be pasted. For one-click connect, Phantom and Solflare (injected providers) are supported. Connection is read-only."],
              ["How are rewards identified?", "Deterministically: a known reward asset (such as NVDAx) received from a verified StonkFun distributor wallet is a confirmed reward. Reward-asset transfers from other senders are potential rewards; everything else is unclassified. The categories are never merged."],
              ["How are historical prices calculated?", "Each receipt is priced at its block timestamp using CoinGecko: nearest intraday market-chart point to receipt time, with CoinGecko's daily history price as fallback. Receipts without a price are excluded from totals and counted."],
              ["Why can reward offset be unavailable?", "Because CoinGecko PnL is all-time while rewards cover a retrieved window. If the periods can't be proven compatible (or PnL isn't negative), showing a percentage would mislead — so the app explains the withholding instead."],
              ["Does connecting a wallet authorize transactions?", "No. Dividend Cheque only reads public wallet history. It never requests a seed phrase, private key, message signature, or transaction approval."],
              ["Can I share my cheque?", "Yes — copy the canonical link (it reprints the cheque for whoever opens it) or export the receipt as a PNG image. Wallet addresses are shortened on the stub."],
            ].map(([q, a]) => (
              <details key={q} className="group rounded-lg border border-border bg-background px-5 py-4">
                <summary className="cursor-pointer list-none font-semibold marker:hidden flex items-center justify-between">
                  {q}
                  <span className="text-chart-2 transition-transform group-open:rotate-45 text-xl leading-none">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Button asChild size="lg"><Link href="/dashboard">Analyze a wallet <ArrowRight className="size-4" /></Link></Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
          <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
            <div className="max-w-sm">
              <Wordmark />
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Your token rewards, accounted for. Dividend Cheque is an informational receipt — not financial advice and not an audited profit statement.
              </p>
            </div>
            <nav className="flex gap-14 text-sm" aria-label="Footer">
              <div className="space-y-2.5">
                <p className="font-semibold">Product</p>
                <p><Link className="text-muted-foreground hover:text-foreground" href="/dashboard">Dashboard</Link></p>
                <p><a className="text-muted-foreground hover:text-foreground" href="#how-it-works">How it works</a></p>
                <p><a className="text-muted-foreground hover:text-foreground" href="#methodology">Methodology</a></p>
              </div>
              <div className="space-y-2.5">
                <p className="font-semibold">Resources</p>
                <p><a className="text-muted-foreground hover:text-foreground" href="https://github.com/samixrd/dividend-cheque" target="_blank" rel="noreferrer">GitHub</a></p>
                <p><a className="text-muted-foreground hover:text-foreground" href="https://docs.coingecko.com/" target="_blank" rel="noreferrer">CoinGecko API docs</a></p>
                <p><a className="text-muted-foreground hover:text-foreground" href="https://solana.com" target="_blank" rel="noreferrer">Solana</a></p>
              </div>
            </nav>
          </div>
          <Separator className="my-8" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Price &amp; PnL data provided by <a className="underline underline-offset-2 hover:text-foreground" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.
            Wallet data is read from public Solana records / CoinGecko wallet endpoints. Reward-mechanism wallet tracing references Bitquery Research (Sep 2026).
            No keys, seeds, or signatures are ever requested. Built for the Long Tail: CoinGecko API × Solana Hackathon 2026 (Consumer Apps).
          </p>
        </div>
      </footer>
    </div>
  );
}
