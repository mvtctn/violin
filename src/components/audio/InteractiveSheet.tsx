"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Ensemble, getAudioLatency } from "@/lib/audio/engine";
import { gradeNote, type PitchSample } from "@/lib/audio/grade";
import { Mic } from "@/lib/audio/pitch";
import { useWakeLock } from "@/lib/use-wake-lock";
import { saveFile } from "@/lib/save-file";
import { getLevel, getMicDelay, toConcert } from "@/lib/audio/tuning";
import { songToMusicXML } from "@/lib/musicxml";
import { barsLabel } from "@/lib/song-length";
import { track } from "@/lib/analytics-client";
import { api } from "@/lib/client";
import { useOpenSong } from "@/lib/song-client";
import { fingeringFor, midiToNote, noteName, noteToMidi, parseSeq } from "@/lib/music";
import type { Song, SongInfo } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { NumberField } from "@/components/NumberField";
import { computeStaffLayout, Fingerboard, NoteBadge, Staff, staffScale } from "@/components/MusicArt";
import { SignInDialog, type LockedFeature } from "@/components/SignInDialog";

const noSubscribe = () => () => undefined;
/** Số ô nốt server vẽ sẵn: vẽ đủ cả bài dài thì HTML nặng tới 1 MB. Phần còn lại vẽ ngay khi trang chạy. */
const useDrawLimit = () => useSyncExternalStore(noSubscribe, () => Infinity, () => 120);

type StripNote = { note: string; mi: number; finger: number; bow: string };

/** Một ô trong dải nốt; bài dài có cả nghìn ô nên chỉ ô nào đổi mới được vẽ lại. */
const NoteCell = memo(function NoteCell({ n, bar, name, st, isCur, showFingers }: { n: StripNote; bar: number; name: string; st?: "ok" | "bad"; isCur: boolean; showFingers: boolean }) {
  return (
    <div
      className={`flex w-14 shrink-0 flex-col [contain-intrinsic-size:56px_92px] [content-visibility:auto] items-center rounded-xl border px-2 py-2.5 text-center ${
        isCur
          ? "scale-105 border-gold bg-gold/25 text-cream shadow-[0_0_16px_rgba(207,165,91,0.35)]"
          : st === "ok"
            ? "border-teal/50 bg-teal/15 text-teal"
            : st === "bad"
              ? "border-red-500/50 bg-red-500/15 text-red-300"
              : "border-white/10 bg-white/[0.04] text-[#F6EDDF]"
      }`}
    >
      {showFingers && <span className="text-[10px] text-gold">{n.bow}</span>}
      <span className="font-display text-lg font-bold">{name}</span>
      {showFingers && <span className="text-[10px] text-muted">f{n.finger}</span>}
      <span className="mt-0.5 text-[10px] text-muted">#{bar}</span>
    </div>
  );
});

type SavedScore = { id: string; title: string; size_bytes: number; created_at: string };

