"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { playSpec } from "@/lib/audio/engine";
import { useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type Q = { q: string; options: string[]; audio: string | null };
type Result = { score: number; total: number; passed: boolean; review: { correct: boolean; answer: number }[] };

export function TestRunner({ levelId, title, color, questions, nextHref, nextLabel }: { levelId: string; title: string; color: string; questions: Q[]; nextHref: string; nextLabel: string }) {
  const router = useRouter();
  const t = useT();
  const [answers, setAnswers] = useState<number[]>(questions.map(() => -1));
  const [i, setI] = useState(0);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const q = questions[i];
  const answered = answers.filter((a) => a >= 0).length;

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<Result>("/api/progress/test", "POST", { levelId, answers });
      setRes(r);
      router.refresh();
    } catch {
      setErr(t("t.submitErr"));
    } finally {
      setBusy(false);
    }
  }

  if (res) {
    const pct = Math.round((res.score / res.total) * 100);
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card animate-pop p-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/20 text-gold">
            <Icon name={res.passed ? "trophy" : "book"} className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-3xl">{res.passed ? t("t.passed") : t("t.failed")}</h1>
          <div className="mt-4 font-display text-6xl" style={{ color }}>
            {pct}%
          </div>
          <p className="text-muted">{t("t.correctOf", { a: res.score, b: res.total })}</p>
          <div className="btn-row mt-6 flex flex-wrap justify-center gap-3">
            {res.passed ? (
              <Link href={nextHref} className="btn btn-gold">
                {nextLabel} →
              </Link>
            ) : (
              <button
                onClick={() => {
                  setRes(null);
                  setAnswers(questions.map(() => -1));
                  setI(0);
                }}
                className="btn btn-gold"
              >
                {t("c.retry")}
              </button>
            )}
            <Link href="/learn" className="btn btn-ghost">
              {t("l.backPath")}
            </Link>
          </div>
        </div>
        <div className="mt-6 space-y-2">
          {questions.map((qq, k) => (
            <div key={k} className={`card p-4 ${res.review[k].correct ? "" : "!border-red-400/40"}`}>
              <div className="font-semibold">
                {res.review[k].correct ? "✅" : "❌"} {k + 1}. {qq.q}
              </div>
              <div className="mt-1 text-sm text-muted">
                {t("t.answer")}: <b className="text-cream">{qq.options[res.review[k].answer]}</b>
                {!res.review[k].correct && answers[k] >= 0 && ` · ${t("t.youChose")}: ${qq.options[answers[k]]}`}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/learn" className="text-muted hover:text-cream">
        {t("l.path")}
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold">{title}</h1>
      <div className="mt-4 mb-6 flex gap-1">
        {questions.map((_, k) => (
          <button key={k} onClick={() => setI(k)} className={`h-8 flex-1 rounded-lg text-xs font-bold transition ${k === i ? "ring-2 ring-cream" : ""}`} style={{ background: answers[k] >= 0 ? color : "#ffffff14", color: answers[k] >= 0 ? "#0f0b12" : undefined }}>
            {k + 1}
          </button>
        ))}
      </div>
      <div key={i} className="card animate-fade-up p-6">
        <div className="text-sm text-muted">{t("t.question", { a: i + 1, b: questions.length })}</div>
        <h2 className="mt-2 font-display text-2xl">{q.q}</h2>
        {q.audio && (
          <button onClick={() => playSpec(q.audio!, 80)} className="btn btn-ghost mt-4">
            <Icon name="play" className="h-4 w-4" /> {t("t.listenClip")}
          </button>
        )}
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {q.options.map((o, k) => (
            <button
              key={k}
              onClick={() => {
                setAnswers((a) => a.map((v, j) => (j === i ? k : v)));
                if (i + 1 < questions.length) setTimeout(() => setI(i + 1), 250);
              }}
              className={`rounded-xl border px-4 py-3 text-left transition ${answers[i] === k ? "border-gold bg-gold/15" : "border-white/10 bg-white/5 hover:border-white/30"}`}
            >
              <b className="mr-2 text-gold">{String.fromCharCode(65 + k)}.</b>
              {o}
            </button>
          ))}
        </div>
      </div>
      <div className="btn-row mt-6 flex items-center justify-between gap-2">
        <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="btn btn-ghost">
          {t("c.back")}
        </button>
        <span className="text-sm text-muted">{t("t.answered", { a: answered, b: questions.length })}</span>
        {i + 1 < questions.length ? (
          <button onClick={() => setI(i + 1)} className="btn btn-ghost">
            {t("c.next")}
          </button>
        ) : (
          <button onClick={submit} disabled={busy || answered < questions.length} className="btn btn-gold">
            {busy ? t("t.grading") : t("t.submit")}
          </button>
        )}
      </div>
      {err && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
    </div>
  );
}
