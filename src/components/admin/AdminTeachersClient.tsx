"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { useLang } from "@/lib/i18n-client";

type AppItem = {
  id: string;
  user_id: string;
  status: string;
  form: Record<string, unknown>;
  files_meta: { id: string; kind: string; mime: string; size_bytes: number }[];
  submitted_at: string | null;
  reviewed_at: string | null;
  decision_reason: string | null;
  admin_notes: string | null;
  version: number;
  teacher_name: string;
  teacher_status: string;
  account_created_at: string | null;
  active_classes: number;
  reports_count: number;
  waitDays: number;
  isOverdue: boolean;
};

type Stats = { pending: number; overdue: number; needsInfo: number; approved: number };
type AuditRow = { id: string; action: string; target_id: string | null; at: string; actor_name: string };

export function AdminTeachersClient() {
  const en = useLang() === "en";
  const [filter, setFilter] = useState("all");
  const [items, setItems] = useState<AppItem[]>([]);
  const [stats, setStats] = useState<Stats>({ pending: 0, overdue: 0, needsInfo: 0, approved: 0 });
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await adminFetch<{ items: AppItem[]; stats: Stats; audit: AuditRow[] }>(
        `/api/admin/teachers?status=${encodeURIComponent(filter)}`,
      );
      setItems(d.items ?? []);
      if (d.stats) setStats(d.stats);
      setAudit(d.audit ?? []);
      const nextNotes: Record<string, string> = {};
      for (const it of d.items ?? []) nextNotes[it.id] = it.admin_notes ?? "";
      setAdminNotes(nextNotes);
    } catch {
      setErr(en ? "Failed to load queue." : "Không tải được danh sách đơn.");
    }
  }, [filter, en]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, decision: "approved" | "needs_info" | "rejected" | "revoked" | "suspended") => {
    setMsg(null);
    setErr(null);
    try {
      await adminFetch("/api/admin/teachers", {
        method: "PATCH",
        body: JSON.stringify({ action: "decision", id, decision, note: notes[id] ?? "" }),
      });
      setMsg(en ? `Updated: ${decision}` : `Đã cập nhật: ${decision}`);
      await load();
    } catch {
      setErr(en ? "A reason is required for this action." : "Thao tác này bắt buộc ghi lý do/yêu cầu.");
    }
  };

  const saveNote = async (id: string) => {
    setMsg(null);
    try {
      await adminFetch("/api/admin/teachers", {
        method: "PATCH",
        body: JSON.stringify({ action: "saveNotes", id, adminNotes: adminNotes[id] ?? "" }),
      });
      setMsg(en ? "Checklist notes saved." : "Đã lưu ghi chú nội bộ.");
    } catch {
      setErr(en ? "Could not save notes." : "Không lưu được ghi chú.");
    }
  };

  const str = (f: Record<string, unknown>, k: string) => (typeof f?.[k] === "string" && f[k] ? String(f[k]) : "—");
  const arr = (f: Record<string, unknown>, k: string) => (Array.isArray(f?.[k]) ? f[k].join(", ") : "—");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">
          {en ? "Teacher Applications" : "Duyệt đơn giáo viên"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {en ? "Every teacher must be approved here before /teach unlocks. All actions write to admin_audit." : "Giáo viên chỉ được mở /teach sau khi duyệt tại đây. Mọi thao tác đều ghi admin_audit."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [en ? "Pending" : "Chờ duyệt", stats.pending, "#CFA55B"],
          [en ? "> 3 days" : "Chờ > 3 ngày", stats.overdue, "#C55D8A"],
          [en ? "Needs info" : "Cần bổ sung", stats.needsInfo, "#EED9A4"],
          [en ? "Approved" : "Đã duyệt", stats.approved, "#5FB3A1"],
        ].map(([lbl, val, col]) => (
          <div key={String(lbl)} className="rounded-2xl border border-white/10 bg-[#2A1B37] p-4">
            <div className="font-display text-2xl font-bold tabular-nums" style={{ color: String(col) }}>{val}</div>
            <div className="text-xs text-muted">{lbl}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {["all", "submitted", "needs_info", "approved", "rejected"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${filter === st ? "bg-[#CFA55B] text-[#171020]" : "bg-[#2A1B37] text-muted"}`}
          >
            {st}
          </button>
        ))}
      </div>

      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}
      {err && <p className="text-sm text-red-300">{err}</p>}

      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center text-sm text-muted">
            {en ? "No applications in this queue." : "Chưa có đơn nào trong mục này."}
          </div>
        ) : (
          items.map((it) => (
            <div key={it.id} className="space-y-4 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-display text-xl font-bold text-[#F6EDDF]">
                    {it.teacher_name} <span className="text-xs font-normal text-muted">v{it.version}</span>
                  </div>
                  <div className="text-xs text-muted">
                    {str(it.form, "fullName")} · {str(it.form, "city")} · {en ? "Classes:" : "Lớp:"} {it.active_classes} · {en ? "Reports:" : "Báo cáo:"} {it.reports_count}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {it.isOverdue && (
                    <span className="rounded-full bg-[#C55D8A] px-2.5 py-1 text-[10px] font-bold text-white">
                      {en ? `Waiting ${it.waitDays}d` : `Chờ ${it.waitDays} ngày`}
                    </span>
                  )}
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${it.status === "approved" ? "bg-[#5FB3A1] text-[#171020]" : "bg-[#171020] text-[#EED9A4]"}`}>
                    {it.status} ({it.teacher_status})
                  </span>
                </div>
              </div>

              <div className="grid gap-2 rounded-2xl bg-[#171020] p-4 text-xs sm:grid-cols-2">
                <div><b>{en ? "School:" : "Trường:"}</b> {str(it.form, "school")}</div>
                <div><b>{en ? "Teacher:" : "Thầy dạy:"}</b> {str(it.form, "teacherName")}</div>
                <div><b>{en ? "Degrees:" : "Bằng cấp:"}</b> {str(it.form, "degrees")}</div>
                <div><b>{en ? "Workplace:" : "Nơi dạy:"}</b> {str(it.form, "workplace")}</div>
                <div><b>{en ? "Levels:" : "Cấp dạy:"}</b> {arr(it.form, "levels")}</div>
                <div><b>{en ? "Audiences:" : "Đối tượng:"}</b> {arr(it.form, "audiences")}</div>
                <div><b>{en ? "Phone:" : "SĐT:"}</b> {str(it.form, "phone")}</div>
                <div>
                  <b>Video:</b>{" "}
                  {typeof it.form?.videoUrl === "string" && /^https?:\/\//i.test(it.form.videoUrl) ? (
                    <a href={it.form.videoUrl} target="_blank" rel="noreferrer" className="text-[#CFA55B] underline">
                      {it.form.videoUrl}
                    </a>
                  ) : "—"}
                </div>
              </div>

              <p className="rounded-2xl bg-[#171020] p-3 text-xs text-[#F6EDDF]/85 whitespace-pre-wrap">
                {str(it.form, "methodBio")}
              </p>

              {Array.isArray(it.files_meta) && it.files_meta.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {it.files_meta.map((f) => (
                    <a
                      key={f.id}
                      href={`/api/admin/teachers/files/${f.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-[#CFA55B]/40 bg-[#171020] px-3 py-1 text-xs text-[#EED9A4] hover:border-[#CFA55B]"
                    >
                      📎 {f.kind} ({(f.size_bytes / 1024).toFixed(0)} KB)
                    </a>
                  ))}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted">{en ? "Internal checklist / notes (hidden from applicant)" : "Ghi chú & checklist nội bộ (người nộp không thấy)"}</label>
                  <div className="flex gap-2">
                    <input
                      value={adminNotes[it.id] ?? ""}
                      onChange={(e) => setAdminNotes((p) => ({ ...p, [it.id]: e.target.value }))}
                      placeholder={en ? "Identity OK, evidence OK, no risk..." : "Danh tính khớp, minh chứng hợp lệ, không rủi ro..."}
                      className="input bg-[#171020] text-xs"
                    />
                    <button type="button" onClick={() => void saveNote(it.id)} className="rounded-full border border-white/20 px-3 text-xs text-[#F6EDDF]">
                      {en ? "Save" : "Lưu"}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted">{en ? "Decision reason / message to applicant" : "Lý do / yêu cầu gửi cho người nộp"}</label>
                  <input
                    value={notes[it.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [it.id]: e.target.value }))}
                    placeholder={en ? "Required for needs_info, reject, revoke" : "Bắt buộc khi yêu cầu bổ sung, từ chối, thu hồi"}
                    className="input bg-[#171020] text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void decide(it.id, "approved")} className="rounded-full bg-[#5FB3A1] px-4 py-1.5 text-xs font-bold text-[#171020]">
                  ✓ {en ? "Approve" : "Duyệt"}
                </button>
                <button type="button" onClick={() => void decide(it.id, "needs_info")} className="rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020]">
                  {en ? "Request info" : "Yêu cầu bổ sung"}
                </button>
                <button type="button" onClick={() => void decide(it.id, "rejected")} className="rounded-full border border-red-400/40 px-4 py-1.5 text-xs text-red-300">
                  {en ? "Reject" : "Từ chối"}
                </button>
                {it.teacher_status === "approved" && (
                  <>
                    <button type="button" onClick={() => void decide(it.id, "revoked")} className="rounded-full border border-white/20 px-4 py-1.5 text-xs text-muted">
                      {en ? "Revoke" : "Thu hồi"}
                    </button>
                    <button type="button" onClick={() => void decide(it.id, "suspended")} className="rounded-full border border-red-400/40 px-4 py-1.5 text-xs text-red-300">
                      {en ? "Suspend" : "Tạm khoá"}
                    </button>
                  </>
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
