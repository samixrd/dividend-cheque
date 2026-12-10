/**
 * Best-effort per-client fixed-window limiter for /api/cheque.
 * In-memory per server instance (serverless instances are ephemeral, so this
 * bounds accidental bursts rather than guaranteeing global limits).
 * Never affects financial calculation — only whether a new analysis starts.
 */
const WINDOW_MS = 60_000;
const LIMIT = 12;

interface Bucket { windowStart: number; count: number }
const buckets = new Map<string, Bucket>();

export function checkRateLimit(id: string, now: number = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const key = id || "unknown";
  let b = buckets.get(key);
  if (!b || now - b.windowStart >= WINDOW_MS) {
    b = { windowStart: now, count: 0 };
    buckets.set(key, b);
  }
  b.count++;
  if (b.count > LIMIT) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((b.windowStart + WINDOW_MS - now) / 1000)) };
  }
  // Opportunistic cleanup to bound memory.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (now - v.windowStart >= WINDOW_MS) buckets.delete(k);
  }
  return { allowed: true, retryAfterSec: 0 };
}

/** Test helper: clear all buckets. */
export function resetRateLimits() { buckets.clear(); }
