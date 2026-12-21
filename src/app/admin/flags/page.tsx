"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type FlagCfg = { enabled: boolean; scope: "all" | "teachers" | "verified"; rolloutPct: number };

export default function AdminFlagsPage() {
  const [flags, setFlags] = useState<Record<string, FlagCfg>>({});
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [maint, setMaint] = useState<{ enabled: boolean; messageVi: string; messageEn: string }>({ enabled: false, messageVi: "", messageEn: "" });
  const [premiumEnforced, setPremiumEnforced] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await adminFetch<{ flags: Record<string, FlagCfg>; limits: Record<string, number>; maintenance: typeof maint; premiumEnforced: boolean }>("/api/admin/flags");
    setFlags(d.flags);
    setLimits(d.limits);
    setMaint(d.maintenance);
    setPremiumEnforced(d.premiumEnforced);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveFlag = async (key: string, next: FlagCfg) => {
    await adminFetch("/api/admin/flags", { method: "POST", body: JSON.stringify({ kind: "flag", key, ...next }) });
    setMsg(`Đã cập nhật cờ ${key}`);
    await load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Cờ tính năng, Giới hạn & Bảo trì</h1>
      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-2.5">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Feature Flags</h2>
        {Object.entries(flags).map(([k, cfg]) => (
          <div key={k} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#171020] px-4 py-2.5 text-xs">
            <span className="font-mono font-semibold">{k}</span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={cfg.scope}
                onChange={(e) => void saveFlag(k, { ...cfg, scope: e.target.value as FlagCfg["scope"] })}
                className="rounded bg-[#2A1B37] px-2 py-1 text-cream"
              >
                <option value="all">all</option>
                <option value="teachers">teachers</option>
                <option value="verified">verified</option>
              </select>
              <input
                type="number"
                min={0}
                max={100}
                value={cfg.rolloutPct}
                onChange={(e) => void saveFlag(k, { ...cfg, rolloutPct: Math.max(0, Math.min(100, Number(e.target.value))) })}
                className="w-16 rounded bg-[#2A1B37] px-2 py-1 text-center tabular-nums"
              />
              <button
                type="button"
                onClick={() => void saveFlag(k, { ...cfg, enabled: !cfg.enabled })}
                className={`rounded-full px-3 py-1 font-bold ${cfg.enabled ? "bg-[#5FB3A1] text-[#171020]" : "bg-white/10 text-muted"}`}
              >
                {cfg.enabled ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Chế độ bảo trì & PREMIUM_ENFORCED</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={async () => {
              await adminFetch("/api/admin/flags", { method: "POST", body: JSON.stringify({ kind: "maintenance", ...maint, enabled: !maint.enabled }) });
              setMsg("Đã đổi trạng thái bảo trì.");
              await load();
            }}
            className={`rounded-full px-4 py-2 text-xs font-bold ${maint.enabled ? "bg-red-500 text-white" : "border border-white/20"}`}
          >
            Bảo trì: {maint.enabled ? "ĐANG BẬT" : "Tắt"}
          </button>
          <button
            type="button"
            onClick={async () => {
              const confirm = prompt("Gõ XÁC NHẬN để đổi PREMIUM_ENFORCED:");
              if (!confirm) return;
              try {
                await adminFetch("/api/admin/flags", { method: "POST", body: JSON.stringify({ kind: "premium_enforced", enabled: !premiumEnforced, confirm }) });
                await load();
              } catch (e: unknown) {
                setMsg(e instanceof Error ? e.message : "Error");
              }
            }}
            className="rounded-full border border-[#CFA55B]/50 px-4 py-2 text-xs font-semibold text-[#EED9A4]"
          >
            PREMIUM_ENFORCED: {premiumEnforced ? "ON" : "OFF"}
          </button>
        </div>
        <div className="text-[11px] text-muted">Giới hạn hiện tại: {JSON.stringify(limits)}</div>
      </div>
    </div>
  );
}
