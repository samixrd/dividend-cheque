"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { BadgeCheck, Link2, Share2, ImageDown, ExternalLink } from "lucide-react";
import type { ChequeResult, ValuedTransfer } from "@/lib/types";
import { shortenAddress } from "@/lib/validate";
import { formatAmount, formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

function fmtDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function useTypewriter(text: string, active: boolean, speed = 34) {
  const [out, setOut] = useState("");
  useEffect(() => {
    if (!active) { setOut(text); return; }
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setOut(text); return; }
    setOut("");
    let i = 0;
    const id = setInterval(() => {
      i++;
      setOut(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, active, speed]);
  return out;
}

export function RewardCheque({
  result,
  shareUrl,
  animate = true,
}: {
  result: ChequeResult;
  shareUrl: string;
  animate?: boolean;
}) {
  const chequeRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const headline = useMemo(() => {
    if (result.totals.confirmedHistoricalUsd === null || result.totals.confirmedCount === 0)
      return "No confirmed rewards found";
    const top = result.totals.byAsset[0];
    return `${formatUsd(result.totals.confirmedHistoricalUsd)}${top ? ` IN ${top.symbol.toUpperCase()}` : ""}`;
  }, [result]);

  const typed = useTypewriter(headline, animate, result.totals.confirmedCount > 0 ? 42 : 20);
  const typingDone = typed.length >= headline.length;
  const topAsset = result.totals.byAsset[0];
  const pnl = result.pnl;
  const pnlTotal = pnl ? pnl.totalRealizedUsd + pnl.totalUnrealizedUsd : null;

  async function copyShare() {
    try { await navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard unavailable */ }
  }
  async function shareNative() {
    const text = result.totals.confirmedHistoricalUsd !== null
      ? `Dividend Cheque: this wallet received ${formatUsd(result.totals.confirmedHistoricalUsd)} in confirmed holder rewards, valued when they arrived.`
      : "Dividend Cheque — see what your memecoin really paid you.";
    if (navigator.share) { try { await navigator.share({ title: "Dividend Cheque", text, url: shareUrl }); return; } catch { /* dismissed */ } }
    void copyShare();
  }
  async function exportPng() {
    if (!chequeRef.current) return;
    try {
      const url = await toPng(chequeRef.current, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement("a");
      a.download = `dividend-cheque-${shortenAddress(result.wallet)}.png`;
      a.href = url; a.click();
    } catch { /* export failed; link share still works */ }
  }

  return (
    <div>
      <div className="cheque" ref={chequeRef}>
        {result.totals.confirmedCount > 0 && <div className="stamp">Rewards verified</div>}
        <div className="cheque-main">
          <div className="cheque-head">
            <div>
              <div className="payee-org">Dividend Cheque</div>
              <div className="text-xs text-[#6f6a5f]">Holder rewards · Solana · valued at receipt</div>
            </div>
            <div className="cheque-no font-mono">
              No. {result.wallet.slice(0, 4).toUpperCase()}·{result.wallet.slice(-4).toUpperCase()}
              <br />{fmtDate(result.generatedAt)}
            </div>
          </div>

          <div className="headline-label">
            {result.totals.confirmedCount > 0 ? "Rewards received — confirmed payouts only" : "Confirmed rewards"}
          </div>
          <div className="headline-amount" aria-live="polite">
            {typed}{!typingDone && <span className="caret">|</span>}
          </div>
          <div className="amount-words">
            {result.totals.confirmedCount > 0
              ? <>Sum of confirmed distributor payouts at their CoinGecko receipt-time prices
                  {result.totals.unpricedConfirmedCount > 0 && <> · {result.totals.unpricedConfirmedCount} receipt(s) had no historical price and are excluded</>}.
                </>
              : "No transfer to this wallet both (a) is a known reward asset such as NVDAx and (b) came from a verified StonkFun distributor wallet. Nothing is invented to fill this cheque."}
          </div>

          {result.confirmed.length > 0 && (
            <div className="rows">
              <h3>Reward breakdown — confirmed</h3>
              <div className="table-scroll">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-[#6f6a5f]">
                      <th className="py-1.5 pr-2 font-semibold">Date</th><th className="py-1.5 pr-2 font-semibold">Asset</th>
                      <th className="py-1.5 pr-2 font-semibold">From</th><th className="py-1.5 pr-2 font-semibold text-right">Amount</th>
                      <th className="py-1.5 font-semibold text-right">Value at receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.confirmed.slice(0, 30).map((t: ValuedTransfer) => (
                      <tr key={t.id} className="border-t border-[#e4dcc8]">
                        <td className="py-2 pr-2 align-top">{fmtDate(t.timestamp)}</td>
                        <td className="py-2 pr-2 align-top"><strong>{t.symbol}</strong>
                          <div className="font-mono text-[11px]"><a href={`https://solscan.io/tx/${t.txHash}`} target="_blank" rel="noreferrer" className="text-[#6f6a5f] underline-offset-2 hover:underline">tx · Solscan</a></div></td>
                        <td className="py-2 pr-2 align-top">{t.distributorLabel ?? "Verified distributor"}</td>
                        <td className="py-2 pr-2 align-top text-right font-mono">{formatAmount(t.amount)}</td>
                        <td className="py-2 align-top text-right font-mono">{t.valueUsdAtReceipt !== null ? formatUsd(t.valueUsdAtReceipt) : "no price"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.confirmed.length > 30 && <p className="text-xs text-[#6f6a5f] mt-2">Showing the 30 most recent confirmed receipts of {result.confirmed.length}; totals cover all priced receipts.</p>}
            </div>
          )}

          {result.totals.confirmedCount === 0 && (
            <div className="rows">
              <p className="text-sm text-[#57534a]">
                This wallet's incoming transfers in the window were classified as:{" "}
                {result.potential.length} potential reward(s), {result.unclassified.length}+ unclassified incoming transfer(s).
                Try the demo wallet in the dashboard to see a confirmed cheque, or widen the history window.
              </p>
            </div>
          )}
        </div>

        <aside className="cheque-stub">
          <h3>Tear-off stub</h3>
          <div className="stub-wallet">{shortenAddress(result.wallet)}</div>
          <div><div className="big">{formatUsd(result.totals.confirmedHistoricalUsd)}</div>
            <div className="text-xs text-[#6f6a5f]">confirmed rewards at receipt<br />({result.totals.confirmedCount} payout{result.totals.confirmedCount === 1 ? "" : "s"})</div></div>
          <div className="flex justify-between text-sm"><span>Reward asset</span><span className="font-mono font-semibold text-[#14213d]">{topAsset?.symbol ?? "—"}</span></div>
          <div className="flex justify-between text-sm"><span>Worth now</span><span className="font-mono font-semibold text-[#14213d]">{formatUsd(result.totals.confirmedCurrentUsd)}</span></div>
          <div className="flex justify-between text-sm"><span>Window</span><span className="font-mono font-semibold text-[#14213d]">{result.window.from ? fmtDate(result.window.from) : "—"} →</span></div>
          <div className="flex justify-between text-sm"><span>Trading PnL</span>
            <span className={cn("font-mono font-semibold", pnlTotal !== null && pnlTotal < 0 ? "text-[#9b2c2c]" : pnlTotal !== null ? "text-[#1f6b4a]" : "text-[#14213d]")}>{pnlTotal !== null ? formatUsd(pnlTotal) : "unavailable"}</span></div>
          <div className="perf text-xs text-[#6f6a5f]">
            {result.offset.available && result.offset.percent !== null
              ? `Rewards offset ${result.offset.percent.toFixed(1)}% of the loss.`
              : "Offset % withheld — see methodology. Different periods are never blended into one number."}
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        <button onClick={() => void shareNative()} className="inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90">
          <Share2 className="size-4" /> Share this cheque
        </button>
        <button onClick={() => void copyShare()} className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
          {copied ? <BadgeCheck className="size-4 text-success" /> : <Link2 className="size-4" />} {copied ? "Link copied" : "Copy canonical link"}
        </button>
        <button onClick={() => void exportPng()} className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
          <ImageDown className="size-4" /> Export receipt image
        </button>
        <a href={shareUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
          <ExternalLink className="size-4" /> Open shareable receipt
        </a>
      </div>
    </div>
  );
}
