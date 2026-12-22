import "server-only";
import { BoundedTtlCache, cached } from "./cache";
import { sql } from "./db";

export type Notice = { id: string; level: "info" | "warn"; title: string | null; text: string };

type BannerRow = { id: string; text_vi: string; text_en: string; level: "info" | "warn" };
type BroadcastRow = { id: string; title_vi: string; title_en: string; body_vi: string; body_en: string };

const g = globalThis as unknown as { __violinBanners?: BoundedTtlCache<BannerRow[]>; __violinInapp?: BoundedTtlCache<BroadcastRow[]> };
const banners = () => (g.__violinBanners ??= new BoundedTtlCache<BannerRow[]>(1, 30_000));
const inapp = () => (g.__violinInapp ??= new BoundedTtlCache<BroadcastRow[]>(4, 30_000));

export function invalidateNotices() {
  banners().clear();
  inapp().clear();
}

/** Banner toàn site đang bật và còn trong thời hạn. */
export async function siteBanners(en: boolean): Promise<Notice[]> {
  const rows = await cached(banners(), "notices:banners", () => sql()<BannerRow[]>`
    SELECT id, text_vi, text_en, level FROM site_banners
    WHERE active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())
    ORDER BY (level = 'warn') DESC, created_at DESC LIMIT 3`.then((r) => [...r])).catch(() => []);
  return rows.map((r) => ({ id: r.id, level: r.level, title: null, text: en ? r.text_en : r.text_vi }));
}

/** Thông báo trong app gửi trong 14 ngày gần đây cho vai trò này. */
export async function inappNotices(role: "student" | "teacher", en: boolean): Promise<Notice[]> {
  const rows = await cached(inapp(), `notices:inapp:${role}`, () => sql()<BroadcastRow[]>`
    SELECT id, title_vi, title_en, body_vi, body_en FROM broadcasts
    WHERE channel = 'inapp' AND status = 'sent' AND sent_at > now() - interval '14 days'
      AND COALESCE(audience->>'role', 'all') IN ('all', ${role})
    ORDER BY sent_at DESC LIMIT 3`.then((r) => [...r])).catch(() => []);
  return rows.map((r) => ({ id: r.id, level: "info", title: en ? r.title_en : r.title_vi, text: en ? r.body_en : r.body_vi }));
}
