/** Nơi duy nhất ứng dụng chịu mở để tải bản cài mới. */
const TRUSTED = "https://github.com/mvtctn/violin/releases/download/";

/** `a` mới hơn `b` không, so từng số: 2.0.10 mới hơn 2.0.9. Chuỗi lạ thì coi như không mới hơn. */
export function isNewer(a: string, b: string): boolean {
  if (![a, b].every((v) => /^\d+(\.\d+){0,3}$/.test(v))) return false;
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 4; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Bản cài mới nên mời tải, hoặc null. `raw` là câu trả lời của /api/app/version. */
export function newerApk(raw: unknown, installed: string): { version: string; url: string } | null {
  const a = (raw as { android?: { version?: unknown; url?: unknown } } | null)?.android;
  if (typeof a?.version !== "string" || typeof a.url !== "string") return null;
  return isNewer(a.version, installed) && a.url.startsWith(TRUSTED) ? { version: a.version, url: a.url } : null;
}
