"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Ensemble,
  getAudioLatency,
  getReverbMix,
  getReverbRoom,
  onSampleProgress,
  onSampleState,
  preloadEnsembleSamples,
  setReverbMix,
  setReverbRoom,
  type Mix,
  type RoomId,
  type SampleState,
} from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { freqToNote, noteName, parseSeq, type Ev } from "@/lib/music";
import type { Song } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { Fingerboard, NoteBadge, Staff } from "../MusicArt";
import { Icon } from "../art/Icons";

const INSTR: { key: keyof Mix; tKey: string; icon: string; color: string }[] = [
  { key: "violin", tKey: "pa.violin", icon: "violin", color: "#e2b45b" },
  { key: "viola", tKey: "pa.viola", icon: "wave", color: "#a78bfa" },
  { key: "piano", tKey: "pa.piano", icon: "piano", color: "#6c8fe0" },
  { key: "cello", tKey: "pa.cello", icon: "columns", color: "#c55d8a" },
  { key: "click", tKey: "pa.click", icon: "metronome", color: "#5fb3a1" },
];

/** Hòa tấu: violin + viola + piano/harpsichord + cello sinh tự động, chỉnh tốc độ, bật/tắt nhạc cụ, chấm điểm bằng micro. */
export function PlayAlong({ song, onScore, compact }: { song: Song; onScore?: (score: number) => void; compact?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [tempo, setTempo] = useState(song.bpm);
  const [mix, setMix] = useState<Mix>({ violin: true, viola: true, piano: true, cello: true, click: false });
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [beatPulse, setBeatPulse] = useState(0);
  const [useMic, setUseMic] = useState(false);
  const [micErr, setMicErr] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [hits, setHits] = useState<boolean[]>([]);
  const [result, setResult] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [sampleState, setSampleState] = useState<SampleState>("idle");
  const [samplePct, setSamplePct] = useState(0);
  const [useSamples, setUseSamples] = useState(true);
  const [room, setRoom] = useState<RoomId>(() => getReverbRoom());
  const [revMix, setRevMix] = useState<number>(() => Math.round(getReverbMix() * 100));
  const ens = useRef<Ensemble | null>(null);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);
  const stats = useRef<{ match: number; total: number }[]>([]);
  const staffWrap = useRef<HTMLDivElement>(null);

  const events: Ev[] = useMemo(() => song.measures.flatMap((m) => parseSeq(m.n)), [song]);
  const notes = events.filter((e) => e.note);

  useEffect(() => onSampleState(setSampleState), []);
  useEffect(() => onSampleProgress(setSamplePct), []);
  useEffect(() => {
    try {
      const savedRoom = localStorage.getItem("violit-reverb-room") as RoomId | null;
      if (savedRoom === "practice" || savedRoom === "hall" || savedRoom === "cathedral") {
        setRoom(savedRoom);
        void setReverbRoom(savedRoom);
      }
      const savedMix = localStorage.getItem("violit-reverb-mix");
      if (savedMix !== null) {
        const v = Math.max(0, Math.min(100, Number(savedMix)));
        if (Number.isFinite(v)) {
          setRevMix(v);
          setReverbMix(v / 100);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  function stop() {
    cancelAnimationFrame(raf.current);
    ens.current?.stop();
    mic.current?.stop();
    mic.current = null;
    setPlaying(false);
    setActive(-1);
    setHeard(null);
  }

  async function start() {
    stop();
    setResult(null);
    setFinished(false);
    setMicErr(null);
    let m: Mic | null = null;
    if (useMic) {
      try {
        m = new Mic();
        await m.start();
        mic.current = m;
      } catch {
        setMicErr(t("pa.micErr"));
        return;
      }
    }
    const e = (ens.current ??= new Ensemble());
    const tl = e.play(song, tempo, mix, 1, useSamples);
    stats.current = tl.violin.map(() => ({ match: 0, total: 0 }));
    setHits(tl.violin.map(() => false));
    setPlaying(true);
    const tick = () => {
      const elapsed = e.elapsed();
      const beat = Math.floor(elapsed / tl.spb);
      setBeatPulse(beat);
      let idx = -1;
      for (let i = 0; i < tl.violin.length; i++) {
        if (elapsed >= tl.violin[i].t && elapsed < tl.violin[i].t + tl.violin[i].dur) {
          idx = i;
          break;
        }
      }
      setActive(idx);
      setProgress(Math.max(0, Math.min(1, elapsed / tl.total)));
      if (m) {
        const p = m.read();
        const fn = p ? freqToNote(p.freq) : null;
        setHeard(fn ? fn.note : null);
        // Bù độ trễ đầu ra + cơ sở của AudioContext khi chấm cao độ
        const compElapsed = elapsed - getAudioLatency();
        let scoreIdx = idx;
        if (compElapsed < tl.violin[idx]?.t) {
          scoreIdx = tl.violin.findIndex((n) => compElapsed >= n.t && compElapsed < n.t + n.dur);
        }
        if (scoreIdx >= 0 && compElapsed > tl.violin[scoreIdx].t + 0.06) {
          const s = stats.current[scoreIdx];
          s.total++;
          if (fn && fn.midi === tl.violin[scoreIdx].midi && Math.abs(fn.cents) <= 50) s.match++;
        }
      }
      if (elapsed > tl.total + 0.4) {
        finish(!!m);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  function finish(scored: boolean) {
    stop();
    setFinished(true);
    setProgress(1);
    if (scored) {
      const h = stats.current.map((s) => s.total > 0 && s.match / s.total >= 0.3);
      setHits(h);
      const score = Math.round((h.filter(Boolean).length / Math.max(1, h.length)) * 100);
      setResult(score);
      onScore?.(score);
    }
  }

  function toggle(k: keyof Mix) {
    const next = { ...mix, [k]: !mix[k] };
    setMix(next);
    ens.current?.setMix(next);
  }

  useEffect(() => {
    const el = staffWrap.current;
    if (!el || active < 0) return;
    const frac = active / Math.max(1, notes.length - 1);
    el.scrollTo({ left: frac * (el.scrollWidth - el.clientWidth), behavior: "smooth" });
  }, [active, notes.length]);

  const cur = active >= 0 ? notes[active]?.note : null;
  const en = lang === "en";
  const bowTip =
    song.piano === "harpsichord"
      ? en
        ? "Use crisp, light middle-bow strokes (Baroque style); lock in with the harpsichord & cello."
        : "Dùng nửa giữa cây vĩ gọn, sáng kiểu Baroque; nghe rõ tiếng clavecin và cello giữ nhịp."
      : song.beatsPerBar === 3
        ? en
          ? "Feel the 3/4 waltz pulse: lean gently on beat 1 (down-bow) and lighten beats 2–3."
          : "Cảm nhận nhịp 3/4 uyển chuyển: nhấn nhẹ phách 1 (kéo xuống) và thả nhẹ phách 2–3."
        : song.piano === "arpeggio"
          ? en
            ? "Use long, smooth legato bows with warm vibrato on sustained notes; listen to the viola inner harmony."
            : "Kéo vĩ dài, liền tiếng (legato), thêm vibrato ấm ở các nốt ngân; lắng nghe bè viola hòa âm."
          : en
            ? "Keep a steady beat in the middle bow; watch string-crossing angles with your right elbow."
            : "Giữ nhịp chắc ở phần giữa vĩ; chú ý góc khuỷu tay phải khi chuyển dây.";
  const leftTip =
    song.difficulty === "Cơ bản"
      ? en
        ? "Keep your left wrist straight and curve fingers cleanly over the fingerboard."
        : "Giữ cổ tay trái thẳng, các ngón bấm cong tròn tự nhiên."
      : song.difficulty === "Sơ cấp"
        ? en
          ? "Check 1st-position finger spacing (1–2 whole step, 2–3 half step) against open strings."
          : "Kiểm tra khoảng cách thế 1 (ngón 1–2 cách 1 cung, 2–3 sát nửa cung) và so với dây buông."
        : song.difficulty === "Trung cấp"
          ? en
            ? "Prepare the next finger early before string crossings; keep unused fingers relaxed."
            : "Đặt ngón chuẩn bị trước khi chuyển dây; thả lỏng các ngón chưa bấm."
          : en
            ? "Use expressive vibrato on long notes, clean shifts to 3rd position where needed, and dynamic bow speed."
            : "Dùng vibrato biểu cảm ở nốt dài, chuyển thế 3 mượt khi lên quãng cao và điều tiết tốc độ vĩ theo sắc thái.";

  return (
    <div className="card overflow-hidden">
      <div className="relative border-b border-white/5 bg-gradient-to-r from-gold/10 via-rose/10 to-transparent p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="chip mb-2">{t(`tier.${song.difficulty}`)}</div>
            <h3 className="font-display text-2xl">{song.title}</h3>
            <p className="text-sm text-muted">
              {song.composer} · {song.beatsPerBar}/4 · {t("pa.bars", { n: song.measures.length })}
            </p>
            {!compact && <p className="mt-2 max-w-xl text-sm text-cream/80">{song.description}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (sampleState === "idle") void preloadEnsembleSamples();
                else setUseSamples((v) => !v);
              }}
              className={`chip !px-3 !py-1.5 text-xs transition ${useSamples && sampleState === "ready" ? "!border-teal/50 !bg-teal/15 !text-teal" : "hover:bg-white/10"}`}
              title={en ? "Hybrid SoundFont studio samples with instant synth fallback" : "Âm thanh SoundFont phòng thu (tự fallback về Synth khi đang tải)"}
            >
              {sampleState === "loading"
                ? en
                  ? `⏳ Loading audio… ${samplePct}%`
                  : `⏳ Đang tải âm thanh… ${samplePct}%`
                : useSamples && sampleState === "ready"
                  ? en
                    ? "🎵 Real Samples"
                    : "🎵 Mẫu thu thật"
                  : useSamples && sampleState === "idle"
                    ? en
                      ? "🎵 Load Real Samples"
                      : "🎵 Tải mẫu thu thật"
                    : "⚡ Synth"}
            </button>
            {INSTR.slice(0, 4).map((i) => (
              <div
                key={i.key}
                className="grid h-12 w-12 place-items-center rounded-2xl transition"
                style={{
                  background: mix[i.key] ? i.color + "30" : "#ffffff08",
                  color: i.color,
                  transform: playing && mix[i.key] && beatPulse % 2 === (i.key === "cello" ? 0 : 1) ? "scale(1.12)" : "scale(1)",
                  opacity: mix[i.key] ? 1 : 0.35,
                }}
                title={t(i.tKey)}
              >
                <Icon name={i.icon} className="h-6 w-6" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="mb-4 grid gap-2 rounded-xl border border-gold/20 bg-gold/[0.06] p-3.5 text-xs sm:grid-cols-2">
          <div className="flex gap-2">
            <Icon name="bow" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <div>
              <span className="font-semibold text-gold">{en ? "Bowing & Ensemble: " : "Kỹ thuật vĩ & Hòa tấu: "}</span>
              <span className="text-cream/85">{bowTip}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Icon name="finger" className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <div>
              <span className="font-semibold text-teal">{en ? "Left-hand & Intonation: " : "Tay trái & Cao độ: "}</span>
              <span className="text-cream/85">{leftTip}</span>
            </div>
          </div>
        </div>
        <div ref={staffWrap} className="overflow-x-auto rounded-xl bg-black/20 px-2">
          <Staff events={events} active={active} beatsPerBar={song.beatsPerBar} className="h-36" />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-gold to-rose" style={{ width: `${progress * 100}%` }} />
        </div>

        <div className="mt-4 grid items-center gap-4 md:grid-cols-[1fr_220px]">
          <Fingerboard note={cur ?? notes[0]?.note} className="w-full" />
          <div className="text-center">
            <div className="text-xs tracking-widest text-muted uppercase">{t("pa.current")}</div>
            <div className="font-display text-5xl text-gold">{cur ? noteName(cur, lang) : "–"}</div>
            {cur && <NoteBadge note={cur} />}
            {useMic && playing && (
              <div className="mt-2 text-sm text-muted">
                {t("pa.heard")}: <b className="text-cream">{heard ? `${noteName(heard, lang)} (${heard})` : "…"}</b>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-wrap gap-2">
            {INSTR.map((i) => (
              <button key={i.key} onClick={() => toggle(i.key)} className={`chip !px-3 !py-1.5 text-sm transition ${mix[i.key] ? "" : "opacity-45"}`} style={mix[i.key] ? { background: i.color + "33", borderColor: i.color + "88" } : undefined}>
                <Icon name={i.icon} className="h-4 w-4" /> {t(i.tKey)} {mix[i.key] ? t("pa.on") : t("pa.off")}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3 text-sm">
              <span className="text-muted">{t("pa.tempo")}</span>
              <input type="range" min={Math.round(song.bpm * 0.5)} max={Math.round(song.bpm * 1.25)} value={tempo} disabled={playing} onChange={(e) => setTempo(Number(e.target.value))} className="accent-[#e2b45b]" />
              <b className="w-20">{tempo} BPM</b>
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-muted">{en ? "Room" : "Phòng vang"}:</span>
            <select
              value={room}
              onChange={(e) => {
                const r = e.target.value as RoomId;
                setRoom(r);
                void setReverbRoom(r);
                try {
                  localStorage.setItem("violit-reverb-room", r);
                } catch {}
              }}
              className="rounded-lg border border-white/15 bg-night px-2 py-1 text-xs text-cream"
            >
              <option value="practice">{en ? "Practice room" : "Phòng tập"}</option>
              <option value="hall">{en ? "Concert hall" : "Phòng hòa nhạc"}</option>
              <option value="cathedral">{en ? "Cathedral" : "Nhà thờ"}</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">{en ? "Reverb" : "Độ vang"}:</span>
            <input
              type="range"
              min={0}
              max={100}
              value={revMix}
              onChange={(e) => {
                const v = Number(e.target.value);
                setRevMix(v);
                setReverbMix(v / 100);
                try {
                  localStorage.setItem("violit-reverb-mix", String(v));
                } catch {}
              }}
              className="w-24 accent-[#5fb3a1]"
            />
            <b className="w-9 text-right text-cream/90">{revMix}%</b>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {playing ? (
            <button onClick={stop} className="btn btn-ghost">
              {t("c.stop")}
            </button>
          ) : (
            <button onClick={start} className="btn btn-gold">
              {useMic ? t("pa.playScore") : t("pa.play")}
            </button>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={useMic}
              disabled={playing}
              onChange={(e) => {
                setUseMic(e.target.checked);
                if (e.target.checked && mix.violin) {
                  const next = { ...mix, violin: false };
                  setMix(next);
                }
              }}
              className="accent-[#e2b45b]"
            />
            {t("pa.mic")}
          </label>
        </div>
        {micErr && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{micErr}</p>}

        {finished && (
          <div className="animate-fade-up mt-5 rounded-2xl bg-white/5 p-4">
            {result != null ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted">{t("pa.pitchScore")}</div>
                    <div className="font-display text-4xl text-gold">{result}%</div>
                  </div>
                  <div className="text-right text-sm text-muted">{result >= 80 ? t("pa.excellent") : result >= 60 ? t("pa.good") : t("pa.slower")}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {hits.map((h, i) => (
                    <span key={i} title={notes[i]?.note ?? ""} className={`h-3 w-3 rounded-sm ${h ? "bg-teal" : "bg-red-400/60"}`} />
                  ))}
                </div>
              </>
            ) : onScore ? (
              <div>
                <p className="mb-3">{t("pa.self")}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-gold" onClick={() => onScore(90)}>
                    {t("pa.well")}
                  </button>
                  <button className="btn btn-ghost" onClick={() => onScore(70)}>
                    {t("pa.ok")}
                  </button>
                  <button className="btn btn-ghost" onClick={() => onScore(40)}>
                    {t("pa.more")}
                  </button>
                </div>
                <p className="mt-2 text-xs text-muted">{t("pa.tipMic")}</p>
              </div>
            ) : (
              <p>{t("pa.done")}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
