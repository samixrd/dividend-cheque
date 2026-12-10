import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/validate";
import { buildCheque } from "@/lib/cheque";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  return handle(req);
}
export function POST(req: NextRequest) {
  return handle(req);
}

async function handle(req: NextRequest) {
  const url = new URL(req.url);
  let wallet = url.searchParams.get("w") || url.searchParams.get("wallet") || "";
  let daysRaw = url.searchParams.get("days") || "90";
  if (req.method === "POST") {
    try {
      const body = await req.json();
      if (body?.wallet) wallet = String(body.wallet);
      if (body?.days != null) daysRaw = String(body.days);
    } catch { /* ignore empty body */ }
  }
  wallet = wallet.trim();
  if (!isValidSolanaAddress(wallet)) {
    return NextResponse.json(
      { error: "Invalid Solana wallet address. Enter a base58 public key (32–44 characters). No seed phrase or private key is ever needed." },
      { status: 400 }
    );
  }
  let days = Number(daysRaw);
  if (!Number.isFinite(days)) days = 90;
  days = Math.min(365, Math.max(7, Math.floor(days)));

  try {
    const result = await buildCheque(wallet, days);
    return NextResponse.json(result, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to build cheque";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
