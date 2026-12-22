"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n-client";
import { Recorder } from "@/components/audio/Recorder";

type Member = { user_id: string; role: string; name: string };
type Assign = { id: string; title: string; song_id: string | null; target_bpm: number | null; due_date: string | null };
type Sub = { id: string; assignment_id: string; user_id: string; recording_id: string | null; grade: number | null; created_at: string; comments_count: number };
type CommentItem = { id: string; at_sec: number | null; body: string; role: string; created_at: string };
type RecItem = { id: string; title: string; duration_ms: number };

export function ClassDetailClient({ classId }: { classId: string }) {
  const t = useT();
  const [info, setInfo] = useState<{ id: string; name: string; invite_code: string | null; isTeacher: boolean } | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [assignments, setAssignments] = useState<Assign[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [myRecs, setMyRecs] = useState<RecItem[]>([]);
  const [activeSub, setActiveSub] = useState<Sub | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState("");
  const [atSec, setAtSec] = useState<number>(0);
  const [audioDur, setAudioDur] = useState<number>(1);
  const [gradeVal, setGradeVal] = useState<string>("");
  const [submitAssignId, setSubmitAssignId] = useState<string | null>(null);
  const [selRecId, setSelRecId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  async function load() {
    const r = await fetch(`/api/classes/${classId}`);
    if (!r.ok) {
      setMsg(t("cl.forbidden"));
      return;
    }
    const d = (await r.json()) as { classInfo: typeof info; members: Member[]; assignments: Assign[]; submissions: Sub[] };
    setInfo(d.classInfo);
    setMembers(d.members);
    setAssignments(d.assignments);
    setSubs(d.submissions);
    const recs = (await fetch("/api/recordings").then((x) => x.json()).catch(() => ({ items: [] }))) as { items?: RecItem[] };
    setMyRecs(recs.items ?? []);
    if (!selRecId && recs.items?.length) setSelRecId(recs.items[0].id);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  async function openSubmission(sub: Sub) {
    setActiveSub(sub);
    setGradeVal(sub.grade !== null ? String(sub.grade) : "");
    setAtSec(0);
    const r = (await fetch(`/api/classes/submissions/${sub.id}/comments`).then((x) => x.json()).catch(() => ({ items: [] }))) as { items?: CommentItem[] };
    setComments(r.items ?? []);
  }

  async function submitRec(assignmentId: string, recordingId: string) {
    setMsg(null);
    try {
      await api("/api/classes/submissions", "POST", { assignmentId, recordingId });
      setMsg(t("cl.submittedOk"));
      setSubmitAssignId(null);
      await load();
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  async function postComment() {
    if (!activeSub || !commentText.trim()) return;
    try {
      await api(`/api/classes/submissions/${activeSub.id}/comments`, "POST", { body: commentText, atSec });
      setCommentText("");
      await openSubmission(activeSub);
      await load();
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  async function saveGrade() {
    if (!activeSub) return;
    const g = Number(gradeVal);
    if (!Number.isFinite(g) || g < 0 || g > 100) return;
    try {
      await api("/api/classes/submissions", "PATCH", { submissionId: activeSub.id, grade: Math.round(g) });
      setMsg(t("cl.gradedOk"));
      await load();
      setActiveSub({ ...activeSub, grade: Math.round(g) });
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  async function removeMember(userId: string) {
    if (!confirm(t("cl.confirmDelMember"))) return;
    await fetch(`/api/classes/${classId}?memberId=${encodeURIComponent(userId)}`, { method: "DELETE" });
    await load();
  }

  async function removeAssignment(assignId: string) {
    if (!confirm(t("cl.confirmDelAssign"))) return;
    await fetch(`/api/classes/${classId}?assignmentId=${encodeURIComponent(assignId)}`, { method: "DELETE" });
    setActiveSub(null);
    await load();
  }

  if (!info) return <p className="text-sm text-muted">{msg || t("c.loading")}</p>;
  const students = members.filter((m) => m.role === "student");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/classes" className="text-xs text-muted hover:text-gold">← {t("nav.classes")}</Link>
          <h1 className="font-display text-3xl font-bold text-gold">{info.name}</h1>
          {info.isTeacher && info.invite_code && (
            <p className="text-xs text-muted">
              {t("cl.code")}: <b className="font-mono text-gold">{info.invite_code}</b>
            </p>
          )}
        </div>
        <Link href={`/classes/${classId}/live`} className="btn btn-gold flex items-center gap-2 text-sm">
          🎙️ Vào phòng học Live
        </Link>
      </div>

      {msg && <p className="rounded-xl bg-teal/15 px-4 py-2 text-sm text-teal">{msg}</p>}

      {/* Teacher Progress Matrix: students × assignments */}
      {info.isTeacher && (
        <div className="card space-y-3 overflow-x-auto p-5">
          <h2 className="font-display text-xl">{t("cl.matrixTitle")}</h2>
          {students.length === 0 ? (
            <p className="text-sm text-muted">{t("cl.noStudents")}</p>
          ) : (
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="border-b border-white/10 text-muted">
                <tr>
                  <th className="py-2 pr-3">{t("cl.student")}</th>
                  {assignments.map((a) => (
                    <th key={a.id} className="px-2 py-2">
                      <div className="flex items-center gap-1">
                        <span className="max-w-[120px] truncate">{a.title}</span>
                        <button type="button" onClick={() => removeAssignment(a.id)} className="text-red-300 hover:text-red-200" title={t("p.delete")}>×</button>
                      </div>
                    </th>
                  ))}
                  <th className="py-2 text-right">{t("cl.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {students.map((st) => (
                  <tr key={st.user_id}>
                    <td className="py-2.5 pr-3 font-medium">{st.name}</td>
                    {assignments.map((a) => {
                      const sub = subs.find((x) => x.assignment_id === a.id && x.user_id === st.user_id);
                      if (!sub) return <td key={a.id} className="px-2 py-2 text-muted">{t("cl.missing")}</td>;
                      return (
                        <td key={a.id} className="px-2 py-2">
                          <button
                            type="button"
                            onClick={() => openSubmission(sub)}
                            className={`chip !px-2 !py-0.5 text-[11px] ${sub.grade !== null ? "!border-teal/40 !bg-teal/15 !text-teal" : "!border-gold/40 !bg-gold/15 !text-gold"}`}
                          >
                            {sub.grade !== null ? `${sub.grade}/100` : t("cl.submitted")}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-2 text-right">
                      <button type="button" onClick={() => removeMember(st.user_id)} className="text-red-300 hover:underline">
                        {t("cl.remove")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Student Assignments & Submission */}
      {!info.isTeacher && (
        <div className="card space-y-4 p-5">
          <h2 className="font-display text-xl">{t("cl.taskList")}</h2>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted">{t("cl.emptyTasks")}</p>
          ) : (
            <div className="space-y-3">
              {assignments.map((a) => {
                const sub = subs.find((x) => x.assignment_id === a.id);
                return (
                  <div key={a.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{a.title}</div>
                        <div className="text-xs text-muted">
                          {a.due_date ? `${t("cl.due")}: ${a.due_date} · ` : ""}
                          {sub ? (sub.grade !== null ? `${t("cl.graded")}: ${sub.grade}/100` : t("cl.submitted")) : t("cl.missing")}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {sub && (
                          <button type="button" onClick={() => openSubmission(sub)} className="btn btn-ghost !py-1.5 text-xs">
                            {t("cl.viewFeedback")} ({sub.comments_count})
                          </button>
                        )}
                        <button type="button" onClick={() => setSubmitAssignId(submitAssignId === a.id ? null : a.id)} className="btn btn-gold !py-1.5 text-xs">
                          {sub ? t("cl.resubmit") : t("cl.submitBtn")}
                        </button>
                      </div>
                    </div>

                    {submitAssignId === a.id && (
                      <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                        {myRecs.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            <select value={selRecId} onChange={(e) => setSelRecId(e.target.value)} className="input max-w-xs text-xs">
                              {myRecs.map((r) => (
                                <option key={r.id} value={r.id}>{r.title} ({Math.round(r.duration_ms / 1000)}s)</option>
                              ))}
                            </select>
                            <button type="button" onClick={() => selRecId && submitRec(a.id, selRecId)} className="btn btn-gold !py-1.5 text-xs">
                              {t("cl.submitSelected")}
                            </button>
                          </div>
                        )}
                        <Recorder songId={a.song_id ?? undefined} defaultTitle={a.title} onSaved={(id) => submitRec(a.id, id)} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active Submission Audio Timeline & Comments */}
      {activeSub && (
        <div className="card space-y-4 border-gold/30 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-gold">{t("cl.reviewTitle")}</h3>
            <button type="button" onClick={() => setActiveSub(null)} className="text-sm text-muted hover:text-cream">×</button>
          </div>
          <audio
            ref={audioRef}
            controls
            src={`/api/classes/submissions/${activeSub.id}/audio`}
            onLoadedMetadata={(e) => setAudioDur(Math.max(1, e.currentTarget.duration))}
            onTimeUpdate={(e) => setAtSec(Math.floor(e.currentTarget.currentTime))}
            className="w-full"
          />
          {/* Comment markers on timeline */}
          <div className="relative h-4 rounded-full bg-white/10">
            {comments.filter((c) => c.at_sec !== null).map((c) => (
              <button
                key={c.id}
                type="button"
                title={`${c.at_sec}s: ${c.body}`}
                onClick={() => {
                  if (audioRef.current && c.at_sec !== null) {
                    audioRef.current.currentTime = c.at_sec;
                    void audioRef.current.play();
                  }
                }}
                className="absolute top-0.5 h-3 w-3 -translate-x-1/2 rounded-full bg-gold shadow"
                style={{ left: `${Math.min(98, Math.max(2, ((c.at_sec ?? 0) / audioDur) * 100))}%` }}
              />
            ))}
          </div>

          {info.isTeacher && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted">{t("cl.gradeLabel")}:</span>
              <input type="number" min={0} max={100} value={gradeVal} onChange={(e) => setGradeVal(e.target.value)} className="input !w-24 !py-1.5 text-sm" />
              <button type="button" onClick={saveGrade} className="btn btn-gold !py-1.5 text-xs">{t("cl.saveGrade")}</button>
            </div>
          )}

          <div className="space-y-2">
            {comments.map((c) => (
              <div key={c.id} className="rounded-xl bg-white/[0.04] px-3 py-2 text-sm">
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <span className={c.role === "teacher" ? "font-semibold text-gold" : "text-teal"}>{c.role === "teacher" ? t("cl.teacher") : t("cl.student")}</span>
                  {c.at_sec !== null && (
                    <button
                      type="button"
                      className="underline hover:text-gold"
                      onClick={() => {
                        if (audioRef.current) {
                          audioRef.current.currentTime = c.at_sec!;
                          void audioRef.current.play();
                        }
                      }}
                    >
                      {c.at_sec}s
                    </button>
                  )}
                </div>
                <p className="mt-0.5">{c.body}</p>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="chip !px-2.5 !py-1 text-xs">@{atSec}s</span>
              <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder={t("cl.commentPh")} className="input flex-1 !py-1.5 text-sm" />
              <button type="button" onClick={postComment} className="btn btn-gold !py-1.5 text-xs">{t("cl.sendComment")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
