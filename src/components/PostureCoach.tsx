"use client";
import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n-client";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Icon } from "@/components/art/Icons";

const CHECKS = [
  { key: "po.shoulders", tipKey: "po.shouldersTip" },
  { key: "po.scroll", tipKey: "po.scrollTip" },
  { key: "po.wrist", tipKey: "po.wristTip" },
  { key: "po.elbow", tipKey: "po.elbowTip" },
  { key: "po.bow", tipKey: "po.bowTip" },
] as const;

type PoseStatus = "idle" | "loading" | "active" | "fallback";

export function PostureCoach() {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const [consent, setConsent] = useState(false);
  const [active, setActive] = useState(false);
  const [mpStatus, setMpStatus] = useState<PoseStatus>("idle");
  const [fps, setFps] = useState(0);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [stringIdx, setStringIdx] = useState<0 | 1 | 2 | 3>(1); // G, D, A, E
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [score, setScore] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  /** Giải phóng mô hình nhận dạng: mỗi lần mở camera nạp vài chục MB vào GPU. */
  const freeRef = useRef<() => void>(() => {});
  const stringRef = useRef(stringIdx);
  stringRef.current = stringIdx;

  // Debounce tracking (avoid flickering alerts: 1s hold)
  const warnTimers = useRef<Record<string, number>>({});
  const statsRef = useRef({ frames: 0, goodFrames: 0 });

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      freeRef.current();
    };
  }, []);
  useWakeLock(active);

  async function startCamera() {
    setErr(null);
    setScore(null);
    setWarnings([]);
    statsRef.current = { frames: 0, goodFrames: 0 };
    try {
      const mobile = typeof window !== "undefined" && window.innerWidth < 768;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: mobile ? 480 : 640 },
          height: { ideal: mobile ? 480 : 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setActive(true);

      // Tải lười MediaPipe Tasks Vision (tự host cục bộ /mediapipe/)
      setMpStatus("loading");
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fs = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
        const pose = await vision.PoseLandmarker.createFromOptions(fs, {
          baseOptions: { modelAssetPath: "/mediapipe/models/pose_landmarker_lite.task", delegate: "GPU" },
          runningMode: "VIDEO",
          numPoses: 1,
        });
        const hand = await vision.HandLandmarker.createFromOptions(fs, {
          baseOptions: { modelAssetPath: "/mediapipe/models/hand_landmarker.task", delegate: "GPU" },
          runningMode: "VIDEO",
          numHands: 2,
        }).catch(() => null);

        freeRef.current = () => {
          freeRef.current = () => {};
          pose.close();
          hand?.close();
        };
        if (streamRef.current !== stream) return freeRef.current(); // đã tắt camera trong lúc tải mô hình

        setMpStatus("active");
        let lastTime = -1;
        let nextAt = 0;
        let turn = 0;
        let hRes: ReturnType<NonNullable<typeof hand>["detectForVideo"]> | null = null;
        let frameCount = 0;
        let fpsTick = performance.now();

        const loop = () => {
          if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) return;
          const now = performance.now();
          if (now - fpsTick >= 1000) {
            setFps(frameCount);
            frameCount = 0;
            fpsTick = now;
          }

          if (now >= nextAt && videoRef.current.currentTime !== lastTime) {
            frameCount++;
            lastTime = videoRef.current.currentTime;
            const res = pose.detectForVideo(videoRef.current, now);
            // Bàn tay chỉ để vẽ thêm nên đo thưa hơn dáng người
            if (hand && turn++ % 3 === 0) hRes = hand.detectForVideo(videoRef.current, now);
            // Máy yếu mất lâu cho mỗi lần đo: luôn chừa hơn nửa thời gian cho giao diện
            nextAt = now + Math.max(50, (performance.now() - now) * 2.2);
            const cvs = canvasRef.current;
            if (cvs) {
              const vw = videoRef.current.videoWidth || 640;
              const vh = videoRef.current.videoHeight || 480;
              if (cvs.width !== vw || cvs.height !== vh) {
                cvs.width = vw;
                cvs.height = vh;
              }
              const ctx = cvs.getContext("2d")!;
              ctx.clearRect(0, 0, cvs.width, cvs.height);

              const lm = res.landmarks?.[0];
              if (lm) {
                const activeWarns: string[] = [];
                const lSh = lm[11];
                const rSh = lm[12];
                const lEl = lm[13];
                const rEl = lm[14];
                const lWr = lm[15];
                const rWr = lm[16];
                const nose = lm[0];

                // Draw upper-body skeleton
                const pairs: [number, number][] = [
                  [11, 12],
                  [11, 13],
                  [13, 15],
                  [12, 14],
                  [14, 16],
                ];
                ctx.strokeStyle = "#5fb3a1";
                ctx.lineWidth = 3;
                for (const [a, b] of pairs) {
                  const pa = lm[a];
                  const pb = lm[b];
                  if (pa && pb) {
                    ctx.beginPath();
                    ctx.moveTo(pa.x * cvs.width, pa.y * cvs.height);
                    ctx.lineTo(pb.x * cvs.width, pb.y * cvs.height);
                    ctx.stroke();
                  }
                }
                for (const p of [lSh, rSh, lEl, rEl, lWr, rWr, nose]) {
                  if (!p) continue;
                  ctx.fillStyle = "#e2b45b";
                  ctx.beginPath();
                  ctx.arc(p.x * cvs.width, p.y * cvs.height, 4.5, 0, Math.PI * 2);
                  ctx.fill();
                }

                // Draw detected hand landmarks if present
                if (hRes?.landmarks) {
                  ctx.fillStyle = "#c55d8a";
                  for (const h of hRes.landmarks) {
                    for (const pt of h) {
                      ctx.beginPath();
                      ctx.arc(pt.x * cvs.width, pt.y * cvs.height, 2.2, 0, Math.PI * 2);
                      ctx.fill();
                    }
                  }
                }

                // Check 1: Shoulder shrug
                if (Math.abs(lSh.y - rSh.y) > 0.048) activeWarns.push("shrug");
                // Check 2: Scroll / left-wrist elevation angle (30-45°)
                const ang = Math.atan2(lSh.y - lWr.y, Math.abs(lWr.x - lSh.x) + 0.001) * (180 / Math.PI);
                if (ang < 8) activeWarns.push("scrollLow");
                // Check 3: Right elbow plane matches active string
                const expectedDrop = [0.05, 0.11, 0.17, 0.23][stringRef.current];
                if (Math.abs((rEl.y - rSh.y) - expectedDrop) > 0.13) activeWarns.push("elbowPlane");
                // Check 4: Head tilt / looking down
                const shMidY = (lSh.y + rSh.y) / 2;
                if (shMidY - nose.y < 0.13) activeWarns.push("headDown");

                statsRef.current.frames++;
                if (activeWarns.length === 0) statsRef.current.goodFrames++;

                // 1s debounce so warnings don't flicker
                const shown: string[] = [];
                for (const k of ["shrug", "scrollLow", "elbowPlane", "headDown"]) {
                  if (activeWarns.includes(k)) {
                    warnTimers.current[k] ??= now;
                    if (now - warnTimers.current[k] >= 900) shown.push(k);
                  } else {
                    delete warnTimers.current[k];
                  }
                }
                setWarnings((old) => (old.join() === shown.join() ? old : shown));
              }
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch {
        setMpStatus("fallback");
      }
    } catch {
      setErr(t("po.camErr"));
    }
  }

  function finishSession() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    freeRef.current();
    setActive(false);
    setMpStatus("idle");
    if (statsRef.current.frames > 10) {
      setScore(Math.round((statsRef.current.goodFrames / statsRef.current.frames) * 100));
    } else {
      const passed = Object.values(checked).filter(Boolean).length;
      setScore(Math.round((passed / CHECKS.length) * 100));
    }
  }

  const warnLabel: Record<string, string> = {
    shrug: en ? "Relax both shoulders — avoid shrugging" : "Thả lỏng hai vai — tránh nhún vai",
    scrollLow: en ? "Lift scroll angle slightly (30–45°)" : "Nâng đầu đàn cao hơn chút (30–45°)",
    elbowPlane: en ? "Adjust right elbow height for this string" : "Điều chỉnh độ cao khuỷu tay phải theo dây",
    headDown: en ? "Keep head upright, chin resting gently" : "Giữ đầu thẳng, tránh cúi nhìn bàn phím",
  };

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
          <button type="button" onClick={() => setConsent(true)} className="btn btn-gold">
            {t("po.agreeBtn")}
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="card overflow-hidden p-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#0d0a12]">
              <video ref={videoRef} playsInline muted className={`h-full w-full -scale-x-100 object-cover ${active ? "opacity-100" : "opacity-20"}`} />
              <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" />
              <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
                <line x1="20" y1="42" x2="80" y2="42" stroke="#5fb3a188" strokeWidth="0.5" strokeDasharray="2 2" />
                <line x1="48" y1="42" x2="86" y2="24" stroke="#e2b45b88" strokeWidth="0.7" strokeDasharray="2 1.5" />
                <circle cx="28" cy={elbowHeightY} r="3.5" fill="none" stroke="#c55d8a99" strokeWidth="0.7" />
              </svg>
              {active && (
                <div className="absolute top-2 left-2 flex gap-2 text-[11px]">
                  <span className="rounded-full bg-black/60 px-2 py-0.5 text-teal">
                    {mpStatus === "loading" ? "Loading MediaPipe…" : mpStatus === "active" ? `AI Pose · ${fps} FPS` : "Manual guide"}
                  </span>
                </div>
              )}
              {warnings.length > 0 && (
                <div className="absolute inset-x-3 bottom-3 space-y-1">
                  {warnings.map((w) => (
                    <div key={w} className="rounded-xl bg-amber-500/90 px-3 py-1.5 text-xs font-semibold text-stone-950 shadow">
                      {warnLabel[w]}
                    </div>
                  ))}
                </div>
              )}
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
                  <button key={s} type="button" onClick={() => setStringIdx(i as 0 | 1 | 2 | 3)} className={`chip !px-2.5 !py-1 ${stringIdx === i ? "!bg-gold !text-ink" : ""}`}>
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
            <p className="text-xs text-muted">{mpStatus === "active" ? (en ? "Real-time MediaPipe AI tracking active (local)." : "Đang theo dõi điểm mốc khớp xương MediaPipe trực tiếp trên máy.") : t("po.localNote")}</p>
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
