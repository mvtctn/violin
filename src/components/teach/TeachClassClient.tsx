"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n-client";
import { COVER_COLORS } from "@/lib/invite";

type TabKey = "overview" | "students" | "assignments" | "grading" | "gradebook" | "schedule" | "announcements" | "settings" | "audit";

type ClassDetail = {
  classInfo: {
    id: string;
    name: string;
    description: string | null;
    level_id: string | null;
    cover_color: string;
    max_students: number;
    join_mode: "open" | "approval" | "closed";
    schedule_note: string | null;
    invite_code: string | null;
    co_teacher_code: string | null;
    teacher_id: string;
    archived_at: string | null;
    isOwner: boolean;
  };
  members: {
    user_id: string;
    role: string;
    member_role: string;
    status: string;
    nickname: string | null;
    display_name: string;
    avatar_data: string | null;
    xp: number;
    streak: number;
    total_minutes: number;
    is_minor?: boolean;
    last_practice_date: string | null;
    lessons_done: number;
    minutes_7d: number;
    avg_grade: number | null;
  }[];
  assignments: {
    id: string;
    title: string;
    song_id: string | null;
    lesson_id: string | null;
    target_bpm: number | null;
    instructions: string | null;
    max_attempts: number;
    due_date: string | null;
  }[];
  submissions: {
    id: string;
    assignment_id: string;
    user_id: string;
    recording_id: string | null;
    grade: number | null;
    rubric_pitch: number | null;
    rubric_rhythm: number | null;
    rubric_tone: number | null;
    rubric_posture: number | null;
    feedback_note: string | null;
    student_name: string;
    comments_count: number;
    created_at: string;
  }[];
  announcements: { id: string; body: string; pinned: boolean; created_at: string; author_name: string }[];
  events: { id: string; title: string; note: string | null; duration_min: number; starts_at: string }[];
  attendance: { event_id: string; user_id: string; status: string }[];
  audit: { id: string; action: string; target_id: string | null; at: string; actor_name: string }[];
};

