import "server-only";
import { NextResponse } from "next/server";

type Bucket = {
  count: number;
  resetAt: number;
};

const MAX_BUCKETS = 20_000;

const g = globalThis as unknown as {
  __violinRateBuckets?: Map<string, Bucket>;
  __violinRateLastPrune?: number;
};

function getBuckets(): Map<string, Bucket> {
  if (!g.__violinRateBuckets) g.__violinRateBuckets = new Map();
  return g.__violinRateBuckets;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Lightweight in-memory fixed-window rate limiter with bounded memory.
 * Protects DB and CPU from traffic spikes, bots, and flood requests.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const buckets = getBuckets();

  // Periodic prune of expired buckets to keep memory small
  if (!g.__violinRateLastPrune || now - g.__violinRateLastPrune > 60_000 || buckets.size > MAX_BUCKETS) {
    g.__violinRateLastPrune = now;
    for (const [k, b] of buckets) {
      if (now >= b.resetAt) buckets.delete(k);
    }
    // Hard cap if still oversized under extreme attack
    while (buckets.size >= MAX_BUCKETS) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  }

  const existing = buckets.get(key);
  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: Math.max(0, limit - 1) };
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { ok: false, retryAfterSec };
  }

  existing.count += 1;
  return { ok: true, remaining: Math.max(0, limit - existing.count) };
}

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    { error: "rate_limited", retryAfterSec },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "Cache-Control": "no-store",
      },
    },
  );
}
