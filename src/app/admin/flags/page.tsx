"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type FlagCfg = { enabled: boolean; scope: "all" | "teachers" | "verified"; rolloutPct: number };

const LIMIT_LABELS: Record<string, string> = {
  maxClassesVerified: "Số lớp mỗi giáo viên đã duyệt",
  maxClassesUnverified: "Số lớp mỗi giáo viên chờ duyệt lại",
  maxStudentsUnverified: "Sĩ số lớp của giáo viên chờ duyệt lại",
  joinRatePerHour: "Lần thử mã lớp mỗi giờ",
  maxRecordingBytes: "Dung lượng một bản ghi (byte)",
  maxMusicXmlFiles: "Số tệp MusicXML mỗi người",
  aiPerDay: "Lượt AI nhận xét mỗi ngày",
};

export default function AdminFlagsPage() {
  const [flags, setFlags] = useState<Record<string, FlagCfg>>({});
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [maint, setMaint] = useState<{ enabled: boolean; messageVi: string; messageEn: string }>({ enabled: false, messageVi: "", messageEn: "" });
  const [premiumEnforced, setPremiumEnforced] = useState(false);
  const [uiStyle, setUiStyle] = useState<"classic" | "violet">("classic");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await adminFetch<{ flags: Record<string, FlagCfg>; limits: Record<string, number>; maintenance: typeof maint; premiumEnforced: boolean; uiStyle?: "classic" | "violet" }>("/api/admin/flags");
    setFlags(d.flags);
    setLimits(d.limits);
    setMaint(d.maintenance);
    setPremiumEnforced(d.premiumEnforced);
    setUiStyle(d.uiStyle === "violet" ? "violet" : "classic");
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
      <h1 className="font-display text-3xl font-bold">Cờ tính năng, Giao diện &amp; Bảo trì</h1>
      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[#EED9A4]">Giao diện trang chủ (UI Preset)</h2>
          <p className="mt-1 text-xs text-muted">Chọn phong cách hiển thị cho trang chủ công khai. Có thể chuyển đổi qua lại bất cứ lúc nào.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { id: "classic" as const, name: "Classic Violit (Gold & Plum)", desc: "Giao diện cổ điển ấm áp, mộc mạc truyền thống." },
            { id: "violet" as const, name: "Violet Studio (Obsidian & Electric Violet)", desc: "Phong cách hiện đại kiểu violet.io với kính mờ, dot-grid và ánh sáng tím xanh." },
          ].map((opt) => {
            const active = uiStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={async () => {
                  await adminFetch("/api/admin/flags", { method: "POST", body: JSON.stringify({ kind: "ui_style", preset: opt.id }) });
                  setMsg(`Đã chuyển giao diện trang chủ sang: ${opt.name}`);
                  await load();
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  active ? "border-[#5FB3A1] bg-[#5FB3A1]/15 ring-1 ring-[#5FB3A1]" : "border-white/10 bg-[#171020] hover:border-[#CFA55B]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{opt.name}</span>
                  {active && <span className="rounded-full bg-[#5FB3A1] px-2 py-0.5 text-[10px] font-bold text-[#171020]">ĐANG DÙNG</span>}
                </div>
                <p className="mt-1 text-xs text-muted">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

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
        <div className="grid gap-2 sm:grid-cols-2">
          {([["messageVi", "Lời nhắn bảo trì (VI)"], ["messageEn", "Maintenance message (EN)"]] as const).map(([k, label]) => (
            <label key={k} className="space-y-1 text-xs text-muted">
              <span>{label}</span>
              <input value={maint[k]} maxLength={240} onChange={(e) => setMaint((m) => ({ ...m, [k]: e.target.value }))} className="input bg-[#171020] text-sm" />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Khi bảo trì, chỉ quản trị viên vào được ứng dụng. Trang công khai và trang đăng nhập vẫn mở. Thay đổi ở trang này có hiệu lực trong tối đa 30 giây.</p>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Giới hạn</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(LIMIT_LABELS).map(([k, label]) => (
            <label key={k} className="space-y-1 text-xs text-muted">
              <span>{label}</span>
              <input
                type="number"
                value={limits[k] ?? ""}
                onChange={(e) => setLimits((l) => ({ ...l, [k]: Number(e.target.value) }))}
                className="input bg-[#171020] text-sm tabular-nums"
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={async () => {
            try {
              await adminFetch("/api/admin/flags", { method: "POST", body: JSON.stringify({ kind: "limits", limits }) });
              setMsg("Đã lưu giới hạn.");
              await load();
            } catch {
              setMsg("Không lưu được: có giá trị ngoài khoảng cho phép.");
            }
          }}
          className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]"
        >
          Lưu giới hạn
        </button>
      </div>
    </div>
  );
}
