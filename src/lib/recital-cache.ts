import "server-only";
import { BoundedTtlCache } from "./cache";

export type RecitalRow = { title: string; share_code: string; is_public: boolean; user_id: string; holder: string; created_at: string };

const g = globalThis as unknown as { __violinRecitalCache?: BoundedTtlCache<RecitalRow | null> };
export const recitalCache = () => (g.__violinRecitalCache ??= new BoundedTtlCache<RecitalRow | null>(2000, 30_000));

export function invalidateRecital(shareCode: string) {
  recitalCache().delete(shareCode.toUpperCase());
}
