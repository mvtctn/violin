"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

const CHECKS = [
  { key: "po.shoulders", tipKey: "po.shouldersTip" },
  { key: "po.scroll", tipKey: "po.scrollTip" },
  { key: "po.wrist", tipKey: "po.wristTip" },
  { key: "po.elbow", tipKey: "po.elbowTip" },
  { key: "po.bow", tipKey: "po.bowTip" },
] as const;

export function PostureCoach() {
  const t = useT();
  const [consent, setConsent] = useState(false);
  const [active, setActive] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [stringIdx, setStringIdx] = useState<0 | 1 | 2 | 3>(1); // G, D, A, E
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [score, setScore] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  async function startCamera() {
    setErr(null);
    setScore(null);
    try {
      const mobile = typeof window !== "undefined" && window.innerWidth < 768;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: mobile ? 480 : 640 },
          height: { ideal: mobile ? 360 : 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
    } catch {
      setErr(t("po.camErr"));
    }
  }

  function finishSession() {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setActive(false);
    const passed = Object.values(checked).filter(Boolean).length;
    setScore(Math.round((passed / CHECKS.length) * 100));
  }

  const elbowHeightY = [34, 42, 52, 60][stringIdx];

  return (
    <div className="space-y-6">
      {!consent ? (
        <div className="card space-y-4 p-6">
          <div className="flex items-start gap-3">
            <Icon name="camera" className="mt-1 h-6 w-6 shrink-0 text-gold" />
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold">{t("po.consentTitle")}</h2>
              <p className="text-sm text-cream/85">{t("po.consentDesc")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConsent(true)}
            className="btn btn-gold"
          >
            {t("po.agreeBtn")}
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="card overflow-hidden p-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#0d0a12]">
              <video ref={videoRef} playsInline muted className={`h-full w-full -scale-x-100 object-cover ${active ? "opacity-100" : "opacity-20"}`} />
              {/* Khung căn chỉnh tư thế trực quan (vai, góc cần đàn 30–45°, độ cao khuỷu tay phải) */}
              <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
                {/* Đường ngang hai vai */}
                <line x1="20" y1="42" x2="80" y2="42" stroke="#5fb3a1" strokeWidth="0.6" strokeDasharray="2 2" />
                <text x="21" y="40" fill="#5fb3a1" fontSize="3.2">{t("po.shoulderLine")}</text>
                {/* Trục nghiêng đầu đàn 35° */}
                <line x1="48" y1="42" x2="86" y2="24" stroke="#e2b45b" strokeWidth="0.8" strokeDasharray="2 1.5" />
                <text x="64" y="22" fill="#e2b45b" fontSize="3.2">30–45°</text>
                {/* Mức khuỷu tay phải theo dây */}
                <circle cx="28" cy={elbowHeightY} r="3.5" fill="none" stroke="#c55d8a" strokeWidth="0.8" />
                <text x="12" y={elbowHeightY + 7} fill="#c55d8a" fontSize="3">
                  {["G", "D", "A", "E"][stringIdx]}
                </text>
              </svg>
              {!active && (
                <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
                  <button type="button" onClick={startCamera} className="btn btn-gold">
                    <Icon name="camera" className="h-4 w-4" /> {t("po.startCam")}
                  </button>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-muted">{t("po.activeString")}:</span>
                {(["G", "D", "A", "E"] as const).map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStringIdx(i as 0 | 1 | 2 | 3)}
                    className={`chip !px-2.5 !py-1 ${stringIdx === i ? "!bg-gold !text-ink" : ""}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {active && (
                <button type="button" onClick={finishSession} className="btn btn-ghost !py-1.5 text-xs">
                  {t("po.finish")}
                </button>
              )}
            </div>
            {err && <p className="mt-2 text-xs text-red-300">{err}</p>}
          </div>

          <div className="card space-y-4 p-5">
            <h3 className="font-display text-xl text-gold">{t("po.checkTitle")}</h3>
            <p className="text-xs text-muted">{t("po.localNote")}</p>
            <div className="space-y-2.5">
              {CHECKS.map((c) => (
                <label key={c.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(checked[c.key])}
                    onChange={(e) => setChecked((prev) => ({ ...prev, [c.key]: e.target.checked }))}
                    className="mt-1 h-4 w-4 accent-[#5fb3a1]"
                  />
                  <div>
                    <div className="font-medium text-cream">{t(c.key)}</div>
                    <div className="text-xs text-muted">{t(c.tipKey)}</div>
                  </div>
                </label>
              ))}
            </div>
            {score !== null && (
              <div className="rounded-xl border border-teal/40 bg-teal/15 p-4 text-center">
                <div className="text-xs uppercase tracking-wider text-teal">{t("po.result")}</div>
                <div className="font-display text-4xl font-bold text-cream">{score}%</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
