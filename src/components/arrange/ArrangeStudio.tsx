"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { arrange, easiestTranspose, melodyBars, newDoc, normalizeNotes, scaleTempo, shiftBars, transposeDoc } from "@/lib/arrange/arranger";
import { arrangementToMidi, arrangementToMusicXML } from "@/lib/arrange/export";
import { keyLabel, paletteFor, spellMidi } from "@/lib/arrange/harmony";
import { decodeClip, hearNotes, type Clip } from "@/lib/arrange/listen";
import { rawToMelody, TranscribeError, type RawNote } from "@/lib/arrange/transcribe";
import { MAX_NOTES, STYLES, VIOLIN_HIGH, VIOLIN_LOW, type ArrangeDoc, type ArrangeStyle, type MelodyNote, type Meter, type MusicKey } from "@/lib/arrange/types";
import type { SavedArrangement } from "@/lib/arrange/store";
import { playSpec } from "@/lib/audio/engine";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { PlayAlong } from "@/components/audio/PlayAlong";
import { ClipPicker } from "./ClipPicker";
import { MelodyEditor } from "./MelodyEditor";
import { MAX_SECONDS, useMelodyRecorder, type Take } from "./useMelodyRecorder";

const TX = {
  vi: {
    step: "Thu giai điệu",
    how: "Hát “la la”, huýt sáo hoặc kéo đàn từng nốt một, tối đa 90 giây. Càng ít tiếng ồn càng chính xác.",
    fileHint: "Tệp mp3, m4a, wav… đến 25 MB. Bài dài thì bạn chọn đoạn cần chép. Có nhạc đệm nhỏ hơn giai điệu vẫn chép được, nhưng có thể phải sửa thêm vài nốt.",
    privacy: "Âm thanh được xử lý ngay trên máy bạn và không gửi đi đâu. Khi lưu, chỉ nốt nhạc được lưu.",
    click: "Bật máy đếm nhịp (nên đeo tai nghe)",
    meter: "Loại nhịp",
    auto: "Tự nhận",
    record: "Bắt đầu thu",
    stop: "Dừng và phối bè",
    cancel: "Hủy",
    upload: "Chọn tệp âm thanh",
    countIn: "Chuẩn bị",
    listening: "Đang chép nhạc",
    saved: "Bản phối đã lưu",
    empty: "Bạn chưa lưu bản phối nào.",
    open: "Mở",
    openAsk: "Bỏ thay đổi và mở",
    del: "Xóa",
    delAsk: "Xóa hẳn",
    keep: "Giữ lại",
    title: "Tên bản nhạc",
    defTitle: "Giai điệu của tôi",
    composer: "Giai điệu do bạn thu",
    save: "Lưu",
    savedOk: "Đã lưu.",
    unsaved: "Có thay đổi chưa lưu",
    anew: "Thu bài khác",
    anewAsk: "Bản này chưa lưu. Bấm lần nữa để bỏ và thu bài khác.",
    original: "Bản thu gốc",
    style: "Phong cách phối",
    melody: "Giai điệu",
    melodyHelp: "Chạm một nốt để sửa. Hợp âm và các bè tự cập nhật theo.",
    chords: "Hợp âm từng ô nhịp",
    chordAuto: "Tự động",
    key: "Tông",
    easy: "Chuyển sang tông dễ kéo",
    tempo: "Nhịp độ",
    half: "Chậm một nửa",
    dbl: "Nhanh gấp đôi",
    barL: "Dời vạch nhịp sang phải",
    barR: "Dời vạch nhịp sang trái",
    intro: "Dạo đầu 2 ô nhịp",
    repeat: "Chơi hai lượt, lượt sau dày hơn",
    undo: "Hoàn tác",
    up: "Cao hơn",
    down: "Thấp hơn",
    longer: "Dài hơn",
    shorter: "Ngắn hơn",
    left: "Sớm hơn",
    right: "Muộn hơn",
    add: "Thêm nốt sau",
    remove: "Xóa nốt",
    exp: "Tải về",
    wav: "Âm thanh (WAV)",
    midi: "MIDI",
    xml: "Tổng phổ (MusicXML)",
    mixed: "Bản thu có nhạc đệm nên mình chép giai điệu nổi nhất. Hãy nghe lại và sửa những nốt chưa đúng.",
    lowConf: "Nhịp của bản thu chưa rõ. Nếu nghe lệch, hãy đổi loại nhịp, dời vạch nhịp hoặc thu lại với máy đếm nhịp.",
    summary: (b: number, k: string) => `${b} ô nhịp · tông ${k}`,
    major: "trưởng",
    minor: "thứ",
    err: {
      mic: "Không dùng được micro. Hãy cho phép quyền micro trong trình duyệt.",
      too_short: "Đoạn thu quá ngắn. Hãy thu ít nhất vài giây.",
      silent: "Không nghe thấy gì. Hãy kiểm tra micro và lại gần hơn.",
      no_melody: "Chưa nghe ra giai điệu. Hãy thử nơi yên tĩnh hơn, hoặc bản thu có giai điệu nổi rõ hơn nhạc đệm.",
      decode: "Không đọc được tệp này. Hãy dùng tệp mp3, m4a, wav hoặc webm.",
      big: "Tệp quá lớn (tối đa 25 MB).",
      quota: "Bạn đã lưu 50 bản phối. Hãy xóa bớt để lưu thêm.",
      save: "Chưa lưu được. Hãy thử lại.",
      del: "Chưa xóa được. Hãy thử lại.",
      wav: "Chưa xuất được âm thanh. Hãy kiểm tra kết nối rồi thử lại.",
    },
    styles: {
      ballad: ["Ballad", "Piano rải, dây ngân dài"],
      waltz: ["Waltz", "Bùm chát chát nhịp 3"],
      classical: ["Cổ điển", "Bè Alberti kiểu Mozart"],
      baroque: ["Baroque", "Clavecin, cello đi bước"],
      folk: ["Dân gian", "Đệm nảy, vui"],
    } as Record<ArrangeStyle, [string, string]>,
  },
  en: {
    step: "Record a melody",
    how: "Sing “la la”, whistle or play one note at a time, up to 90 seconds. The quieter the room, the better.",
    fileHint: "An mp3, m4a or wav file up to 25 MB. For a long piece you choose the part to write down. Backing quieter than the melody is fine, though a few notes may need fixing.",
    privacy: "Audio is processed on your device and never uploaded. Saving stores only the notes.",
    click: "Use a metronome (headphones recommended)",
    meter: "Time signature",
    auto: "Detect",
    record: "Start recording",
    stop: "Stop and arrange",
    cancel: "Cancel",
    upload: "Choose an audio file",
    countIn: "Get ready",
    listening: "Writing down the notes",
    saved: "Saved arrangements",
    empty: "You have not saved any arrangements yet.",
    open: "Open",
    openAsk: "Discard changes and open",
    del: "Delete",
    delAsk: "Delete for good",
    keep: "Keep",
    title: "Title",
    defTitle: "My melody",
    composer: "Melody you recorded",
    save: "Save",
    savedOk: "Saved.",
    unsaved: "Unsaved changes",
    anew: "Record another",
    anewAsk: "This one is not saved. Press again to discard it and record another.",
    original: "Your recording",
    style: "Arrangement style",
    melody: "Melody",
    melodyHelp: "Tap a note to edit it. Chords and parts update by themselves.",
    chords: "Chords by bar",
    chordAuto: "Auto",
    key: "Key",
    easy: "Move to an easier key",
    tempo: "Tempo",
    half: "Half speed",
    dbl: "Double speed",
    barL: "Move barlines right",
    barR: "Move barlines left",
    intro: "Two-bar introduction",
    repeat: "Play twice, fuller the second time",
    undo: "Undo",
    up: "Higher",
    down: "Lower",
    longer: "Longer",
    shorter: "Shorter",
    left: "Earlier",
    right: "Later",
    add: "Add note after",
    remove: "Delete note",
    exp: "Download",
    wav: "Audio (WAV)",
    midi: "MIDI",
    xml: "Full score (MusicXML)",
    mixed: "This recording has backing music, so the most prominent melody was written down. Listen through and fix any wrong notes.",
    lowConf: "The beat in this recording is unclear. If it sounds off, change the time signature, move the barlines, or record again with the metronome.",
    summary: (b: number, k: string) => `${b} bars · key of ${k}`,
    major: "major",
    minor: "minor",
    err: {
      mic: "The microphone is unavailable. Allow microphone access in your browser.",
      too_short: "That was too short. Record at least a few seconds.",
      silent: "Nothing was heard. Check the microphone and move closer.",
      no_melody: "No melody was recognised. Try a quieter place, or a recording where the melody stands out from the backing.",
      decode: "This file could not be read. Use an mp3, m4a, wav or webm file.",
      big: "The file is too large (25 MB at most).",
      quota: "You have 50 saved arrangements. Delete some to save more.",
      save: "Could not save. Please try again.",
      del: "Could not delete. Please try again.",
      wav: "Could not export the audio. Check your connection and try again.",
    },
    styles: {
      ballad: ["Ballad", "Flowing piano, long strings"],
      waltz: ["Waltz", "Oom-pah-pah in three"],
      classical: ["Classical", "Mozart-style Alberti bass"],
      baroque: ["Baroque", "Harpsichord, walking cello"],
      folk: ["Folk", "Bouncy and bright"],
    } as Record<ArrangeStyle, [string, string]>,
  },
};
type ErrKey = keyof (typeof TX)["vi"]["err"];

