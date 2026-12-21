"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type Banner = { id: string; text_vi: string; text_en: string; level: string; active: boolean };
type Bc = { id: string; channel: string; title_vi: string; sent_count: number; status: string };

export default function AdminBroadcastsPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [bcs, setBcs] = useState<Bc[]>([]);
  const [bVi, setBVi] = useState("");
  const [bEn, setBEn] = useState("");
  const [tVi, setTVi] = useState("");
  const [tEn, setTEn] = useState("");
  const [bodyVi, setBodyVi] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await adminFetch<{ banners: Banner[]; broadcasts: Bc[] }>("/api/admin/broadcasts");
    setBanners(d.banners);
    setBcs(d.broadcasts);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Banner & Thông báo hàng loạt</h1>
      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Banner toàn site</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={bVi} onChange={(e) => setBVi(e.target.value)} placeholder="Nội dung VI" className="input bg-[#171020] text-sm" />
          <input value={bEn} onChange={(e) => setBEn(e.target.value)} placeholder="Content EN" className="input bg-[#171020] text-sm" />
        </div>
        <button
          type="button"
          onClick={async () => {
            await adminFetch("/api/admin/broadcasts", { method: "POST", body: JSON.stringify({ kind: "createBanner", textVi: bVi, textEn: bEn, level: "info" }) });
            setBVi("");
            setBEn("");
            await load();
          }}
          className="rounded-full bg-[#CFA55B] px-5 py-1.5 text-xs font-bold text-[#171020]"
        >
          Tạo banner
        </button>
        <div className="space-y-1.5 text-xs">
          {banners.map((b) => (
            <div key={b.id} className="flex justify-between rounded-xl bg-[#171020] px-3 py-2">
              <span>{b.text_vi}</span>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch("/api/admin/broadcasts", { method: "POST", body: JSON.stringify({ kind: "toggleBanner", id: b.id, active: !b.active }) });
                  await load();
                }}
                className={b.active ? "text-[#5FB3A1]" : "text-muted"}
              >
                {b.active ? "Active" : "Off"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Gửi thông báo Push (lô tối đa 200)</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={tVi} onChange={(e) => setTVi(e.target.value)} placeholder="Tiêu đề VI" className="input bg-[#171020] text-sm" />
          <input value={tEn} onChange={(e) => setTEn(e.target.value)} placeholder="Title EN" className="input bg-[#171020] text-sm" />
          <input value={bodyVi} onChange={(e) => setBodyVi(e.target.value)} placeholder="Nội dung VI" className="input bg-[#171020] text-sm" />
          <input value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} placeholder="Body EN" className="input bg-[#171020] text-sm" />
        </div>
        <button
          type="button"
          onClick={async () => {
            const confirm = prompt("Gõ XÁC NHẬN để gửi thông báo hàng loạt:");
            if (!confirm) return;
            const r = await adminFetch<{ sentCount: number }>("/api/admin/broadcasts", {
              method: "POST",
              body: JSON.stringify({ kind: "sendBroadcast", channel: "push", audienceRole: "all", titleVi: tVi, titleEn: tEn, bodyVi, bodyEn, confirm }),
            });
            setMsg(`Đã gửi tới ${r.sentCount} người dùng.`);
            await load();
          }}
          className="rounded-full bg-[#C55D8A] px-5 py-2 text-xs font-bold text-white"
        >
          Gửi Push
        </button>
        <div className="space-y-1.5 text-xs">
          {bcs.map((x) => (
            <div key={x.id} className="flex justify-between rounded-xl bg-[#171020] px-3 py-2">
              <span>[{x.channel}] {x.title_vi}</span>
              <span className="text-muted">{x.sent_count} sent</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