export function TeachClassClient({ classId }: { classId: string }) {
  const t = useT();
  const [data, setData] = useState<ClassDetail | null>(null);
  const [tab, setTab] = useState<TabKey>("overview");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [searchSt, setSearchSt] = useState("");
  const [copied, setCopied] = useState(false);

  // Assignment form
  const [asTitle, setAsTitle] = useState("");
  const [asBpm, setAsBpm] = useState(80);
  const [asDue, setAsDue] = useState("");
  const [asNote, setAsNote] = useState("");

  // Grading state
  const [selSubId, setSelSubId] = useState<string | null>(null);
  const [rPitch, setRPitch] = useState(20);
  const [rRhythm, setRRhythm] = useState(20);
  const [rTone, setRTone] = useState(20);
  const [rPosture, setRPosture] = useState(20);
  const [rFeedback, setRFeedback] = useState("");

  // Event & announcement state
  const [evTitle, setEvTitle] = useState("");
  const [evStart, setEvStart] = useState("");
  const [evWeeks, setEvWeeks] = useState(1);
  const [annBody, setAnnBody] = useState("");

  // Settings state
  const [setName, setSetName] = useState("");
  const [setDesc, setSetDesc] = useState("");
  const [setMode, setSetMode] = useState<"open" | "approval" | "closed">("open");
  const [setMax, setSetMax] = useState(40);
  const [setColor, setSetColor] = useState<string>(COVER_COLORS[0]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/teach/classes/${classId}`, { cache: "no-store" });
      if (!res.ok) {
        setErr(res.status === 403 ? t("cl.forbidden") : t("c.errGeneric"));
        return;
      }
      const d = (await res.json()) as ClassDetail;
      setData(d);
      setSetName(d.classInfo.name);
      setSetDesc(d.classInfo.description ?? "");
      setSetMode(d.classInfo.join_mode);
      setSetMax(d.classInfo.max_students);
      setSetColor(d.classInfo.cover_color);
      if (!selSubId && d.submissions[0]) {
        const s = d.submissions[0];
        setSelSubId(s.id);
        setRPitch(s.rubric_pitch ?? 20);
        setRRhythm(s.rubric_rhythm ?? 20);
        setRTone(s.rubric_tone ?? 20);
        setRPosture(s.rubric_posture ?? 20);
        setRFeedback(s.feedback_note ?? "");
      }
    } catch {
      setErr(t("c.errGeneric"));
    }
  }, [classId, selSubId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (payload: Record<string, unknown>, okText?: string) => {
    setErr(null);
    setMsg(null);
    try {
      await api(`/api/teach/classes/${classId}`, "PATCH", payload);
      if (okText) setMsg(okText);
      await load();
    } catch {
      setErr(t("c.errSave"));
    }
  };

  if (err && !data) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center">
        <p className="text-red-300">{err}</p>
        <Link href="/teach" className="mt-4 inline-block text-sm text-[#CFA55B] hover:underline">
          ← {t("tc.title")}
        </Link>
      </div>
    );
  }
  if (!data) return <div className="card h-64 animate-pulse" />;

  const cls = data.classInfo;
  const students = data.members.filter((m) => m.role === "student" && m.status === "active");
  const pendingJoins = data.members.filter((m) => m.status === "pending");
  const filteredStudents = students.filter((s) =>
    `${s.nickname ?? ""} ${s.display_name}`.toLowerCase().includes(searchSt.trim().toLowerCase()),
  );
  const subMap = new Map(data.submissions.map((s) => [`${s.user_id}:${s.assignment_id}`, s]));
  const attMap = new Map(data.attendance.map((a) => [`${a.event_id}:${a.user_id}`, a.status]));
  const activeSub = data.submissions.find((s) => s.id === selSubId) ?? null;

  const avgMin7d = students.length ? Math.round(students.reduce((a, s) => a + s.minutes_7d, 0) / students.length) : 0;
  const attention = students.filter((s) => s.minutes_7d === 0 || (s.avg_grade !== null && s.avg_grade < 60));

  const tabs: { id: TabKey; label: string }[] = [
    { id: "overview", label: t("tc.tabOverview") },
    { id: "students", label: `${t("tc.tabStudents")} (${students.length})` },
    { id: "assignments", label: t("tc.tabAssignments") },
    { id: "grading", label: t("tc.tabGrading") },
    { id: "gradebook", label: t("tc.tabGradebook") },
    { id: "schedule", label: t("tc.tabSchedule") },
    { id: "announcements", label: t("tc.tabAnnouncements") },
    { id: "settings", label: t("tc.tabSettings") },
    { id: "audit", label: t("tc.tabAudit") },
  ];

  const selectSub = (id: string) => {
    setSelSubId(id);
    const s = data.submissions.find((x) => x.id === id);
    if (s) {
      setRPitch(s.rubric_pitch ?? 20);
      setRRhythm(s.rubric_rhythm ?? 20);
      setRTone(s.rubric_tone ?? 20);
      setRPosture(s.rubric_posture ?? 20);
      setRFeedback(s.feedback_note ?? "");
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-white/10" style={{ backgroundColor: cls.cover_color }}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <Link href="/teach" className="text-xs text-[#EED9A4]/80 hover:underline">
              ← {t("tc.title")}
            </Link>
            <h1 className="font-display mt-1 text-2xl font-bold text-[#F6EDDF] sm:text-3xl">{cls.name}</h1>
            {cls.archived_at && (
              <span className="mt-1 inline-block rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#EED9A4]">
                {t("tc.archived")}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/classes/${classId}/live`}
              className="rounded-2xl bg-[#CFA55B] px-4 py-2 text-xs font-bold text-[#171020] shadow-lg transition hover:brightness-110"
            >
              🎙️ Mở phòng học Live
            </Link>
            {cls.invite_code && (
              <div className="flex items-center gap-2 rounded-2xl bg-[#171020]/90 px-4 py-2">
                <span className="font-mono text-lg font-bold tracking-widest text-[#CFA55B]">{cls.invite_code}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const url = `${window.location.origin}/join/${cls.invite_code}`;
                    await navigator.clipboard?.writeText(url);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="rounded-full bg-[#CFA55B] px-3 py-1 text-[11px] font-bold text-[#171020]"
                >
                  {copied ? t("tc.copied") : t("tc.copyLink")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === tb.id ? "border-[#CFA55B] bg-[#CFA55B] text-[#171020]" : "border-white/10 bg-[#171020] text-[#F6EDDF]/80"
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}
      {err && <p className="text-sm text-red-300">{err}</p>}

      <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
        {tab === "overview" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [t("tc.tabStudents"), students.length, "#F6EDDF"],
                [t("pf.statMinutes") + " (7d Ø)", avgMin7d, "#5FB3A1"],
                [t("tc.statPending"), data.submissions.filter((s) => s.grade === null).length, "#C55D8A"],
                [t("tc.pendingJoins"), pendingJoins.length, "#CFA55B"],
              ].map(([lbl, v, col]) => (
                <div key={String(lbl)} className="rounded-2xl bg-[#171020] p-4">
                  <div className="font-display text-2xl font-bold tabular-nums" style={{ color: String(col) }}>
                    {v}
                  </div>
                  <div className="mt-1 text-xs text-muted">{lbl}</div>
                </div>
              ))}
            </div>

            <div>
              <h2 className="mb-2 text-sm font-semibold text-[#EED9A4]">{t("tc.attention")}</h2>
              {attention.length === 0 ? (
                <p className="text-xs text-muted">—</p>
              ) : (
                <div className="space-y-2">
                  {attention.map((s) => (
                    <div key={s.user_id} className="flex items-center justify-between rounded-xl bg-[#171020] px-4 py-2.5 text-xs">
                      <span>{s.nickname || s.display_name}</span>
                      <span className="text-[#C55D8A] tabular-nums">
                        7d: {s.minutes_7d}m {s.avg_grade !== null ? `· Ø ${s.avg_grade}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "students" && (
          <div className="space-y-4">
            {pendingJoins.length > 0 && (
              <div className="rounded-2xl border border-[#CFA55B]/35 bg-[#171020] p-4 space-y-2">
                <div className="text-xs font-semibold text-[#CFA55B]">{t("tc.pendingJoins")}</div>
                {pendingJoins.map((m) => (
                  <div key={m.user_id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{m.display_name}</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void act({ action: "approveMember", userId: m.user_id })} className="rounded-full bg-[#5FB3A1] px-3 py-1 text-xs font-bold text-[#171020]">
                        {t("tc.approve")}
                      </button>
                      <button type="button" onClick={() => void act({ action: "rejectMember", userId: m.user_id })} className="rounded-full border border-red-400/40 px-3 py-1 text-xs text-red-300">
                        {t("tc.reject")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <input
              value={searchSt}
              onChange={(e) => setSearchSt(e.target.value)}
              placeholder={t("e.searchPh")}
              className="input max-w-xs bg-[#171020] text-sm"
            />

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-muted">
                    <th className="py-2 pr-3">{t("lb.colStudent")}</th>
                    <th className="py-2 pr-3">{t("pf.statLessons")}</th>
                    <th className="py-2 pr-3">7d min</th>
                    <th className="py-2 pr-3">{t("d.streak")}</th>
                    <th className="py-2 pr-3">Ø</th>
                    <th className="py-2 text-right">{t("cl.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredStudents.map((s) => (
                    <tr key={s.user_id}>
                      <td className="py-2.5 pr-3 font-medium text-[#F6EDDF]">
                        {s.nickname || s.display_name}
                        {s.is_minor && (
                          <span className="ml-2 rounded-full bg-[#CFA55B]/20 px-2 py-0.5 text-[10px] font-semibold text-[#EED9A4]">
                            Dưới 16 tuổi
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{s.lessons_done}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{s.minutes_7d}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{s.streak}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-[#CFA55B]">{s.avg_grade ?? "–"}</td>
                      <td className="py-2.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            const nick = prompt(t("tc.nickname"), s.nickname ?? s.display_name);
                            if (nick !== null) void act({ action: "setNickname", userId: s.user_id, nickname: nick || null });
                          }}
                          className="text-[#EED9A4] hover:underline"
                        >
                          {t("tc.nickname")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(t("cl.confirmDelMember"))) void act({ action: "removeMember", userId: s.user_id });
                          }}
                          className="text-red-300 hover:underline"
                        >
                          {t("tc.removeStudent")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "assignments" && (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-2xl bg-[#171020] p-4 sm:grid-cols-2">
              <input value={asTitle} onChange={(e) => setAsTitle(e.target.value)} placeholder={t("cl.assignPh")} className="input bg-[#2A1B37] text-sm" />
              <div className="flex gap-2">
                <input type="number" min={40} max={220} value={asBpm} onChange={(e) => setAsBpm(Number(e.target.value))} className="input w-24 bg-[#2A1B37] text-sm" placeholder="BPM" />
                <input type="date" value={asDue} onChange={(e) => setAsDue(e.target.value)} className="input flex-1 bg-[#2A1B37] text-sm" />
              </div>
              <input value={asNote} onChange={(e) => setAsNote(e.target.value)} placeholder={t("pf.bio")} className="input bg-[#2A1B37] text-sm sm:col-span-2" />
              <button
                type="button"
                onClick={async () => {
                  if (asTitle.trim().length < 2) return;
                  await act({
                    action: "createAssignment",
                    title: asTitle.trim(),
                    targetBpm: asBpm,
                    dueDate: asDue || null,
                    instructions: asNote || null,
                  });
                  setAsTitle("");
                  setAsNote("");
                }}
                className="w-fit rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]"
              >
                + {t("cl.assignBtn")}
              </button>
            </div>

            <div className="space-y-2">
              {data.assignments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171020] px-4 py-3 text-sm">
                  <div>
                    <div className="font-semibold text-[#F6EDDF]">{a.title}</div>
                    <div className="text-xs text-muted">
                      {a.target_bpm ? `${a.target_bpm} BPM` : ""} {a.due_date ? `· ${t("cl.due")}: ${a.due_date}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(t("cl.confirmDelAssign"))) void act({ action: "deleteAssignment", assignmentId: a.id });
                    }}
                    className="text-xs text-red-300 hover:underline"
                  >
                    {t("p.delete")}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "grading" && (
          data.submissions.length === 0 ? (
            <p className="text-sm text-muted">{t("tc.noSubmissions")}</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
              <div className="thin-scroll max-h-[420px] space-y-1.5 overflow-y-auto">
                {data.submissions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectSub(s.id)}
                    className={`w-full rounded-2xl border p-3 text-left text-xs transition ${
                      selSubId === s.id ? "border-[#CFA55B] bg-[#171020]" : "border-white/10 bg-[#171020]/60"
                    }`}
                  >
                    <div className="font-semibold text-[#F6EDDF]">{s.student_name}</div>
                    <div className="mt-0.5 text-muted tabular-nums">{s.grade !== null ? `${s.grade}/100` : t("cl.submitted")}</div>
                  </button>
                ))}
              </div>

              {activeSub && (
                <div className="space-y-4 rounded-2xl bg-[#171020] p-4">
                  <div className="font-display text-xl font-bold text-[#F6EDDF]">{activeSub.student_name}</div>
                  {activeSub.recording_id && (
                    <audio controls src={`/api/classes/submissions/${activeSub.id}/audio`} className="w-full" />
                  )}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {([
                      [t("tc.rubricPitch"), rPitch, setRPitch],
                      [t("tc.rubricRhythm"), rRhythm, setRRhythm],
                      [t("tc.rubricTone"), rTone, setRTone],
                      [t("tc.rubricPosture"), rPosture, setRPosture],
                    ] as [string, number, (n: number) => void][]).map(([lbl, val, setter]) => (
                      <label key={lbl} className="block text-xs">
                        <span className="text-muted">{lbl}</span>
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={val}
                          onChange={(e) => setter(Math.max(0, Math.min(25, Number(e.target.value))))}
                          className="input mt-1 bg-[#2A1B37] text-sm tabular-nums"
                        />
                      </label>
                    ))}
                  </div>
                  <textarea value={rFeedback} onChange={(e) => setRFeedback(e.target.value)} rows={2} placeholder={t("tc.feedbackNote")} className="input bg-[#2A1B37] text-sm" />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          {
                            action: "gradeSubmission",
                            submissionId: activeSub.id,
                            pitch: rPitch,
                            rhythm: rRhythm,
                            tone: rTone,
                            posture: rPosture,
                            feedbackNote: rFeedback || null,
                          },
                          t("cl.gradedOk"),
                        )
                      }
                      className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]"
                    >
                      {t("tc.saveGrade")} ({rPitch + rRhythm + rTone + rPosture}/100)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = data.submissions.findIndex((s) => s.id === activeSub.id);
                        const next = data.submissions[(idx + 1) % data.submissions.length];
                        if (next) selectSub(next.id);
                      }}
                      className="rounded-full border border-white/15 px-4 py-2 text-xs text-cream"
                    >
                      {t("tc.nextSub")} →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        )}

        {tab === "gradebook" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <a
                href={`/api/teach/classes/${classId}/csv`}
                className="rounded-full border border-[#5FB3A1]/50 bg-[#5FB3A1]/15 px-4 py-1.5 text-xs font-semibold text-[#5FB3A1]"
              >
                {t("tc.exportCsv")}
              </a>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-muted">
                    <th className="py-2 pr-3">{t("lb.colStudent")}</th>
                    {data.assignments.map((a) => (
                      <th key={a.id} className="py-2 pr-3">{a.title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {students.map((st) => (
                    <tr key={st.user_id}>
                      <td className="py-2.5 pr-3 font-medium text-[#F6EDDF]">{st.nickname || st.display_name}</td>
                      {data.assignments.map((a) => {
                        const sub = subMap.get(`${st.user_id}:${a.id}`);
                        return (
                          <td key={a.id} className="py-2.5 pr-3 tabular-nums">
                            {!sub ? (
                              <span className="text-muted">{t("cl.missing")}</span>
                            ) : sub.grade !== null ? (
                              <span className="font-bold text-[#5FB3A1]">{sub.grade}</span>
                            ) : (
                              <span className="text-[#EED9A4]">{t("cl.submitted")}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "schedule" && (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-2xl bg-[#171020] p-4 sm:grid-cols-3">
              <input value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder={t("tc.addEvent")} className="input bg-[#2A1B37] text-sm" />
              <input type="datetime-local" value={evStart} onChange={(e) => setEvStart(e.target.value)} className="input bg-[#2A1B37] text-sm" />
              <div className="flex gap-2">
                <input type="number" min={1} max={16} value={evWeeks} onChange={(e) => setEvWeeks(Number(e.target.value))} className="input w-20 bg-[#2A1B37] text-sm" title={t("tc.repeatWeeks")} />
                <button
                  type="button"
                  onClick={async () => {
                    if (!evTitle || !evStart) return;
                    await act({ action: "createEvent", title: evTitle, startsAt: new Date(evStart).toISOString(), repeatWeeks: evWeeks });
                    setEvTitle("");
                  }}
                  className="flex-1 rounded-full bg-[#CFA55B] px-3 py-2 text-xs font-bold text-[#171020]"
                >
                  + {t("tc.addEvent")}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {data.events.map((ev) => (
                <div key={ev.id} className="rounded-2xl bg-[#171020] p-4 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <b>{ev.title}</b>
                    <span className="text-xs text-muted tabular-nums">{new Date(ev.starts_at).toLocaleString()}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {students.map((st) => {
                      const cur = attMap.get(`${ev.id}:${st.user_id}`) ?? "present";
                      return (
                        <div key={st.user_id} className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[11px]">
                          <span>{st.nickname || st.display_name}</span>
                          <select
                            value={cur}
                            onChange={(e) => void act({ action: "setAttendance", eventId: ev.id, userId: st.user_id, status: e.target.value })}
                            className="bg-transparent text-[#CFA55B] outline-none"
                          >
                            <option value="present" className="bg-[#171020]">{t("tc.present")}</option>
                            <option value="absent" className="bg-[#171020]">{t("tc.absent")}</option>
                            <option value="late" className="bg-[#171020]">{t("tc.late")}</option>
                            <option value="excused" className="bg-[#171020]">{t("tc.excused")}</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "announcements" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder={t("tc.postAnn")} className="input flex-1 bg-[#171020] text-sm" />
              <button
                type="button"
                onClick={async () => {
                  if (!annBody.trim()) return;
                  await act({ action: "postAnnouncement", body: annBody.trim() });
                  setAnnBody("");
                }}
                className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]"
              >
                {t("tc.postAnn")}
              </button>
            </div>
            <div className="space-y-2">
              {data.announcements.map((an) => (
                <div key={an.id} className="rounded-2xl border border-white/10 bg-[#171020] p-4 text-sm">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>{an.author_name} {an.pinned ? "· PINNED" : ""}</span>
                    <div className="space-x-2">
                      <button type="button" onClick={() => void act({ action: "togglePinAnnouncement", announcementId: an.id, pinned: !an.pinned })} className="text-[#CFA55B]">
                        {t("tc.pin")}
                      </button>
                      <button type="button" onClick={() => void act({ action: "deleteAnnouncement", announcementId: an.id })} className="text-red-300">
                        {t("p.delete")}
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[#F6EDDF]/90">{an.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={setName} onChange={(e) => setSetName(e.target.value)} className="input bg-[#171020] text-sm" />
              <select value={setMode} onChange={(e) => setSetMode(e.target.value as typeof setMode)} className="input bg-[#171020] text-sm">
                <option value="open">{t("tc.joinOpen")}</option>
                <option value="approval">{t("tc.joinApproval")}</option>
                <option value="closed">{t("tc.joinClosed")}</option>
              </select>
            </div>
            <input value={setDesc} onChange={(e) => setSetDesc(e.target.value)} placeholder={t("pf.bio")} className="input bg-[#171020] text-sm" />
            <div className="flex flex-wrap items-center gap-3">
              <input type="number" min={1} max={200} value={setMax} onChange={(e) => setSetMax(Number(e.target.value))} className="input w-28 bg-[#171020] text-sm" />
              {COVER_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setSetColor(c)} className={`h-7 w-7 rounded-full border-2 ${setColor === c ? "border-[#CFA55B]" : "border-white/20"}`} style={{ backgroundColor: c }} />
              ))}
              <button type="button" onClick={() => void act({ action: "settings", name: setName, description: setDesc || null, joinMode: setMode, maxStudents: setMax, coverColor: setColor }, t("pr.saved"))} className="rounded-full bg-[#CFA55B] px-5 py-2 text-xs font-bold text-[#171020]">
                {t("pr.save")}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => void act({ action: "rotateCode" })} className="rounded-full border border-white/15 px-4 py-1.5 text-xs">
                {t("tc.rotateCode")}
              </button>
              <button type="button" onClick={() => void act({ action: "revokeCode" })} className="rounded-full border border-white/15 px-4 py-1.5 text-xs">
                {t("tc.revokeCode")}
              </button>
              {cls.isOwner && (
                <button type="button" onClick={() => void act({ action: cls.archived_at ? "restore" : "archive" })} className="rounded-full border border-red-400/40 px-4 py-1.5 text-xs text-red-300">
                  {cls.archived_at ? t("tc.restore") : t("tc.archive")}
                </button>
              )}
            </div>

            {cls.co_teacher_code && (
              <div className="rounded-2xl bg-[#171020] p-3 text-xs">
                <span className="text-muted">{t("tc.coTeacherCode")}: </span>
                <b className="font-mono tracking-widest text-[#CFA55B]">{cls.co_teacher_code}</b>
              </div>
            )}
          </div>
        )}

        {tab === "audit" && (
          <div className="space-y-1.5 text-xs">
            {data.audit.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl bg-[#171020] px-3 py-2">
                <span>
                  <b className="text-[#CFA55B]">{a.actor_name}</b> · {a.action}
                </span>
                <span className="text-muted tabular-nums">{new Date(a.at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
