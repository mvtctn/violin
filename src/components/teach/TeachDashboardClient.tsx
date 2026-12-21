"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { COVER_COLORS } from "@/lib/invite";

type ClassSummary = {
  id: string;
  name: string;
  description: string | null;
  level_id: string | null;
  cover_color: string;
  join_mode: string;
  max_students: number;
  archived_at: string | null;
  invite_code: string | null;
  is_owner: boolean;
  students_count: number;
  pending_joins: number;
  pending_grades: number;
  avg_xp: number;
};

type OverviewResp = {
  summary: {
    activeClasses: number;
    totalStudents: number;
    pendingGrades: number;
    pendingJoins: number;
    upcomingDue: number;
    inactive7d: number;
  };
  classes: ClassSummary[];
};

export function TeachDashboardClient({
  canTeach,
  teacherStatus,
  teacherGraceUntil,
  latestApp,
}: {
  canTeach: boolean;
  teacherStatus: string;
  teacherGraceUntil: string | null;
  latestApp: { status: string; submitted_at: string | null; decision_reason: string | null } | null;
}) {
  const t = useT();
  const en = useLang() === "en";
  const router = useRouter();
  const [data, setData] = useState<OverviewResp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [color, setColor] = useState<string>(COVER_COLORS[0]);
  const [joinMode, setJoinMode] = useState<"open" | "approval" | "closed">("open");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!canTeach) return;
    try {
      const res = await fetch("/api/teach/overview", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
    } catch {
      setErr(t("c.errGeneric"));
    }
  }, [canTeach, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canTeach) {
    const appSt = latestApp?.status;
    let heading = en ? "Apply to teach on Violit" : "Đăng ký làm giáo viên Violit";
    let body = en
      ? "Every account starts as a learner. Submit an application with evidence and once approved, the Teach workspace opens."
      : "Mọi tài khoản bắt đầu là Học viên. Nộp đơn kèm minh chứng và sau khi admin duyệt, khu Dạy học sẽ mở.";
    let ctaLabel = en ? "Apply as a teacher" : "Đăng ký làm giáo viên";
    if (appSt === "draft") {
      heading = en ? "You have a draft application" : "Bạn có đơn nháp đang viết dở";
      body = en ? "Continue completing your form and submit for admin review." : "Tiếp tục hoàn thiện bản khai thông tin và gửi để admin duyệt.";
      ctaLabel = en ? "Continue application" : "Tiếp tục điền đơn";
    } else if (appSt === "submitted" || teacherStatus === "pending") {
      heading = en ? "Application under review" : "Đơn đăng ký đang chờ duyệt";
      body = en
        ? "Reviews usually take 1–3 business days. You can continue learning as a student meanwhile."
        : "Đơn thường được xử lý trong 1–3 ngày làm việc. Bạn vẫn có thể học như học viên trong lúc chờ duyệt.";
      ctaLabel = en ? "View application status" : "Xem trạng thái đơn";
    } else if (appSt === "needs_info") {
      heading = en ? "Additional information requested" : "Đơn cần bổ sung thông tin";
      body = latestApp?.decision_reason || (en ? "An admin requested more details or evidence." : "Admin đã yêu cầu bổ sung thêm minh chứng hoặc thông tin.");
      ctaLabel = en ? "Update and resubmit" : "Bổ sung và gửi lại";
    } else if (teacherStatus === "rejected" || appSt === "rejected") {
      heading = en ? "Application was not approved" : "Đơn đăng ký chưa được duyệt";
      body = latestApp?.decision_reason || (en ? "You may revise and reapply after 7 days." : "Bạn có thể chỉnh sửa và nộp lại sau 7 ngày.");
      ctaLabel = en ? "View details" : "Xem chi tiết đơn";
    } else if (teacherStatus === "revoked" || teacherStatus === "suspended") {
      heading = en ? "Teaching access revoked / suspended" : "Quyền giáo viên đã bị tạm dừng / thu hồi";
      body = latestApp?.decision_reason || (en ? "Your classes are currently read-only. Contact support for help." : "Các lớp học hiện chuyển sang chế độ chỉ đọc. Liên hệ hỗ trợ để biết thêm chi tiết.");
      ctaLabel = en ? "View status" : "Xem trạng thái";
    }
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">{heading}</h1>
        <p className="text-sm text-muted">{body}</p>
        {latestApp?.submitted_at && appSt === "submitted" && (
          <p className="text-xs text-[#EED9A4] tabular-nums">
            {new Date(latestApp.submitted_at).toLocaleString()}
          </p>
        )}
        <Link href="/teach/apply" className="inline-block rounded-full bg-[#CFA55B] px-6 py-2.5 text-sm font-bold text-[#171020]">
          {ctaLabel}
        </Link>
      </div>
    );
  }

  const createClass = async () => {
    if (name.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await api<{ id: string }>("/api/teach/classes", "POST", {
        name: name.trim(),
        description: desc.trim() || undefined,
        coverColor: color,
        joinMode,
      });
      setName("");
      setDesc("");
      setShowCreate(false);
      await load();
      router.push(`/teach/${res.id}`);
    } catch {
      setErr(t("c.errSave"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {teacherStatus === "pending" && teacherGraceUntil && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CFA55B]/50 bg-[#2A1B37] px-4 py-3 text-xs text-[#EED9A4]">
          <span>
            {en
              ? `14-day grace period until ${new Date(teacherGraceUntil).toLocaleDateString()}: please submit your teacher verification application to avoid class lock.`
              : `Gia hạn 14 ngày đến ${new Date(teacherGraceUntil).toLocaleDateString()}: vui lòng hoàn thiện đơn xác minh giáo viên để không bị khoá lớp.`}
          </span>
          <Link href="/teach/apply" className="rounded-full bg-[#CFA55B] px-3 py-1 font-bold text-[#171020]">
            {en ? "Complete application" : "Hoàn thiện đơn"}
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">{t("tc.title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("tc.sub")}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-full bg-[#CFA55B] px-5 py-2.5 text-sm font-bold text-[#171020]"
        >
          + {t("tc.createClass")}
        </button>
      </div>

      {showCreate && (
        <div className="rounded-3xl border border-[#CFA55B]/35 bg-[#2A1B37] p-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("cl.namePh")} className="input bg-[#171020]" />
            <select value={joinMode} onChange={(e) => setJoinMode(e.target.value as typeof joinMode)} className="input bg-[#171020] text-sm">
              <option value="open">{t("tc.joinOpen")}</option>
              <option value="approval">{t("tc.joinApproval")}</option>
              <option value="closed">{t("tc.joinClosed")}</option>
            </select>
          </div>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("pf.bio")} className="input bg-[#171020] text-sm" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {COVER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 ${color === c ? "border-[#CFA55B]" : "border-white/20"}`}
                  style={{ backgroundColor: c }}
                  aria-label={c}
                />
              ))}
            </div>
            <button disabled={busy} onClick={() => void createClass()} className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]">
              {t("cl.createBtn")}
            </button>
          </div>
        </div>
      )}

      {err && <p className="text-sm text-red-300">{err}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              [t("tc.statClasses"), data.summary.activeClasses, "#CFA55B"],
              [t("tc.statStudents"), data.summary.totalStudents, "#F6EDDF"],
              [t("tc.statPending"), data.summary.pendingGrades, "#C55D8A"],
              [t("tc.statUpcoming"), data.summary.upcomingDue, "#5FB3A1"],
              [t("tc.statInactive"), data.summary.inactive7d, "#EED9A4"],
            ].map(([lbl, val, col]) => (
              <div key={String(lbl)} className="rounded-2xl border border-white/10 bg-[#2A1B37] p-4">
                <div className="font-display text-3xl font-bold tabular-nums" style={{ color: String(col) }}>
                  {val}
                </div>
                <div className="mt-1 text-xs text-muted">{lbl}</div>
              </div>
            ))}
          </div>

          {(data.summary.pendingGrades > 0 || data.summary.pendingJoins > 0) && (
            <div className="rounded-2xl border border-[#CFA55B]/30 bg-[#171020] p-4">
              <div className="text-xs font-semibold tracking-widest text-[#CFA55B] uppercase">{t("tc.todo")}</div>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                {data.summary.pendingGrades > 0 && (
                  <span className="rounded-full bg-[#C55D8A]/20 px-3 py-1 text-xs font-semibold text-[#F6EDDF]">
                    {t("tc.statPending")}: {data.summary.pendingGrades}
                  </span>
                )}
                {data.summary.pendingJoins > 0 && (
                  <span className="rounded-full bg-[#CFA55B]/20 px-3 py-1 text-xs font-semibold text-[#EED9A4]">
                    {t("tc.pendingJoins")}: {data.summary.pendingJoins}
                  </span>
                )}
              </div>
            </div>
          )}

          {data.classes.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-10 text-center text-sm text-muted">
              {t("tc.noClasses")}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.classes.map((c) => (
                <Link
                  key={c.id}
                  href={`/teach/${c.id}`}
                  className="overflow-hidden rounded-3xl border border-white/10 bg-[#2A1B37] transition hover:border-[#CFA55B]/60"
                >
                  <div className="h-20 p-4" style={{ backgroundColor: c.cover_color }}>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#EED9A4]">
                      <span>{c.archived_at ? t("tc.archived") : c.invite_code ?? ""}</span>
                      {c.pending_grades > 0 && (
                        <span className="rounded-full bg-[#C55D8A] px-2 py-0.5 text-[10px] text-white">
                          {c.pending_grades}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-4">
                    <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{c.name}</h2>
                    {c.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{c.description}</p>}
                    <div className="mt-3 flex items-center justify-between text-xs text-[#F6EDDF]/80 tabular-nums">
                      <span>{c.students_count}/{c.max_students} {t("cl.members")}</span>
                      <span>Ø {c.avg_xp} XP</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
