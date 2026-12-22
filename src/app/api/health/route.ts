import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { BoundedTtlCache, cached } from "@/lib/cache";

export const dynamic = "force-dynamic";

const g = globalThis as unknown as { __violinHealthCache?: BoundedTtlCache<{ ok: boolean; db: boolean }> };
function healthCache() {
  if (!g.__violinHealthCache) g.__violinHealthCache = new BoundedTtlCache<{ ok: boolean; db: boolean }>(1, 5000);
  return g.__violinHealthCache;
}

export async function GET() {
  try {
    const res = await cached(healthCache(), "health", async () => {
      await sql()`SELECT 1`;
      return { ok: true, db: true };
    });
    return NextResponse.json(
      { ...res, ts: Date.now() },
      { status: 200, headers: { "Cache-Control": "public, max-age=5" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, db: false, ts: Date.now() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