/** `initial`: bài mở sẵn; `songs`: các bài khác để chọn. `publicMode`: trang bản nhạc công khai. `guest`: khách nghe và xem được, chức năng luyện tập cần đăng nhập. */
export function InteractiveSheet({ initial, songs, publicMode = false, guest = false }: { initial: Song; songs?: SongInfo[]; publicMode?: boolean; guest?: boolean }) {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const { song: baseSong, loading, failed, open } = useOpenSong(initial);
  const [songId, setSongId] = useState(initial.id);
  const [transpose, setTranspose] = useState(0);
  const [tempoPct, setTempoPct] = useState(100);
  const [loopA, setLoopA] = useState(0);
  const [loopB, setLoopB] = useState(() => Math.max(0, initial.measures.length - 1));
  const [loopRepeat, setLoopRepeat] = useState(false);
  const [countIn, setCountIn] = useState(false);
  const [showFingers, setShowFingers] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [followMic, setFollowMic] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [noteStatus, setNoteStatus] = useState<Record<number, "ok" | "bad">>({});
  const [uploads, setUploads] = useState<SavedScore[]>([]);
  const [rights, setRights] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [locked, setLocked] = useState<LockedFeature | null>(null);
  const closeLocked = useCallback(() => setLocked(null), []);

  const ensRef = useRef<Ensemble | null>(null);
  const micRef = useRef<Mic | null>(null);
  const rafRef = useRef(0);
  const loopRepeatRef = useRef(loopRepeat);
  loopRepeatRef.current = loopRepeat;
  const stripRef = useRef<HTMLDivElement>(null);
  const runRef = useRef(0);
  useWakeLock(playing);

  const transposedSong: Song = useMemo(() => {
    const start = Math.max(0, Math.min(loopA, baseSong.measures.length - 1));
    const end = Math.max(start, Math.min(loopB, baseSong.measures.length - 1));
    const slice = baseSong.measures.slice(start, end + 1);
    const measures = transpose === 0
      ? slice
      : slice.map((m) => ({
          ...m,
          n: m.n
            .split(/\s+/)
            .map((tok) => {
              const [np, d] = tok.split(":");
              if (!np || np === "R") return tok;
              const next = midiToNote(noteToMidi(np) + transpose);
              return d ? `${next}:${d}` : next;
            })
            .join(" "),
        }));
    return { ...baseSong, measures };
  }, [baseSong, loopA, loopB, transpose]);

  const staffEvents = useMemo(
    () => transposedSong.measures.flatMap((m) => parseSeq(m.n)),
    [transposedSong],
  );

  const staffLayout = useMemo(() => computeStaffLayout(staffEvents, transposedSong.beatsPerBar), [staffEvents, transposedSong.beatsPerBar]);

  const flatNotes = useMemo(() => {
    let idx = 0;
    return transposedSong.measures.flatMap((m, mi) =>
      parseSeq(m.n).flatMap((e) => {
        if (!e.note) return [];
        const midi = noteToMidi(e.note);
        const f = fingeringFor(e.note);
        return [{ idx: idx++, mi, note: e.note, midi, beats: e.beats, finger: f?.finger ?? 0, bow: idx % 2 === 0 ? "⊓" : "V" }];
      }),
    );
  }, [transposedSong]);

  const drawLimit = useDrawLimit();
  const curNoteObj = activeIdx >= 0 ? flatNotes[activeIdx] : flatNotes[0];
  const nextNoteObj = activeIdx >= 0 ? flatNotes[activeIdx + 1] : flatNotes[1];
  const staffWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = staffWrapRef.current;
    if (!el || activeIdx < 0) return;
    const at = staffLayout.positions.find((p) => p.noteIdx === activeIdx);
    const svg = el.querySelector("svg");
    if (!at || !svg) return;
    const x = at.cx * staffScale(svg, staffLayout.width);
    el.scrollTo({ left: Math.max(0, x - el.clientWidth / 3), behavior: "smooth" });
  }, [activeIdx, staffLayout]);

  useEffect(() => {
    if (!publicMode) {
      fetch("/api/scores")
        .then((r) => r.json())
        .then((d: { items?: SavedScore[] }) => setUploads(d.items ?? []))
        .catch(() => undefined);
    }
    return () => stopAll();
     
  }, [publicMode]);

  useEffect(() => {
    // Chỉ cuộn ngang trong dải nốt. scrollIntoView kéo cả trang theo ở từng nốt, đang xem chỗ khác cũng bị giật về
    const box = stripRef.current;
    const cell = activeIdx >= 0 ? box?.firstElementChild?.children[activeIdx] : null;
    if (!box || !cell) return;
    const b = box.getBoundingClientRect();
    const c = cell.getBoundingClientRect();
    box.scrollTo({ left: box.scrollLeft + c.left - b.left - (b.width - c.width) / 2, behavior: "smooth" });
  }, [activeIdx]);

  function stopAll() {
    runRef.current++;
    cancelAnimationFrame(rafRef.current);
    ensRef.current?.stop();
    micRef.current?.stop();
    micRef.current = null;
    setPlaying(false);
    setCountingIn(false);
    setActiveIdx(-1);
  }

  async function startPlay(keepMic = false) {
    const mine = ++runRef.current;
    cancelAnimationFrame(rafRef.current);
    ensRef.current?.stop();
    if (!keepMic) {
      micRef.current?.stop();
      micRef.current = null;
      setNoteStatus({});
    }
    // Mở micro trước rồi mới phát: hộp hỏi quyền hiện giữa chừng thì nhạc đã chạy mất đoạn đầu
    let m: Mic | null = micRef.current;
    if (followMic && !m) {
      try {
        m = new Mic();
        await m.start();
        if (mine !== runRef.current) return m.stop();
        micRef.current = m;
      } catch {
        if (mine !== runRef.current) return;
        m = null;
      }
    }
    const bpm = Math.round((transposedSong.bpm * tempoPct) / 100);
    const e = (ensRef.current ??= new Ensemble());
    const tl = e.play(transposedSong, bpm, { violin: true, viola: true, piano: true, cello: true, click: false }, countIn ? 1 : 0);
    const level = getLevel();
    const micLag = getMicDelay() ?? 0;
    const lag = getAudioLatency() + micLag;
    const samples: PitchSample[] = [];
    let graded = 0;
    if (m) m.onReading = (at, p) => samples.push({ t: at - e.startAt - lag, midi: p ? 69 + 12 * Math.log2(toConcert(p.freq) / 440) : null });
    setPlaying(true);
    const tick = () => {
      const elapsed = e.elapsed();
      setCountingIn(elapsed < 0);
      const idx = tl.violin.findIndex((n) => elapsed >= n.t && elapsed < n.t + n.dur);
      setActiveIdx(idx);
      if (m) {
        m.read(); // máy không có AudioWorklet chỉ đo khi được hỏi
        // Chấm khi nốt đã qua hẳn, theo cả nốt chứ không theo khoảnh khắc cuối
        for (; graded < tl.violin.length && tl.violin[graded].t + tl.violin[graded].dur + micLag + 0.12 < elapsed; graded++) {
          const i = graded;
          const r = gradeNote(tl.violin, i, samples, level);
          if (r.status !== "skipped") setNoteStatus((prev) => ({ ...prev, [i]: r.status === "good" ? "ok" : "bad" }));
        }
      }
      if (elapsed > tl.total + 0.25 + (m ? micLag : 0)) {
        if (loopRepeatRef.current) {
          void startPlay(true);
          return;
        }
        stopAll();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function downloadXml() {
    const xml = songToMusicXML(transposedSong);
    const blob = new Blob([xml], { type: "application/vnd.recordare.musicxml+xml" });
    void saveFile(blob, `${baseSong.id}.musicxml`);
  }

  async function handleUpload(file: File) {
    setUploadMsg(null);
    if (!rights) {
      setUploadMsg(t("sh.rightsReq"));
      return;
    }
    if (file.size > 1048576) {
      setUploadMsg(t("sh.tooLarge"));
      return;
    }
    const text = await file.text();
    try {
      await api("/api/scores", "POST", { title: file.name.slice(0, 120), xmlData: text, rightsConfirmed: true });
      setUploadMsg(t("sh.uploaded"));
      const d = (await fetch("/api/scores").then((r) => r.json())) as { items?: SavedScore[] };
      setUploads(d.items ?? []);
    } catch {
      setUploadMsg(t("c.errSave"));
    }
  }

  async function deleteUpload(id: string) {
    try {
      await api("/api/scores", "DELETE", { id });
      setUploads((prev) => prev.filter((u) => u.id !== id));
    } catch {
      /* ignore */
    }
  }

  const options = useMemo(
    () =>
      (songs ?? [initial]).map((s) => (
        <option key={s.id} value={s.id}>
          {s.title} ({barsLabel(s, en)})
        </option>
      )),
    [songs, initial, en],
  );
  const okCount = Object.values(noteStatus).filter((v) => v === "ok").length;
  const badCount = Object.values(noteStatus).filter((v) => v === "bad").length;

  return (
    <div className="touch-area space-y-6">
      {locked && <SignInDialog feature={locked} next={`/ban-nhac/${baseSong.id}`} onClose={closeLocked} />}
      <div className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={songId}
            onChange={(e) => {
              stopAll();
              setSongId(e.target.value);
              void open(e.target.value).then((next) => {
                if (!next) return;
                setLoopA(0);
                setLoopB(Math.max(0, next.measures.length - 1));
              });
            }}
            className="input sm:max-w-xs"
          >
            {options}
          </select>
          <div className="btn-row flex gap-2 sm:!w-auto">
          <button type="button" onClick={() => {
              if (playing) return stopAll();
              // Bản nhạc người dùng tự tải lên không có trong kho: không gửi tên hay mã
              track("play_sheet", publicMode ? { song_id: baseSong.id } : {});
              void startPlay();
            }} disabled={loading} className={`btn ${playing ? "btn-ghost" : "btn-gold"}`}>
            <Icon name={playing ? "stop" : "play"} className="h-4 w-4" /> {playing ? t("c.stop") : t("sh.play")}
          </button>
          <button type="button" onClick={guest ? () => setLocked("xml") : downloadXml} className="btn btn-ghost">
            <Icon name={guest ? "lock" : "sheet"} className="h-4 w-4" /> MusicXML
          </button>
          </div>
          {(loading || failed) && <span role="status" className="text-xs text-muted">{loading ? t("c.loading") : t("c.errGeneric")}</span>}
          {countingIn && (
            <span className="rounded-full bg-gold/20 px-3 py-1 text-xs font-semibold text-gold animate-pulse">
              {en ? "Count-in bar..." : "Đang đếm nhịp vào..."}
            </span>
          )}
          {followMic && (okCount > 0 || badCount > 0) && (
            <span className="rounded-full bg-white/5 px-3 py-1 text-xs">
              <span className="text-teal font-semibold">{okCount} {en ? "in tune" : "đúng"}</span>
              {" · "}
              <span className="text-red-400 font-semibold">{badCount} {en ? "off" : "lệch"}</span>
            </span>
          )}
        </div>

        {/* Musical Staff + Violin Fingerboard */}
        <div ref={staffWrapRef} className="thin-scroll overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02] p-3">
          <Staff
            events={staffEvents}
            active={activeIdx}
            beatsPerBar={transposedSong.beatsPerBar}
            className="h-28 w-auto max-w-none sm:h-32 lg:h-36"
          />
        </div>

        <div className="space-y-3 rounded-xl bg-black/25 p-3 text-sm">
          <div className="grid gap-x-8 gap-y-2.5 lg:grid-cols-3">
            <div className="flex min-h-10 items-center gap-2">
              <span className="w-24 shrink-0 text-muted">{t("sh.bars")}</span>
              <NumberField
                min={1}
                max={baseSong.measures.length}
                value={loopA + 1}
                aria-label={en ? "First bar" : "Từ ô"}
                onChange={(v) => {
                  setLoopA(v - 1);
                  if (loopB < v - 1) setLoopB(v - 1);
                }}
                className="input !w-14 !px-2 !py-1 text-center"
              />
              <span className="text-muted">–</span>
              <NumberField
                min={loopA + 1}
                max={baseSong.measures.length}
                value={loopB + 1}
                aria-label={en ? "Last bar" : "Đến ô"}
                onChange={(v) => setLoopB(v - 1)}
                className="input !w-14 !px-2 !py-1 text-center"
              />
              <button
                type="button"
                onClick={() => {
                  setLoopA(0);
                  setLoopB(Math.max(0, baseSong.measures.length - 1));
                }}
                className="ml-auto min-h-10 shrink-0 px-1 text-sm font-semibold text-gold hover:underline"
              >
                {en ? "All" : "Cả bài"}
              </button>
            </div>
            <label className="flex min-h-10 items-center gap-2">
              <span className="w-24 shrink-0 text-muted">{t("pa.tempo")}</span>
              <input type="range" min={50} max={125} value={tempoPct} onChange={(e) => setTempoPct(Number(e.target.value))} className="min-w-0 flex-1 accent-[#e2b45b]" />
              <b className="w-12 text-right tabular-nums">{tempoPct}%</b>
            </label>
            {!guest && (
              <label className="flex min-h-10 items-center gap-2">
                <span className="w-24 shrink-0 text-muted">{t("sh.transpose")}</span>
                <NumberField min={-12} max={12} value={transpose} onChange={setTranspose} className="input !w-14 !px-2 !py-1 text-center" />
                <span className="text-xs text-muted">{en ? "semitones" : "bán cung"}</span>
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-white/10 pt-2.5 lg:grid-cols-4">
            <label className="flex min-h-9 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={loopRepeat} onChange={(e) => setLoopRepeat(e.target.checked)} className="accent-[#e2b45b]" />
              <span className="min-w-0">{en ? "Loop" : "Lặp lại"}</span>
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={countIn} onChange={(e) => setCountIn(e.target.checked)} className="accent-[#e2b45b]" />
              <span className="min-w-0">{en ? "Count-in" : "Đếm vào"}</span>
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={showFingers} onChange={(e) => setShowFingers(e.target.checked)} className="accent-[#e2b45b]" />
              <span className="min-w-0">{t("sh.fingers")}</span>
            </label>
            {guest ? null : (
            <label className="flex min-h-9 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={followMic} onChange={(e) => setFollowMic(e.target.checked)} className="accent-[#5fb3a1]" />
              <span className="min-w-0">{t("sh.followMic")}</span>
            </label>
            )}
            {guest &&
              (["transpose", "mic"] as const).map((f) => (
                <button key={f} type="button" onClick={() => setLocked(f)} className="inline-flex min-h-9 items-center gap-1.5 text-left text-muted hover:text-gold">
                  <Icon name="lock" className="h-3.5 w-3.5 shrink-0 text-gold" />
                  {t(f === "mic" ? "sh.followMic" : "sh.transpose")}
                </button>
              ))}
          </div>
        </div>

        <details className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm leading-relaxed">
          <summary className="cursor-pointer font-semibold">{en ? "How to use this sheet" : "Cách dùng bản nhạc này"}</summary>
          <ul className="mt-2 grid gap-2 text-muted sm:grid-cols-2">
            <li>
              • <b className="text-cream">{en ? "Bar Range & Loop" : "Chọn đoạn & Lặp"}:</b>{" "}
              {en
                ? "Plays the full piece by default, or set bars (e.g. 1–4) + Loop to drill tricky passages."
                : "Mặc định phát cả bài, hoặc chọn ô nhịp (vd 1–4) + bật Lặp lại để tập đoạn khó."}
            </li>
            <li>
              • <b className="text-cream">{en ? "Bow & Fingerings" : "Ký hiệu Vĩ & Ngón"}:</b>{" "}
              {en
                ? "⊓ = down-bow, V = up-bow, f0–f4 = left-hand finger (0 = open string), #1 = bar number."
                : "⊓ = kéo xuống, V = đẩy lên, f0–f4 = ngón bấm (0 = dây buông), #1 = số ô nhịp."}
            </li>
            <li>
              • <b className="text-cream">{en ? "Tempo & Transpose" : "Tốc độ & Dịch giọng"}:</b>{" "}
              {en
                ? "Slow down to 50% while learning, or shift pitch ±12 semitones and export MusicXML."
                : "Giảm tốc độ còn 50% để tập chậm, dịch giọng ±12 bán cung và xuất file MusicXML."}
            </li>
            <li>
              • <b className="text-cream">{en ? "Mic Score Following" : "Theo dõi Mic"}:</b>{" "}
              {en
                ? "Turn on Follow Mic and play your violin — notes light up green when in tune or red if off."
                : "Bật Theo dõi mic rồi kéo đàn thật — nốt đúng cao độ sáng xanh, lệch báo đỏ."}
            </li>
          </ul>
        </details>

        <div className="grid items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-4 lg:grid-cols-[1fr_auto]">
          <Fingerboard
            note={curNoteObj?.note ?? null}
            nextNote={nextNoteObj?.note ?? null}
            showMap={showFingers}
            showNames={showFingers}
            size="lg"
          />
          {curNoteObj && (
            <div className="flex flex-col items-center justify-center gap-2 lg:min-w-[140px]">
              <NoteBadge note={curNoteObj.note} />
              <div className="text-xs text-muted">
                {en ? `Bar #${curNoteObj.mi + loopA + 1} · Finger ${curNoteObj.finger}` : `Ô #${curNoteObj.mi + loopA + 1} · Ngón ${curNoteObj.finger}`}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Note Strip with Score Following */}
        <div ref={stripRef} className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0d0a12] p-4">
          <div className="flex min-w-max gap-2">
            {flatNotes.slice(0, drawLimit).map((n, i) => (
              <NoteCell key={n.idx} n={n} bar={n.mi + loopA + 1} name={noteName(n.note, lang)} st={noteStatus[i]} isCur={i === activeIdx} showFingers={showFingers} />
            ))}
          </div>
        </div>
      </div>

      {/* Private MusicXML Upload */}
      {!publicMode && (
        <div className="card space-y-3 p-5">
          <h3 className="font-display text-lg font-bold">{t("sh.uploadTitle")}</h3>
          <label className="flex items-start gap-2 text-xs text-muted">
            <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 accent-[#e2b45b]" />
            <span>{t("sh.rightsLabel")}</span>
          </label>
          <input
            type="file"
            accept=".xml,.musicxml"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f);
            }}
            className="max-w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gold file:px-3 file:py-2.5 md:file:py-1.5 file:text-xs file:font-semibold file:text-ink"
          />
          {uploadMsg && <p className="text-xs text-teal">{uploadMsg}</p>}
          {uploads.length > 0 && (
            <ul className="divide-y divide-white/5 text-xs">
              {uploads.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 py-2">
                  <span>{u.title}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-muted">{(u.size_bytes / 1024).toFixed(1)} KB</span>
                    <button type="button" onClick={() => void deleteUpload(u.id)} className="text-red-400 hover:underline">
                      {t("p.delete")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
