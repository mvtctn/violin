"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { PARENTAL_CONSENT_COPY } from "@/content/legal/parental-consent";

export function ConsentClient({ token }: { token: string }) {
  const lang = useLang();
  const c = PARENTAL_CONSENT_COPY[lang];
  const [info, setInfo] = useState<{ childName: string; guardianName: string; hint: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ status: string; manageToken: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/consent/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setErr(d.error === "expired" ? (lang === "en" ? "This consent link has expired." : "Đường dẫn đã hết hạn.") : d.error === "already_used" ? (lang === "en" ? "This consent link has already been used." : "Đường dẫn này đã được sử dụng.") : (lang === "en" ? "Invalid consent link." : "Đường dẫn không hợp lệ."));
          return;
        }
        setInfo(d.consent);
      })
      .catch(() => setErr(lang === "en" ? "Could not load consent details." : "Không tải được thông tin xác nhận."));
  }, [lang, token]);

  const decide = async (decision: "grant" | "deny") => {
    setBusy(true);
    try {
      const r = await fetch(`/api/consent/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const d = await r.json();
      if (!r.ok) {
        setErr(d.error);
        return;
      }
      setDone({ status: d.status, manageToken: d.manageToken });
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F6EDDF]">
          {done.status === "granted"
            ? lang === "en"
              ? "Thank you — consent granted"
              : "Cảm ơn bạn — đã xác nhận đồng ý"
            : lang === "en"
              ? "Consent declined"
              : "Đã ghi nhận từ chối"}
        </h1>
        <p className="mt-3 text-sm text-muted">
          {lang === "en"
            ? "Save this private link to review progress, download data, revoke consent, or delete the account anytime."
            : "Hãy lưu lại đường dẫn riêng bên dưới để xem tiến độ, tải dữ liệu, rút lại đồng ý hoặc xoá tài khoản bất cứ lúc nào."}
        </p>
        <Link
          href={`/guardian/${done.manageToken}`}
          className="mt-5 inline-block rounded-full bg-[#CFA55B] px-6 py-2.5 text-sm font-bold text-[#171020]"
        >
          {lang === "en" ? "Open parent portal" : "Mở trang quản lý của phụ huynh"}
        </Link>
      </div>
    );
  }

  if (err) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#2A1B37] p-8 text-center text-sm text-red-300">
        {err}
      </div>
    );
  }

  if (!info) return <div className="mx-auto h-64 max-w-xl animate-pulse rounded-3xl bg-[#2A1B37]" />;

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-[#2A1B37] p-6 sm:p-8">
      <span className="inline-block rounded-full bg-[#CFA55B]/20 px-3 py-1 text-xs font-semibold text-[#EED9A4]">
        {c.draftNotice}
      </span>
      <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">{c.title}</h1>
      <p className="text-sm text-[#F6EDDF]/85">
        {c.childLabel}: <b className="text-[#CFA55B]">{info.childName}</b> · {info.guardianName} ({info.hint})
      </p>

      <div className="space-y-4 rounded-2xl bg-[#171020] p-5 text-sm">
        <div>
          <h2 className="font-semibold text-[#CFA55B]">{c.collectTitle}</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#F6EDDF]/85">
            {c.collectItems.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </div>
        <div>
          <h2 className="font-semibold text-[#5FB3A1]">{c.whoTitle}</h2>
          <p className="mt-1 text-xs text-[#F6EDDF]/85">{c.whoBody}</p>
        </div>
        <div>
          <h2 className="font-semibold text-[#C55D8A]">{c.neverTitle}</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#F6EDDF]/85">
            {c.neverItems.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </div>
        <div>
          <h2 className="font-semibold text-[#EED9A4]">{c.rightsTitle}</h2>
          <p className="mt-1 text-xs text-[#F6EDDF]/85">{c.rightsBody}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button disabled={busy} onClick={() => void decide("grant")} className="flex-1 rounded-full bg-[#5FB3A1] px-6 py-3 text-sm font-bold text-[#171020]">
          ✓ {c.grantBtn}
        </button>
        <button disabled={busy} onClick={() => void decide("deny")} className="flex-1 rounded-full border border-red-400/40 px-6 py-3 text-sm font-semibold text-red-300">
          {c.denyBtn}
        </button>
      </div>
    </div>
  );
}
