import { NextRequest, NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/validate";
import { fetchRewardStream, StreamFetchError, type RewardStream } from "@/lib/rewardStream";
import { checkRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; data: RewardStream }>();

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const rl = checkRateLimit(`stream:${ip}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many Reward Stream requests. Please wait a few seconds and retry.", code: "rate_limited", retryable: true },
      { status: 429, headers: { "retry-after": String(rl.retryAfterSec) } }
    );
  }
  const mint = (new URL(req.url).searchParams.get("mint") || "").trim();
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: "Invalid mint address.", code: "invalid_wallet", retryable: false },
      { status: 400 }
    );
  }
  const hit = cache.get(mint);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return NextResponse.json({ ...hit.data, cached: true }, { headers: { "cache-control": "private, no-store" } });
  }
  try {
    const data = await fetchRewardStream(mint);
    cache.set(mint, { at: Date.now(), data });
    if (cache.size > 200) {
      const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) cache.delete(oldest[0]);
    }
    return NextResponse.json(data, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    if (e instanceof StreamFetchError) {
      console.error(`[reward-stream] failed code=${e.code} status=${e.status}`);
      return NextResponse.json(
        { error: e.message, code: e.code, retryable: e.code !== "not_found" },
        { status: e.status }
      );
    }
    console.error("[reward-stream] failed code=server_error");
    return NextResponse.json(
      { error: "Reward Stream lookup failed unexpectedly. Please retry.", code: "server_error", retryable: true },
      { status: 500 }
    );
  }
}
