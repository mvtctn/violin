import "server-only";

type Entry<T> = {
  value: T;
  expiresAt: number;
};

/**
 * Bounded in-memory TTL cache with FIFO/LRU-style eviction and singleflight deduplication.
 * Prevents OOM under 10,000+ users and coalesces concurrent cache-miss DB queries
 * onto Vigebit's 4-connection Postgres pool.
 */
export class BoundedTtlCache<T> {
  private readonly map = new Map<string, Entry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(maxEntries = 5000, defaultTtlMs = 30_000) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
  }

  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh insertion order for LRU behavior
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}

const g = globalThis as unknown as {
  __violinInflight?: Map<string, Promise<unknown>>;
};

function inflightMap(): Map<string, Promise<unknown>> {
  if (!g.__violinInflight) g.__violinInflight = new Map();
  return g.__violinInflight;
}

/**
 * Coalesces concurrent identical async calls (thundering-herd protection).
 */
export async function singleflight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const m = inflightMap();
  const existing = m.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const p = fn().finally(() => {
    m.delete(key);
  });
  m.set(key, p);
  return p;
}

/**
 * Helper combining BoundedTtlCache + singleflight.
 */
export async function cached<T>(
  cache: BoundedTtlCache<T>,
  key: string,
  fn: () => Promise<T>,
  ttlMs?: number,
): Promise<T> {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  return singleflight(`cache:${key}`, async () => {
    const again = cache.get(key);
    if (again !== undefined) return again;
    const val = await fn();
    cache.set(key, val, ttlMs);
    return val;
  });
}
