"use client";
import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";

type OverviewData = {
  stats: Record<string, number>;
  funnel: Record<string, number>;
  series30d: { d: string; signups: number; minutes: number; ai_calls: number }[];
  tables: { name: string; approx_rows: number }[];
  providers: { id: string; kind: string; name: string; enabled: boolean; health_status: string }[];
};

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<OverviewData>("/api/admin/overview")
      .then(setData)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <p className="text-sm text-red-300">{err}</p>;
  if (!data) return <div className="h-64 animate-pulse rounded-3xl bg-[#2A1B37]" />;

  const s = data.stats;
  const maxMin = Math.max(1, ...data.series30d.map((x) => x.minutes));

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Tổng quan hệ thống</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ["Tổng người dùng", s.total_users, "#F6EDDF"],
          ["Mới (7 ngày)", s.new_week, "#CFA55B"],
          ["Hoạt động (7 ngày)", s.wau, "#5FB3A1"],
          ["GV chờ duyệt", s.pending_teachers, "#C55D8A"],
          ["Báo cáo mở", s.open_reports, "#C55D8A"],
          ["Tổng phút tập", s.total_minutes, "#EED9A4"],
          ["Bài đã học", s.lessons_done, "#5FB3A1"],
          ["Lớp hoạt động", s.active_classes, "#CFA55B"],
          ["Lượt AI hôm nay", s.ai_today, "#EED9A4"],
          ["Ước tính chi AI ($)", s.aiEstCostUsd, "#C55D8A"],
        ].map(([lbl, val, col]) => (
          <div key={String(lbl)} className="rounded-2xl border border-white/10 bg-[#2A1B37] p-4">
            <div className="font-display text-2xl font-bold tabular-nums" style={{ color: String(col) }}>
              {val}
            </div>
            <div className="mt-1 text-xs text-muted">{lbl}</div>
          </div>
        ))}
      </div>

      {/* Flat 30-day bar chart (practice minutes) */}
      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
        <h2 className="mb-3 text-sm font-semibold text-[#EED9A4]">Phút luyện tập 30 ngày</h2>
        <div className="flex h-28 items-end gap-1">
          {data.series30d.map((pt) => (
            <div
              key={pt.d}
              title={`${pt.d}: ${pt.minutes}m · ${pt.signups} new · ${pt.ai_calls} AI`}
              className="flex-1 bg-[#CFA55B]"
              style={{ height: `${Math.max(4, (pt.minutes / maxMin) * 100)}%` }}
            />
          ))}
        </div>
      </div>

      {/* Funnel & DB Health */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#EED9A4]">Phễu tăng trưởng &amp; Kích hoạt (Growth Funnel)</h2>
          <div className="space-y-2.5 text-xs">
            {(() => {
              const base = Math.max(1, Number(data.funnel.signed_up ?? 0));
              const rows: [string, number, string][] = [
                ["1. Đăng ký tài khoản", Number(data.funnel.signed_up ?? 0), "#F6EDDF"],
                ["2. Hoàn tất onboarding", Number(data.funnel.onboarded ?? 0), "#EED9A4"],
                ["3. Hoàn thành ≥ 1 bài học", Number(data.funnel.lesson_1 ?? 0), "#5FB3A1"],
                ["4. Đã thu âm bản ghi", Number(data.funnel.recorded_audio ?? 0), "#CFA55B"],
                ["5. Tập ≥ 2 ngày (Streak)", Number(data.funnel.practiced_2d ?? 0), "#5FB3A1"],
                ["6. Hoạt động 7 ngày qua (WAU)", Number(data.funnel.wau ?? 0), "#CFA55B"],
                ["7. Thi đạt Cấp 1", Number(data.funnel.passed_l1 ?? 0), "#5FB3A1"],
                ["8. Giáo viên đã duyệt", Number(data.funnel.approved_teachers ?? 0), "#C55D8A"],
              ];
              return rows.map(([lbl, val, col]) => {
                const pct = Math.round((val / base) * 100);
                return (
                  <div key={lbl} className="space-y-1 rounded-xl bg-[#171020] px-3 py-2 tabular-nums">
                    <div className="flex justify-between">
                      <span>{lbl}</span>
                      <span>
                        <b style={{ color: col }}>{val}</b>{" "}
                        <span className="text-muted">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: col }} />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
          <h2 className="mb-3 text-sm font-semibold text-[#EED9A4]">Sức khoẻ bảng CSDL</h2>
          <div className="thin-scroll max-h-48 space-y-1.5 overflow-y-auto text-xs">
            {data.tables.map((tb) => (
              <div key={tb.name} className="flex justify-between rounded-lg bg-[#171020] px-3 py-1.5 tabular-nums">
                <span className="font-mono">{tb.name}</span>
                <span className="text-muted">{tb.approx_rows} rows</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
