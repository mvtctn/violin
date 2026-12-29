import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getToken, onToken } from "./session-token";

/** Dữ liệu đọc từ máy chủ: giữ bản cuối trong máy để mở ứng dụng là thấy ngay, kể cả khi mất mạng. */
type Entry = { data: unknown; error: string | null; at: number; busy: Promise<void> | null };
const mem = new Map<string, Entry>();
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());
const diskKey = (url: string) => `cache:${url}`;

function entry(url: string): Entry {
  let e = mem.get(url);
  if (!e) {
    let data: unknown;
    try {
      data = JSON.parse(localStorage.getItem(diskKey(url)) ?? "null") ?? undefined;
    } catch {
      /* bản lưu hỏng */
    }
    mem.set(url, (e = { data, error: null, at: 0, busy: null }));
  }
  return e;
}

function load(url: string): Promise<void> {
  const e = entry(url);
  return (e.busy ??= (async () => {
    let next: Partial<Entry>;
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? String(r.status));
      const data: unknown = await r.json();
      localStorage.setItem(diskKey(url), JSON.stringify(data));
      next = { data, error: null };
    } catch (e) {
      next = { error: e instanceof TypeError ? "offline" : e instanceof Error ? e.message : "offline" };
    }
    mem.set(url, { ...entry(url), ...next, at: Date.now(), busy: null });
    notify();
  })());
}

/** router.refresh() của web: đọc lại mọi dữ liệu đang hiện trên màn hình. */
const shown = new Map<string, number>();
export function refreshAll() {
  for (const url of shown.keys()) void load(url);
}

let soon: ReturnType<typeof setTimeout> | undefined;
window.addEventListener("violit:saved", () => {
  clearTimeout(soon);
  soon = setTimeout(refreshAll, 400);
});

export function useData<T>(url: string | null): { data: T | undefined; error: string | null; reload: () => Promise<void> } {
  const e = useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => (url ? entry(url) : null),
  );
  useEffect(() => {
    if (!url) return;
    shown.set(url, (shown.get(url) ?? 0) + 1);
    if (Date.now() - entry(url).at > 5000) void load(url);
    return () => {
      const n = (shown.get(url) ?? 1) - 1;
      if (n) shown.set(url, n);
      else shown.delete(url);
    };
  }, [url]);
  const reload = useCallback(() => (url ? load(url) : Promise.resolve()), [url]);
  return { data: e?.data as T | undefined, error: e?.error ?? null, reload };
}

/** Đổi tài khoản hoặc đăng xuất: xóa hết dữ liệu của người trước. */
onToken(() => {
  mem.clear();
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k?.startsWith("cache:")) localStorage.removeItem(k);
  }
  notify();
});

export function useToken() {
  const [t, set] = useState(getToken);
  useEffect(() => onToken(() => set(getToken())), []);
  return t;
}
