"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type Cls = { id: string; name: string; invite_code: string | null; role: string; members_count: number; assignments_count: number };
type Assign = { id: string; class_id: string; title: string; song_id: string | null; target_bpm: number | null; due_date: string | null };

export function ClassesClient({ canTeach = false }: { canTeach?: boolean }) {
  const t = useT();
  const [classes, setClasses] = useState<Cls[]>([]);
  const [assignments, setAssignments] = useState<Assign[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [assignTitle, setAssignTitle] = useState("");
  const [selClass, setSelClass] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const d = (await fetch("/api/classes").then((r) => r.json()).catch(() => ({}))) as { classes?: Cls[]; assignments?: Assign[] };
    setClasses(d.classes ?? []);
    setAssignments(d.assignments ?? []);
    if (!selClass && d.classes?.length) setSelClass(d.classes[0].id);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createClass() {
    if (!name.trim()) return;
    setMsg(null);
    try {
      const r = await api<{ inviteCode: string }>("/api/teach/classes", "POST", { name: name.trim() });
      setName("");
      setMsg(t("cl.created", { code: r.inviteCode }));
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : t("c.errSave"));
    }
  }

  async function joinClass() {
    if (!code.trim()) return;
    setMsg(null);
    try {
      await api("/api/classes", "POST", { action: "join", inviteCode: code });
      setCode("");
      setMsg(t("cl.joined"));
      await load();
    } catch {
      setMsg(t("cl.notFound"));
    }
  }

  async function addAssignment() {
    if (!selClass || !assignTitle.trim()) return;
    setMsg(null);
    try {
      await api("/api/classes", "POST", { action: "assign", classId: selClass, title: assignTitle });
      setAssignTitle("");
      setMsg(t("cl.assigned"));
      await load();
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-3 p-5">
          <h2 className="font-display text-lg font-bold text-gold">{t("cl.createTitle")}</h2>
          {canTeach ? (
            <div className="flex gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("cl.namePh")} className="input flex-1" />
              <button type="button" onClick={createClass} className="btn btn-gold !py-2 text-sm">
                {t("cl.createBtn")}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
              <span>Cần tài khoản Giáo viên đã được Admin duyệt để mở lớp mới.</span>
              <Link href="/teach/apply" className="btn btn-gold !py-2 text-xs">
                Đăng ký giáo viên →
              </Link>
            </div>
          )}
        </div>
        <div className="card space-y-3 p-5">
          <h2 className="font-display text-lg font-bold text-teal">{t("cl.joinTitle")}</h2>
          <div className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t("cl.codePh")} className="input flex-1 font-mono uppercase" />
            <button type="button" onClick={joinClass} className="btn btn-ghost !py-2 text-sm">
              {t("cl.joinBtn")}
            </button>
          </div>
        </div>
      </div>

      {msg && <p className="rounded-xl bg-teal/15 px-4 py-2 text-sm text-teal">{msg}</p>}

      <div className="card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-display text-xl">
          <Icon name="users" className="h-5 w-5 text-gold" /> {t("cl.myClasses")}
        </h2>
        {classes.length === 0 ? (
          <p className="text-sm text-muted">{t("cl.empty")}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {classes.map((c) => (
              <div key={c.id} className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-gold/40">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/classes/${c.id}`} className="font-semibold hover:text-gold">
                      {c.name}
                    </Link>
                    <span className="chip !px-2 !py-0.5 text-[10px]">{c.role === "teacher" ? t("cl.teacher") : t("cl.student")}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
                    {c.invite_code && <span>{t("cl.code")}: <b className="font-mono text-gold">{c.invite_code}</b></span>}
                    <span>{c.members_count} {t("cl.members")}</span>
                    <span>{c.assignments_count} {t("cl.tasks")}</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                  <Link href={`/classes/${c.id}`} className="btn btn-ghost !px-3 !py-1.5 text-xs">
                    Chi tiết lớp
                  </Link>
                  <Link href={`/classes/${c.id}/live`} className="btn btn-gold !px-3 !py-1.5 text-xs">
                    🎙️ Phòng học Live
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {classes.some((c) => c.role === "teacher") && (
        <div className="card space-y-3 p-5">
          <h3 className="font-display text-lg font-bold">{t("cl.assignTitle")}</h3>
          <div className="flex flex-wrap gap-2">
            <select value={selClass} onChange={(e) => setSelClass(e.target.value)} className="input max-w-xs">
              {classes.filter((c) => c.role === "teacher").map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} placeholder={t("cl.assignPh")} className="input min-w-[200px] flex-1" />
            <button type="button" onClick={addAssignment} className="btn btn-gold !py-2 text-sm">{t("cl.assignBtn")}</button>
          </div>
        </div>
      )}

      {assignments.length > 0 && (
        <div className="card space-y-3 p-5">
          <h3 className="font-display text-lg font-bold">{t("cl.taskList")}</h3>
          <ul className="divide-y divide-white/5 text-sm">
            {assignments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{a.title}</span>
                <span className="text-xs text-muted">{a.due_date || ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
