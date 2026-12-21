"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n-client";

type Preview = {
  id: string;
  name: string;
  description: string | null;
  level_id: string | null;
  cover_color: string;
  join_mode: string;
  max_students: number;
  teacher_name: string;
  active_count: number;
};

export function JoinClassClient({ code, signedIn, title }: { code: string; signedIn: boolean; title: string }) {
  const t = useT();
  const router = useRouter();
  const [cls, setCls] = useState<Preview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/classes/join?code=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setCls(d.classPreview))
      .catch(() => setErr(t("jn.notFound")));
  }, [code, t]);

  const join = async () => {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await api<{ id: string; status: string }>("/api/classes/join", "POST", { code });
      if (res.status === "pending") {
        setMsg(t("jn.pendingMsg"));
      } else {
        router.replace(`/classes/${res.id}`);
      }
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : "";
      if (m.includes("closed")) setErr(t("jn.closedMsg"));
      else if (m.includes("full")) setErr(t("jn.fullMsg"));
      else setErr(t("jn.notFound"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full overflow-hidden rounded-3xl border border-white/10 bg-[#2A1B37]">
      <div className="p-5" style={{ backgroundColor: cls?.cover_color ?? "#171020" }}>
        <div className="text-xs font-semibold tracking-widest text-[#EED9A4] uppercase">{title}</div>
        <h1 className="font-display mt-1 text-2xl font-bold text-[#F6EDDF]">{cls?.name ?? code}</h1>
        {cls && (
          <p className="mt-1 text-xs text-[#F6EDDF]/80">
            {t("jn.teacher")}: {cls.teacher_name} · {cls.active_count}/{cls.max_students}
          </p>
        )}
      </div>

      <div className="space-y-4 p-6">
        {cls?.description && <p className="text-sm text-[#F6EDDF]/85">{cls.description}</p>}

        <div className="rounded-2xl border border-[#CFA55B]/30 bg-[#171020] p-4 text-xs leading-relaxed text-[#EED9A4]">
          {t("jn.privacyBox")}
        </div>

        {err && <p className="text-sm text-red-300">{err}</p>}
        {msg && <p className="text-sm text-[#5FB3A1]">{msg}</p>}

        {cls && !msg && (
          <button
            type="button"
            disabled={busy || cls.join_mode === "closed" || cls.active_count >= cls.max_students}
            onClick={() => void join()}
            className="w-full rounded-full bg-[#CFA55B] py-3 text-sm font-bold text-[#171020] disabled:opacity-45"
          >
            {cls.join_mode === "approval" ? t("jn.requestBtn") : t("jn.joinBtn")}
          </button>
        )}

        <div className="text-center">
          <Link href="/dashboard" className="text-xs text-muted hover:text-cream">
            ← {t("nav.dashboard")}
          </Link>
        </div>
      </div>
    </div>
  );
}
