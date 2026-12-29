import Link from "next/link";
import { Icon } from "@/components/art/Icons";
import { LangToggle, useLang, useT } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { useApp } from "~/lib/app-state";
import { useTitle } from "~/ui/titles";
import { Screen } from "~/ui/Screen";

const GROUPS = [
  { label: "nav.g.tools", items: [["/tuner", "tuner", "tuner"], ["/metronome", "metronome", "clock"], ["/sheet", "sheet", "sheet"], ["/practice/techniques", "techniques", "bow"], ["/intonation", "intonation", "wave"], ["/posture", "posture", "camera"], ["/hero", "hero", "sparkle"], ["/arrange", "arrange", "note"]] },
  { label: "nav.g.community", items: [["/remote-ensemble", "remote", "piano"], ["/challenges", "challenges", "trophy"], ["/leaderboard", "leaderboard", "crown"]] },
  { label: "", items: [["/schedule", "schedule", "calendar"], ["/awards", "awards", "award"], ["/profile", "profile", "users"]] },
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
          <h2 className="mb-2 px-1 text-sm font-semibold text-muted">{g.label ? t(g.label) : en ? "You" : "Của bạn"}</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {g.items
              .filter(([href]) => !data?.hiddenLinks.includes(href))
              .map(([href, key, icon]) => (
                <Link key={href} href={href} className="flex min-h-14 items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-sm font-medium">
                  <Icon name={icon} className="h-5 w-5 shrink-0 text-gold" />
                  <span className="min-w-0 flex-1 truncate">{title(key)}</span>
                </Link>
              ))}
          </div>
        </section>
      ))}
      <div className="grid grid-cols-2 gap-2.5">
        <ThemeToggle className="w-full justify-center !min-h-12" />
        <LangToggle className="w-full justify-center !min-h-12" />
      </div>
      <button type="button" className="btn btn-ghost mt-2.5 w-full" onClick={() => void signOutEverywhere()}>
        {t("nav.logout")}
      </button>
      <p className="mt-5 text-center text-xs text-muted">
        {en ? "Sounds" : "Nguồn âm thanh"}: VSCO 2 CE (CC0), Salamander Grand Piano – Alexander Holm (CC-BY 3.0), FluidR3 (MIT), OpenAIR (CC-BY)
      </p>
    </Screen>
  );
}
