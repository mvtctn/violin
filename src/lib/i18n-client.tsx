"use client";
import { createContext, useCallback, useContext, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { makeT, type Lang, type TFn } from "@/i18n/dict";

const Ctx = createContext<Lang>("vi");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);
/** Hàm dịch giữ nguyên giữa các lần render, để đưa vào danh sách phụ thuộc của useEffect mà không chạy lặp vô hạn. */
export function useT(): TFn {
  const lang = useContext(Ctx);
  return useMemo(() => makeT(lang), [lang]);
}

/** Nút chuyển VI / EN — lưu lựa chọn vào cookie 1 năm rồi tải lại dữ liệu server. */
export function LangToggle({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const lang = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = useCallback(
    (l: Lang) => {
      if (l === lang) return;
      document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
      try { localStorage.setItem("lang", l); } catch {}
      document.documentElement.lang = l;
      start(() => router.refresh());
    },
    [lang, router],
  );
  return (
    <div
      role="group"
      aria-label={lang === "vi" ? "Ngôn ngữ" : "Language"}
      className={`inline-flex items-center rounded-full border border-white/15 bg-white/5 p-0.5 text-xs font-semibold ${pending ? "opacity-60" : ""} ${className}`}
    >
      {(["vi", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => set(l)}
          aria-pressed={lang === l}
          className={`rounded-full ${compact ? "min-w-9 px-2 py-0.5 md:min-w-0" : "min-w-9 px-2.5 py-1 md:min-w-0"} transition ${lang === l ? "bg-[#CFA55B] text-[#171020]" : "text-muted hover:text-cream"}`}
        >
          {l === "vi" ? "VI" : "EN"}
        </button>
      ))}
    </div>
  );
}
