"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { useT } from "@/lib/i18n-client";

export function ProfileForm({ name, goal, showOnLeaderboard }: { name: string; goal: number; showOnLeaderboard: boolean }) {
  const router = useRouter();
  const t = useT();
  const [n, setN] = useState(name);
  const [g, setG] = useState(goal);
  const [showLb, setShowLb] = useState(showOnLeaderboard);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="card space-y-5 p-6">
      <label className="block">
        <span className="text-sm text-muted">{t("pr.name")}</span>
        <input value={n} onChange={(e) => setN(e.target.value.slice(0, 60))} className="input mt-1" />
      </label>
      <label className="block">
        <span className="text-sm text-muted">{t("pr.goal", { n: g })}</span>
        <input type="range" min={5} max={120} step={5} value={g} onChange={(e) => setG(Number(e.target.value))} className="mt-2 w-full accent-[#e2b45b]" />
      </label>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
        <span className="text-sm text-cream">{t("pr.showLb")}</span>
        <input
          type="checkbox"
          checked={showLb}
          onChange={(e) => setShowLb(e.target.checked)}
          className="h-5 w-5 accent-[#e2b45b]"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="btn btn-gold"
          onClick={async () => {
            try {
              await api("/api/profile", "PATCH", { displayName: n, dailyGoal: g, showOnLeaderboard: showLb });
              setMsg(t("pr.saved"));
              router.refresh();
            } catch {
              setMsg(t("c.errSave"));
            }
          }}
        >
          {t("pr.save")}
        </button>
        <button
          className="btn btn-ghost"
          onClick={async () => {
            await signOutEverywhere();
            router.replace("/login?logged_out=1");
          }}
        >
          {t("nav.logout")}
        </button>
      </div>
      {msg && <p className="text-sm text-teal">{msg}</p>}
    </div>
  );
}
