import type { Lang } from "@/i18n/dict";

/** Mất mạng vẫn mở được kho bài đóng sẵn trong ứng dụng. */
export async function readOffline(url: string): Promise<unknown> {
  const [path, query] = url.split("?");
  const lang: Lang = /lang=vi/.test(query ?? "") ? "vi" : "en";
  const [{ SONGS }, { songFor }] = await Promise.all([import("@/content/songs"), import("@/content/localize")]);
  if (path === "/api/app/songs") return SONGS.map((s) => songFor(s, lang)).map(({ measures, ...s }) => ({ ...s, bars: measures.length }));
  const id = decodeURIComponent(path.slice("/api/songs/".length));
  const song = SONGS.find((s) => s.id === id);
  return song && songFor(song, lang);
}
export function offlineSongs(url: string): Promise<Response> | null {
  if (!/^\/api\/(app\/songs(\?|$)|songs\/[^/]+$)/.test(url)) return null;
  return readOffline(url).then((d) => ({ ok: !!d, status: d ? 200 : 404, json: async () => d ?? { error: "not_found" } }) as Response);
}
