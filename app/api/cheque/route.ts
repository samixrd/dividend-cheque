import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/validate";
import { buildCheque } from "@/lib/cheque";
import { classifyApiError } from "@/lib/coingecko";
import { checkRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  return handle(req);
}
export function POST(req: NextRequest) {
  return handle(req);
}

async function handle(req: NextRequest) {
  // Best-effort per-client rate limit (protects upstream quota; per-instance).
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const rl = checkRateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many analysis requests from this connection. Please wait a few seconds and retry.", code: "rate_limited", retryable: true },
      { status: 429, headers: { "retry-after": String(rl.retryAfterSec) } }
    );
  }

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
      { error: "Invalid Solana wallet address. Enter a base58 public key (32–44 characters). No seed phrase or private key is ever needed.", code: "invalid_wallet", retryable: false },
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
    const c = classifyApiError(e);
    // Sanitized logging: classification + status only, never keys or full wallets.
    console.error(`[cheque] analysis failed code=${c.code} status=${c.status}`);
    return NextResponse.json(
      { error: c.userMessage, code: c.code, retryable: c.retryable },
      { status: c.status }
    );
  }
}
