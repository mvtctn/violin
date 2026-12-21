"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n-client";
import { TEACHER_CODE, TEACHER_CODE_VERSION } from "@/content/legal/teacher-code";

type AppFile = { id: string; kind: string; mime: string; size_bytes: number };

type AppForm = {
  fullName: string;
  displayName: string;
  city: string;
  languages: string[];
  phone: string;
  school: string;
  teacherName: string;
  studyYears: number;
  degrees: string;
  achievements: string;
  teachingYears: number;
  audiences: string[];
  levels: string[];
  formats: string[];
  workplace: string;
  methodBio: string;
  videoUrl: string;
  commitTruth: boolean;
  commitCodeOfConduct: boolean;
  commitReviewConsent: boolean;
  codeVersion: string;
};

type ApplyResp = {
  teacherStatus: string;
  teacherGraceUntil: string | null;
  onboarded: boolean;
  isMinor: boolean;
  suspended: boolean;
  defaults: { displayName: string; city: string };
  eligible: boolean;
  ineligibleReason: string | null;
  nextEligibleAt: string | null;
  submitsLast30d: number;
  openApp: {
    id: string;
    status: string;
    form: Partial<AppForm>;
    decision_reason: string | null;
    version: number;
    submitted_at: string | null;
    files: AppFile[];
  } | null;
  lastClosedApp: {
    id: string;
    status: string;
    decision_reason: string | null;
    reviewed_at: string | null;
  } | null;
};

const EMPTY_FORM: AppForm = {
  fullName: "",
  displayName: "",
  city: "",
  languages: ["vi"],
  phone: "",
  school: "",
  teacherName: "",
  studyYears: 4,
  degrees: "",
  achievements: "",
  teachingYears: 1,
  audiences: ["adults"],
  levels: ["l1", "l2"],
  formats: ["online"],
  workplace: "",
  methodBio: "",
  videoUrl: "",
  commitTruth: false,
  commitCodeOfConduct: false,
  commitReviewConsent: false,
  codeVersion: TEACHER_CODE_VERSION,
};

const ALL_LEVELS = ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8"];

