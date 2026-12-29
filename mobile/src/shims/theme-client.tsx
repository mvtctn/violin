import { setLight, useLight } from "../dom/theme";
import { useLang } from "./i18n-client";
export type Theme = "dark" | "light";
export const THEME_COLOR: Record<Theme, string> = { dark: "#171020", light: "#FAF6EE" };
export function useTheme() {
  const light = useLight();
  return { theme: (light ? "light" : "dark") as Theme, setTheme: (t: Theme) => setLight(t === "light"), toggleTheme: () => setLight(!light) };
}
export function ThemeToggle({ className = "" }: { compact?: boolean; className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const en = useLang() === "en";
  return (
    <button type="button" onClick={toggleTheme} className={`chip min-h-10 !px-3 ${className}`}>
      {theme === "light" ? (en ? "Dark" : "Nền tối") : en ? "Light" : "Nền sáng"}
    </button>
  );
}
