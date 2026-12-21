"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { useLang } from "@/lib/i18n-client";

type VerificationItem = {
  id: string;
  user_id: string;
  status: string;
  submitted_at: string;
  reviewed_at: string | null;
  note_to_teacher: string | null;
  evidence_text: string;
  evidence_url: string | null;
  teacher_name: string;
  headline: string;
  experience_years: number | null;
};

type AuditRow = { id: string; action: string; target_id: string | null; at: string; actor_name: string };

export function AdminTeachersClient() {
  const en = useLang() === "en";
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await adminFetch<{ items: VerificationItem[]; audit: AuditRow[] }>("/api/admin/teachers");
      setItems(d.items ?? []);
      setAudit(d.audit ?? []);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, decision: "approved" | "rejected" | "revoked") => {
    setMsg(null);
    try {
      await adminFetch("/api/admin/teachers", {
        method: "PATCH",
        body: JSON.stringify({ id, decision, note: notes[id] ?? "" }),
      });
      setMsg(en ? "Updated." : "Đã cập nhật.");
      await load();
    } catch {
      setMsg(en ? "Reason is required for reject/revoke." : "Cần ghi lý do khi từ chối hoặc thu hồi.");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">
          {en ? "Teacher Verification Queue" : "Hàng chờ xác minh giáo viên"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {en ? "Admin-only console. Every decision is logged in admin_audit." : "Chỉ dành cho quản trị viên. Mọi thao tác đều lưu vào admin_audit."}
        </p>
      </div>

      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center text-sm text-muted">
            {en ? "No verification requests yet." : "Chưa có hồ sơ xác minh nào."}
          </div>
        ) : (
          items.map((it) => (
            <div key={it.id} className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-display text-xl font-bold text-[#F6EDDF]">{it.teacher_name}</div>
                  <div className="text-xs text-muted">
                    {it.headline} {it.experience_years !== null ? `· ${it.experience_years}y` : ""}
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${it.status === "approved" ? "bg-[#5FB3A1] text-[#171020]" : "bg-[#171020] text-[#EED9A4]"}`}>
                  {it.status}
                </span>
              </div>

              <p className="rounded-2xl bg-[#171020] p-3 text-sm text-[#F6EDDF]/85">{it.evidence_text}</p>
              {it.evidence_url && (
                <a href={it.evidence_url} target="_blank" rel="noreferrer" className="inline-block text-xs text-[#CFA55B] underline">
                  {it.evidence_url}
                </a>
              )}

              <input
                value={notes[it.id] ?? ""}
                onChange={(e) => setNotes((p) => ({ ...p, [it.id]: e.target.value }))}
                placeholder={en ? "Note / reason (required for reject or revoke)" : "Ghi chú / lý do (bắt buộc khi từ chối hoặc thu hồi)"}
                className="input bg-[#171020] text-sm"
              />

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void decide(it.id, "approved")} className="rounded-full bg-[#5FB3A1] px-4 py-1.5 text-xs font-bold text-[#171020]">
                  ✓ {en ? "Approve" : "Duyệt"}
                </button>
                <button type="button" onClick={() => void decide(it.id, "rejected")} className="rounded-full border border-red-400/40 px-4 py-1.5 text-xs text-red-300">
                  {en ? "Reject" : "Từ chối"}
                </button>
                {it.status === "approved" && (
                  <button type="button" onClick={() => void decide(it.id, "revoked")} className="rounded-full border border-white/20 px-4 py-1.5 text-xs text-muted">
                    {en ? "Revoke" : "Thu hồi"}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {audit.length > 0 && (
        <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
          <h2 className="mb-3 font-semibold text-[#EED9A4]">admin_audit</h2>
          <div className="space-y-1.5 text-xs">
            {audit.map((a) => (
              <div key={a.id} className="flex justify-between rounded-xl bg-[#171020] px-3 py-2">
                <span><b>{a.actor_name}</b> · {a.action}</span>
                <span className="text-muted tabular-nums">{new Date(a.at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