export function TeacherApplyWizard() {
  const lang = useLang();
  const en = lang === "en";
  const code = en ? TEACHER_CODE.en : TEACHER_CODE.vi;

  const [state, setState] = useState<ApplyResp | null>(null);
  const [form, setForm] = useState<AppForm>(EMPTY_FORM);
  const [files, setFiles] = useState<AppFile[]>([]);
  const [step, setStep] = useState(0);
  const [uploadKind, setUploadKind] = useState<"certificate" | "degree" | "workplace" | "other">("certificate");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/teach/apply", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const d: ApplyResp = await res.json();
      setState(d);
      if (d.openApp) {
        setForm({
          ...EMPTY_FORM,
          displayName: d.defaults.displayName,
          city: d.defaults.city,
          ...(d.openApp.form ?? {}),
          codeVersion: TEACHER_CODE_VERSION,
        });
        setFiles(d.openApp.files ?? []);
      } else {
        setForm((prev) => ({
          ...prev,
          displayName: prev.displayName || d.defaults.displayName,
          city: prev.city || d.defaults.city,
        }));
      }
      loadedRef.current = true;
    } catch {
      setErr(en ? "Failed to load application." : "Không tải được đơn đăng ký.");
    }
  }, [en]);

  useEffect(() => {
    void load();
  }, [load]);

  const editable =
    !!state &&
    state.teacherStatus !== "approved" &&
    !state.isMinor &&
    state.onboarded &&
    !state.suspended &&
    state.openApp?.status !== "submitted" &&
    (state.eligible || state.openApp?.status === "needs_info" || state.openApp?.status === "draft");

  // Auto-save draft 1.2s after changes
  const scheduleSave = useCallback(
    (next: AppForm) => {
      if (!editable || !loadedRef.current) return;
      if (draftTimer.current) clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(async () => {
        setSaving(true);
        try {
          await api("/api/teach/apply", "POST", { action: "saveDraft", form: next });
          setSavedAt(new Date().toLocaleTimeString());
        } catch {
          /* silent */
        } finally {
          setSaving(false);
        }
      }, 1200);
    },
    [editable],
  );

  const patch = <K extends keyof AppForm>(key: K, val: AppForm[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      scheduleSave(next);
      return next;
    });
  };

  const toggleArr = (key: "languages" | "audiences" | "levels" | "formats", val: string) => {
    const cur = form[key];
    const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
    patch(key, next);
  };

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErr(en ? "File must be <= 2 MB." : "File phải ≤ 2 MB.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", uploadKind);
      const res = await fetch("/api/teach/apply/files", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errCode = body?.error;
        if (errCode === "invalid_file_type") {
          setErr(en ? "Only real PDF, JPG, PNG, or WebP files are allowed." : "Chỉ chấp nhận file PDF, JPG, PNG hoặc WebP thật.");
        } else if (errCode === "max_files_reached") {
          setErr(en ? "Maximum 3 files per application." : "Tối đa 3 file cho mỗi đơn.");
        } else {
          setErr(en ? "Upload failed." : "Tải file thất bại.");
        }
        return;
      }
      setFiles(body.files ?? []);
      setMsg(en ? "Evidence uploaded." : "Đã tải file minh chứng.");
    } finally {
      setBusy(false);
    }
  };

  const removeFile = async (fileId: string) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/teach/apply/files?fileId=${encodeURIComponent(fileId)}`, { method: "DELETE" });
      if (res.ok) {
        const body = await res.json();
        setFiles(body.files ?? []);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitApp = async () => {
    setErr(null);
    setMsg(null);
    if (!form.videoUrl.trim() && files.length === 0) {
      setErr(en ? "Provide at least a video link or 1 evidence file." : "Cần ít nhất 1 link video hoặc 1 file minh chứng.");
      setStep(3);
      return;
    }
    if (!form.commitTruth || !form.commitCodeOfConduct || !form.commitReviewConsent) {
      setErr(en ? "Please accept all commitments." : "Vui lòng đánh dấu đủ cả 3 cam kết.");
      setStep(4);
      return;
    }
    if (form.methodBio.trim().length < 200) {
      setErr(en ? "Teaching method bio must be at least 200 characters." : "Giới thiệu phương pháp dạy cần tối thiểu 200 ký tự.");
      setStep(2);
      return;
    }
    setBusy(true);
    try {
      await api("/api/teach/apply", "POST", { action: "submit", form });
      setMsg(en ? "Application submitted for admin review." : "Đã gửi đơn đăng ký! Admin sẽ xét duyệt trong 1–3 ngày làm việc.");
      await load();
    } catch (e) {
      const raw = e instanceof Error ? e.message : "";
      if (raw.includes("evidence_required")) {
        setErr(en ? "Provide a video link or evidence file." : "Cần ít nhất 1 link video hoặc 1 file minh chứng.");
      } else if (raw.includes("cooldown_7d")) {
        setErr(en ? "Please wait 7 days after a rejection before reapplying." : "Cần đợi 7 ngày sau lần từ chối trước khi nộp lại.");
      } else if (raw.includes("rate_limit_30d")) {
        setErr(en ? "Maximum 3 submissions per 30 days." : "Tối đa 3 lần nộp đơn trong 30 ngày.");
      } else {
        setErr(en ? "Please complete all required fields." : "Vui lòng kiểm tra và điền đủ các mục bắt buộc.");
      }
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/teach/apply", "POST", { action: "withdraw" });
      setMsg(en ? "Application withdrawn." : "Đã rút đơn.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!state) {
    return <div className="p-8 text-center text-sm text-muted">{en ? "Loading..." : "Đang tải..."}</div>;
  }

  if (state.teacherStatus === "approved") {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-[#5FB3A1]/40 bg-[#2A1B37] p-8 text-center space-y-4">
        <div className="inline-block rounded-full bg-[#5FB3A1] px-4 py-1 text-xs font-bold text-[#171020]">
          ✓ {en ? "Approved Teacher" : "Giáo viên đã được duyệt"}
        </div>
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">
          {en ? "Your teaching workspace is open!" : "Khu giáo viên của bạn đã sẵn sàng!"}
        </h1>
        <Link href="/teach" className="inline-block rounded-full bg-[#CFA55B] px-6 py-2.5 text-sm font-bold text-[#171020]">
          {en ? "Go to Teach Dashboard" : "Vào khu Dạy học"}
        </Link>
      </div>
    );
  }

  if (state.isMinor) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">
          {en ? "Adults only" : "Chỉ dành cho người từ 16 tuổi trở lên"}
        </h1>
        <p className="text-sm text-muted">
          {en ? "Accounts under 16 cannot apply as teachers on Violit." : "Tài khoản dưới 16 tuổi chưa thể đăng ký làm giáo viên trên Violit."}
        </p>
      </div>
    );
  }

  if (state.openApp?.status === "submitted") {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-[#CFA55B]/40 bg-[#2A1B37] p-8 text-center space-y-4">
        <div className="inline-block rounded-full bg-[#CFA55B] px-4 py-1 text-xs font-bold text-[#171020]">
          {en ? "Under Review" : "Đang chờ duyệt"}
        </div>
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">
          {en ? "Application submitted" : "Đã gửi đơn đăng ký giáo viên"}
        </h1>
        <p className="text-sm text-muted">
          {en
            ? "Submitted applications are usually reviewed within 1–3 business days. You can continue learning as a student in the meantime."
            : "Đơn thường được xử lý trong 1–3 ngày làm việc. Bạn vẫn có thể học như học viên trong lúc chờ duyệt."}
        </p>
        {state.openApp.submitted_at && (
          <div className="text-xs text-[#EED9A4] tabular-nums">
            {en ? "Submitted at:" : "Thời điểm gửi:"} {new Date(state.openApp.submitted_at).toLocaleString()}
          </div>
        )}
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/learn" className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]">
            {en ? "Continue learning" : "Tiếp tục học"}
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => void withdraw()}
            className="rounded-full border border-white/20 px-5 py-2 text-xs text-muted hover:text-[#F6EDDF]"
          >
            {en ? "Withdraw application" : "Rút đơn"}
          </button>
        </div>
      </div>
    );
  }

  if (!editable && state.ineligibleReason === "not_onboarded") {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">
          {en ? "Complete onboarding first" : "Hoàn tất thiết lập ban đầu trước"}
        </h1>
        <Link href="/welcome" className="inline-block rounded-full bg-[#CFA55B] px-6 py-2.5 text-sm font-bold text-[#171020]">
          {en ? "Go to onboarding" : "Tới trang /welcome"}
        </Link>
      </div>
    );
  }

  if (!editable) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">
          {en ? "Cannot apply right now" : "Chưa thể nộp đơn lúc này"}
        </h1>
        <p className="text-sm text-muted">
          {state.ineligibleReason === "cooldown_7d" && state.nextEligibleAt
            ? en
              ? `You can reapply after ${new Date(state.nextEligibleAt).toLocaleDateString()}.`
              : `Bạn có thể nộp lại sau ngày ${new Date(state.nextEligibleAt).toLocaleDateString()}.`
            : state.ineligibleReason === "rate_limit_30d"
              ? en
                ? "Maximum 3 submissions per 30 days reached."
                : "Bạn đã đạt giới hạn 3 lần nộp đơn trong 30 ngày."
              : en
                ? "Your account is currently ineligible to submit an application."
                : "Tài khoản của bạn hiện không đủ điều kiện nộp đơn."}
        </p>
        {state.lastClosedApp?.decision_reason && (
          <div className="rounded-2xl bg-[#171020] p-3 text-left text-xs text-[#F6EDDF]/85">
            <b>{en ? "Reason:" : "Lý do:"}</b> {state.lastClosedApp.decision_reason}
          </div>
        )}
      </div>
    );
  }

  const steps = en
    ? ["Personal", "Education", "Teaching", "Evidence", "Code", "Review"]
    : ["Cá nhân", "Chuyên môn", "Giảng dạy", "Minh chứng", "Cam kết", "Xem lại"];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">
            {en ? "Teacher Application" : "Đơn đăng ký làm giáo viên"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {en
              ? "Every teacher on Violit is reviewed and approved by an admin."
              : "Mọi giáo viên trên Violit đều được admin duyệt trước khi mở khu dạy học."}
          </p>
        </div>
        <span className="text-xs text-muted">
          {saving ? (en ? "Saving draft..." : "Đang lưu nháp...") : savedAt ? (en ? `Saved ${savedAt}` : `Đã lưu nháp ${savedAt}`) : ""}
        </span>
      </div>

      {state.openApp?.status === "needs_info" && (
        <div className="rounded-2xl border border-[#CFA55B] bg-[#2A1B37] p-4 text-sm text-[#EED9A4]">
          <b>{en ? "Additional info requested:" : "Admin yêu cầu bổ sung:"}</b>{" "}
          {state.openApp.decision_reason || (en ? "Please update and resubmit." : "Vui lòng cập nhật và gửi lại.")}
        </div>
      )}

      {/* Progress steps */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {steps.map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            onClick={() => setStep(idx)}
            className={`rounded-full px-2 py-1.5 text-xs font-semibold transition ${
              step === idx
                ? "bg-[#CFA55B] text-[#171020]"
                : idx < step
                  ? "bg-[#5FB3A1]/25 text-[#5FB3A1]"
                  : "bg-[#2A1B37] text-muted"
            }`}
          >
            {idx + 1}. {lbl}
          </button>
        ))}
      </div>

      {err && <div className="rounded-2xl border border-red-400/40 bg-red-950/30 p-3 text-sm text-red-200">{err}</div>}
      {msg && <div className="rounded-2xl border border-[#5FB3A1]/40 bg-[#5FB3A1]/10 p-3 text-sm text-[#5FB3A1]">{msg}</div>}

      <div className="space-y-4 rounded-3xl border border-white/10 bg-[#2A1B37] p-6">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{en ? "1. Personal information" : "1. Thông tin cá nhân"}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Full legal name (admin-only)" : "Họ và tên (chỉ admin thấy)"} *</span>
                <input value={form.fullName} onChange={(e) => patch("fullName", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Public teaching name" : "Tên hiển thị khi dạy"} *</span>
                <input value={form.displayName} onChange={(e) => patch("displayName", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "City / Province" : "Thành phố / Tỉnh"} *</span>
                <input value={form.city} onChange={(e) => patch("city", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Phone (optional, admin-only)" : "Số điện thoại (tuỳ chọn, chỉ admin thấy)"}</span>
                <input value={form.phone} onChange={(e) => patch("phone", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-muted">{en ? "Teaching languages" : "Ngôn ngữ dạy"} *</div>
              <div className="flex flex-wrap gap-2">
                {[["vi", "Tiếng Việt"], ["en", "English"], ["other", en ? "Other" : "Khác"]].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleArr("languages", k)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold ${form.languages.includes(k) ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{en ? "2. Musical education" : "2. Trình độ chuyên môn"}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "School / Conservatory" : "Trường / Nhạc viện"} *</span>
                <input value={form.school} onChange={(e) => patch("school", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Primary violin teacher" : "Thầy/cô đã dạy"}</span>
                <input value={form.teacherName} onChange={(e) => patch("teacherName", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Years studying violin" : "Số năm học violin"} *</span>
                <input type="number" min={0} max={60} value={form.studyYears} onChange={(e) => patch("studyYears", Number(e.target.value) || 0)} className="input bg-[#171020] text-sm" />
              </label>
            </div>
            <label className="block space-y-1 text-xs text-muted">
              <span>{en ? "Degrees / certificates" : "Bằng cấp / chứng chỉ (nếu có)"}</span>
              <textarea rows={2} value={form.degrees} onChange={(e) => patch("degrees", e.target.value)} className="input bg-[#171020] text-sm" />
            </label>
            <label className="block space-y-1 text-xs text-muted">
              <span>{en ? "Performance experience / awards" : "Thành tích / kinh nghiệm biểu diễn"}</span>
              <textarea rows={3} value={form.achievements} onChange={(e) => patch("achievements", e.target.value)} className="input bg-[#171020] text-sm" />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{en ? "3. Teaching experience" : "3. Kinh nghiệm giảng dạy"}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Years teaching" : "Số năm dạy"} *</span>
                <input type="number" min={0} max={60} value={form.teachingYears} onChange={(e) => patch("teachingYears", Number(e.target.value) || 0)} className="input bg-[#171020] text-sm" />
              </label>
              <label className="block space-y-1 text-xs text-muted">
                <span>{en ? "Where you teach / taught" : "Nơi đã hoặc đang dạy"} *</span>
                <input value={form.workplace} onChange={(e) => patch("workplace", e.target.value)} className="input bg-[#171020] text-sm" />
              </label>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-muted">{en ? "Age groups" : "Đối tượng dạy"} *</div>
              <div className="flex flex-wrap gap-2">
                {[["kids", en ? "Kids" : "Trẻ em"], ["teens", en ? "Teens" : "Thiếu niên"], ["adults", en ? "Adults" : "Người lớn"]].map(([k, lbl]) => (
                  <button key={k} type="button" onClick={() => toggleArr("audiences", k)} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${form.audiences.includes(k) ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-muted">{en ? "Violit levels (1–8)" : "Trình độ dạy (cấp 1–8)"} *</div>
              <div className="flex flex-wrap gap-2">
                {ALL_LEVELS.map((lv) => (
                  <button key={lv} type="button" onClick={() => toggleArr("levels", lv)} className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${form.levels.includes(lv) ? "bg-[#5FB3A1] text-[#171020]" : "bg-[#171020] text-muted"}`}>
                    {lv}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs text-muted">{en ? "Format" : "Hình thức"} *</div>
              <div className="flex flex-wrap gap-2">
                {[["online", "Online"], ["in_person", en ? "In-person" : "Trực tiếp"]].map(([k, lbl]) => (
                  <button key={k} type="button" onClick={() => toggleArr("formats", k)} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${form.formats.includes(k) ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <label className="block space-y-1 text-xs text-muted">
              <span>{en ? "Teaching method (200–1000 characters)" : "Giới thiệu phương pháp dạy (200–1000 ký tự)"} *</span>
              <textarea rows={5} maxLength={1000} value={form.methodBio} onChange={(e) => patch("methodBio", e.target.value)} className="input bg-[#171020] text-sm" />
              <span className={`tabular-nums ${form.methodBio.trim().length < 200 ? "text-[#C55D8A]" : "text-[#5FB3A1]"}`}>
                {form.methodBio.trim().length} / 1000
              </span>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{en ? "4. Verification evidence" : "4. Minh chứng chuyên môn"}</h2>
            <div className="rounded-2xl border border-[#C55D8A]/50 bg-[#C55D8A]/10 p-3 text-xs font-semibold text-[#F6EDDF]">
              {en
                ? "DO NOT upload national ID cards, passports, or government ID documents."
                : "KHÔNG tải lên CMND/CCCD, hộ chiếu hay giấy tờ tuỳ thân."}
            </div>
            <label className="block space-y-1 text-xs text-muted">
              <span>{en ? "Video link playing or teaching (YouTube, Drive...)" : "Link video tự chơi hoặc dạy (YouTube, Drive…)"}</span>
              <input value={form.videoUrl} onChange={(e) => patch("videoUrl", e.target.value)} placeholder="https://..." className="input bg-[#171020] text-sm" />
            </label>
            <div className="space-y-2 rounded-2xl bg-[#171020] p-4">
              <div className="text-xs text-muted">
                {en ? "Upload certificates/degrees (max 3 files, PDF/JPG/PNG/WebP, ≤ 2 MB each)" : "Tải lên chứng chỉ/bằng cấp (tối đa 3 file, PDF/JPG/PNG/WebP, ≤ 2 MB/file)"}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={uploadKind} onChange={(e) => setUploadKind(e.target.value as typeof uploadKind)} className="input w-auto bg-[#2A1B37] text-xs">
                  <option value="certificate">{en ? "Certificate" : "Chứng chỉ"}</option>
                  <option value="degree">{en ? "Degree" : "Bằng cấp"}</option>
                  <option value="workplace">{en ? "Workplace letter" : "Xác nhận nơi dạy"}</option>
                  <option value="other">{en ? "Other" : "Khác"}</option>
                </select>
                <label className="cursor-pointer rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020]">
                  {en ? "Choose file" : "Chọn file"}
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" disabled={busy || files.length >= 3} onChange={(e) => void uploadFile(e)} />
                </label>
              </div>
              {files.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  {files.map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-xl bg-[#2A1B37] px-3 py-2 text-xs">
                      <span>{f.kind} · {f.mime} · {(f.size_bytes / 1024).toFixed(0)} KB</span>
                      <button type="button" onClick={() => void removeFile(f.id)} className="text-red-300 hover:underline">
                        {en ? "Remove" : "Xoá"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{code.title}</h2>
            <p className="text-xs text-[#EED9A4]">{code.draftNote}</p>
            <ul className="space-y-2 rounded-2xl bg-[#171020] p-4 text-xs text-[#F6EDDF]/85 list-disc pl-8">
              {code.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <label className="flex items-start gap-2 text-sm text-[#F6EDDF]">
              <input type="checkbox" checked={form.commitTruth} onChange={(e) => patch("commitTruth", e.target.checked)} className="mt-1" />
              <span>{en ? "I confirm all information submitted is truthful and accurate." : "Tôi cam kết mọi thông tin khai báo là đúng sự thật."}</span>
            </label>
            <label className="flex items-start gap-2 text-sm text-[#F6EDDF]">
              <input type="checkbox" checked={form.commitCodeOfConduct} onChange={(e) => patch("commitCodeOfConduct", e.target.checked)} className="mt-1" />
              <span>{en ? "I agree to follow the Violit Teacher Code of Conduct, including child safety rules." : "Tôi tuân thủ Quy tắc ứng xử giáo viên Violit, gồm cả an toàn cho học viên dưới 16 tuổi."}</span>
            </label>
            <label className="flex items-start gap-2 text-sm text-[#F6EDDF]">
              <input type="checkbox" checked={form.commitReviewConsent} onChange={(e) => patch("commitReviewConsent", e.target.checked)} className="mt-1" />
              <span>{en ? "I consent to Violit admins reviewing my application and contacting me for verification." : "Tôi đồng ý để admin xem hồ sơ và liên hệ xác minh."}</span>
            </label>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-sm text-[#F6EDDF]/90">
            <h2 className="font-display text-xl font-bold text-[#F6EDDF]">{en ? "6. Review & Submit" : "6. Xem lại & Gửi"}</h2>
            <div className="grid gap-2 rounded-2xl bg-[#171020] p-4 text-xs sm:grid-cols-2">
              <div><b>{en ? "Full name:" : "Họ tên:"}</b> {form.fullName || "—"}</div>
              <div><b>{en ? "Display name:" : "Tên hiển thị:"}</b> {form.displayName || "—"}</div>
              <div><b>{en ? "City:" : "Thành phố:"}</b> {form.city || "—"}</div>
              <div><b>{en ? "School:" : "Trường:"}</b> {form.school || "—"}</div>
              <div><b>{en ? "Teaching years:" : "Số năm dạy:"}</b> {form.teachingYears}</div>
              <div><b>{en ? "Workplace:" : "Nơi dạy:"}</b> {form.workplace || "—"}</div>
              <div><b>{en ? "Video:" : "Video:"}</b> {form.videoUrl || "—"}</div>
              <div><b>{en ? "Files:" : "File minh chứng:"}</b> {files.length}</div>
            </div>
            <p className="text-xs text-muted">
              {en
                ? "After submitting, you will receive a notification once reviewed (typically 1–3 business days)."
                : "Sau khi gửi, bạn sẽ nhận thông báo khi đơn được duyệt (thường 1–3 ngày làm việc)."}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="rounded-full border border-white/20 px-5 py-2 text-xs text-muted disabled:opacity-30"
          >
            ← {en ? "Back" : "Quay lại"}
          </button>
          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(5, s + 1))}
              className="rounded-full bg-[#CFA55B] px-6 py-2 text-xs font-bold text-[#171020]"
            >
              {en ? "Next" : "Tiếp tục"} →
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void submitApp()}
              className="rounded-full bg-[#5FB3A1] px-6 py-2 text-xs font-bold text-[#171020]"
            >
              {busy ? "..." : en ? "Submit application" : "Gửi đơn đăng ký"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
