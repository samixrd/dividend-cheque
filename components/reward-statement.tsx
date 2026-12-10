"use client";

import { useMemo, useState } from "react";
import { FileText, FileDown, FileJson, Printer, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChequeResult } from "@/lib/types";
import { buildStatementModel, statementToCsv, statementToJson, type StatementModel } from "@/lib/statement";
import { classificationReason } from "@/lib/classify";
import type { RewardStream } from "@/lib/rewardStream";
import { formatUsd } from "@/lib/money";
import { shortenAddress } from "@/lib/validate";

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function StatementDocument({ model }: { model: StatementModel }) {
  return (
    <div id="statement-doc" className="bg-[#fffef9] p-6 text-[#182333] sm:p-8" style={{ fontFamily: "Georgia, serif" }}>
      <div className="flex items-baseline justify-between gap-4 border-b-2 border-[#182333] pb-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em]">DIVIDEND CHEQUE</p>
          <h2 className="mt-1 text-3xl">Reward Activity Statement</h2>
        </div>
        <p className="text-right font-mono text-[11px] text-[#5f5f58]">
          Generated {fmtDate(model.generatedAt)}<br />{model.generatedAt.slice(0, 19).replace("T", " ")} UTC
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-2 font-mono text-xs sm:grid-cols-2">
        <div className="flex justify-between border-b border-[#ece7db] pb-1.5"><dt className="text-[#5f5f58]">WALLET</dt><dd className="break-all text-right">{model.wallet}</dd></div>
        <div className="flex justify-between border-b border-[#ece7db] pb-1.5"><dt className="text-[#5f5f58]">SELECTED PERIOD</dt><dd>Last {model.selectedWindowDays} days</dd></div>
        <div className="flex justify-between border-b border-[#ece7db] pb-1.5"><dt className="text-[#5f5f58]">COVERAGE WINDOW</dt><dd className="text-right">{model.coverage.from ? fmtDate(model.coverage.from) : "—"} → {fmtDate(model.coverage.to)}</dd></div>
        <div className="flex justify-between border-b border-[#ece7db] pb-1.5"><dt className="text-[#5f5f58]">TRANSFER SOURCE</dt><dd className="text-right">{model.coverage.source}</dd></div>
      </dl>

      <h3 className="mt-7 text-sm font-semibold tracking-[0.14em]">SUMMARY</h3>
      <dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 font-mono text-xs sm:grid-cols-3">
        {[
          ["Observed records", String(model.summary.totalObserved)],
          ["Confirmed rewards", String(model.summary.confirmedCount)],
          ["Potential rewards", String(model.summary.potentialCount)],
          ["Unclassified incoming", String(model.summary.unclassifiedCount)],
          ["Verified lineage", String(model.summary.verifiedLineageCount)],
          ["Unknown lineage", String(model.summary.unknownLineageCount)],
          ["Confirmed hist. USD", model.summary.confirmedHistoricalUsd !== null ? formatUsd(model.summary.confirmedHistoricalUsd) : "Unavailable"],
          ["Potential hist. USD (separate)", model.summary.potentialHistoricalUsd !== null ? formatUsd(model.summary.potentialHistoricalUsd) : "Unavailable"],
          ["Unpriced confirmed", String(model.summary.unpricedConfirmedCount)],
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between border-b border-[#ece7db] pb-1.5">
            <dt className="text-[#5f5f58]">{k}</dt><dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs leading-relaxed text-[#5f5f58]">
        Historical USD totals sum only records with an actual historical price, per classification. Unpriced records are counted above and never treated as $0. Token amounts are not summed across denominations.
      </p>

      {model.summary.byAsset.length > 0 && (
        <>
          <h3 className="mt-7 text-sm font-semibold tracking-[0.14em]">BY ASSET (TOKEN DENOMINATIONS KEPT SEPARATE)</h3>
          <table className="mt-3 w-full border-collapse text-xs">
            <thead><tr className="border-b border-[#182333] text-left font-mono text-[10px] tracking-[0.1em] text-[#5f5f58]">
              <th className="py-1.5 pr-3 font-medium">ASSET</th><th className="py-1.5 pr-3 font-medium">CLASS</th>
              <th className="py-1.5 pr-3 text-right font-medium">COUNT</th><th className="py-1.5 pr-3 text-right font-medium">HIST. USD</th><th className="py-1.5 text-right font-medium">UNPRICED</th>
            </tr></thead>
            <tbody>
              {model.summary.byAsset.map((a) => (
                <tr key={`${a.classification}-${a.mint}`} className="border-b border-[#ece7db]">
                  <td className="py-1.5 pr-3 font-mono font-semibold">{a.symbol}</td>
                  <td className="py-1.5 pr-3 capitalize">{a.classification.replace(/_/g, " ")}</td>
                  <td className="py-1.5 pr-3 text-right font-mono">{a.count}</td>
                  <td className="py-1.5 pr-3 text-right font-mono">{a.historicalUsd !== null ? formatUsd(a.historicalUsd) : "—"}</td>
                  <td className="py-1.5 text-right font-mono">{a.unpricedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h3 className="mt-7 text-sm font-semibold tracking-[0.14em]">ITEMIZED RECORDS</h3>
      <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead><tr className="border-b border-[#182333] text-left font-mono text-[9px] tracking-[0.08em] text-[#5f5f58]">
          <th className="py-1.5 pr-2 font-medium">DATE (UTC)</th><th className="py-1.5 pr-2 font-medium">ASSET</th>
          <th className="py-1.5 pr-2 font-medium">CLASS</th><th className="py-1.5 pr-2 text-right font-medium">HIST. USD</th>
          <th className="py-1.5 pr-2 font-medium">LINEAGE</th><th className="py-1.5 font-medium">TX</th>
        </tr></thead>
        <tbody>
          {model.records.map((r, i) => (
            <tr key={`${r.txHash}-${i}`} className="border-b border-[#ece7db] align-top">
              <td className="whitespace-nowrap py-1.5 pr-2 font-mono">{r.timestamp.slice(0, 16).replace("T", " ")}</td>
              <td className="py-1.5 pr-2"><span className="font-mono font-semibold">{r.assetSymbol}</span> <span className="font-mono">{r.amount}</span></td>
              <td className="py-1.5 pr-2 capitalize">{r.classification.replace(/_/g, " ")}</td>
              <td className="py-1.5 pr-2 text-right font-mono">{r.historicalValueUsd !== null ? formatUsd(r.historicalValueUsd) : "no price"}</td>
              <td className="py-1.5 pr-2">{r.lineageStatus === "verified" ? `Verified${r.generatingSymbol ? ` · ${r.generatingSymbol}` : ""}` : "Unknown"}</td>
              <td className="py-1.5"><a href={r.solscanUrl} target="_blank" rel="noreferrer" className="font-mono underline decoration-[#a78b58] underline-offset-2">{r.txHash.slice(0, 8)}…</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <h3 className="mt-7 text-sm font-semibold tracking-[0.14em]">SOURCE ATTRIBUTION (VERIFIED LINEAGE)</h3>
      {model.records.filter((r) => r.lineageStatus === "verified").length === 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-[#5f5f58]">No payout in this statement has a verified generating token. Unknown lineage is shown per record above with its reason in the CSV/JSON exports.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-xs leading-relaxed">
          {model.records.filter((r) => r.lineageStatus === "verified").map((r, i) => (
            <li key={`${r.txHash}-${i}`} className="border-b border-[#ece7db] pb-2">
              <span className="font-mono">{r.txHash.slice(0, 12)}…</span> — generated by{" "}
              <strong>{r.generatingName ?? r.generatingSymbol}</strong>{" "}
              <span className="font-mono">({r.generatingSymbol})</span>{" "}
              {r.evidenceUrl && <a href={r.evidenceUrl} target="_blank" rel="noreferrer" className="underline decoration-[#a78b58] underline-offset-2">official ledger evidence</a>}
              {" "}· <a href={r.solscanUrl} target="_blank" rel="noreferrer" className="underline decoration-[#a78b58] underline-offset-2">transaction</a>
            </li>
          ))}
        </ul>
      )}

      {model.streamAppendix.length > 0 && (
        <>
          <h3 className="mt-7 text-sm font-semibold tracking-[0.14em]">APPENDIX — REWARD STREAM (PROTOCOL-WIDE, NOT YOUR BALANCE)</h3>
          <table className="mt-3 w-full border-collapse text-xs">
            <tbody>
              {model.streamAppendix.map((s) => (
                <tr key={s.mint} className="border-b border-[#ece7db]">
                  <td className="py-1.5 pr-3 font-mono font-semibold">{s.symbol ?? s.mint.slice(0, 8)}</td>
                  <td className="py-1.5 pr-3 font-mono">{s.distributedTokens !== null ? `${s.distributedTokens.toLocaleString("en-US", { maximumFractionDigits: 8 })} distributed` : "Unavailable"}</td>
                  <td className="py-1.5 pr-3 font-mono">{s.payoutCount !== null ? `${s.payoutCount.toLocaleString("en-US")} payouts` : "—"}</td>
                  <td className="py-1.5 text-right font-mono text-[#5f5f58]">{s.generatedAt ? `snapshot ${fmtDate(s.generatedAt)}` : "unavailable"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs leading-relaxed text-[#5f5f58]">Protocol-wide distribution figures from the official StonkFun API at the snapshot time shown. These are not this wallet&apos;s entitlements and are excluded from all wallet totals above.</p>
        </>
      )}

      <h3 className="mt-7 text-sm font-semibold tracking-[0.14em]">METHODOLOGY &amp; LIMITATIONS</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#3d3a33]">
        {model.methodology.map((m) => <li key={m.slice(0, 40)}>{m}</li>)}
        {model.limitations.map((l) => <li key={l.slice(0, 40)}>{l}</li>)}
      </ul>

      <div className="mt-8 border-t border-[#182333] pt-3 text-[11px] leading-relaxed text-[#5f5f58]">
        <p>{model.attribution.coingecko}</p>
        <p className="mt-1">{model.attribution.lineage}</p>
        <p className="mt-2">Dividend Cheque · Reward Activity Statement · {shortenAddress(model.wallet)} · Informational accounting aid — not tax advice or a certified financial statement.</p>
      </div>
    </div>
  );
}

export function RewardStatementButton({ result }: { result: ChequeResult }) {
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState<StatementModel | null>(null);
  const [loading, setLoading] = useState(false);

  const verifiedMints = useMemo(() => {
    const s = new Map<string, string | null>();
    for (const t of result.confirmed) {
      if (t.lineage?.status === "verified" && t.lineage.generatingMint) {
        s.set(t.lineage.generatingMint, t.lineage.generatingSymbol ?? null);
      }
    }
    return [...s.entries()].slice(0, 5);
  }, [result]);

  async function build() {
    setLoading(true);
    try {
      const streams = await Promise.all(verifiedMints.map(async ([mint, symbol]) => {
        try {
          const resp = await fetch(`/api/reward-stream?mint=${encodeURIComponent(mint)}`);
          if (!resp.ok) throw new Error("unavailable");
          const stream = (await resp.json()) as RewardStream;
          return { mint, symbol, stream };
        } catch {
          return { mint, symbol, stream: null };
        }
      }));
      setModel(buildStatementModel(result, {
        streams,
        classifyReason: (t) => classificationReason(t, result.wallet),
      }));
    } finally {
      setLoading(false);
    }
  }

  const stamp = result.generatedAt.slice(0, 10);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o && !model) void build(); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><FileText className="size-4" /> Generate Reward Statement</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-0">
        <DialogHeader className="px-6 pt-6 print:hidden">
          <DialogTitle className="font-serif text-2xl">Reward Activity Statement</DialogTitle>
          <DialogDescription>
            Generated from the records already loaded for {shortenAddress(result.wallet)}. PDF uses your browser&apos;s print dialog (Save as PDF).
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 pb-2">
          {loading && <div className="space-y-2 py-2"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-40 w-full" /><p className="text-xs text-muted-foreground">Fetching Reward Stream snapshots for verified generating tokens…</p></div>}
          {model && !loading && (
            <>
              <div className="mb-3 flex flex-wrap gap-2 print:hidden">
                <Button size="sm" onClick={() => {
                  // Move the statement out of the (transformed, fixed) dialog subtree
                  // so print layout flows naturally, then restore it afterwards.
                  const doc = document.getElementById("statement-doc");
                  const parent = doc?.parentElement;
                  if (doc && parent) {
                    document.body.appendChild(doc);
                    try { window.print(); } finally { parent.appendChild(doc); }
                  } else {
                    window.print();
                  }
                }}><Printer className="size-4" /> Print / Save as PDF</Button>
                <Button size="sm" variant="outline" onClick={() => download(`dividend-cheque-statement-${stamp}.csv`, statementToCsv(model), "text/csv")}>
                  <FileDown className="size-4" /> CSV records
                </Button>
                <Button size="sm" variant="outline" onClick={() => download(`dividend-cheque-statement-${stamp}.json`, statementToJson(model), "application/json")}>
                  <FileJson className="size-4" /> JSON evidence manifest
                </Button>
                <Badge variant="secondary">Data by CoinGecko API</Badge>
              </div>
              <StatementDocument model={model} />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
