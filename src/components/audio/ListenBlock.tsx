"use client";
import { Icon } from "@/components/art/Icons";
import { useEffect, useRef, useState } from "react";
import { playSpec } from "@/lib/audio/engine";
import { parseSeq } from "@/lib/music";
import { useT } from "@/lib/i18n-client";
import { Fingerboard, NoteBadge, Staff } from "../MusicArt";

/** Nghe mẫu: phát chuỗi nốt, khuông nhạc và bàn phím sáng theo từng nốt. */
export function ListenBlock({
  title,
  seq,
  bpm,
  caption,
  vibrato,
  staccato,
  pizzicato,
  tremolo,
  trill,
  harmonic,
}: {
  title: string;
  seq: string;
  bpm: number;
  caption?: string;
  vibrato?: boolean;
  staccato?: boolean;
  pizzicato?: boolean;
  tremolo?: boolean;
  trill?: boolean;
  harmonic?: boolean;
}) {
  const t = useT();
  const events = parseSeq(seq);
  const notes = events.filter((e) => e.note);
  const [active, setActive] = useState(-1);
  const timers = useRef<number[]>([]);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopRef.current(); }, []);

  function play() {
    timers.current.forEach(clearTimeout);
    stopRef.current();
    const r = playSpec(seq, bpm, { vibrato, staccato, pizzicato, tremolo, trill, harmonic });
    stopRef.current = r.stop;
    let time = 0;
    let idx = 0;
    const spb = 60 / bpm;
    events.forEach((ev) => {
      if (ev.note) {
        const my = idx++;
        timers.current.push(window.setTimeout(() => setActive(my), (time + 0.08) * 1000));
      }
      time += ev.beats * spb;
    });
    timers.current.push(window.setTimeout(() => setActive(-1), (time + 0.3) * 1000));
  }
  const cur = active >= 0 ? notes[active]?.note : notes[0]?.note;

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-display text-xl">{title}</h4>
          {caption && <p className="text-sm text-muted">{caption}</p>}
        </div>
        <button onClick={play} className="btn btn-gold">
          <Icon name="play" className="h-4 w-4" /> {t("c.listenSample")}
        </button>
      </div>
      <div className="mt-4 overflow-x-auto">
        <Staff events={events} active={active} className="h-32" />
      </div>
      <div className="mt-2 grid items-center gap-3 md:grid-cols-[1fr_auto]">
        <Fingerboard note={cur} className="w-full" />
        {cur && <NoteBadge note={cur} />}
      </div>
    </div>
  );
}
