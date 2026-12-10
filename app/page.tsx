"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import type { ChequeResult, ValuedTransfer } from "@/lib/types";
import { DEMO_WALLET } from "@/lib/registry";
import { isValidSolanaAddress, shortenAddress } from "@/lib/validate";
import { formatAmount, formatUsd } from "@/lib/money";

const LOADING_STEPS = [
  "Reading this wallet's Solana history…",
  "Separating confirmed distributor payouts from ordinary transfers…",
  "Pricing every receipt at the moment it arrived (CoinGecko)…",
  "Printing your cheque…",
];

function useTypewriter(text: string, active: boolean, speed = 34) {
  const [out, setOut] = useState("");
  useEffect(() => {
    if (!active || !text) { setOut(text && !active ? text : ""); return; }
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

function fmtDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function explorerTx(hash: string) {
  return `https://solscan.io/tx/${hash}`;
}

export default function Home() {
  const [walletInput, setWalletInput] = useState("");
  const [days, setDays] = useState(90);
  const [connected, setConnected] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ChequeResult | null>(null);
  const [copied, setCopied] = useState(false);
  const chequeRef = useRef<HTMLDivElement>(null);

  const headline = useMemo(() => {
    if (!result) return "";
    if (result.totals.confirmedHistoricalUsd === null || result.totals.confirmedCount === 0)
      return "No confirmed rewards found";
    const top = result.totals.byAsset[0];
    return `${formatUsd(result.totals.confirmedHistoricalUsd)}${top ? ` IN ${top.symbol.toUpperCase()}` : ""}`;
  }, [result]);

  const typed = useTypewriter(headline, !!result && !loading, result && result.totals.confirmedCount > 0 ? 42 : 20);
  const typingDone = typed.length >= headline.length;

  const analyze = useCallback(async (wallet: string, d: number) => {
    const w = wallet.trim();
    if (!isValidSolanaAddress(w)) {
      setError("That doesn't look like a Solana wallet address. Paste a public address (base58, 32–44 characters). We never ask for a seed phrase or private key.");
      setResult(null);
      return;
    }
    setError(null); setResult(null); setLoading(true); setStepIdx(0);
    const stepTimer = setInterval(() => setStepIdx((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 2600);
    try {
      const res = await fetch(`/api/cheque?w=${encodeURIComponent(w)}&days=${d}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`);
      setWalletInput(w);
      setResult(body as ChequeResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong while reading this wallet. Try again.");
    } finally {
      clearInterval(stepTimer);
      setLoading(false);
    }
  }, []);

  // Canonical share links: /?w=<wallet>&days=<n> auto-analyzes on load.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const w = params.get("w") || params.get("wallet");
    const d = Number(params.get("days") || "90");
    if (w) {
      setWalletInput(w);
      if (Number.isFinite(d) && d >= 7 && d <= 365) setDays(d);
      void analyze(w, Number.isFinite(d) ? Math.min(365, Math.max(7, d)) : 90);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connectWallet(kind: "phantom" | "solflare" | "injected") {
    setConnectError(null);
    const w = window as any;
    const provider = kind === "phantom" ? (w.phantom?.solana || w.solana) : kind === "solflare" ? w.solflare || w.solana : w.solana;
    if (!provider?.connect || !provider?.publicKey && !provider?.isPhantom && !provider?.isSolflare) {
      // Some injected wallets expose connect() without a publicKey until connected.
      if (!provider?.connect) {
        setConnectError(kind === "phantom" ? "No Phantom wallet found in this browser. Install Phantom — or just paste a public wallet address below; reading needs no wallet at all."
          : kind === "solflare" ? "No Solflare wallet found in this browser. Install Solflare — or just paste a public wallet address below."
          : "No Solana wallet found in this browser. Install Phantom or Solflare — or just paste a public wallet address below.");
        return;
      }
    }
    try {
      const resp = await provider.connect();
      const pk = resp?.publicKey?.toString?.() || provider.publicKey?.toString?.();
      if (!pk) throw new Error("Wallet connected but returned no public key.");
      setConnected(pk);
      setWalletInput(pk);
      void analyze(pk, days);
    } catch (e) {
      setConnectError(e instanceof Error ? e.message : "Wallet connection was declined. You can still paste a public address — Dividend Cheque is read-only.");
    }
  }

  function shareUrl() {
    const w = (result?.wallet || walletInput).trim();
    return `${window.location.origin}/?w=${encodeURIComponent(w)}&days=${days}`;
  }

  async function copyShare() {
    try { await navigator.clipboard.writeText(shareUrl()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard unavailable */ }
  }

  async function shareNative() {
    const text = result && result.totals.confirmedHistoricalUsd !== null
      ? `Dividend Cheque: this wallet received ${formatUsd(result.totals.confirmedHistoricalUsd)} in confirmed holder rewards, valued when they arrived.`
      : "Dividend Cheque — see what your memecoin really paid you.";
    if (navigator.share) { try { await navigator.share({ title: "Dividend Cheque", text, url: shareUrl() }); return; } catch { /* dismissed */ } }
    void copyShare();
  }

  async function exportPng() {
    if (!chequeRef.current) return;
    try {
      const url = await toPng(chequeRef.current, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement("a");
      a.download = `dividend-cheque-${shortenAddress(result?.wallet || walletInput)}.png`;
      a.href = url; a.click();
    } catch { /* export failed silently; link share still works */ }
  }

  const topAsset = result?.totals.byAsset[0];
  const pnl = result?.pnl;
  const pnlTotal = pnl ? pnl.totalRealizedUsd + pnl.totalUnrealizedUsd : null;

  return (
    <div className="wrap">
      <header className="masthead">
        <div className="kicker">Long Tail · CoinGecko × Solana · Consumer Apps</div>
        <h1>Dividend Cheque</h1>
        <p className="deck">
          Your memecoin says it pays you in Nvidia. Paste a wallet and see that cheque —
          what actually arrived, what it was worth when it landed, and how the trading went.
        </p>
        <div className="double-rule" />
      </header>

      <section className="panel" aria-label="Connect or paste a wallet">
        <h2>Whose cheque is this?</h2>
        <p className="subtle" style={{ margin: 0 }}>
          Read-only. We look up a public wallet's history — no seed phrase, no private key, nothing to sign.
        </p>
        <div className="actions-row" style={{ marginTop: 14 }}>
          <button className="btn ghost small" onClick={() => void connectWallet("phantom")}>Connect Phantom</button>
          <button className="btn ghost small" onClick={() => void connectWallet("solflare")}>Connect Solflare</button>
          <button className="btn ghost small" onClick={() => { setWalletInput(DEMO_WALLET); void analyze(DEMO_WALLET, days); }}>
            Try the demo wallet
          </button>
          {connected && <span className="chip">Connected · <span className="mono">{shortenAddress(connected)}</span></span>}
        </div>
        {connectError && <div className="error" role="alert">{connectError}</div>}
        <form
          className="input-row"
          onSubmit={(e) => { e.preventDefault(); void analyze(walletInput, days); }}
        >
          <input
            className="wallet"
            value={walletInput}
            onChange={(e) => setWalletInput(e.target.value)}
            placeholder="Paste a Solana wallet address…"
            aria-label="Solana wallet address"
            autoComplete="off" spellCheck={false}
          />
          <select className="days" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="History window">
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={180}>Last 6 months</option>
            <option value={365}>Last 12 months</option>
          </select>
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Reading…" : "Print my cheque"}
          </button>
        </form>
        <p className="hint">
          Demo wallet is a real, public recipient of StonkFun NVDAx payouts from the verified
          distributor wallet — its cheque below is computed live from chain + CoinGecko, nothing is staged.
        </p>
        {error && <div className="error" role="alert">{error}</div>}
        {loading && (
          <ul className="loading-steps">
            {LOADING_STEPS.map((s, i) => (
              <li key={s} className={i === stepIdx ? "pulsing" : undefined} style={{ opacity: i <= stepIdx ? 1 : 0.4 }}>{s}</li>
            ))}
          </ul>
        )}
      </section>

      {result && (
        <>
          <div className="cheque-outer">
            <div className="cheque" ref={chequeRef}>
              {result.totals.confirmedCount > 0 && <div className="stamp">Rewards verified</div>}
              <div className="cheque-main">
                <div className="cheque-head">
                  <div>
                    <div className="payee-org">Dividend Cheque</div>
                    <div className="subtle">Holder rewards · Solana · valued at receipt</div>
                  </div>
                  <div className="cheque-no mono">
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
                    <div className="table-scroll"><table>
                      <thead><tr><th>Date</th><th>Asset</th><th>From</th><th className="num">Amount</th><th className="num">Value at receipt</th></tr></thead>
                      <tbody>
                        {result.confirmed.slice(0, 30).map((t: ValuedTransfer) => (
                          <tr key={t.id}>
                            <td>{fmtDate(t.timestamp)}</td>
                            <td><strong>{t.symbol}</strong><div className="txhash"><a href={explorerTx(t.txHash)} target="_blank" rel="noreferrer">tx · Solscan</a></div></td>
                            <td>{t.distributorLabel ?? "Verified distributor"}</td>
                            <td className="num">{formatAmount(t.amount)}</td>
                            <td className="num">{t.valueUsdAtReceipt !== null ? formatUsd(t.valueUsdAtReceipt) : "no price"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table></div>
                    {result.confirmed.length > 30 && <p className="subtle">Showing the 30 most recent confirmed receipts of {result.confirmed.length}; totals cover all priced receipts.</p>}
                  </div>
                )}

                {result.potential.length > 0 && (
                  <div className="rows">
                    <h3>Potential rewards — not in the headline</h3>
                    <p className="subtle">
                      Incoming reward-asset transfers (e.g. NVDAx) whose sender is not a verified distributor.
                      They may be rewards via another route, or plain buys/transfers — worth{" "}
                      <strong>{formatUsd(result.totals.potentialHistoricalUsd)}</strong> at receipt. Kept separate on purpose; a transfer is not automatically a dividend.
                    </p>
                    <div className="table-scroll"><table>
                      <thead><tr><th>Date</th><th>Asset</th><th className="num">Amount</th><th className="num">Value at receipt</th></tr></thead>
                      <tbody>
                        {result.potential.slice(0, 10).map((t) => (
                          <tr key={t.id}>
                            <td>{fmtDate(t.timestamp)}</td><td>{t.symbol}</td>
                            <td className="num">{formatAmount(t.amount)}</td>
                            <td className="num">{t.valueUsdAtReceipt !== null ? formatUsd(t.valueUsdAtReceipt) : "no price"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table></div>
                  </div>
                )}

                {result.totals.confirmedCount === 0 && (
                  <div className="rows">
                    <p className="subtle">
                      This wallet's incoming transfers in the window were classified as:{" "}
                      {result.potential.length} potential reward(s), {result.unclassified.length}+ unclassified incoming transfer(s).
                      Try the demo wallet above to see a confirmed cheque, or widen the history window.
                    </p>
                  </div>
                )}

                <div className="section">
                  <h3>Trading performance — CoinGecko wallet PnL</h3>
                  {pnl && pnlTotal !== null ? (
                    <>
                      <div className="kv"><span>Realized PnL (all-time, Solana)</span><span className={`v ${pnl.totalRealizedUsd < 0 ? "neg" : "pos"}`}>{formatUsd(pnl.totalRealizedUsd)}</span></div>
                      <div className="kv"><span>Unrealized PnL (all-time, Solana)</span><span className={`v ${pnl.totalUnrealizedUsd < 0 ? "neg" : "pos"}`}>{formatUsd(pnl.totalUnrealizedUsd)}</span></div>
                      <div className="kv"><span>Tokens traded</span><span className="v">{pnl.totalTokens}</span></div>
                      <p className="subtle" style={{ marginTop: 8 }}>
                        Wallet-wide trading PnL — not the cost of receiving rewards, and not attributed to a single
                        generating coin (payout transactions don't name it). Rows marked{" "}
                        <span className="chip reward">reward asset</span> are the PnL of selling the reward tokens themselves.
                      </p>
                      <div className="table-scroll"><table>
                        <thead><tr><th>Token</th><th className="num">Realized PnL</th><th className="num">Unrealized PnL</th></tr></thead>
                        <tbody>
                          {pnl.tokens.slice(0, 12).map((t) => (
                            <tr key={t.address}>
                              <td>{t.symbol} {t.isRewardAsset && <span className="chip reward">reward asset</span>}</td>
                              <td className={`num ${t.realizedPnlUsd != null && t.realizedPnlUsd < 0 ? "neg" : ""}`}>{t.realizedPnlUsd !== null ? formatUsd(t.realizedPnlUsd) : "—"}</td>
                              <td className={`num ${t.unrealizedPnlUsd != null && t.unrealizedPnlUsd < 0 ? "neg" : ""}`}>{t.unrealizedPnlUsd !== null ? formatUsd(t.unrealizedPnlUsd) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table></div>
                    </>
                  ) : (
                    <p className="reason">{result.sources.pnlReason ?? "Wallet PnL unavailable for this wallet."}</p>
                  )}

                  {result.offset.available && result.offset.percent !== null ? (
                    <div className="offset-box">
                      <div className="subtle" style={{ letterSpacing: ".18em", textTransform: "uppercase", fontWeight: 600 }}>Reward offset</div>
                      <div className="pct">Rewards offset {result.offset.percent.toFixed(1)}% of the loss</div>
                      <p className="subtle" style={{ margin: "6px 0 0" }}>{result.offset.basis}</p>
                    </div>
                  ) : (
                    <p className="reason"><strong>Reward offset not calculated.</strong> {result.offset.reason}</p>
                  )}
                </div>
              </div>

              <aside className="cheque-stub stub">
                <h3>Tear-off stub</h3>
                <div className="stub-wallet">{shortenAddress(result.wallet)}</div>
                <div><div className="big">{formatUsd(result.totals.confirmedHistoricalUsd)}</div>
                  <div className="subtle">confirmed rewards at receipt<br />({result.totals.confirmedCount} payout{result.totals.confirmedCount === 1 ? "" : "s"})</div></div>
                <div className="kv" style={{ border: "none" }}><span>Reward asset</span><span className="v">{topAsset?.symbol ?? "—"}</span></div>
                <div className="kv" style={{ border: "none" }}><span>Worth now</span><span className="v">{formatUsd(result.totals.confirmedCurrentUsd)}</span></div>
                <div className="kv" style={{ border: "none" }}><span>Window</span><span className="v">{result.window.from ? fmtDate(result.window.from) : "—"} →</span></div>
                <div className="kv" style={{ border: "none" }}><span>Trading PnL</span><span className={`v ${pnlTotal !== null && pnlTotal < 0 ? "neg" : pnlTotal !== null ? "pos" : ""}`}>{pnlTotal !== null ? formatUsd(pnlTotal) : "unavailable"}</span></div>
                <div className="perf subtle">
                  {result.offset.available && result.offset.percent !== null
                    ? `Rewards offset ${result.offset.percent.toFixed(1)}% of the loss.`
                    : "Offset % withheld — see methodology. Different periods are never blended into one number."}
                </div>
              </aside>
            </div>
          </div>

          <div className="actions-row">
            <button className="btn" onClick={() => void shareNative()}>{copied ? "Link copied ✓" : "Share this cheque"}</button>
            <button className="btn ghost" onClick={() => void copyShare()}>{copied ? "Copied ✓" : "Copy canonical link"}</button>
            <button className="btn ghost" onClick={() => void exportPng()}>Export receipt image</button>
            <a className="btn ghost" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}
               href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`My Dividend Cheque: ${headline}. Confirmed holder rewards, valued when they arrived.`)}&url=${encodeURIComponent(shareUrl())}`}
               target="_blank" rel="noreferrer">Post to X</a>
          </div>

          <div className="method">
            <h3>How this cheque was calculated</h3>
            <ul>
              <li><strong>Transfers:</strong> {result.sources.transfersNote}</li>
              <li><strong>Confirmed reward</strong> = mint is a known reward asset (xStocks such as NVDAx/SPYx/TSLAx) <em>and</em> sender is the verified StonkFun reward/payout wallet. Everything else is labelled potential or unclassified — never silently merged.</li>
              <li><strong>Prices:</strong> {result.sources.pricing}</li>
              <li><strong>PnL:</strong> {pnl ? pnl.methodology : (result.sources.pnlReason ?? "unavailable")}</li>
            </ul>
            <h3>Known limitations</h3>
            <ul>{result.limitations.map((l) => <li key={l.slice(0, 40)}>{l}</li>)}</ul>
            <details>
              <summary>Unclassified incoming transfers ({result.unclassified.length} sampled)</summary>
              <p className="subtle">Ordinary incoming SPL transfers that are neither confirmed nor potential rewards. Excluded from every total above.</p>
              <div className="table-scroll"><table>
                <thead><tr><th>Date</th><th>Symbol</th><th className="num">Amount</th></tr></thead>
                <tbody>
                  {result.unclassified.slice(0, 15).map((t) => (
                    <tr key={t.id}><td>{fmtDate(t.timestamp)}</td><td>{t.symbol}</td><td className="num">{formatAmount(t.amount)}</td></tr>
                  ))}
                </tbody>
              </table></div>
            </details>
          </div>
        </>
      )}

      <footer className="footer-note">
        Dividend Cheque is an informational receipt, not financial advice and not an audited profit statement.<br />
        Price &amp; PnL data provided by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.
        Wallet data is read from public Solana records / CoinGecko wallet endpoints. No keys, seeds, or signatures are ever requested.
      </footer>
    </div>
  );
}
