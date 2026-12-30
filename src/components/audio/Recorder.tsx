"use client";
import { Icon } from "@/components/art/Icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { audio, Ensemble, getAudioLatency, getMasterVolume, makeBus, preloadSamples, setMasterVolume, songNeeds, type Mix } from "@/lib/audio/engine";
import { createPlayhead } from "@/lib/audio/playhead";
import { openMic, pickRecordMime, recordLag } from "@/lib/audio/session";
import { getMicDelay } from "@/lib/audio/tuning";
import { useWakeLock } from "@/lib/use-wake-lock";
import { parseSeq } from "@/lib/music";
import { songById } from "@/content/songs";
import { useLang } from "@/lib/i18n-client";
import { computeStaffLayout, Staff } from "../MusicArt";
import { RecordingReport } from "./RecordingReport";
import { useFollowPlayhead } from "./useFollowPlayhead";

const BACKING: Mix = { violin: false, viola: true, piano: true, cello: true, click: false };
const MAX_SECONDS = 180;
/** Không đeo tai nghe: phát phần đệm nhỏ lại để tiếng loa không át tiếng đàn trong micro. */
const SPEAKER_VOLUME = 0.4;

const within = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => undefined), new Promise((ok) => setTimeout(ok, ms))]);

/** Ghi âm bằng MediaRecorder, có thể phát phần đệm piano + cello cùng lúc, nghe lại và lưu lên server. */
export function Recorder({
  lessonId,
  songId,
  defaultTitle,
  countInBars = 1,
  withBacking,
  onSaved,
  onActiveChange,
}: {
  lessonId?: string;
  songId?: string;
  defaultTitle?: string;
  countInBars?: number;
  withBacking?: boolean;
  onSaved?: (id: string) => void;
  onActiveChange?: (rec: boolean) => void;
}) {
  const en = useLang() === "en";
  const [state, setState] = useState<"idle" | "starting" | "rec" | "review" | "saving">("idle");
  const [err, setErr] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [secs, setSecs] = useState(0);
  const [title, setTitle] = useState(defaultTitle ?? (en ? "My recording" : "Bản ghi của tôi"));
  const [backing, setBacking] = useState(withBacking ?? !!songId);
  const [levels, setLevels] = useState<number[]>(Array(40).fill(0));
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  /** Tăng lên mỗi lần bắt đầu/hủy, để bước chờ cũ biết mình đã hết hiệu lực. */
  const run = useRef(0);
  const timer = useRef(0);
  const src = useRef<MediaStreamAudioSourceNode | null>(null);
  const raf = useRef(0);
  const ens = useRef<Ensemble | null>(null);
  const song = songId ? songById(songId) : undefined;
  const [headphones, setHeadphones] = useState(false);
  const [playhead] = useState(createPlayhead);
  /** Nhạc đang chạy (cả lúc đếm vào). */
  const [moving, setMoving] = useState(false);
  const [active, setActive] = useState(-1);
  /** Số phách còn lại trước khi vào bài. */
  const [countdown, setCountdown] = useState(0);
  const [together, setTogether] = useState(false);
  /** Giây trong bản thu ứng với phách đầu tiên của bài; null khi thu không có phần đệm. */
  const musicAt = useRef<number | null>(null);
  const fullVolume = useRef<number | null>(null);
  const follow = useRef(0);
  const glide = useRef(0);
  const duet = useRef<AudioBufferSourceNode | null>(null);
  const plain = useRef<HTMLAudioElement>(null);
  const staffWrap = useRef<HTMLDivElement>(null);
  const events = useMemo(() => song?.measures.flatMap((m) => parseSeq(m.n)) ?? [], [song]);
  const notes = useMemo(() => {
    let at = 0;
    return events.flatMap((ev) => {
      const from = at;
      at += ev.beats;
      return ev.note ? [{ from, to: at }] : [];
    });
  }, [events]);
  useFollowPlayhead(staffWrap, useMemo(() => computeStaffLayout(events, song?.beatsPerBar), [events, song?.beatsPerBar]), playhead, moving);

  useEffect(() => {
    if (defaultTitle) setTitle(defaultTitle);
  }, [defaultTitle]);

  useEffect(() => {
    setBacking(withBacking ?? !!songId);
  }, [songId, withBacking]);

  // Điện thoại tự khóa giữa bài sẽ ngắt cả nhạc lẫn micro
  useWakeLock(state === "starting" || state === "rec");
  useEffect(() => {
    onActiveChange?.(state === "rec");
  }, [state, onActiveChange]);

  useEffect(
    () => () => {
      run.current++;
      const r = rec.current;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
      }
      cleanup();
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  function cleanup() {
    clearInterval(timer.current);
    cancelAnimationFrame(raf.current);
    src.current?.disconnect();
    src.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    stopMusic();
  }
  function stopMusic() {
    clearInterval(follow.current);
    cancelAnimationFrame(glide.current);
    ens.current?.stop();
    try {
      duet.current?.stop();
    } catch {
      /* đã dừng */
    }
    duet.current = null;
    if (fullVolume.current != null) setMasterVolume(fullVolume.current);
    fullVolume.current = null;
    setMoving(false);
    setActive(-1);
    setCountdown(0);
    setTogether(false);
  }

  /** Cho con chạy trên bản nhạc bám theo đồng hồ âm thanh, trễ đúng bằng lúc tai nghe thấy tiếng. */
  function followMusic(onEnd: () => void) {
    clearInterval(follow.current);
    cancelAnimationFrame(glide.current);
    playhead.set(0);
    setMoving(true);
    const slide = () => {
      const e = ens.current;
      if (e?.timeline) playhead.set(Math.max(0, e.elapsed() / e.timeline.spb));
      glide.current = requestAnimationFrame(slide);
    };
    slide();
    // Phần này không dùng requestAnimationFrame vì trang bị che vẫn phải biết lúc hết bài
    follow.current = window.setInterval(() => {
      const e = ens.current;
      if (!e?.timeline) return;
      const el = e.elapsed();
      const beat = el / e.timeline.spb;
      setCountdown(beat < 0 ? Math.ceil(-beat) : 0);
      setActive(notes.findIndex((n) => beat >= n.from && beat < n.to));
      if (el > e.timeline.total + 1) onEnd();
    }, 50);
  }

  async function start() {
    const id = ++run.current;
    setErr(null);
    setState("starting");
    musicAt.current = null;
    try {
      const ctx = audio(); // mở trong lúc bấm nút, nếu không Safari sẽ chặn tiếng
      const withMusic = backing && !!song;
      const samples = withMusic ? preloadSamples(songNeeds(song)) : null;
      const s = await openMic();
      if (id !== run.current) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      // Tải xong nhạc cụ rồi mới thu: tải giữa chừng làm nhạc khựng và đổi tiếng giữa bài
      if (samples) await within(samples, 15_000);
      await within(ctx.resume(), 1500);
      if (id !== run.current) return;
      const mime = pickRecordMime();
      // Bài dài thu nhẹ hơn một chút để không vượt giới hạn 4 MB khi lưu
      const longest = withMusic ? ((song.measures.length + countInBars) * song.beatsPerBar * 60) / song.bpm + 5 : MAX_SECONDS;
      const bits = Math.round(Math.min(128_000, (3_500_000 * 8) / longest));
      const r = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: bits } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        cleanup();
        if (musicAt.current !== null) musicAt.current = Math.max(0, musicAt.current - recordLag(r));
        const b = new Blob(chunks, { type: (r.mimeType || "audio/webm").split(";")[0] });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setState("review");
      };
      // Đo mức âm để vẽ sóng
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      src.current = ctx.createMediaStreamSource(s);
      src.current.connect(an);
      const buf = new Float32Array(an.fftSize);
      let drawn = 0;
      const draw = (now = 0) => {
        raf.current = requestAnimationFrame(draw);
        if (now - drawn < 50) return; // 20 lần/giây là đủ mượt cho sóng âm
        drawn = now;
        an.getFloatTimeDomainData(buf);
        let m = 0;
        for (const v of buf) m = Math.max(m, Math.abs(v));
        setLevels((l) => [...l.slice(1), Math.min(1, m * 1.6)]);
      };
      draw();
      rec.current = r;
      const started = new Promise<void>((ok) => {
        r.onstart = () => ok();
      });
      // Bản thu bắt đầu ngay từ lời gọi start; sự kiện "start" tới sau vài chục ms nên không dùng làm mốc
      const t0 = ctx.currentTime;
      r.start(250);
      await within(started, 1500); // vài thiết bị không báo "start"
      if (id !== run.current || r.state !== "recording") return;
      let limit = MAX_SECONDS;
      if (withMusic) {
        if (!headphones) {
          fullVolume.current = getMasterVolume();
          setMasterVolume(fullVolume.current * SPEAKER_VOLUME);
        }
        const e = (ens.current ??= new Ensemble());
        e.lookahead = 2;
        const tl = e.play(song, song.bpm, BACKING, countInBars);
        // Người chơi bám theo tiếng nghe được, trễ hơn lúc lập lịch đúng bằng độ trễ phát của thiết bị
        musicAt.current = e.startAt - t0 + getAudioLatency() + (getMicDelay() ?? 0);
        limit = Math.max(limit, musicAt.current + tl.total + 2);
        followMusic(stop);
      }
      setSecs(0);
      timer.current = window.setInterval(() => {
        const el = ctx.currentTime - t0;
        setSecs(Math.floor(el));
        if (el >= limit) stop();
      }, 250);
      setState("rec");
    } catch {
      if (id !== run.current) return;
      run.current++;
      const r = rec.current;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
      }
      cleanup();
      setState("idle");
      setErr(en ? "Can't access the microphone. Please allow microphone access in your browser." : "Không truy cập được micro. Hãy cho phép quyền micro trong trình duyệt.");
    }
  }
  function stop() {
    if (rec.current?.state === "recording") rec.current.stop();
    else cleanup();
  }

  /** Nghe lại bản thu ghép đúng nhịp với phần đệm, bỏ qua đoạn đếm vào. */
  async function playTogether() {
    if (!blob || !song || musicAt.current == null) return;
    const id = ++run.current;
    setErr(null);
    setTogether(true);
    try {
      const ctx = audio();
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      await within(preloadSamples(songNeeds(song)), 15_000);
      if (id !== run.current) return;
      let peak = 0;
      for (const v of buf.getChannelData(0)) peak = Math.max(peak, Math.abs(v));
      const n = ctx.createBufferSource();
      n.buffer = buf;
      const bus = makeBus(peak > 0 ? Math.min(6, 0.9 / peak) : 1, 0, undefined, 0.3);
      n.connect(bus);
      n.onended = () => {
        bus.disconnect();
        if (duet.current === n) stopMusic();
      };
      const e = (ens.current ??= new Ensemble());
      e.lookahead = 2;
      e.play(song, song.bpm, BACKING, 0);
      n.start(e.startAt, musicAt.current);
      duet.current = n;
      followMusic(stopMusic);
    } catch {
      if (id !== run.current) return;
      stopMusic();
      setErr(en ? "Couldn't play this recording with the backing." : "Không phát ghép được bản thu với phần đệm.");
    }
  }
  function stopTogether() {
    run.current++;
    stopMusic();
  }

  async function save() {
    if (!blob) return;
    stopTogether();
    setErr(null);
    setState("saving");
    try {
      const q = new URLSearchParams({ title, duration: String(secs * 1000) });
      if (lessonId) q.set("lessonId", lessonId);
      if (songId) q.set("songId", songId);
      const res = await fetch(`/api/recordings?${q}`, { method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? "Lưu thất bại");
      if (data.newBadges?.length) window.dispatchEvent(new CustomEvent("violin:badges", { detail: data.newBadges }));
      onSaved?.(data.id);
      setState("idle");
      setUrl(null);
      setBlob(null);
    } catch (e) {
      // fetch báo mất kết nối bằng TypeError; bản thu vẫn còn trên máy
      if (e instanceof TypeError) setErr(en ? "No connection. Your take is still here: try again once you are online." : "Mất kết nối. Bản thu vẫn còn đây, có mạng thì bấm lưu lại.");
      else setErr(e instanceof Error && !en ? e.message : en ? "Couldn't save the recording. You may be over the limit." : "Lưu thất bại");
      setState("review");
    }
  }

  return (
    <div className="card p-5">
      {song && (
        <div className="relative mb-4">
          <div ref={staffWrap} className="thin-scroll overflow-x-auto rounded-xl bg-black/20 px-2">
            <Staff events={events} active={active} beatsPerBar={song.beatsPerBar} playhead={moving ? playhead : null} className="h-36" />
          </div>
          {countdown > 0 && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-night/90 font-display text-4xl text-gold">{countdown}</span>
            </div>
          )}
        </div>
      )}
      <div className="flex h-20 items-center gap-[3px]">
        {levels.map((l, i) => (
          <span key={i} className="flex-1 rounded-full bg-gradient-to-t from-rose to-gold transition-all" style={{ height: `${8 + l * 92}%`, opacity: state === "rec" ? 1 : 0.25 }} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {state === "starting" && <p className="text-muted">{en ? "Preparing the microphone and backing…" : "Đang chuẩn bị micro và phần đệm…"}</p>}
        {state === "idle" && (
          <>
            <button onClick={start} className="btn btn-gold">
              <span className="h-3 w-3 rounded-full bg-red-600" /> {en ? "Record" : "Ghi âm"}
            </button>
            {song && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={backing} onChange={(e) => setBacking(e.target.checked)} className="accent-[#e2b45b]" />
                {en ? "Play piano + cello backing" : "Phát phần đệm piano + cello"} “{song.title}”
              </label>
            )}
            {song && backing && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={headphones} onChange={(e) => setHeadphones(e.target.checked)} className="accent-[#e2b45b]" />
                  {en ? "I'm wearing headphones" : "Tôi đang đeo tai nghe"}
                </label>
                <p className="w-full text-xs text-muted">
                  {en
                    ? "Wired headphones give the clearest recording. Without them the backing plays softer, because the mic also picks up the speaker. Bluetooth headsets often make the mic sound muffled."
                    : "Đeo tai nghe có dây để tiếng thu rõ nhất. Nếu dùng loa ngoài, phần đệm sẽ phát nhỏ lại vì micro thu cả tiếng loa. Tai nghe Bluetooth thường làm tiếng micro bị đục."}
                </p>
              </>
            )}
          </>
        )}
        {state === "rec" && (
          <>
            <button onClick={stop} className="btn btn-ghost">
              <Icon name="stop" className="h-4 w-4" /> {en ? "Stop" : "Dừng"}
            </button>
            <span className="flex items-center gap-2 font-mono text-lg">
              <span className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
              {String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}
            </span>
          </>
        )}
        {(state === "review" || state === "saving") && url && (
          <div className="w-full space-y-3">
            <audio src={url} controls onPlay={stopTogether} ref={plain} className="w-full" />
            {song && musicAt.current != null && (
              <button
                type="button"
                onClick={() => {
                  if (together) return stopTogether();
                  plain.current?.pause();
                  void playTogether();
                }}
                className="btn btn-ghost"
              >
                <Icon name={together ? "stop" : "play"} className="h-4 w-4" /> {together ? (en ? "Stop" : "Dừng") : en ? "Play with backing" : "Nghe cùng phần đệm"}
              </button>
            )}
            {blob && <RecordingReport blob={blob} audioUrl={url} song={song} />}
            <div className="btn-row flex flex-wrap gap-2">
              <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 80))} className="input max-w-xs" />
              <button onClick={save} disabled={state === "saving"} className="btn btn-gold">
                {state === "saving" ? en ? "Saving…" : "Đang lưu…" : en ? "Save recording" : "Lưu bản ghi"}
              </button>
              <button
                onClick={() => {
                  stopTogether();
                  setUrl(null);
                  setBlob(null);
                  setState("idle");
                }}
                className="btn btn-ghost"
              >
                {en ? "Record again" : "Ghi lại"}
              </button>
            </div>
          </div>
        )}
      </div>
      {err && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
    </div>
  );
}
