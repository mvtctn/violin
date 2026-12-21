"use client";
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type ReportRow = { id: string; target_type: string; target_id: string; reason: string; status: string; reporter_name: string };
type ClassRow = { id: string; name: string; teacher_name: string; students_count: number; archived_at: string | null };

export default function AdminReportsPage() {
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);

  const load = useCallback(async () => {
    const d = await adminFetch<{ reports: ReportRow[]; classes: ClassRow[] }>("/api/admin/reports");
    setReports(d.reports);
    setClasses(d.classes);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Báo cáo vi phạm & Lớp học</h1>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-2.5">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Báo cáo nội dung</h2>
        {reports.length === 0 ? (
          <p className="text-xs text-muted">Không có báo cáo nào.</p>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171020] p-3 text-xs">
              <div>
                <b className="text-[#C55D8A]">{r.target_type}</b> · {r.reason} <span className="text-muted">({r.status})</span>
              </div>
              {r.status === "open" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await adminFetch("/api/admin/reports", { method: "POST", body: JSON.stringify({ kind: "resolveReport", reportId: r.id, status: "dismissed" }) });
                      await load();
                    }}
                    className="rounded-full border border-white/20 px-3 py-1"
                  >
                    Bỏ qua
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminFetch("/api/admin/reports", { method: "POST", body: JSON.stringify({ kind: "resolveReport", reportId: r.id, status: "hidden" }) });
                      await load();
                    }}
                    className="rounded-full bg-red-500/80 px-3 py-1 font-bold text-white"
                  >
                    Ẩn nội dung
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[#EED9A4]">Tất cả lớp học</h2>
        {classes.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#171020] px-3 py-2 text-xs">
            <span><b>{c.name}</b> · GV: {c.teacher_name} · {c.students_count} HV</span>
            {!c.archived_at ? (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm("Lưu trữ lớp này?")) return;
                  await adminFetch("/api/admin/reports", { method: "POST", body: JSON.stringify({ kind: "archiveClass", classId: c.id }) });
                  await load();
                }}
                className="text-red-300 hover:underline"
              >
                Lưu trữ
              </button>
            ) : (
              <span className="text-muted">Đã lưu trữ</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