const KEYS: MusicKey[] = (["major", "minor"] as const).flatMap((mode) => Array.from({ length: 12 }, (_, tonic) => ({ tonic, mode })));

function download(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
const fileName = (s: string) =>
  s
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "violit";

type Source = { raw: RawNote[]; clickOrigin: number | null; confidence: number };

export function ArrangeStudio({ initialSaved }: { initialSaved: SavedArrangement[] }) {
  const lang = useLang();
  const en = lang === "en";
  const x = TX[lang];
  const [saved, setSaved] = useState(initialSaved);
  const [doc, setDoc] = useState<ArrangeDoc | null>(null);
  const [past, setPast] = useState<ArrangeDoc[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [err, setErr] = useState<ErrKey | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState<"save" | "wav" | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState<string | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [useClick, setUseClick] = useState(false);
  const [bpm, setBpm] = useState(80);
  const [meter, setMeter] = useState<Meter | 0>(0);
  /** Nốt thô của bản thu; bỏ đi ngay khi người dùng tự sửa nốt để không ghi đè công sức của họ. */
  const source = useRef<Source | null>(null);
  const [confidence, setConfidence] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController | null>(null);
  const [mixed, setMixed] = useState(false);
  /** Tệp dài đang chờ chọn đoạn. */
  const [long, setLong] = useState<{ clip: Clip; take: Take; name?: string } | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  const clickBeats: Meter = meter || 4;
  const rec = useMelodyRecorder((take) => void analyze(take, { bpm: take.clickOrigin === null ? null : bpm, beats: meter || (take.clickOrigin === null ? null : clickBeats) }));

  async function analyze(take: Take, hint: { bpm: number | null; beats: Meter | null }, name?: string, part?: { clip: Clip; start: number }) {
    job.current?.abort();
    const run = new AbortController();
    job.current = run;
    setErr(null);
    setNote(null);
    setLong(null);
    setProgress(0);
    try {
      const clip = part?.clip ?? (await decodeClip(take.blob));
      if (run.signal.aborted) return;
      if (!clip) return setErr("decode");
      // Bản thu trực tiếp có thêm ô đếm trước nên dư vài giây; tệp tải lên dài hơn thì để người dùng chọn đoạn
      if (name !== undefined && !part && clip.seconds > MAX_SECONDS + 5) return setLong({ clip, take, name });
      const from = Math.floor((part?.start ?? 0) * clip.sampleRate);
      const samples = clip.samples.slice(from, from + Math.ceil((MAX_SECONDS + (part ? 0 : 12)) * clip.sampleRate));
      const heard = await hearNotes(samples, clip.sampleRate, { clickOrigin: take.clickOrigin, signal: run.signal, onProgress: setProgress });
      if (run.signal.aborted) return;
      const r = rawToMelody(heard.raw.slice(0, MAX_NOTES), { bpm: hint.bpm, beatsPerBar: hint.beats, clickOrigin: take.clickOrigin });
      source.current = { raw: heard.raw, clickOrigin: take.clickOrigin, confidence: r.rhythmConfidence };
      setConfidence(r.rhythmConfidence);
      setMixed(heard.mixed);
      setDoc(newDoc(r.notes, r.bpm, r.beatsPerBar));
      setPast([]);
      setId(null);
      setTitle((name || x.defTitle).slice(0, 80));
      setDirty(true);
      setSel(null);
      setOrigUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(take.blob);
      });
    } catch (e) {
      if (!run.signal.aborted) setErr(e instanceof TranscribeError ? e.code : "decode");
    } finally {
      if (!run.signal.aborted) setProgress(null);
    }
  }

  function change(next: ArrangeDoc, byHand = false) {
    if (!doc) return;
    if (byHand) source.current = null;
    setPast((p) => [...p.slice(-49), doc]);
    setDoc(next);
    setDirty(true);
    setNote(null);
  }

  function undo() {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast((p) => p.slice(0, -1));
    setDoc(prev);
    setSel(null);
    setDirty(true);
  }

  const hear = (m: number, k: MusicKey) => playSpec(`${spellMidi(m, k)}:1`, 120);

  function editNote(fn: (n: MelodyNote) => MelodyNote | null) {
    if (!doc || sel === null || !doc.notes[sel]) return;
    const cur = doc.notes[sel];
    const res = fn(cur);
    if (!res) {
      if (doc.notes.length <= 1) return;
      const notes = doc.notes.filter((_, i) => i !== sel);
      change({ ...doc, notes }, true);
      setSel(Math.min(sel, notes.length - 1));
      return;
    }
    const prev = doc.notes[sel - 1];
    const next = doc.notes[sel + 1];
    const n = { ...res, m: Math.max(VIOLIN_LOW, Math.min(VIOLIN_HIGH, res.m)) };
    // Không vượt qua nốt trước/sau: giai điệu luôn đơn âm và đúng thứ tự
    n.s = Math.max(prev ? prev.s + 0.25 : 0, Math.min(next ? next.s - 0.25 : 127 * doc.beatsPerBar, n.s));
    n.d = Math.max(0.25, Math.min(next ? next.s - n.s : 16, n.d));
    if (n.s === cur.s && n.d === cur.d && n.m === cur.m) return;
    change({ ...doc, notes: normalizeNotes(doc.notes.map((o, i) => (i === sel ? n : o))) }, true);
    if (n.m !== cur.m) hear(n.m, doc.key);
  }

  function addNote() {
    if (!doc || doc.notes.length >= MAX_NOTES) return;
    const at = sel === null ? doc.notes.length - 1 : sel;
    const cur = doc.notes[at];
    const next = doc.notes[at + 1];
    const end = cur.s + cur.d;
    const room = next ? next.s - end : 1;
    // Không còn chỗ trống thì chia đôi nốt đang chọn
    const add: MelodyNote = room >= 0.25 ? { s: end, d: Math.min(1, room), m: cur.m } : { s: cur.s + cur.d / 2, d: cur.d / 2, m: cur.m };
    if (room < 0.25 && cur.d < 0.5) return;
    change({ ...doc, notes: normalizeNotes([...doc.notes, add]) }, true);
    setSel(at + 1);
  }

  function changeMeter(B: Meter) {
    if (!doc) return;
    const src = source.current;
    if (src) {
      // Chưa sửa tay: đặt lại vạch nhịp từ bản thu cho loại nhịp mới
      const r = rawToMelody(src.raw.slice(0, MAX_NOTES), { bpm: doc.bpm, beatsPerBar: B, clickOrigin: src.clickOrigin });
      const fresh = newDoc(r.notes, r.bpm, B);
      change({ ...fresh, intro: doc.intro, repeat: doc.repeat });
    } else change({ ...doc, beatsPerBar: B, chords: {}, style: doc.style === "waltz" && B !== 3 ? "ballad" : doc.style });
    setSel(null);
  }

  const arr = useMemo(() => (doc ? arrange(doc, { title: title || x.defTitle, composer: x.composer, description: "" }) : null), [doc, title, x]);
  const bars = doc ? melodyBars(doc.notes, doc.beatsPerBar) : 0;
  const current = doc && sel !== null ? doc.notes[sel] : null;

  async function save() {
    if (!doc) return;
    setBusy("save");
    setErr(null);
    const body = { title: title.trim() || x.defTitle, doc };
    try {
      let rid = id;
      if (rid) await api(`/api/arrangements/${rid}`, "PATCH", body);
      else rid = (await api<{ id: string }>("/api/arrangements", "POST", body)).id;
      const item: SavedArrangement = { id: rid, ...body, updated_at: new Date().toISOString() };
      setSaved((s) => [item, ...s.filter((y) => y.id !== rid)]);
      setId(rid);
      setTitle(body.title);
      setDirty(false);
      setNote(x.savedOk);
    } catch (e) {
      setErr((e as Error).message === "quota" ? "quota" : "save");
    } finally {
      setBusy(null);
    }
  }

  async function remove(rid: string) {
    setErr(null);
    try {
      await api(`/api/arrangements/${rid}`, "DELETE");
      setSaved((s) => s.filter((y) => y.id !== rid));
      if (rid === id) {
        setId(null);
        setDirty(true);
      }
    } catch {
      setErr("del");
    } finally {
      setConfirmDel(null);
    }
  }

  function open(item: SavedArrangement) {
    if (doc && dirty && confirmOpen !== item.id) return setConfirmOpen(item.id);
    setConfirmOpen(null);
    setConfirmNew(false);
    source.current = null;
    setConfidence(1);
    setMixed(false);
    setDoc(item.doc);
    setPast([]);
    setId(item.id);
    setTitle(item.title);
    setDirty(false);
    setSel(null);
    setErr(null);
    setNote(null);
    setOrigUrl(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startOver() {
    if (dirty && !confirmNew) return setConfirmNew(true);
    setConfirmNew(false);
    setDoc(null);
    setErr(null);
    setNote(null);
  }

  async function exportWav() {
    if (!arr) return;
    setBusy("wav");
    setErr(null);
    try {
      const { renderArrangementWav } = await import("@/lib/arrange/render-wav");
      const blob = await renderArrangementWav(arr.song, arr.song.bpm, { violin: true, viola: true, piano: true, cello: true });
      download(blob, "audio/wav", `${fileName(title)}.wav`);
    } catch {
      setErr("wav");
    } finally {
      setBusy(null);
    }
  }

  const errBox = err && (
    <p role="alert" className="rounded-xl border border-rose/40 bg-rose/10 px-4 py-2.5 text-sm">
      {x.err[err]}
    </p>
  );

  const savedList = (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-semibold">{x.saved}</h2>
      {saved.length === 0 ? (
        <p className="text-sm text-muted">{x.empty}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {saved.map((s) => (
            <li key={s.id} className="card flex items-center gap-3 p-3.5">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{s.title}</div>
                <div className="text-xs text-muted">
                  {x.summary(melodyBars(s.doc.notes, s.doc.beatsPerBar), keyLabel(s.doc.key))} · {s.doc.bpm} BPM
                </div>
              </div>
              {confirmDel === s.id ? (
                <>
                  <button type="button" className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setConfirmDel(null)}>
                    {x.keep}
                  </button>
                  <button type="button" className="btn btn-ghost !px-3 !py-1.5 text-xs !text-rose" onClick={() => void remove(s.id)}>
                    {x.delAsk}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-ghost shrink-0 !px-3 !py-1.5 text-xs" onClick={() => open(s)}>
                    {confirmOpen === s.id ? x.openAsk : x.open}
                  </button>
                  <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:text-rose" onClick={() => setConfirmDel(s.id)} aria-label={`${x.del}: ${s.title}`}>
                    <Icon name="x" className="h-4 w-4" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  /* ---------- Bước thu ---------- */
  if (!doc || !arr) {
    const recording = rec.state === "rec";
    const counting = recording && rec.beat !== null && rec.beat < 0;
    return (
      <div className="space-y-8">
        <section className="card space-y-5 p-5 sm:p-6">
          {progress !== null ? (
            <div className="space-y-3 py-8 text-center" role="status">
              <p className="font-display text-xl">{x.listening}…</p>
              <div className="mx-auto h-2 max-w-sm overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  job.current?.abort();
                  setProgress(null);
                }}
              >
                {x.cancel}
              </button>
            </div>
          ) : long ? (
            <ClipPicker
              clip={long.clip}
              blob={long.take.blob}
              en={en}
              onPick={(start) => void analyze(long.take, { bpm: null, beats: meter || null }, long.name, { clip: long.clip, start })}
              onCancel={() => setLong(null)}
            />
          ) : recording ? (
            <div className="space-y-5 py-4 text-center">
              <div className="font-display text-5xl tabular-nums" aria-live={counting ? "assertive" : "off"}>
                {counting ? -rec.beat! : `${Math.floor(rec.secs / 60)}:${String(Math.floor(rec.secs % 60)).padStart(2, "0")}`}
              </div>
              {rec.beat !== null && (
                <div className="flex justify-center gap-2" aria-hidden>
                  {Array.from({ length: clickBeats }, (_, i) => (
                    <span key={i} className={`h-3 w-3 rounded-full ${((rec.beat! % clickBeats) + clickBeats) % clickBeats === i ? "bg-gold" : "bg-white/15"}`} />
                  ))}
                </div>
              )}
              <p className="text-sm text-muted">{counting ? x.countIn : x.how}</p>
              <div className="mx-auto h-2 max-w-sm overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-teal" style={{ width: `${Math.min(100, rec.level * 140)}%` }} />
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" className="btn btn-gold" onClick={() => rec.stop(true)} disabled={counting}>
                  <Icon name="stop" className="h-4 w-4" /> {x.stop}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => rec.stop(false)}>
                  {x.cancel}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-display text-xl font-semibold">{x.step}</h2>
                <p className="mt-1 max-w-2xl text-sm text-muted">{x.how}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                <label className="flex items-center gap-2">
                  <span className="text-muted">{x.meter}</span>
                  <select value={meter} onChange={(e) => setMeter(Number(e.target.value) as Meter | 0)} className="input !w-auto !py-1.5">
                    <option value={0}>{useClick ? `4/4` : x.auto}</option>
                    <option value={2}>2/4</option>
                    <option value={3}>3/4</option>
                    {!useClick && <option value={4}>4/4</option>}
                  </select>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={useClick} onChange={(e) => (setUseClick(e.target.checked), meter === 4 && setMeter(0))} className="h-4 w-4 accent-[var(--color-gold)]" />
                  {x.click}
                </label>
                {useClick && (
                  <label className="flex items-center gap-3">
                    <span className="text-muted">{x.tempo}</span>
                    <input type="range" min={50} max={160} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="accent-[var(--color-gold)]" />
                    <b className="w-20 tabular-nums">{bpm} BPM</b>
                  </label>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={rec.state === "starting"}
                  onClick={() => {
                    setErr(null);
                    rec.start(useClick ? { bpm, beats: clickBeats } : null).catch(() => setErr("mic"));
                  }}
                >
                  <Icon name="mic" className="h-4 w-4" /> {x.record}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
                  {x.upload}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.webm,.ogg"
                  className="hidden"
                  aria-label={x.upload}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    if (f.size > 25 * 1024 * 1024) return setErr("big");
                    void analyze({ blob: f, clickOrigin: null }, { bpm: null, beats: meter || null }, f.name.replace(/\.[^.]+$/, ""));
                  }}
                />
              </div>
              <p className="text-sm text-muted">{x.fileHint}</p>
              <p className="flex items-start gap-2 text-xs text-muted">
                <Icon name="lock" className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {x.privacy}
              </p>
            </>
          )}
          {errBox}
        </section>
        {progress === null && !recording && !long && savedList}
      </div>
    );
  }

  /* ---------- Bước phối ---------- */
  const palette = paletteFor(doc.key);
  const easy = easiestTranspose(doc.key);
  const small = "btn btn-ghost !px-3 !py-1.5 text-sm sm:text-xs";
  return (
    <div className="space-y-5">
      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 basis-56">
            <span className="mb-1 block text-xs text-muted">{x.title}</span>
            <input
              value={title}
              maxLength={80}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              className="input w-full"
            />
          </label>
          <button type="button" className="btn btn-gold" onClick={() => void save()} disabled={busy !== null || !dirty}>
            {x.save}
          </button>
          <button type="button" className="btn btn-ghost" onClick={undo} disabled={!past.length}>
            <Icon name="reset" className="h-4 w-4" /> {x.undo}
          </button>
          <button type="button" className="btn btn-ghost" onClick={startOver}>
            <Icon name="mic" className="h-4 w-4" /> {x.anew}
          </button>
        </div>
        <p className="text-sm text-muted" role="status">
          {x.summary(bars, keyLabel(doc.key))}
          {confirmNew ? ` · ${x.anewAsk}` : note ? ` · ${note}` : dirty ? ` · ${x.unsaved}` : ""}
        </p>
        {mixed && <p className="rounded-xl border border-gold/30 bg-gold/10 px-4 py-2.5 text-sm">{x.mixed}</p>}
        {confidence < 0.45 && <p className="rounded-xl border border-gold/30 bg-gold/10 px-4 py-2.5 text-sm">{x.lowConf}</p>}
        {errBox}
        <div role="radiogroup" aria-label={x.style} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {STYLES.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={doc.style === s}
              onClick={() => doc.style !== s && change({ ...doc, style: s })}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${doc.style === s ? "border-gold bg-gold/15" : "border-white/10 hover:border-gold/40"}`}
            >
              <span className="block text-sm font-semibold">{x.styles[s][0]}</span>
              <span className="block text-xs text-muted">{x.styles[s][1]}</span>
            </button>
          ))}
        </div>
      </section>

      <PlayAlong key={JSON.stringify(doc)} song={arr.song} />

      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold">{x.melody}</h2>
          <p className="text-xs text-muted">{x.melodyHelp}</p>
        </div>
        <MelodyEditor
          doc={doc}
          bars={bars}
          selected={sel}
          en={en}
          onEdit={editNote}
          onSelect={(i) => {
            if (i !== null && i !== sel && doc.notes[i]) hear(doc.notes[i].m, doc.key);
            setSel(i);
          }}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center" role="toolbar" aria-label={x.melody}>
          <b className="col-span-2 text-sm tabular-nums sm:w-24">{current ? `${spellMidi(current.m, doc.key)} · ${current.d}` : "–"}</b>
          <button type="button" className={small} disabled={!current} onClick={() => editNote((n) => ({ ...n, m: n.m + 1 }))}>{x.up}</button>
          <button type="button" className={small} disabled={!current} onClick={() => editNote((n) => ({ ...n, m: n.m - 1 }))}>{x.down}</button>
          <button type="button" className={small} disabled={!current} onClick={() => editNote((n) => ({ ...n, d: n.d - 0.25 }))}>{x.shorter}</button>
          <button type="button" className={small} disabled={!current} onClick={() => editNote((n) => ({ ...n, d: n.d + 0.25 }))}>{x.longer}</button>
          <button type="button" className={small} disabled={!current} onClick={() => editNote((n) => ({ ...n, s: n.s - 0.25 }))}>{x.left}</button>
          <button type="button" className={small} disabled={!current} onClick={() => editNote((n) => ({ ...n, s: n.s + 0.25 }))}>{x.right}</button>
          <button type="button" className={small} onClick={addNote}>{x.add}</button>
          <button type="button" className={small} disabled={!current || doc.notes.length <= 1} onClick={() => editNote(() => null)}>{x.remove}</button>
        </div>
        {origUrl && (
          <label className="block text-sm">
            <span className="mb-1 block text-muted">{x.original}</span>
            <audio src={origUrl} controls className="w-full max-w-md" />
          </label>
        )}
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted">{x.meter}</span>
            <select value={doc.beatsPerBar} onChange={(e) => changeMeter(Number(e.target.value) as Meter)} className="input !w-auto !py-1.5">
              {[2, 3, 4].map((b) => (
                <option key={b} value={b}>{`${b}/4`}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">{x.key}</span>
            <select
              value={`${doc.key.tonic}-${doc.key.mode}`}
              onChange={(e) => {
                const [t, mode] = e.target.value.split("-");
                change({ ...doc, key: { tonic: Number(t), mode: mode as MusicKey["mode"] }, chords: {} });
              }}
              className="input !w-auto !py-1.5"
            >
              {KEYS.map((k) => (
                <option key={`${k.tonic}-${k.mode}`} value={`${k.tonic}-${k.mode}`}>
                  {keyLabel(k).replace(/m$/, "")} {x[k.mode]}
                </option>
              ))}
            </select>
          </label>
          {easy !== 0 && (
            <button type="button" className={small} onClick={() => change(transposeDoc(doc, easy), true)}>
              {x.easy} ({keyLabel({ ...doc.key, tonic: (doc.key.tonic + easy + 12) % 12 })})
            </button>
          )}
          <label className="flex items-center gap-3">
            <span className="text-muted">{x.tempo}</span>
            <input
              type="number"
              min={40}
              max={200}
              defaultValue={doc.bpm}
              key={doc.bpm}
              onBlur={(e) => {
                const v = Math.max(40, Math.min(200, Math.round(Number(e.target.value) || doc.bpm)));
                e.target.value = String(v);
                if (v !== doc.bpm) change({ ...doc, bpm: v });
              }}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              className="input !w-24 !py-1.5"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button type="button" className={small} disabled={doc.bpm < 80} onClick={() => change(scaleTempo(doc, 0.5), true)}>{x.half}</button>
          <button type="button" className={small} disabled={doc.bpm > 100} onClick={() => change(scaleTempo(doc, 2), true)}>{x.dbl}</button>
          <button type="button" className={small} onClick={() => change(shiftBars(doc, -1), true)}>{x.barL}</button>
          <button type="button" className={small} onClick={() => change(shiftBars(doc, 1), true)}>{x.barR}</button>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {(["intro", "repeat"] as const).map((k) => (
            <label key={k} className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={doc[k]} onChange={(e) => change({ ...doc, [k]: e.target.checked })} className="h-4 w-4 accent-[var(--color-gold)]" />
              {x[k]}
            </label>
          ))}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">{x.chords}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
            {arr.chords.map((c, i) => (
              <label key={i} className="block">
                <span className="block text-[11px] text-muted tabular-nums">{i + 1}</span>
                <select
                  value={doc.chords[i] ?? ""}
                  onChange={(e) => {
                    const chords = { ...doc.chords };
                    if (e.target.value) chords[i] = e.target.value;
                    else delete chords[i];
                    change({ ...doc, chords });
                  }}
                  className="input w-full !px-2 !py-1.5 text-sm"
                >
                  <option value="">{doc.chords[i] ? x.chordAuto : c.replace(" ", " – ")}</option>
                  {palette.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="card flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <h2 className="mr-2 text-sm font-semibold">{x.exp}</h2>
        <button type="button" className="btn btn-gold" onClick={() => void exportWav()} disabled={busy !== null}>
          {busy === "wav" ? "…" : x.wav}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => download(arrangementToMidi(arr.song, arr.key), "audio/midi", `${fileName(title)}.mid`)}>
          {x.midi}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => download(arrangementToMusicXML(arr.song, arr.key), "application/vnd.recordare.musicxml+xml", `${fileName(title)}.musicxml`)}>
          {x.xml}
        </button>
      </section>

      {savedList}
    </div>
  );
}
