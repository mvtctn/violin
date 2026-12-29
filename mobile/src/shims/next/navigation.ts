import { router, useLocalSearchParams, usePathname as usePath } from "expo-router";
import { useMemo } from "react";
import { refreshAll } from "../../lib/data";
import { go } from "../../lib/nav";
const api = {
  push: (h: string) => go(h),
  replace: (h: string) => go(h, "replace"),
  back: () => (router.canGoBack() ? router.back() : go("/dashboard", "replace")),
  forward() {},
  prefetch() {},
  refresh: refreshAll,
};
export const useRouter = () => api;
export const usePathname = () => usePath();
export function useSearchParams() {
  const q = useLocalSearchParams();
  const key = JSON.stringify(q);
  return useMemo(() => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries(JSON.parse(key) as Record<string, string | string[]>)) if (typeof v === "string") s.set(k, v);
    return s;
  }, [key]);
}
export function redirect(h: string): never {
  go(h, "replace");
  throw new Error("redirect");
}
export function notFound(): never {
  throw new Error("not_found");
}
