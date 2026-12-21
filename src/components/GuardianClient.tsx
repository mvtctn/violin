"use client";
import { useCallback, useEffect, useState } from "react";
import { useLang } from "@/lib/i18n-client";

type Summary = {
  child_name: string;
  guardian_name: string;
  status: string;
  xp: number;
  total_minutes: number;
  lessons_done: number;
  recordings_count: number;
};

export function GuardianClient({ token }: { token: string }) {
  const en = useLang() === "en";
  const [data, setData] = useState<Summary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/guardian/${token}`, { cache: "no-store" });
    if (!r.ok) {
      setErr(en ? "Management link not found." : "Không tìm thấy liên kết quản lý.");
      return;
    }
    const d = await r.json();
    setData(d.summary);
  }, [en, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (action: "revoke" | "delete") => {
    if (action === "delete" && !confirm(en ? "Permanently delete your child's account and all data?" : "Xoá vĩnh viễn tài khoản và toàn bộ dữ liệu của con?")) return;
    const r = await fetch(`/api/guardian/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (r.ok) {
      setMsg(action === "delete" ? (en ? "Account deleted." : "Đã xoá tài khoản của con.") : (en ? "Consent revoked." : "Đã rút lại sự đồng ý."));
      if (action === "delete") setData(null);
      else void load();
    }
  };

  if (msg && !data) {
    return <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center text-sm text-[#5FB3A1]">{msg}</div>;
  }
  if (err) {
    return <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center text-sm text-red-300">{err}</div>;
  }
  if (!data) return <div className="mx-auto h-56 max-w-xl animate-pulse rounded-3xl bg-[#2A1B37]" />;

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-[#2A1B37] p-6 sm:p-8">
      <div>
        <div className="text-xs font-semibold tracking-widest text-[#CFA55B] uppercase">
          {en ? "Parent / Guardian Portal" : "Trang quản lý dành cho phụ huynh"}
        </div>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#F6EDDF]">{data.child_name}</h1>
        <p className="mt-1 text-xs text-muted">
          {data.guardian_name} · {en ? "Status" : "Trạng thái"}: <b className="text-[#5FB3A1]">{data.status}</b>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["XP", data.xp, "#CFA55B"],
          [en ? "Minutes" : "Phút tập", data.total_minutes, "#5FB3A1"],
          [en ? "Lessons" : "Bài học", data.lessons_done, "#EED9A4"],
          [en ? "Recordings" : "Bản ghi", data.recordings_count, "#C55D8A"],
        ].map(([lbl, v, col]) => (
          <div key={String(lbl)} className="rounded-2xl bg-[#171020] p-4 text-center">
            <div className="font-display text-2xl font-bold tabular-nums" style={{ color: String(col) }}>{v}</div>
            <div className="text-[11px] text-muted">{lbl}</div>
          </div>
        ))}
      </div>

      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="flex flex-wrap gap-3">
        <a href={`/api/guardian/${token}?export=1`} className="rounded-full border border-[#5FB3A1]/50 bg-[#5FB3A1]/15 px-5 py-2 text-xs font-semibold text-[#5FB3A1]">
          {en ? "Download child data (JSON)" : "Tải dữ liệu của con (JSON)"}
        </a>
        {data.status === "granted" && (
          <button type="button" onClick={() => void act("revoke")} className="rounded-full border border-[#CFA55B]/50 px-5 py-2 text-xs font-semibold text-[#EED9A4]">
            {en ? "Revoke consent" : "Rút lại đồng ý"}
          </button>
        )}
        <button type="button" onClick={() => void act("delete")} className="rounded-full bg-red-500/80 px-5 py-2 text-xs font-bold text-white">
          {en ? "Delete all child data" : "Xoá toàn bộ dữ liệu của con"}
        </button>
      </div>
    </div>
  );
}
