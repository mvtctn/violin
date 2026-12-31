import { useLang, useT, setLang } from "@/lib/i18n-client";
import { useTheme } from "@/lib/theme-client";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { AboutApp } from "~/native/AboutApp";
import { useApp } from "~/lib/app-state";
import { Group, Row } from "~/ui/List";
import { Screen } from "~/ui/Screen";
import { useTitle } from "~/ui/titles";

const GROUPS = [
  { label: "nav.g.tools", items: [["/tuner", "tuner"], ["/metronome", "metronome"], ["/sheet", "sheet"], ["/practice/techniques", "techniques"], ["/intonation", "intonation"], ["/posture", "posture"], ["/hero", "hero"], ["/arrange", "arrange"]] },
  { label: "nav.g.community", items: [["/remote-ensemble", "remote"], ["/challenges", "challenges"], ["/leaderboard", "leaderboard"]] },
  { label: "", items: [["/schedule", "schedule"], ["/awards", "awards"], ["/profile", "profile"]] },
] as const;

export default function More() {
  const t = useT();
  const title = useTitle();
  const en = useLang() === "en";
  const { theme, toggleTheme } = useTheme();
  const { data } = useApp();
  return (
    <Screen name="more" keep>
      {GROUPS.map((g) => (
        <Group key={g.label} title={g.label ? t(g.label) : en ? "You" : "Của bạn"}>
          {g.items
            .filter(([href]) => !data?.hiddenLinks.includes(href))
            .map(([href, key]) => (
              <Row key={href} href={href} label={title(key)} />
            ))}
        </Group>
      ))}
      <Group title={en ? "Settings" : "Cài đặt"}>
        <Row label={en ? "Appearance" : "Giao diện"} value={theme === "light" ? (en ? "Light" : "Nền sáng") : en ? "Dark" : "Nền tối"} onClick={toggleTheme} />
        <Row label={en ? "Language" : "Ngôn ngữ"} value={en ? "English" : "Tiếng Việt"} onClick={() => setLang(en ? "vi" : "en")} />
        <Row label={t("nav.logout")} value="" onClick={() => void signOutEverywhere()} />
      </Group>
      <AboutApp />
      <p className="mt-8 text-sm text-muted">
        {en ? "Sounds" : "Nguồn âm thanh"}: VSCO 2 CE (CC0), Salamander Grand Piano – Alexander Holm (CC-BY 3.0), FluidR3 (MIT), OpenAIR (CC-BY)
      </p>
      <a href="https://github.com/mvtctn/violin/blob/main/THIRD_PARTY.md" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center self-start text-sm text-muted underline">
        {en ? "Music sources and licences" : "Nguồn bản nhạc và giấy phép"}
      </a>
    </Screen>
  );
}
