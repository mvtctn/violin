"use client";
import { useEffect, useRef, useState } from "react";
import { referenceTone } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { getA4, setA4 as saveA4, toConcert } from "@/lib/audio/tuning";
import { noteToMidi, STRINGS } from "@/lib/music";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n-client";
import { useWakeLock } from "@/lib/use-wake-lock";

/** Phần nghe micro và chấm cao độ của trang Lên dây. Web và ứng dụng điện thoại dùng chung, mỗi bên tự vẽ. */
export function useTuner() {
  const t = useT();
  const [on, setOn] = useState(false);
  const [mode, setMode] = useState<"auto" | number>("auto");
  const [freq, setFreq] = useState<number | null>(null);
  const [cents, setCents] = useState<number | null>(null);
  const [strIdx, setStrIdx] = useState<number | null>(null);
  const [tuned, setTuned] = useState<boolean[]>([false, false, false, false]);
  const [history, setHistory] = useState<(number | null)[]>(Array(90).fill(null));
  const [err, setErr] = useState<string | null>(null);
  const [a4, setA4] = useState(440);
  useWakeLock(on);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);
  const holdRef = useRef<{ idx: number; since: number } | null>(null);
  const logged = useRef(false);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => setA4(getA4()), []);
  useEffect(() => () => { cancelAnimationFrame(raf.current); mic.current?.stop(); stopRef.current(); }, []);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function start() {
    setErr(null);
    try {
      const m = new Mic();
      await m.start();
      // Rời trang hoặc bấm hai lần trong lúc chờ quyền micro: đừng để micro mở mãi
      if (!alive.current || mic.current) return m.stop();
      mic.current = m;
      setOn(true);
    } catch {
      setErr(t("tu.errMic"));
      return;
    }
    let drawn = 0;
    const loop = (now: number) => {
      raf.current = requestAnimationFrame(loop);
      if (now - drawn < 30) return; // micro đo khoảng 90 lần/giây; kim vẽ 30 lần/giây đã mượt
      drawn = now;
      const p = mic.current?.read();
      if (p) {
        const f = toConcert(p.freq);
        let idx = typeof modeRef.current === "number" ? modeRef.current : 0;
        if (modeRef.current === "auto") {
          let best = Infinity;
          STRINGS.forEach((s, i) => {
            const d = Math.abs(69 + 12 * Math.log2(f / 440) - noteToMidi(s.note));
            if (d < best) {
              best = d;
              idx = i;
            }
          });
        }
        const c = Math.round((69 + 12 * Math.log2(f / 440) - noteToMidi(STRINGS[idx].note)) * 100);
        setFreq(p.freq);
        setStrIdx(idx);
        setCents(c);
        setHistory((h) => [...h.slice(1), Math.max(-50, Math.min(50, c))]);
        if (Math.abs(c) <= 5) {
          if (!holdRef.current || holdRef.current.idx !== idx) holdRef.current = { idx, since: performance.now() };
          else if (performance.now() - holdRef.current.since > 1000) {
            setTuned((prev) => {
              if (prev[idx]) return prev;
              const n = prev.map((v, i) => (i === idx ? true : v));
              if (n.every(Boolean) && !logged.current) {
                logged.current = true;
                api("/api/practice", "POST", { minutes: 2, kind: "tuner" }).catch(() => undefined);
              }
              return n;
            });
          }
        } else holdRef.current = null;
      } else {
        setHistory((h) => [...h.slice(1), null]);
        setCents(null);
        holdRef.current = null;
      }
    };
    raf.current = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf.current);
    mic.current?.stop();
    mic.current = null;
    setOn(false);
    setCents(null);
  }
  const modeRef = useRef(mode);
  modeRef.current = mode;


  const changeA4 = (v: number) => {
    saveA4(v);
    setA4(getA4());
  };
  const tone = (note: string) => {
    stopRef.current();
    stopRef.current = referenceTone(note, 3);
  };
  return { on, mode, setMode, freq, cents, strIdx, tuned, history, err, a4, changeA4, tone, start, stop };
}
