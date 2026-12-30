import Link from "next/link";
import { Icon } from "@/components/art/Icons";
import { LangToggle, useLang, useT } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { AboutApp } from "~/native/AboutApp";
import { useApp } from "~/lib/app-state";
import { useTitle } from "~/ui/titles";
import { Screen } from "~/ui/Screen";

const GROUPS = [
  { label: "nav.g.tools", wide: true, items: [["/tuner", "tuner", "tuner"], ["/metronome", "metronome", "clock"], ["/sheet", "sheet", "sheet"], ["/practice/techniques", "techniques", "bow"], ["/intonation", "intonation", "wave"], ["/posture", "posture", "camera"], ["/hero", "hero", "sparkle"], ["/arrange", "arrange", "note"]] },
  { label: "nav.g.community", wide: false, items: [["/remote-ensemble", "remote", "piano"], ["/challenges", "challenges", "trophy"], ["/leaderboard", "leaderboard", "crown"]] },
  { label: "", wide: false, items: [["/schedule", "schedule", "calendar"], ["/awards", "awards", "award"], ["/profile", "profile", "users"]] },
] as const;

export default function More() {
  const t = useT();
  const title = useTitle();
  const en = useLang() === "en";
  const { data } = useApp();
  return (
    <Screen name="more" keep>
      {GROUPS.map((g) => (
        <section key={g.label} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-muted">{g.label ? t(g.label) : en ? "You" : "Của bạn"}</h2>
          <div className={`grid gap-2 ${g.wide ? "grid-cols-4" : "grid-cols-3"}`}>
            {g.items
              .filter(([href]) => !data?.hiddenLinks.includes(href))
              .map(([href, key, icon]) => (
                <Link key={href} href={href} className="card flex min-h-20 flex-col items-center justify-center gap-2 px-1 py-3 text-xs font-medium">
                  <Icon name={icon} className="h-6 w-6 shrink-0 text-gold" />
                  <span className="max-w-full truncate text-center">{title(key)}</span>
                </Link>
              ))}
          </div>
        </section>
      ))}
      <h2 className="mb-2 text-sm font-semibold text-muted">{en ? "Settings" : "Cài đặt"}</h2>
      <section className="card divide-y divide-white/10 px-4">
        <div className="flex min-h-14 items-center justify-between gap-3">
          <span className="text-sm font-medium">{en ? "Appearance" : "Giao diện"}</span>
          <ThemeToggle className="!min-h-9" />
        </div>
        <div className="flex min-h-14 items-center justify-between gap-3">
          <span className="text-sm font-medium">{en ? "Language" : "Ngôn ngữ"}</span>
          <LangToggle className="!min-h-9" />
        </div>
        <button type="button" className="flex min-h-14 w-full items-center text-left text-sm font-medium text-rose" onClick={() => void signOutEverywhere()}>
          {t("nav.logout")}
        </button>
      </section>
      <h2 className="mt-6 mb-2 text-sm font-semibold text-muted">{en ? "About" : "Giới thiệu"}</h2>
      <AboutApp />
      <p className="mt-5 text-center text-xs text-muted">
        {en ? "Sounds" : "Nguồn âm thanh"}: VSCO 2 CE (CC0), Salamander Grand Piano – Alexander Holm (CC-BY 3.0), FluidR3 (MIT), OpenAIR (CC-BY)
      </p>
    </Screen>
  );
}
