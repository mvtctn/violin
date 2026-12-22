"use client";
import { useMemo, useRef, useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { playSpec, referenceTone } from "@/lib/audio/engine";
import { noteName, noteToMidi } from "@/lib/music";

type ScaleDef = {
  id: string;
  nameVi: string;
  nameEn: string;
  keySigVi: string;
  keySigEn: string;
  notes: string[]; // ascending 1 or 2 octaves
  tipVi: string;
  tipEn: string;
};

const SCALES: ScaleDef[] = [
  {
    id: "g-major",
    nameVi: "Sol trưởng (G Major · 1 quãng 8)",
    nameEn: "G Major (1 octave)",
    keySigVi: "1 dấu thăng (F♯)",
    keySigEn: "1 sharp (F♯)",
    notes: ["G3", "A3", "B3", "C4", "D4", "E4", "F#4", "G4"],
    tipVi: "Thế tay chuẩn dễ nhất cho người mới: ngón 2 cao trên dây D (F♯4), ngón 2–3 sát nhau trên dây G (B3–C4) và D (F♯4–G4).",
    tipEn: "Best starter finger pattern: high 2nd finger on D string (F♯4), half steps between 2–3 on G (B3–C4) and D (F♯4–G4).",
  },
  {
    id: "d-major",
    nameVi: "Rê trưởng (D Major · 1 quãng 8)",
    nameEn: "D Major (1 octave)",
    keySigVi: "2 dấu thăng (F♯, C♯)",
    keySigEn: "2 sharps (F♯, C♯)",
    notes: ["D4", "E4", "F#4", "G4", "A4", "B4", "C#5", "D5"],
    tipVi: "Dây D và A dùng chung thế ngón 2–3 sát nhau (F♯–G và C♯–D). Rất hay gặp trong dân ca và các bài tập cấp 1–2.",
    tipEn: "Both D and A strings share the same high-2 pattern (2–3 touching for F♯–G and C♯–D).",
  },
  {
    id: "a-major",
    nameVi: "La trưởng (A Major · 1 quãng 8)",
    nameEn: "A Major (1 octave)",
    keySigVi: "3 dấu thăng (F♯, C♯, G♯)",
    keySigEn: "3 sharps (F♯, C♯, G♯)",
    notes: ["A4", "B4", "C#5", "D5", "E5", "F#5", "G#5", "A5"],
    tipVi: "Trên dây A và E, ngón 1–2–3 đều cách đều nhau (toàn cung), chỉ có 3–4 sát nhau (D5 và A5).",
    tipEn: "On A and E strings, fingers 1–2–3 are whole steps apart; 3–4 touch for D5 and A5.",
  },
  {
    id: "c-major",
    nameVi: "Đô trưởng (C Major · 1 quãng 8)",
    nameEn: "C Major (1 octave)",
    keySigVi: "Không dấu hóa",
    keySigEn: "No sharps or flats",
    notes: ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"],
    tipVi: "Bắt đầu bằng ngón 3 trên dây G (C4). Chú ý ngón 2 thấp trên dây D (F4) và dây A (C5) — ngón 1–2 sát nhau.",
    tipEn: "Starts on 3rd finger on G string (C4). Keep 2nd finger low (touching 1st) on D (F4) and A (C5).",
  },
  {
    id: "g-minor-harm",
    nameVi: "Sol thứ hòa âm (G Harmonic Minor)",
    nameEn: "G Harmonic Minor",
    keySigVi: "2 giáng (B♭, E♭) + F♯",
    keySigEn: "2 flats (B♭, E♭) + F♯",
    notes: ["G3", "A3", "Bb3", "C4", "D4", "Eb4", "F#4", "G4"],
    tipVi: "Ngón 1 lùi sát lược đàn trên dây D (E♭4), còn ngón 2 vẫn cao (F♯4) tạo quãng 2 tăng đặc trưng.",
    tipEn: "Low 1st finger on D (E♭4) followed by high 2nd finger (F♯4) creates the signature augmented 2nd interval.",
  },
  {
    id: "a-minor",
    nameVi: "La thứ tự nhiên (A Natural Minor)",
    nameEn: "A Natural Minor",
    keySigVi: "Không dấu hóa",
    keySigEn: "No sharps or flats",
    notes: ["A3", "B3", "C4", "D4", "E4", "F4", "G4", "A4"],
    tipVi: "Bắt đầu bằng ngón 1 trên dây G (A3), lên dây D dùng ngón 2 thấp (F4) và ngón 1 trên dây A.",
    tipEn: "Starts on 1st finger on G string (A3), uses low 2nd finger on D (F4), and finishes on open A.",
  },
];

// First-position semitone map for each string (0..7 semitones above open string)
const STRING_DEFS = [
  { id: "G", open: "G3", color: "#CFA55B" },
  { id: "D", open: "D4", color: "#5FB3A1" },
  { id: "A", open: "A4", color: "#B88428" },
  { id: "E", open: "E5", color: "#C55D8A" },
] as const;

const FINGER_BY_SEMI: Record<number, string> = {
  0: "0",
  1: "1♭",
  2: "1",
  3: "2♭",
  4: "2",
  5: "3",
  6: "3♯",
  7: "4",
};

function findPositionOnViolin(midi: number): { stringIdx: number; semi: number; finger: string } | null {
  for (let i = STRING_DEFS.length - 1; i >= 0; i--) {
    const base = noteToMidi(STRING_DEFS[i].open);
    const semi = midi - base;
    if (semi >= 0 && semi <= 7) {
      return { stringIdx: i, semi, finger: FINGER_BY_SEMI[semi] ?? "" };
    }
  }
  return null;
}

export function ScaleExplorerClient() {
  const lang = useLang();
  const en = lang === "en";
  const [scaleId, setScaleId] = useState(SCALES[0].id);
  const [bpm, setBpm] = useState(72);
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number[]>([]);

  const scale = useMemo(() => SCALES.find((s) => s.id === scaleId) ?? SCALES[0], [scaleId]);

  const highlightedMidis = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of scale.notes) {
      const m = noteToMidi(n);
      const pos = findPositionOnViolin(m);
      if (pos) map.set(`${pos.stringIdx}-${pos.semi}`, n);
    }
    return map;
  }, [scale]);

  function stopPlayback() {
    stopRef.current?.();
    stopRef.current = null;
    for (const t of timerRef.current) window.clearTimeout(t);
    timerRef.current = [];
    setPlaying(false);
    setActiveNote(null);
  }

  function playSingle(note: string) {
    stopPlayback();
    setActiveNote(note);
    referenceTone(note, 1.3);
    const id = window.setTimeout(() => setActiveNote(null), 1300);
    timerRef.current.push(id);
  }

  function playScaleUpDown() {
    if (playing) {
      stopPlayback();
      return;
    }
    const seqNotes = [...scale.notes, ...scale.notes.slice(0, -1).reverse()];
    const spec = seqNotes.map((n) => `${n}:1`).join(" ");
    setPlaying(true);
    const ctrl = playSpec(spec, bpm);
    stopRef.current = ctrl.stop;
    const stepMs = (60 / bpm) * 1000;
    seqNotes.forEach((n, idx) => {
      const t = window.setTimeout(() => setActiveNote(n), Math.round(idx * stepMs + 80));
      timerRef.current.push(t);
    });
    const endT = window.setTimeout(() => {
      setPlaying(false);
      setActiveNote(null);
      stopRef.current = null;
    }, Math.round(seqNotes.length * stepMs + 250));
    timerRef.current.push(endT);
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {SCALES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  stopPlayback();
                  setScaleId(s.id);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  scaleId === s.id ? "bg-gold text-ink" : "border border-white/10 bg-white/5 text-cream/85 hover:border-gold/40"
                }`}
              >
                {en ? s.nameEn : s.nameVi}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div>
            <div className="text-xs font-semibold tracking-wider text-gold uppercase">
              {en ? scale.keySigEn : scale.keySigVi}
            </div>
            <p className="mt-1 max-w-2xl text-sm text-cream/80">{en ? scale.tipEn : scale.tipVi}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted">
              <span>{bpm} BPM</span>
              <input
                type="range"
                min={48}
                max={132}
                step={4}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-24 accent-gold"
              />
            </label>
            <button type="button" onClick={playScaleUpDown} className="btn btn-gold !py-2 text-sm">
              {playing ? (en ? "Stop" : "Dừng phát") : (en ? "Play scale (up & down)" : "Nghe âm giai (lên & xuống)")}
            </button>
          </div>
        </div>
      </div>

      {/* Note pills */}
      <div className="card p-5">
        <div className="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">
          {en ? "Tap any note to hear real violin tone" : "Bấm từng nốt để nghe tiếng đàn mẫu"}
        </div>
        <div className="flex flex-wrap gap-2">
          {scale.notes.map((n) => {
            const pos = findPositionOnViolin(noteToMidi(n));
            const isAct = activeNote === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => playSingle(n)}
                className={`flex min-w-[78px] flex-col items-center rounded-2xl border px-3 py-2.5 transition ${
                  isAct ? "border-gold bg-gold/25 text-gold ring-1 ring-gold" : "border-white/10 bg-white/[0.04] hover:border-gold/40"
                }`}
              >
                <span className="font-display text-lg font-bold">{n}</span>
                <span className="text-[11px] text-cream/80">{noteName(n, lang)}</span>
                {pos && (
                  <span className="mt-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-gold">
                    {STRING_DEFS[pos.stringIdx].id} · {en ? `F${pos.finger}` : `Ngón ${pos.finger}`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive First-Position Fingerboard */}
      <div className="card w-full max-w-full overflow-hidden p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">
            {en ? "Violin Fingerboard (1st Position · 0–7 semitones)" : "Bản đồ thế tay số 1 trên cần đàn (4 dây G – D – A – E)"}
          </h2>
        </div>

        <div className="thin-scroll w-full overflow-x-auto pb-2">
          <div className="min-w-[580px] space-y-2.5">
          {/* Finger ruler */}
          <div className="grid grid-cols-9 gap-1.5 pl-14 text-center text-[11px] text-muted">
            <div>{en ? "Open (0)" : "Buông (0)"}</div>
            <div>1♭</div>
            <div>{en ? "Finger 1" : "Ngón 1"}</div>
            <div>2♭</div>
            <div>{en ? "Finger 2" : "Ngón 2"}</div>
            <div>{en ? "Finger 3" : "Ngón 3"}</div>
            <div>3♯</div>
            <div>{en ? "Finger 4" : "Ngón 4"}</div>
            <div />
          </div>

          {[...STRING_DEFS].reverse().map((s, revIdx) => {
            const stringIdx = STRING_DEFS.length - 1 - revIdx;
            const openMidi = noteToMidi(s.open);
            return (
              <div key={s.id} className="relative flex items-center gap-2">
                <div className="w-12 shrink-0 text-right font-display text-sm font-bold" style={{ color: s.color }}>
                  {s.open}
                </div>
                <div className="relative grid flex-1 grid-cols-8 gap-1.5 rounded-xl bg-[#171020] p-2">
                  <div className="pointer-events-none absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 opacity-40" style={{ background: s.color }} />
                  {Array.from({ length: 8 }, (_, semi) => {
                    const key = `${stringIdx}-${semi}`;
                    const scaleNote = highlightedMidis.get(key);
                    const isAct = Boolean(scaleNote && activeNote === scaleNote);
                    const displayNote = scaleNote ?? `${STRING_DEFS[stringIdx].id}+${semi}`;
                    return (
                      <button
                        key={semi}
                        type="button"
                        onClick={() => {
                          if (scaleNote) playSingle(scaleNote);
                        }}
                        disabled={!scaleNote}
                        aria-label={displayNote}
                        className={`relative z-10 flex h-11 flex-col items-center justify-center rounded-lg border text-xs font-semibold transition ${
                          isAct
                            ? "scale-105 border-gold bg-gold text-ink shadow-lg"
                            : scaleNote
                              ? "border-gold/50 bg-[#2A1B37] text-cream hover:border-gold"
                              : "border-transparent bg-transparent text-white/15"
                        }`}
                      >
                        {scaleNote ? (
                          <>
                            <span>{scaleNote}</span>
                            <span className="text-[9px] opacity-80">{FINGER_BY_SEMI[semi]}</span>
                          </>
                        ) : (
                          <span>·</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
}
