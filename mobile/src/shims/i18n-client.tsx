import { getLocales } from "expo-localization";
import { useMemo, useSyncExternalStore } from "react";
import { makeT, type Lang, type TFn } from "@/i18n/dict";

const saved = localStorage.getItem("lang");
let lang: Lang = saved === "vi" || saved === "en" ? saved : getLocales()[0]?.languageCode === "vi" ? "vi" : "en";
const listeners = new Set<() => void>();
export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
  localStorage.setItem("lang", l);
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useLang = () => useSyncExternalStore(subscribe, getLang, getLang);
export function useT(): TFn {
  const l = useLang();
  return useMemo(() => makeT(l), [l]);
}
export function LangToggle({ className = "" }: { className?: string; compact?: boolean }) {
  const l = useLang();
  return (
    <button type="button" onClick={() => setLang(l === "vi" ? "en" : "vi")} className={`chip min-h-10 !px-3 ${className}`}>
      {l === "vi" ? "English" : "Tiếng Việt"}
    </button>
  );
}
