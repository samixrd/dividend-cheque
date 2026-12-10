"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard, ReceiptText, History, BookOpenText, Info, Wallet, RefreshCw,
  ExternalLink, ChevronLeft, ChevronRight, ArrowUpDown, ShieldCheck, Landmark, Scale,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarProvider, SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { RewardCheque } from "@/components/reward-cheque";
import { RewardStatementButton } from "@/components/reward-statement";
import type { ChequeResult, ValuedTransfer } from "@/lib/types";
import { DEMO_WALLET, DISTRIBUTOR_EVIDENCE } from "@/lib/registry";
import { classificationReason } from "@/lib/classify";
import type { RewardStream } from "@/lib/rewardStream";
import { isValidSolanaAddress, shortenAddress } from "@/lib/validate";
import { formatAmount, formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

const LOADING_STEPS = [
  "Validating Solana address",
  "Retrieving wallet transfers",
  "Classifying incoming transfers",
  "Valuing payouts historically",
  "Preparing your cheque",
];

type View = "overview" | "cheque" | "history" | "methodology" | "about";
type ClassFilter = "all" | "confirmed_reward" | "potential_reward" | "unclassified_incoming";

const NAV: Array<{ group: string; items: Array<{ view: View; label: string; icon: typeof LayoutDashboard }> }> = [
  { group: "Overview", items: [{ view: "overview", label: "Dashboard", icon: LayoutDashboard }] },
  {
    group: "Analysis",
    items: [
      { view: "cheque", label: "Reward Cheque", icon: ReceiptText },
      { view: "history", label: "Payout History", icon: History },
      { view: "methodology", label: "Methodology", icon: BookOpenText },
    ],
  },
  { group: "Other", items: [{ view: "about", label: "About Dividend Cheque", icon: Info }] },
];

function fmtDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function PayoutChart({ rows }: { rows: ValuedTransfer[] }) {
  const buckets = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      if (r.valueUsdAtReceipt === null) continue;
      const day = r.timestamp.slice(0, 10);
      map.set(day, (map.get(day) ?? 0) + r.valueUsdAtReceipt);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [rows]);
  if (buckets.length === 0) return null;
  const max = Math.max(...buckets.map((b) => b[1]), 0.0001);
  const W = 640, H = 168, pad = 8;
  const slot = (W - pad * 2) / buckets.length;
  const barW = Math.min(72, Math.max(4, slot - 6));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Confirmed reward value by day</CardTitle>
        <CardDescription>Historical USD at receipt, CoinGecko-priced. {buckets.length} day{buckets.length === 1 ? "" : "s"} with confirmed payouts.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="sr-only">Chart data: {buckets.map(([d, v]) => `${d}: ${formatUsd(v)}`).join("; ")}</p>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Bar chart of confirmed reward value by day">
          <line x1={pad} y1={H - 22} x2={W - pad} y2={H - 22} stroke="var(--color-border)" strokeWidth="1" />
          {buckets.map(([day, v], i) => {
            const h = Math.max(2, ((v / max) * (H - 52)));
            const cx = pad + i * slot + slot / 2;
            const x = cx - barW / 2;
            return (
              <g key={day}>
                <rect x={x} y={H - 22 - h} width={barW} height={h} rx="1.5" fill="var(--color-chart-1)">
                  <title>{`${day}: ${formatUsd(v)}`}</title>
                </rect>
                <text x={cx} y={H - 28 - h} fontSize="11" fontWeight="600" textAnchor="middle" fill="var(--color-foreground)">{formatUsd(v)}</text>
              </g>
            );
          })}
          <text x={pad} y={H - 6} fontSize="10" fill="var(--color-muted-foreground)">{buckets[0][0]}</text>
          <text x={W - pad} y={H - 6} fontSize="10" textAnchor="end" fill="var(--color-muted-foreground)">{buckets[buckets.length - 1][0]}</text>
        </svg>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [view, setView] = useState<View>("overview");
  const [walletInput, setWalletInput] = useState("");
  const [days, setDays] = useState(90);
  const [connected, setConnected] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorRetryable, setErrorRetryable] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<{ wallet: string; days: number } | null>(null);
  const [selectedTx, setSelectedTx] = useState<ValuedTransfer | null>(null);
  const [stream, setStream] = useState<RewardStream | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [result, setResult] = useState<ChequeResult | null>(null);
  const [classFilter, setClassFilter] = useState<ClassFilter>("all");
  const [tokenFilter, setTokenFilter] = useState("");
  const [sortByValue, setSortByValue] = useState(false);
  const [page, setPage] = useState(1);

  const analyze = useCallback(async (wallet: string, d: number) => {
    const w = wallet.trim();
    if (!isValidSolanaAddress(w)) {
      setError("That doesn't look like a Solana wallet address. Paste a public address (base58, 32–44 characters). We never ask for a seed phrase or private key.");
      setResult(null);
      return;
    }
    setError(null); setErrorCode(null); setErrorRetryable(false); setLastAttempt({ wallet: w, days: d });
    setResult(null); setLoading(true); setStepIdx(0); setPage(1);
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stepTimer = reduced ? null : setInterval(() => setStepIdx((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 2600);
    try {
      const res = await fetch(`/api/cheque?w=${encodeURIComponent(w)}&days=${d}`);
      const body = await res.json();
      if (!res.ok) throw Object.assign(new Error(body?.error || `Request failed (${res.status})`), { code: body?.code, retryable: body?.retryable });
      setWalletInput(w);
      setResult(body as ChequeResult);
    } catch (e) {
      const err = e as Error & { code?: string; retryable?: boolean };
      setError(err.message || "Something went wrong while reading this wallet. Try again.");
      setErrorCode(err.code ?? null);
      setErrorRetryable(Boolean(err.retryable));
    } finally {
      if (stepTimer) clearInterval(stepTimer);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const w = params.get("w") || params.get("wallet");
    const d = Number(params.get("days") || "90");
    if (w) {
      setWalletInput(w);
      const dd = Number.isFinite(d) ? Math.min(365, Math.max(7, d)) : 90;
      setDays(dd);
      void analyze(w, dd);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { setStream(null); setStreamError(null); setStreamLoading(false); }, [selectedTx?.txHash]);

  async function connectWallet(kind: "phantom" | "solflare") {
    setConnectError(null);
    const w = window as any;
    const provider = kind === "phantom" ? (w.phantom?.solana || w.solana) : w.solflare || w.solana;
    if (!provider?.connect) {
      setConnectError(kind === "phantom"
        ? "No Phantom wallet found in this browser. Install Phantom — or just paste a public wallet address; reading needs no wallet at all."
        : "No Solflare wallet found in this browser. Install Solflare — or just paste a public wallet address.");
      return;
    }
    try {
      const resp = await provider.connect();
      const pk = resp?.publicKey?.toString?.() || provider.publicKey?.toString?.();
      if (!pk) throw new Error("Wallet connected but returned no public key.");
      setConnected(pk);
      setWalletInput(pk);
      setView("overview");
      void analyze(pk, days);
    } catch (e) {
      setConnectError(e instanceof Error ? e.message : "Wallet connection was declined. You can still paste a public address — Dividend Cheque is read-only.");
    }
  }

  const shareUrl = useMemo(() => {
    const w = (result?.wallet || walletInput).trim();
    return typeof window !== "undefined" ? `${window.location.origin}/dashboard?w=${encodeURIComponent(w)}&days=${days}` : `/dashboard?w=${encodeURIComponent(w)}&days=${days}`;
  }, [result, walletInput, days]);

  const allRows: ValuedTransfer[] = useMemo(() => result ? [...result.confirmed, ...result.potential, ...result.unclassified] : [], [result]);
  const filteredRows = useMemo(() => {
    let rows = allRows.filter((r) => {
      if (classFilter !== "all" && r.classification !== classFilter) return false;
      if (tokenFilter && !r.symbol.toLowerCase().includes(tokenFilter.toLowerCase())) return false;
      return true;
    });
    rows = [...rows].sort((a, b) => sortByValue
      ? (b.valueUsdAtReceipt ?? -1) - (a.valueUsdAtReceipt ?? -1)
      : (a.timestamp < b.timestamp ? 1 : -1));
    return rows;
  }, [allRows, classFilter, tokenFilter, sortByValue]);
  const PAGE_SIZE = 10;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pageRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const pnl = result?.pnl ?? null;
  const pnlTotal = pnl ? pnl.totalRealizedUsd + pnl.totalUnrealizedUsd : null;
  const viewLabel = NAV.flatMap((g) => g.items).find((i) => i.view === view)?.label ?? "Dashboard";

  const walletPanel = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-serif text-xl"><Wallet className="size-5 text-chart-2" /> Analyze a wallet</CardTitle>
        <CardDescription>Read-only. We look up a public wallet&apos;s history — no seed phrase, no private key, nothing to sign.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void connectWallet("phantom")}>Connect Phantom</Button>
          <Button variant="outline" onClick={() => void connectWallet("solflare")}>Connect Solflare</Button>
          <Button variant="ghost" onClick={() => { setWalletInput(DEMO_WALLET); void analyze(DEMO_WALLET, days); }}>View live example</Button>
          {connected && <Badge variant="secondary" className="font-mono">Connected · {shortenAddress(connected)}</Badge>}
        </div>
        <form className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-start" onSubmit={(e) => { e.preventDefault(); void analyze(walletInput, days); }}>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="wallet-input" className="sr-only">Solana wallet address</Label>
            <Input id="wallet-input" value={walletInput} onChange={(e) => setWalletInput(e.target.value)}
              placeholder="Paste a Solana wallet address…" className="font-mono" autoComplete="off" spellCheck={false} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="days-select" className="sr-only">History window</Label>
            <select id="days-select" value={days} onChange={(e) => setDays(Number(e.target.value))}
              className="h-9 w-full sm:w-[150px] rounded-md border border-input bg-background px-2 text-sm" aria-label="History window">
              <option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
              <option value={180}>Last 6 months</option><option value={365}>Last 12 months</option>
            </select>
          </div>
          <Button type="submit" disabled={loading}>{loading ? "Reading…" : "Print my cheque"}</Button>
        </form>
        {connectError && <Alert variant="destructive" className="mt-4"><AlertTitle>Wallet connection</AlertTitle><AlertDescription>{connectError}</AlertDescription></Alert>}
        {error && (
          <Alert variant="destructive" className="mt-4">
            <AlertTitle>Couldn&apos;t read that wallet{errorCode ? ` (${errorCode.replace(/_/g, " ")})` : ""}</AlertTitle>
            <AlertDescription>
              {error}
              {errorRetryable && lastAttempt && (
                <span className="mt-2 block">
                  <Button size="sm" variant="outline" onClick={() => void analyze(lastAttempt.wallet, lastAttempt.days)}>
                    <RefreshCw className="size-3.5" /> Retry analysis
                  </Button>
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Live example uses a public demo wallet whose payouts are computed from real data — it is an example, not your wallet.</p>
        {loading && (
          <div className="mt-5 space-y-2" aria-live="polite">
            <ul className="space-y-1 text-sm">
              {LOADING_STEPS.map((s, i) => (
                <li key={s} className={cn(i === stepIdx && "font-medium text-foreground animate-pulse", i < stepIdx && "text-muted-foreground", i > stepIdx && "text-muted-foreground/60")}>{s}</li>
              ))}
            </ul>
            <div className="space-y-2 pt-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-24 w-full" /></div>
          </div>
        )}
      </CardContent>
    </Card>
  );

  const emptyState = !loading && !result && (
    <Card className="border-dashed">
      <CardHeader>
        <CardTitle className="font-serif text-2xl">Understand your wallet rewards.</CardTitle>
        <CardDescription>Connect a Solana wallet or paste a public address to generate your reward cheque. Confirmed payouts are valued at receipt; potential and unclassified transfers stay clearly separated.</CardDescription>
      </CardHeader>
    </Card>
  );

  const summaryCards = result && (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="Reward summary">
      {[
        { label: "Historical rewards received", value: formatUsd(result.totals.confirmedHistoricalUsd), note: "Confirmed payouts at receipt-time prices", tip: "Sum of confirmed distributor payouts only, each valued at its CoinGecko price nearest the receipt timestamp. This is the cheque headline — potential rewards are never included." },
        { label: "Current estimated value", value: formatUsd(result.totals.confirmedCurrentUsd), note: "Same confirmed payouts at today's price", tip: "The same confirmed payouts revalued at the current CoinGecko price. Shown for context — the historical figure is the accounting record." },
        { label: "Confirmed payouts", value: String(result.totals.confirmedCount), note: result.totals.unpricedConfirmedCount > 0 ? `${result.totals.unpricedConfirmedCount} unpriced (excluded)` : "All priced where a price exists", tip: "Transfers that are both a known reward asset and sent by a verified StonkFun distributor wallet. Unpriced receipts are counted here but excluded from USD totals." },
        { label: "Potential / unclassified", value: `${result.potential.length} / ${result.unclassified.length}`, note: "Kept separate — never in the headline", tip: "Potential = reward asset from an unverified sender. Unclassified = any other incoming transfer (sample shown). Neither is presented as confirmed income." },
      ].map((c) => (
        <div key={c.label} className="bg-card px-5 py-4">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {c.label}
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" aria-label={`About: ${c.label}`} className="rounded-full text-muted-foreground/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Info className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-[260px] text-xs leading-relaxed">{c.tip}</TooltipContent>
            </Tooltip>
          </p>
          <p className="mt-2 font-mono text-[26px] font-semibold leading-none tracking-tight">{c.value}</p>
          <p className="mt-2 text-xs text-muted-foreground">{c.note}</p>
        </div>
      ))}
    </div>
  );

  const pnlPanel = result && (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="font-serif text-xl">Trading performance</CardTitle>
          <Badge variant="outline">Wallet-wide PnL</Badge>
          <Badge variant="secondary">All-time data</Badge>
          {!result.offset.available && <Badge variant="outline" className="border-warning/50 text-warning">Offset unavailable</Badge>}
        </div>
        <CardDescription>CoinGecko wallet PnL for Solana. Wallet-wide trading performance — not the cost of receiving rewards, and not attributed to a single generating coin. Data by CoinGecko API.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {pnl && pnlTotal !== null ? (
          <>
            <div className="grid gap-x-10 sm:grid-cols-3">
              {[
                { l: "Realized PnL (all-time)", v: pnl.totalRealizedUsd },
                { l: "Unrealized PnL (all-time)", v: pnl.totalUnrealizedUsd },
                { l: "Total (realized + unrealized)", v: pnlTotal },
              ].map((x) => (
                <div key={x.l} className="flex items-baseline justify-between gap-3 border-b border-border py-3 sm:block sm:border-b-0 sm:py-0">
                  <p className="text-xs text-muted-foreground">{x.l}</p>
                  <p className={cn("font-mono text-[22px] font-semibold tracking-tight sm:mt-1.5", x.v < 0 ? "text-destructive" : "text-success")}>{formatUsd(x.v)}</p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Token</TableHead><TableHead className="text-right">Realized PnL</TableHead><TableHead className="text-right">Unrealized PnL</TableHead></TableRow></TableHeader>
                <TableBody>
                  {pnl.tokens.slice(0, 12).map((t) => (
                    <TableRow key={t.address}>
                      <TableCell>{t.symbol} {t.isRewardAsset && <Badge variant="secondary" className="ml-1">Reward asset</Badge>}</TableCell>
                      <TableCell className={cn("text-right font-mono", t.realizedPnlUsd != null && t.realizedPnlUsd < 0 && "text-destructive")}>{t.realizedPnlUsd !== null ? formatUsd(t.realizedPnlUsd) : "—"}</TableCell>
                      <TableCell className={cn("text-right font-mono", t.unrealizedPnlUsd != null && t.unrealizedPnlUsd < 0 && "text-destructive")}>{t.unrealizedPnlUsd !== null ? formatUsd(t.unrealizedPnlUsd) : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{pnl.methodology} Rows marked “Reward asset” are the PnL of selling reward tokens themselves (received at ~$0 buy cost).</p>
          </>
        ) : (
          <Alert><AlertTitle>PnL unavailable</AlertTitle><AlertDescription>{result.sources.pnlReason ?? "Wallet PnL unavailable for this wallet."}</AlertDescription></Alert>
        )}
        {result.offset.available && result.offset.percent !== null ? (
          <div className="rounded-md border border-primary/40 bg-accent/40 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reward offset</p>
            <p className="mt-1 font-serif text-3xl font-bold">Rewards offset {result.offset.percent.toFixed(1)}% of the loss</p>
            <p className="mt-1 text-sm text-muted-foreground">{result.offset.basis}</p>
          </div>
        ) : (
          <Alert><AlertTitle>Reward offset not calculated</AlertTitle><AlertDescription>{result.offset.reason}</AlertDescription></Alert>
        )}
      </CardContent>
    </Card>
  );

  const historyPanel = result && (
    <Card>
      <CardHeader>
        <CardTitle className="font-serif text-xl">Payout history</CardTitle>
        <CardDescription>All retrieved incoming transfers, classified. Confirmed, potential, and unclassified records stay distinct.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={classFilter} onValueChange={(v) => { setClassFilter(v as ClassFilter); setPage(1); }}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="confirmed_reward">Confirmed</TabsTrigger>
              <TabsTrigger value="potential_reward">Potential</TabsTrigger>
              <TabsTrigger value="unclassified_incoming">Unclassified</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex gap-2">
            <Input value={tokenFilter} onChange={(e) => { setTokenFilter(e.target.value); setPage(1); }} placeholder="Filter by token symbol…" className="w-[200px]" aria-label="Filter by token symbol" />
            <Button variant="outline" size="sm" onClick={() => setSortByValue((s) => !s)} title="Toggle sort: date / historical value">
              <ArrowUpDown className="size-4" /> {sortByValue ? "Value" : "Date"}
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="text-[13px]">
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead><TableHead>Asset</TableHead><TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Historical value</TableHead><TableHead className="text-right">Current est.</TableHead>
                <TableHead>Sender</TableHead><TableHead>Classification</TableHead><TableHead className="text-right">Transaction</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{fmtDate(t.timestamp)}</TableCell>
                  <TableCell className="font-medium">{t.symbol}</TableCell>
                  <TableCell className="text-right font-mono">{formatAmount(t.amount)}</TableCell>
                  <TableCell className="text-right font-mono">{t.valueUsdAtReceipt !== null ? formatUsd(t.valueUsdAtReceipt) : "—"}</TableCell>
                  <TableCell className="text-right font-mono">{t.valueUsdCurrent !== null ? formatUsd(t.valueUsdCurrent) : "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{t.distributorLabel ?? (t.fromAddress ? <span className="font-mono text-xs">{shortenAddress(t.fromAddress)}</span> : "Unknown")}</TableCell>
                  <TableCell>
                    {t.classification === "confirmed_reward" && <Badge className="bg-success/15 text-success border-success/30 hover:bg-success/15">Confirmed</Badge>}
                    {t.classification === "potential_reward" && <Badge variant="outline">Potential</Badge>}
                    {t.classification === "unclassified_incoming" && <Badge variant="secondary">Unclassified</Badge>}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <button type="button" onClick={() => setSelectedTx(t)} aria-label={`View details for ${t.symbol} transfer on ${fmtDate(t.timestamp)}`}
                      className="mr-2 rounded-md border border-input px-2 py-1 text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Details
                    </button>
                    <a href={`https://solscan.io/tx/${t.txHash}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                      Solscan <ExternalLink className="size-3.5" />
                    </a>
                  </TableCell>
                </TableRow>
              ))}
              {pageRows.length === 0 && (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No transfers match this filter.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{filteredRows.length} transfer(s) · page {page} of {pageCount}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft className="size-4" /> Prev</Button>
            <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next <ChevronRight className="size-4" /></Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const methodologyPanel = (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="font-serif text-xl">How your cheque is calculated</CardTitle>
          <CardDescription>{result ? result.sources.transfersNote : "Static methodology — analyze a wallet to see a cheque-specific calculation summary."}</CardDescription></CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p><strong className="text-foreground">Confirmed reward</strong> = mint is a known reward asset (xStocks such as NVDAx/SPYx/TSLAx) <em>and</em> sender is the verified StonkFun reward/payout wallet. <strong className="text-foreground">Potential reward</strong> = reward asset from any other sender. Everything else is <strong className="text-foreground">unclassified</strong>. Categories are never merged.</p>
          <p><strong className="text-foreground">Historical pricing:</strong> {result ? result.sources.pricing : "Nearest CoinGecko market-chart point to each receipt timestamp, with CoinGecko daily history as fallback."}</p>
          <p><strong className="text-foreground">PnL scope:</strong> {result?.pnl ? result.pnl.methodology : "CoinGecko wallet PnL (all-time, Solana) — wallet-wide trading performance, not the cost of receiving rewards."}</p>
          <p><strong className="text-foreground">Offset eligibility:</strong> calculated only when confirmed rewards exist, total PnL is negative, the trade-history scan is exhaustive, and the reward window reaches the wallet&apos;s earliest observed trade. Otherwise the exact reason is printed.</p>
          <p><strong className="text-foreground">Coverage:</strong> transfers are cursor-paginated in ≤30-day windows (3-page cap per window, reported when hit); pricing capped at 250 receipts per cheque. Payout transactions do not name the generating memecoin, so per-coin PnL is not attributed without evidence.</p>
        </CardContent>
      </Card>
      {result && (
        <Card><CardHeader><CardTitle className="text-base">Known limitations for this cheque</CardTitle></CardHeader>
          <CardContent><ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">{result.limitations.map((l) => <li key={l.slice(0, 48)}>{l}</li>)}</ul></CardContent></Card>
      )}
      <Card><CardContent className="flex gap-3 pt-5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" />
        <p className="text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">Privacy &amp; security.</strong> Wallet connection is read-only: no seed phrase, private key, signature request, or transaction approval. API keys live only on the server. Price &amp; PnL data provided by <a className="underline underline-offset-2" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.</p>
      </CardContent></Card>
    </div>
  );

  return (
    <SidebarProvider>
      <a href="#dashboard-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground">
        Skip to dashboard content
      </a>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <Link href="/" className="px-2 py-1"><Wordmark /></Link>
        </SidebarHeader>
        <SidebarContent>
          {NAV.map((g) => (
            <SidebarGroup key={g.group}>
              <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.items.map((item) => (
                    <SidebarMenuItem key={item.view}>
                      <SidebarMenuButton isActive={view === item.view} onClick={() => setView(item.view)} tooltip={item.label}>
                        <item.icon /> <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <div className="rounded-md border border-sidebar-border px-3 py-2.5 text-xs text-muted-foreground">
            {connected
              ? <span className="font-mono text-foreground">{shortenAddress(connected)}</span>
              : result
                ? <span className="font-mono text-foreground">{shortenAddress(result.wallet)}</span>
                : "No wallet connected"}
            <div className="mt-1">{connected ? "Wallet connected (read-only)" : "Paste an address to analyze"}</div>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden sm:block"><BreadcrumbLink href="/">Dividend Cheque</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem><BreadcrumbPage>{viewLabel}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex items-center gap-2">
            <Badge variant="outline" className="hidden lg:inline-flex">Solana Mainnet</Badge>
            <Badge variant="secondary" className="hidden xl:inline-flex">{connected ? shortenAddress(connected) : "Not connected"}</Badge>
            <ThemeToggle />
            {!connected && <Button size="sm" onClick={() => void connectWallet("phantom")} aria-label="Connect wallet"><Wallet className="size-4" /> <span className="hidden min-[430px]:inline">Connect wallet</span></Button>}
          </div>
        </header>

        <main id="dashboard-main" className="flex-1 min-w-0 space-y-6 p-4 sm:p-6">
          {view === "overview" && (
            <>
              {walletPanel}
              {emptyState}
              {loading && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}
              {result && !loading && (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-mono font-medium text-foreground">{shortenAddress(result.wallet)}</span>
                    <Badge variant="outline">Solana Mainnet</Badge>
                    <span>Last analyzed {fmtDate(result.generatedAt)}</span>
                    <Button variant="ghost" size="sm" onClick={() => void analyze(result.wallet, days)}><RefreshCw className="size-3.5" /> Re-analyze</Button>
                  </div>
                  <div className="grid gap-x-6 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2 xl:grid-cols-4" aria-label="Analysis coverage">
                    <p><span className="font-mono uppercase tracking-wide">Network</span><br /><span className="text-foreground">Solana mainnet · incoming SPL transfers</span></p>
                    <p><span className="font-mono uppercase tracking-wide">Window queried</span><br /><span className="text-foreground">{result.window.from ? fmtDate(result.window.from) : "—"} → {fmtDate(result.window.to)}</span></p>
                    <p><span className="font-mono uppercase tracking-wide">Transfer source</span><br /><span className="text-foreground">{result.sources.transfers === "coingecko-analyst" ? "CoinGecko Analyst wallet transfers" : "Solana RPC fallback (labelled)"}</span></p>
                    <p><span className="font-mono uppercase tracking-wide">Unpriced receipts</span><br /><span className="text-foreground">{result.totals.unpricedConfirmedCount} confirmed excluded from USD totals</span></p>
                    <p className="sm:col-span-2 xl:col-span-4">Native SOL transfers are excluded by the CoinGecko transfers endpoint; token (SPL/Token-2022) transfers only. This window is not lifetime wallet history — widen the history window for older records, subject to pagination caps noted in Methodology.</p>
                  </div>
                  {summaryCards}
                  <div className="flex flex-wrap items-center gap-3">
                    <RewardStatementButton result={result} />
                    <p className="text-xs text-muted-foreground">Portable, auditable statement (PDF via print · CSV · JSON) from the records above. Data by CoinGecko API.</p>
                  </div>
                  <PayoutChart rows={result.confirmed} />
                  <section aria-label="Reward cheque">
                    <h2 className="mb-3 font-serif text-2xl font-bold">Your reward cheque</h2>
                    <RewardCheque result={result} shareUrl={shareUrl} />
                  </section>
                  {pnlPanel}
                </>
              )}
            </>
          )}

          {view === "cheque" && (result ? (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-bold">Reward cheque</h1>
                <p className="mt-1 text-sm text-muted-foreground">{shortenAddress(result.wallet)} · {result.totals.confirmedCount} confirmed payout(s) · valued at receipt</p>
              </div>
              <RewardCheque result={result} shareUrl={shareUrl} />
              <Card><CardHeader><CardTitle className="text-base">Calculation sources</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p><strong className="text-foreground">Transfers:</strong> {result.sources.transfersNote}</p>
                  <p><strong className="text-foreground">Pricing:</strong> {result.sources.pricing}</p>
                  <p><strong className="text-foreground">PnL:</strong> {result.pnl ? result.pnl.methodology : (result.sources.pnlReason ?? "unavailable")}</p>
                </CardContent></Card>
            </div>
          ) : (<>{walletPanel}{emptyState}</>))}

          {view === "history" && (result ? historyPanel : (<>{walletPanel}{emptyState}</>))}
          {view === "methodology" && methodologyPanel}
          {view === "about" && (
            <Card>
              <CardHeader><CardTitle className="font-serif text-2xl">About Dividend Cheque</CardTitle>
                <CardDescription>Your memecoin says it pays you in Nvidia. Paste a wallet and see that cheque — minus what it cost you.</CardDescription></CardHeader>
              <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
                <p>Dividend Cheque is a Solana wallet companion for holders of reward-bearing tokens — particularly StonkFun coins paired with tokenized stocks. It answers three questions: how much arrived as rewards, what those payouts were worth when they landed, and how trading compared.</p>
                <p>It is not a portfolio tracker, trading terminal, or financial advice tool. Every number traces to CoinGecko wallet/price data or public Solana records, and inaccessible metrics are labelled unavailable rather than invented.</p>
                <Separator />
                <p className="flex items-start gap-2"><Landmark className="mt-0.5 size-4 shrink-0 text-chart-2" /> Price &amp; PnL data provided by <a className="underline underline-offset-2" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. Reward-mechanism wallet tracing references Bitquery Research (Sep 2026).</p>
                <p className="flex items-start gap-2"><Scale className="mt-0.5 size-4 shrink-0 text-chart-2" /> Informational receipt only — not financial advice, not an audited profit statement. Read-only: no keys, seeds, or signatures are ever requested.</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button asChild variant="outline"><a href="https://github.com/samixrd/dividend-cheque" target="_blank" rel="noreferrer">GitHub repository</a></Button>
                  <Button asChild variant="ghost" onClick={() => setView("methodology")}><a href="#methodology" onClick={(e) => { e.preventDefault(); setView("methodology"); }}>Read the methodology</a></Button>
                </div>
              </CardContent>
              <CardFooter className="text-xs text-muted-foreground">Built for Long Tail — CoinGecko API × Solana Hackathon 2026 (Consumer Apps).</CardFooter>
            </Card>
          )}
        </main>

        <Sheet open={selectedTx !== null} onOpenChange={(open) => { if (!open) setSelectedTx(null); }}>
          <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
            {selectedTx && (
              <>
                <SheetHeader>
                  <SheetTitle className="font-serif text-2xl">
                    {formatAmount(selectedTx.amount)} {selectedTx.symbol}
                  </SheetTitle>
                  <SheetDescription>
                    {selectedTx.classification === "confirmed_reward" ? "Confirmed reward" : selectedTx.classification === "potential_reward" ? "Potential reward" : "Unclassified incoming transfer"}
                    {" · "}{fmtDate(selectedTx.timestamp)}
                  </SheetDescription>
                </SheetHeader>
                <div className="space-y-5 px-4 pb-6 text-sm">
                  <dl className="space-y-3">
                    {[
                      ["Token name", selectedTx.name],
                      ["Token symbol", selectedTx.symbol],
                      ["Mint address", selectedTx.mint],
                      ["Amount received", `${formatAmount(selectedTx.amount)} ${selectedTx.symbol}`],
                      ["Sender", selectedTx.fromAddress ?? "Could not be resolved from this data source"],
                      ["Recipient", selectedTx.toAddress],
                      ["Receipt timestamp", selectedTx.timestamp],
                      ["Transaction signature", selectedTx.txHash],
                      ["Historical value", selectedTx.valueUsdAtReceipt !== null ? formatUsd(selectedTx.valueUsdAtReceipt) : "No historical price available"],
                      ["Historical price", selectedTx.priceUsdAtReceipt !== null ? `${formatUsd(selectedTx.priceUsdAtReceipt)} per token` : "Unavailable"],
                      ["Price source", selectedTx.priceSource === "coingecko-range-nearest" ? "CoinGecko market_chart/range — nearest point to receipt time" : selectedTx.priceSource === "coingecko-history-date" ? "CoinGecko daily history price for the receipt date" : "No price source available"],
                      ["Price observation", selectedTx.priceObservedAt ?? "—"],
                      ["Current estimated value", selectedTx.valueUsdCurrent !== null ? formatUsd(selectedTx.valueUsdCurrent) : "—"],
                    ].map(([k, v]) => (
                      <div key={k} className="border-b border-border pb-2.5">
                        <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{k}</dt>
                        <dd className="mt-1 break-all font-mono text-[13px]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <div>
                    <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Why this classification?</h3>
                    <p className="mt-1.5 leading-relaxed text-muted-foreground">{classificationReason(selectedTx, result?.wallet ?? selectedTx.toAddress)}</p>
                    {selectedTx.fromAddress && DISTRIBUTOR_EVIDENCE[selectedTx.fromAddress] && (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        <strong className="text-foreground">Distributor evidence:</strong> {DISTRIBUTOR_EVIDENCE[selectedTx.fromAddress].evidence} (last verified {DISTRIBUTOR_EVIDENCE[selectedTx.fromAddress].lastVerified})
                      </p>
                    )}
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      Transfer facts above come from {result?.sources.transfers === "coingecko-analyst" ? "CoinGecko Analyst wallet transfers" : "Solana RPC fallback"}; the classification is our deterministic rule applied to those facts — inferred, not part of the transfer itself. Historical prices are CoinGecko observations nearest the receipt time (or the daily price), so values are close approximations, not tick-exact fills.
                    </p>
                  </div>
                  <div className="border-t border-border pt-4">
                    <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Reward lineage
                      {selectedTx.lineage?.status === "verified"
                        ? <Badge className="bg-success/15 text-success border-success/30 hover:bg-success/15">Verified source</Badge>
                        : <Badge variant="outline">Unknown source</Badge>}
                    </h3>
                    {selectedTx.lineage?.status === "verified" && selectedTx.lineage.generatingMint ? (
                      <div className="mt-2 space-y-2.5 text-sm">
                        <p>
                          <span className="text-muted-foreground">Generating token: </span>
                          <strong>{selectedTx.lineage.generatingName ?? selectedTx.lineage.generatingSymbol}</strong>
                          {selectedTx.lineage.generatingSymbol && <span className="text-muted-foreground"> ({selectedTx.lineage.generatingSymbol})</span>}
                        </p>
                        {selectedTx.lineage.generatingName && /nvidia/i.test(selectedTx.lineage.generatingName) && (
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Token name reproduced as recorded on-chain. This memecoin is not issued by, affiliated with, or endorsed by NVIDIA Corporation.
                          </p>
                        )}
                        <p className="break-all font-mono text-xs text-muted-foreground">{selectedTx.lineage.generatingMint}</p>
                        {selectedTx.lineage.mechanism && <p className="leading-relaxed text-muted-foreground">{selectedTx.lineage.mechanism}</p>}
                        <p className="leading-relaxed text-muted-foreground">{selectedTx.lineage.reason}</p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {selectedTx.lineage.tokenUrl && (
                            <Button asChild variant="outline" size="sm">
                              <a href={selectedTx.lineage.tokenUrl} target="_blank" rel="noreferrer">Token page <ExternalLink className="size-3.5" /></a>
                            </Button>
                          )}
                          {selectedTx.lineage.evidenceUrl && (
                            <Button asChild variant="ghost" size="sm">
                              <a href={selectedTx.lineage.evidenceUrl} target="_blank" rel="noreferrer">Official ledger evidence <ExternalLink className="size-3.5" /></a>
                            </Button>
                          )}
                          <Button asChild variant="ghost" size="sm">
                            <a href={`https://solscan.io/token/${selectedTx.lineage.generatingMint}`} target="_blank" rel="noreferrer">Mint on Solscan <ExternalLink className="size-3.5" /></a>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 leading-relaxed text-muted-foreground">
                        {selectedTx.lineage?.reason ?? "No lineage evaluation available for this transfer."}{" "}
                        Distributor identity ({selectedTx.distributorLabel ?? "unverified sender"}) is established above; the generating coin is not — payout transactions do not name it, and no official ledger row matched.
                      </p>
                    )}
                  </div>
                  {selectedTx.lineage?.status === "verified" && selectedTx.lineage.generatingMint && (
                    <div className="border-t border-border pt-4">
                      <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Reward Stream</h3>
                      {!stream && !streamError && (
                        <div className="mt-2">
                          <p className="text-sm text-muted-foreground">Protocol-wide distribution snapshot for {selectedTx.lineage.generatingSymbol} — not your balance or entitlement.</p>
                          <Button variant="outline" size="sm" className="mt-2.5" disabled={streamLoading}
                            onClick={async () => {
                              setStreamLoading(true); setStreamError(null);
                              try {
                                const resp = await fetch(`/api/reward-stream?mint=${encodeURIComponent(selectedTx.lineage!.generatingMint!)}`);
                                const body = await resp.json();
                                if (!resp.ok) throw new Error(body?.error || `Request failed (${resp.status})`);
                                setStream(body as RewardStream);
                              } catch (e) {
                                setStreamError(e instanceof Error ? e.message : "Reward Stream lookup failed.");
                              } finally { setStreamLoading(false); }
                            }}>
                            {streamLoading ? "Loading snapshot…" : "View distribution stream"}
                          </Button>
                        </div>
                      )}
                      {streamLoading && <Skeleton className="mt-3 h-28 w-full" />}
                      {streamError && (
                        <Alert variant="destructive" className="mt-2">
                          <AlertTitle>Stream unavailable</AlertTitle>
                          <AlertDescription>{streamError}</AlertDescription>
                        </Alert>
                      )}
                      {stream && (() => {
                        const section = selectedTx.mint === stream.mint ? (stream.base ?? stream.quote) : stream.quote;
                        if (!section) return <p className="mt-2 text-sm text-muted-foreground">No distribution section available for this asset.</p>;
                        const fmtAmt = (a: { tokens: number | null } | null) => a === null ? "Unavailable" : a.tokens === null ? "Unavailable" : `${a.tokens.toLocaleString("en-US", { maximumFractionDigits: 8 })} ${section.assetSymbol}`;
                        const rows: Array<[string, string]> = [
                          ["Total distributed (protocol-wide)", section.distributedTokens !== null ? `${section.distributedTokens.toLocaleString("en-US", { maximumFractionDigits: 8 })} ${section.assetSymbol}` : "Unavailable"],
                          ["Payout transactions", section.payoutCount !== null ? section.payoutCount.toLocaleString("en-US") : "Unavailable"],
                          ["Wallets paid", section.walletsPaid !== null ? section.walletsPaid.toLocaleString("en-US") : "Unavailable"],
                          ["Latest payout", section.lastPayoutAt ? fmtDate(section.lastPayoutAt) : "Unavailable"],
                          ["Undistributed (in pot, not yet allocated)", fmtAmt(section.pending?.undistributed ?? null)],
                          ["Queued (allocated, funding not landed)", fmtAmt(section.pending?.queued ?? null)],
                          ["In-flight (in distribution wallet)", fmtAmt(section.pending?.inFlight ?? null)],
                          ["Stranded (undeliverable, awaiting admin)", fmtAmt(section.pending?.stranded ?? null)],
                        ];
                        if (section.owedTokens !== null) {
                          rows.push(["Total owed to holders*", `${section.owedTokens.toLocaleString("en-US", { maximumFractionDigits: 8 })} ${section.assetSymbol}`]);
                        }
                        return (
                          <div className="mt-2 space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">Protocol-wide snapshot</Badge>
                              <span className="text-xs text-muted-foreground">
                                {stream.generatedAt ? `Source snapshot ${fmtDate(stream.generatedAt)}` : "Snapshot"} · fetched {fmtDate(stream.fetchedAt)}{stream.cached ? " · cached ≤60s" : ""}
                              </span>
                            </div>
                            <dl className="space-y-2">
                              {rows.map(([k, v]) => (
                                <div key={k} className="flex items-baseline justify-between gap-3 border-b border-border/70 pb-1.5">
                                  <dt className="text-xs text-muted-foreground">{k}</dt>
                                  <dd className="text-right font-mono text-[13px] font-medium">{v}</dd>
                                </div>
                              ))}
                            </dl>
                            {section.owedTokens !== null && <p className="text-[11px] text-muted-foreground">*Undistributed + queued + in-flight, as defined in StonkFun&apos;s official API documentation. Stranded amounts are excluded — they are not guaranteed payments.</p>}
                            {stream.recent.length > 0 && (
                              <div>
                                <p className="text-xs font-medium text-muted-foreground">Latest distributions (protocol-wide)</p>
                                <ul className="mt-1.5 space-y-1.5">
                                  {stream.recent.slice(0, 5).map((r) => (
                                    <li key={r.signature} className="flex items-baseline justify-between gap-2 text-xs">
                                      <span className="font-mono text-muted-foreground">{r.createdAt ? fmtDate(r.createdAt) : "—"}</span>
                                      <span className="font-mono">{r.amountTokens !== null ? `${r.amountTokens.toLocaleString("en-US", { maximumFractionDigits: 8 })}` : "—"} {section.assetSymbol}</span>
                                      <a href={`https://solscan.io/tx/${r.signature}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">tx <ExternalLink className="size-3" /></a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                              Snapshot only — not monitoring. Amounts are protocol-wide distribution figures from the official StonkFun API; they are not your balance or entitlement. USD valuations elsewhere are Data by CoinGecko API.
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button asChild variant="ghost" size="sm"><a href={stream.evidence.rewards} target="_blank" rel="noreferrer">Official totals <ExternalLink className="size-3.5" /></a></Button>
                              <Button asChild variant="ghost" size="sm"><a href={stream.evidence.pending} target="_blank" rel="noreferrer">Official pending <ExternalLink className="size-3.5" /></a></Button>
                              <Button asChild variant="ghost" size="sm"><a href={stream.evidence.payouts} target="_blank" rel="noreferrer">Official payouts <ExternalLink className="size-3.5" /></a></Button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  <Button asChild className="w-full">
                    <a href={`https://solscan.io/tx/${selectedTx.txHash}`} target="_blank" rel="noreferrer">
                      View on Solscan <ExternalLink className="size-4" />
                    </a>
                  </Button>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      </SidebarInset>
    </SidebarProvider>
  );
}
