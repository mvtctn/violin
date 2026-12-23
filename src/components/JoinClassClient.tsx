"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics-client";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";

type Preview = {
  id: string;
  name: string;
  description: string | null;
  level_id: string | null;
  cover_color: string;
  join_mode: string;
  max_students: number;
  teacher_name: string;
  teacher_verified: boolean;
  active_count: number;
};

export function JoinClassClient({ code, signedIn, title }: { code: string; signedIn: boolean; title: string }) {
  const t = useT();
  const en = useLang() === "en";
  const router = useRouter();
  const [cls, setCls] = useState<Preview | null>(null);
  const [notFoundErr, setNotFoundErr] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/classes/join?code=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setCls(d.classPreview))
      .catch((status: unknown) => {
        setNotFoundErr(true);
        setErr(
          status === 429
            ? en ? "Too many people opened invites from this network. Please try again in an hour." : "Có quá nhiều lượt mở lời mời từ mạng này. Hãy thử lại sau một giờ."
            : t("jn.notFound"),
        );
      });
  }, [code, t, en]);

  const join = async () => {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await api<{ id: string; status: string }>("/api/classes/join", "POST", { code });
      track("join_class", { status: res.status });
      if (res.status === "pending") {
        setMsg(t("jn.pendingMsg"));
      } else {
        router.replace(`/classes/${res.id}`);
      }
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : "";
      if (m.includes("closed")) setErr(t("jn.closedMsg"));
      else if (m.includes("full")) setErr(t("jn.fullMsg"));
      else if (m.includes("removed")) setErr(en ? "You have been removed from this class." : "Bạn đã bị giáo viên xoá khỏi lớp.");
      else if (m.includes("guardian_consent")) setErr(en ? "Parent/guardian consent is required before joining a class." : "Cần có sự đồng ý của phụ huynh trước khi tham gia lớp.");
      else if (m.includes("teacher_unverified")) setErr(en ? "Under-16 learners can only join classes taught by verified teachers." : "Học viên dưới 16 tuổi chỉ được tham gia lớp của giáo viên đã xác minh.");
      else setErr(t("jn.notFound"));
    } finally {
      setBusy(false);
    }
  };

  if (notFoundErr) {
    return (
      <div className="w-full rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">{title}</h1>
        <p className="mt-3 text-sm text-red-300">{err}</p>
        <Link href="/dashboard" className="mt-6 inline-block rounded-full border border-white/15 px-5 py-2 text-xs text-cream hover:bg-white/10">
          ← {t("nav.dashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full overflow-hidden rounded-3xl border border-white/10 bg-[#2A1B37]">
      <div className="on-cover p-5" style={{ backgroundColor: cls?.cover_color ?? "#171020" }}>
        <div className="text-xs font-semibold tracking-widest text-[#EED9A4] uppercase">{title}</div>
        <h1 className="font-display mt-1 text-2xl font-bold text-[#F6EDDF]">{cls?.name ?? "…"}</h1>
        {cls && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#F6EDDF]/85">
            <span>
              {t("jn.teacher")}: <b>{cls.teacher_name}</b>
            </span>
            {cls.teacher_verified ? (
              <span className="rounded-full bg-[#5FB3A1] px-2.5 py-0.5 text-[11px] font-bold text-[#171020]">
                ✓ {en ? "Verified Teacher" : "Giáo viên đã xác minh"}
              </span>
            ) : (
              <span className="rounded-full border border-white/20 bg-black/25 px-2.5 py-0.5 text-[11px] text-cream/80">
                {en ? "Teacher (unverified)" : "Giáo viên (chưa xác minh)"}
              </span>
            )}
            <span className="tabular-nums">· {cls.active_count}/{cls.max_students}</span>
          </div>
        )}
      </div>

      <div className="space-y-4 p-6">
        {cls && !cls.teacher_verified && (
          <div className="rounded-2xl border border-white/15 bg-[#171020] p-3 text-xs text-cream/80">
            {en ? "Violit has not verified this teacher yet." : "Violit chưa xác minh giáo viên này."}
          </div>
        )}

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
