"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useLang } from "@/lib/i18n-client";

export type Theme = "dark" | "light";

export const THEME_COLOR: Record<Theme, string> = { dark: "#171020", light: "#FAF6EE" };

type ThemeCtx = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
};

const Ctx = createContext<ThemeCtx>({
  theme: "dark",
  setTheme: () => {},
  toggleTheme: () => {},
});

function applyTheme(t: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", t);
  root.classList.toggle("light", t === "light");
  root.classList.toggle("dark", t === "dark");
  root.style.colorScheme = t;
  // Thanh công cụ của trình duyệt đổi màu theo giao diện
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", THEME_COLOR[t]));
  try {
    window.localStorage.setItem("violit_theme", t);
  } catch {
    /* ignore */
  }
  document.cookie = `violit_theme=${t}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function ThemeProvider({ initialTheme = "dark", children }: { initialTheme?: Theme; children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("violit_theme");
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
        applyTheme(saved);
        return;
      }
    } catch {
      /* ignore */
    }
    applyTheme(initialTheme);
  }, [initialTheme]);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    applyTheme(t);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return <Ctx.Provider value={{ theme, setTheme, toggleTheme }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}

export function ThemeToggle({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";
  const en = useLang() === "en";
  const label = isLight ? (en ? "Switch to dark theme" : "Chuyển sang nền tối") : en ? "Switch to light theme" : "Chuyển sang nền sáng";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/5 text-xs font-semibold text-cream/85 transition hover:border-gold/50 hover:text-gold ${
        compact ? "h-10 w-10 p-0 sm:h-8 sm:w-auto sm:px-2.5" : "px-3 py-1.5"
      } ${className}`}
    >
      {isLight ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      )}
      {!compact && <span>{isLight ? (en ? "Dark" : "Nền tối") : en ? "Light" : "Nền sáng"}</span>}
    </button>
  );
}
