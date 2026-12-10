import { NextRequest, NextResponse } from "next/server";
import { DEMO_WALLET } from "@/lib/registry";

/**
 * Solana Actions (Blink) — link-type action.
 *
 * Investigation note: a Blink whose only job is to open the Dividend Cheque for a
 * wallet needs no transaction, so the honest implementation is a LINK action
 * (per the Solana Actions spec, link actions carry no POST transaction).
 * We deliberately do NOT return a fake transaction, and normal share links are
 * never labelled as Blinks. This endpoint returns ActionGetResponse JSON with
 * links.actions; clients that support link Blinks render "View cheque".
 * Discovery: /.well-known/actions.json maps /api/actions/cheque/* here.
 */
export const runtime = "nodejs";

function appUrl(req: NextRequest) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return `${req.nextUrl.protocol}//${req.nextUrl.host}`;
}

export function GET(req: NextRequest) {
  const base = appUrl(req);
  const wallet = req.nextUrl.searchParams.get("w") || DEMO_WALLET;
  const href = `${base}/?w=${encodeURIComponent(wallet)}`;
  return NextResponse.json({
    type: "link",
    icon: `${base}/icon.svg`,
    title: "Dividend Cheque",
    description:
      "Show the reward cheque for this Solana wallet: confirmed StonkFun holder payouts in tokenized stocks (e.g. NVDAx), valued at receipt with CoinGecko data. Read-only; no transaction is requested.",
    label: "View cheque",
    links: {
      actions: [{ label: "View the cheque", href }],
    },
  });
}

export function POST() {
  // Link actions have no transaction. Return a spec-shaped error instead of a fake tx.
  return NextResponse.json(
    { message: "This is a link-type Blink: open the cheque link to view it. No transaction is created." },
    { status: 400 }
  );
}
