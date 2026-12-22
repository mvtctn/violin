"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { PeerLink, type LinkSignal, type LinkState } from "@/lib/audio/peer-link";
import { PracticeMiniTuner } from "@/components/practice/PracticeMiniTuner";
import { PracticeMetronome } from "@/components/practice/PracticeMetronome";

type Participant = {
  user_id: string;
  role: "teacher" | "student";
  mode: "listen" | "practice" | "live";
  hand_raised: boolean;
  mic_allowed: boolean;
  display_name: string;
  avatar_data: string | null;
};

type ChatMsg = {
  id: number;
  from_user_id: string;
  kind: "chat" | "feedback";
  payload: { text?: string };
  created_at: string;
  sender_name: string;
};

type LiveStatePayload = {
  classInfo: { id: string; name: string } | null;
  session: { id: string; host_id: string; title: string; status: string; tempo_bpm: number; started_at: string } | null;
  participants: Participant[];
  messages: ChatMsg[];
  isStaff: boolean;
  readOnly: boolean;
  iceServers: RTCIceServer[];
  hasTurn: boolean;
};

type SignalRow = {
  id: number;
  from_user_id: string;
  to_user_id: string | null;
  kind: "offer" | "answer" | "ice" | "chat" | "feedback";
  payload: Record<string, unknown>;
  created_at: string;
  sender_name: string;
};

const LEVEL_MS = 80;

export function ClassLiveRoom({ classId, currentUserId }: { classId: string; currentUserId: string }) {
  const en = useLang() === "en";
  const [data, setData] = useState<LiveStatePayload | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [joined, setJoined] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [localLevel, setLocalLevel] = useState(0);
  const [peerLevels, setPeerLevels] = useState<Record<string, number>>({});
  const [peerStates, setPeerStates] = useState<Record<string, LinkState>>({});
  const [chatInput, setChatInput] = useState("");
  const [sessionTitle, setSessionTitle] = useState(en ? "Live Violin Class" : "Buổi học Violin trực tiếp");
  const [tempoBpm, setTempoBpm] = useState(88);
  const [showPracticeTools, setShowPracticeTools] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const linksRef = useRef<Map<string, PeerLink>>(new Map());
  const metersRef = useRef<Map<string, () => void>>(new Map());
  const lastSignalRef = useRef(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>([]);
  const sessionIdRef = useRef<string | null>(null);

  const post = useCallback(
    async (body: Record<string, unknown>) => {
      const r = await fetch(`/api/classes/${classId}/live`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || "request_failed");
      }
      return r.json();
    },
    [classId],
  );

  const load = useCallback(async () => {
    const r = await fetch(`/api/classes/${classId}/live`, { cache: "no-store" });
    if (!r.ok) {
      setErr(en ? "Class not found or no access." : "Không tìm thấy lớp học hoặc bạn chưa tham gia lớp.");
      return;
    }
    const d = (await r.json()) as LiveStatePayload;
    setData(d);
    setParticipants(d.participants);
    setMessages(d.messages);
    iceServersRef.current = d.iceServers;
    sessionIdRef.current = d.session?.id ?? null;
    if (d.session) setTempoBpm(d.session.tempo_bpm);
  }, [classId, en]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Đo mức tiếng của một luồng, trả hàm dừng đo. */
  const meter = useCallback((stream: MediaStream, onLevel: (v: number) => void) => {
    const ctx = (audioCtxRef.current ??= new AudioContext());
    void ctx.resume().catch(() => undefined);
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const id = window.setInterval(() => {
      an.getByteTimeDomainData(buf);
      let peak = 0;
      for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i] - 128) / 128);
      onLevel(peak);
    }, LEVEL_MS);
    return () => {
      window.clearInterval(id);
      src.disconnect();
      onLevel(0);
    };
  }, []);

  const closePeer = useCallback((peerId: string) => {
    linksRef.current.get(peerId)?.close();
    linksRef.current.delete(peerId);
    metersRef.current.get(peerId)?.();
    metersRef.current.delete(peerId);
    const el = audioElsRef.current.get(peerId);
    if (el) {
      el.pause();
      el.srcObject = null;
      el.remove();
      audioElsRef.current.delete(peerId);
    }
    const drop = <T,>(prev: Record<string, T>) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== peerId));
    setPeerLevels(drop);
    setPeerStates(drop);
  }, []);

  const cleanupPeers = useCallback(() => {
    for (const id of [...linksRef.current.keys()]) closePeer(id);
    metersRef.current.get("")?.();
    metersRef.current.delete("");
    if (localStreamRef.current) {
      for (const tr of localStreamRef.current.getTracks()) tr.stop();
      localStreamRef.current = null;
    }
    setMicOn(false);
  }, [closePeer]);

  useEffect(() => () => cleanupPeers(), [cleanupPeers]);

  const ensureLocalMic = useCallback(async (enabled: boolean) => {
    if (!localStreamRef.current && enabled) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
        });
        localStreamRef.current = stream;
        metersRef.current.set("", meter(stream, setLocalLevel)); // khóa rỗng: micro của chính mình
      } catch {
        setErr(en ? "Microphone access denied." : "Không thể truy cập micro. Hãy cấp quyền micro cho trình duyệt.");
        return null;
      }
    }
    if (localStreamRef.current) {
      for (const tr of localStreamRef.current.getAudioTracks()) {
        tr.enabled = enabled;
      }
      setMicOn(enabled);
      const track = localStreamRef.current.getAudioTracks()[0] ?? null;
      for (const link of linksRef.current.values()) link.setTrack(track);
    }
    return localStreamRef.current;
  }, [en, meter]);

  /** Lấy lại thông tin máy chủ trung chuyển (TURN chỉ có hạn vài phút) khi phải nối lại. */
  const iceServers = useCallback(
    async (fresh: boolean) => {
      if (fresh) {
        const r = await fetch(`/api/classes/${classId}/live`, { cache: "no-store" }).catch(() => null);
        if (r?.ok) iceServersRef.current = ((await r.json()) as LiveStatePayload).iceServers;
      }
      return iceServersRef.current;
    },
    [classId],
  );

  const ensurePeer = useCallback(
    (peerId: string) => {
      const existing = linksRef.current.get(peerId);
      if (existing) return existing;
      const link = new PeerLink({
        caller: currentUserId < peerId, // quy ước cố định để chỉ một bên mời
        iceServers,
        send: (sig) => post({ action: "signal", toUserId: peerId, ...sig }),
        onState: (st) => setPeerStates((prev) => ({ ...prev, [peerId]: st })),
        onTrack: (track) => {
          const stream = new MediaStream([track]);
          let el = audioElsRef.current.get(peerId);
          if (!el) {
            el = document.createElement("audio");
            el.autoplay = true;
            el.setAttribute("playsinline", "true");
            document.body.appendChild(el);
            audioElsRef.current.set(peerId, el);
          }
          el.srcObject = stream;
          void el.play().catch(() => undefined);
          metersRef.current.get(peerId)?.();
          metersRef.current.set(peerId, meter(stream, (v) => setPeerLevels((prev) => (prev[peerId] === v ? prev : { ...prev, [peerId]: v }))));
        },
      });
      link.setTrack(localStreamRef.current?.getAudioTracks()[0] ?? null);
      linksRef.current.set(peerId, link);
      return link;
    },
    [currentUserId, iceServers, meter, post],
  );

  const sessionId = data?.session?.id;

  // Chưa vào phòng thì chưa có luồng sự kiện: hỏi lại định kỳ để thấy lúc giáo viên mở hoặc kết thúc buổi học
  useEffect(() => {
    if (joined) return;
    const id = window.setInterval(() => {
      if (!document.hidden) void load().catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [joined, load]);

  // Sync WebRTC connections & SSE when joined
  useEffect(() => {
    if (!joined || !sessionId) return;
    // Chỉ nhận tín hiệu từ lúc vào phòng, bỏ lời mời cũ của lần vào trước
    const es = new EventSource(`/api/classes/${classId}/live/events?after=${lastSignalRef.current}`);

    es.addEventListener("state", (ev) => {
      const parsed = JSON.parse((ev as MessageEvent).data) as { participants: Participant[]; tempoBpm: number };
      setParticipants(parsed.participants);
      setTempoBpm(parsed.tempoBpm);
    });

    es.addEventListener("signal", (ev) => {
      const sig = JSON.parse((ev as MessageEvent).data) as SignalRow;
      lastSignalRef.current = Math.max(lastSignalRef.current, Number(sig.id));
      if (sig.kind === "chat" || sig.kind === "feedback") {
        setMessages((prev) => [...prev.slice(-49), { id: sig.id, from_user_id: sig.from_user_id, kind: sig.kind as "chat" | "feedback", payload: sig.payload as { text?: string }, created_at: sig.created_at, sender_name: sig.sender_name }]);
        return;
      }
      ensurePeer(sig.from_user_id).handle({ kind: sig.kind, payload: sig.payload } satisfies LinkSignal);
    });

    es.addEventListener("ended", () => {
      setJoined(false);
      cleanupPeers();
      void load();
    });

    const hb = window.setInterval(() => {
      void post({ action: "heartbeat" }).catch(() => undefined);
    }, 20_000);

    return () => {
      es.close();
      window.clearInterval(hb);
    };
  }, [joined, sessionId, classId, ensurePeer, post, cleanupPeers, load]);

  const me = participants.find((p) => p.user_id === currentUserId);
  const iSpeak = Boolean(data?.isStaff || me?.mic_allowed);

  // Nối với mọi người mà mình cần nghe hoặc cần nghe mình; điều kiện đối xứng nên hai bên luôn cùng quyết định
  useEffect(() => {
    if (!joined || !sessionId) return;
    const here = new Set(participants.map((p) => p.user_id));
    if (!here.has(currentUserId)) return; // danh sách chưa kịp có mình
    for (const id of [...linksRef.current.keys()]) if (!here.has(id)) closePeer(id);
    for (const p of participants) {
      if (p.user_id !== currentUserId && (iSpeak || p.role === "teacher" || p.mic_allowed)) ensurePeer(p.user_id);
    }
  }, [joined, sessionId, iSpeak, participants, currentUserId, ensurePeer, closePeer]);

  // Auto-enable/disable student mic when teacher calls on / mutes student
  useEffect(() => {
    if (!joined || !me || me.role === "teacher") return;
    if (me.mic_allowed && me.mode === "live") {
      void ensureLocalMic(true);
    } else if (localStreamRef.current) {
      void ensureLocalMic(false);
    }
  }, [joined, me, ensureLocalMic]);

  async function joinRoom() {
    setErr(null);
    try {
      const j = (await post({ action: "join" })) as { lastSignalId?: number };
      lastSignalRef.current = j.lastSignalId ?? 0;
      await load();
      if (data?.isStaff) {
        await ensureLocalMic(true);
      }
      setJoined(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "join_failed");
    }
  }

  async function leaveRoom() {
    await post({ action: "leave" }).catch(() => undefined);
    setJoined(false);
    cleanupPeers();
    await load();
  }

  async function startSession() {
    setErr(null);
    try {
      lastSignalRef.current = 0;
      await post({ action: "start", title: sessionTitle, tempoBpm });
      await load();
      await ensureLocalMic(true);
      setJoined(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "start_failed");
    }
  }

  async function endSession() {
    await post({ action: "end" }).catch(() => undefined);
    setJoined(false);
    cleanupPeers();
    await load();
  }

  async function sendChat(text: string, kind: "chat" | "feedback" = "chat") {
    const clean = text.trim();
    if (!clean) return;
    await post({ action: "signal", kind, payload: { text: clean } });
    if (kind === "chat") setChatInput("");
    setMessages((prev) => [
      ...prev.slice(-49),
      {
        id: Date.now(),
        from_user_id: currentUserId,
        kind,
        payload: { text: clean },
        created_at: new Date().toISOString(),
        sender_name: me?.display_name ?? (en ? "You" : "Bạn"),
      },
    ]);
  }

  if (!data) return <div className="p-8 text-sm text-muted">{err || (en ? "Loading classroom..." : "Đang tải phòng học...")}</div>;

  const linkLabel = (st: LinkState | undefined) =>
    st === "connected" ? (en ? "connected" : "đã kết nối") : st === "reconnecting" ? (en ? "reconnecting…" : "đang kết nối lại…") : en ? "connecting…" : "đang kết nối…";
  const isTeacher = data.isStaff;
  const activeSession = data.session;
  const raisedHands = participants.filter((p) => p.hand_raised && p.role === "student");
  const liveStudents = participants.filter((p) => p.mic_allowed && p.role === "student");

  return (
    <div className="space-y-5">
      {/* Top Classroom Header */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link href={isTeacher ? `/teach/${classId}` : `/classes/${classId}`} className="text-muted hover:text-gold">
              ← {data.classInfo?.name ?? (en ? "Class" : "Lớp học")}
            </Link>
            {activeSession ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose/20 px-2.5 py-0.5 font-bold text-rose">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose" /> LIVE
              </span>
            ) : (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-muted">{en ? "Offline" : "Chưa mở buổi học"}</span>
            )}
            <span className="rounded-full bg-gold/15 px-2.5 py-0.5 font-semibold text-gold">
              {isTeacher ? (en ? "Teacher" : "Giáo viên") : (en ? "Student" : "Học viên")}
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            {activeSession ? activeSession.title : (en ? "Live Violin Classroom" : "Phòng học Live trực tiếp")}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!activeSession && isTeacher && !data.readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder={en ? "Session title..." : "Tên buổi học..."}
                className="input !w-52 !py-1.5 text-sm"
              />
              <button type="button" onClick={startSession} className="btn btn-gold !py-2 text-sm">
                {en ? "Start Live Class" : "Mở buổi học Live"}
              </button>
            </div>
          )}
          {activeSession && !joined && (
            <button type="button" onClick={joinRoom} className="btn btn-gold !py-2 text-sm">
              {en ? "Join Live Room" : "Vào phòng học ngay"}
            </button>
          )}
          {activeSession && joined && (
            <button type="button" onClick={leaveRoom} className="btn btn-ghost !py-2 text-xs">
              {en ? "Leave Room" : "Rời phòng"}
            </button>
          )}
          {activeSession && isTeacher && (
            <button type="button" onClick={endSession} className="rounded-full border border-red-400/50 bg-red-500/15 px-4 py-2 text-xs font-semibold text-red-300">
              {en ? "End Class" : "Kết thúc buổi học"}
            </button>
          )}
        </div>
      </div>

      {err && <div className="rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">{err}</div>}

      {!activeSession ? (
        <div className="card p-8 text-center">
          <p className="text-muted">
            {isTeacher
              ? (en ? "Click 'Start Live Class' above to open the live microphone classroom for your students." : "Bấm \"Mở buổi học Live\" ở trên để bắt đầu buổi học tương tác micro cùng học viên.")
              : (en ? "The teacher has not started a live session yet. Refresh or wait for the teacher to start." : "Giáo viên chưa mở buổi học trực tiếp. Hãy đợi giáo viên mở phòng rồi bấm tham gia.")}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Main Stage: Audio Controls, Modes & Practice Tools */}
          <div className="space-y-5 lg:col-span-8">
            {/* Teacher Voice & Classroom Controls */}
            {joined && isTeacher && (
              <div className="card space-y-4 border-gold/30 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-gold">
                      {en ? "Teacher Console" : "Bảng điều khiển Giáo viên"}
                    </h2>
                    <p className="text-xs text-muted">
                      {en
                        ? "Speak live feedback into your mic, or click 'Listen' on any student to hear them play."
                        : "Nói trực tiếp qua micro để hướng dẫn cả lớp, hoặc bấm \"Nghe học viên\" bên phải để nghe từng bạn kéo đàn."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void ensureLocalMic(!micOn)}
                      className={`btn !py-2 text-xs ${micOn ? "bg-teal text-ink" : "btn-ghost"}`}
                    >
                      <Icon name="mic" className="h-4 w-4" />
                      {micOn ? (en ? "Teacher Mic: ON" : "Micro GV: ĐANG BẬT") : (en ? "Teacher Mic: OFF" : "Micro GV: TẮT")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void post({ action: "muteAll" })}
                      className="btn btn-ghost !py-2 text-xs"
                    >
                      {en ? "Mute all students" : "Tắt mic tất cả HV"}
                    </button>
                  </div>
                </div>

                {/* Teacher mic level + quick feedback */}
                <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/5 px-4 py-2.5 text-xs">
                  <span className="text-muted">{en ? "Your mic level:" : "Tín hiệu micro của bạn:"}</span>
                  <div className="h-2 w-36 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-teal transition-all duration-75" style={{ width: `${Math.min(100, Math.round(localLevel * 220))}%` }} />
                  </div>
                  <div className="ml-auto flex flex-wrap gap-1.5">
                    {(en
                      ? ["Great intonation!", "Slower tempo", "Keep bow straight", "Well done!"]
                      : ["Cao độ chuẩn!", "Chậm lại chút", "Giữ thẳng vĩ hơn", "Tuyệt vời!"]
                    ).map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => void sendChat(phrase, "feedback")}
                        className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1 text-[11px] font-medium text-gold hover:bg-gold/20"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </div>

                {raisedHands.length > 0 && (
                  <div className="rounded-2xl border border-amber/40 bg-amber/10 p-3 text-xs">
                    <span className="font-bold text-amber">✋ {en ? "Raised hands:" : "Học viên đang giơ tay:"} </span>
                    {raisedHands.map((h) => h.display_name).join(", ")}
                  </div>
                )}
              </div>
            )}

            {/* Student Mode Controls */}
            {joined && !isTeacher && me && (
              <div className="card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      {en ? "Your Classroom Mode" : "Chế độ tham gia của bạn"}
                    </h2>
                    <p className="text-xs text-muted">
                      {me.mic_allowed
                        ? (en ? "Teacher opened your mic — play violin live!" : "Giáo viên đã mở mic cho bạn — bạn đang phát trực tiếp!")
                        : (en ? "Listen to teacher, practice quietly, or raise hand to play." : "Nghe giáo viên giảng, tự tập luyện riêng, hoặc giơ tay xin kéo mẫu.")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void post({ action: "raiseHand", raised: !me.hand_raised })}
                    className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                      me.hand_raised ? "bg-amber text-ink shadow-lg" : "border border-white/15 bg-white/5 text-cream hover:border-amber/60"
                    }`}
                  >
                    ✋ {me.hand_raised ? (en ? "Hand Raised (Cancel)" : "Đang giơ tay (Hạ xuống)") : (en ? "Raise Hand" : "Giơ tay tương tác")}
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPracticeTools(false);
                      void post({ action: "setMode", mode: "listen" });
                    }}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      me.mode === "listen" ? "border-teal bg-teal/15 text-teal" : "border-white/10 bg-white/5 hover:border-white/25"
                    }`}
                  >
                    <div className="text-sm font-bold">🎧 {en ? "Listen Mode" : "Chế độ Nghe"}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">{en ? "Hear teacher & performers" : "Nghe giáo viên & bạn kéo mẫu"}</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowPracticeTools(true);
                      void post({ action: "setMode", mode: "practice" });
                    }}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      me.mode === "practice" ? "border-gold bg-gold/15 text-gold" : "border-white/10 bg-white/5 hover:border-white/25"
                    }`}
                  >
                    <div className="text-sm font-bold">🎻 {en ? "Practice Mode" : "Chế độ Tập luyện"}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">{en ? "Mic muted, tuner & metronome" : "Tắt mic, tự tập với Tuner/Nhịp"}</div>
                  </button>

                  <button
                    type="button"
                    disabled={!me.mic_allowed}
                    onClick={() => {
                      setShowPracticeTools(false);
                      void post({ action: "setMode", mode: "live" });
                    }}
                    className={`rounded-2xl border p-3.5 text-left transition disabled:opacity-45 ${
                      me.mode === "live" ? "border-rose bg-rose/15 text-rose" : "border-white/10 bg-white/5"
                    }`}
                  >
                    <div className="text-sm font-bold">🎙 {en ? "Live Mic" : "Phát đàn Live"}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      {me.mic_allowed ? (en ? "Live on stage!" : "Đang bật mic trực tiếp") : (en ? "Wait for teacher call" : "Chờ giáo viên mời")}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Spotlight Live Performers */}
            <div className="card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">
                  {en ? "Live Audio Stage" : "Sân khấu Âm thanh Trực tiếp"}
                </h2>
                <span className="text-xs text-muted">
                  {participants.length} {en ? "online" : "đang trong phòng"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {participants
                  .filter((p) => p.role === "teacher" || p.mic_allowed)
                  .map((p) => {
                    const lvl = p.user_id === currentUserId ? localLevel : (peerLevels[p.user_id] ?? 0);
                    const state = p.user_id === currentUserId ? (micOn ? "live" : "muted") : joined ? linkLabel(peerStates[p.user_id]) : en ? "in the room" : "đang trong phòng";
                    return (
                      <div key={p.user_id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold/20 font-bold text-gold">
                          {p.display_name.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold">{p.display_name}</span>
                            <span className="rounded bg-gold/20 px-1.5 py-0.2 text-[10px] font-bold text-gold">
                              {p.role === "teacher" ? (en ? "Teacher" : "GV") : "Live"}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-teal transition-all duration-75" style={{ width: `${Math.min(100, Math.round(lvl * 220))}%` }} />
                          </div>
                          <div className="mt-1 text-[10px] text-muted">{state}</div>
                        </div>
                      </div>
                    );
                  })}
                {liveStudents.length === 0 && !participants.some((p) => p.role === "teacher") && (
                  <p className="text-xs text-muted">{en ? "Join the room to activate live audio." : "Bấm vào phòng để kết nối âm thanh trực tiếp."}</p>
                )}
              </div>
            </div>

            {/* Inline Quiet Practice Tools (when student picks Practice Mode or toggles tools) */}
            {(showPracticeTools || me?.mode === "practice") && (
              <div className="card space-y-4 border-gold/30 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-gold">
                    {en ? "Quiet Practice Tools (Muted to Class)" : "Công cụ tự tập (Micro đang tắt với lớp)"}
                  </h2>
                  <button type="button" onClick={() => setShowPracticeTools(false)} className="text-xs text-muted hover:text-cream">
                    {en ? "Hide" : "Thu gọn"}
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <PracticeMiniTuner />
                  <PracticeMetronome presetBpm={tempoBpm} />
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Class Roster (with Teacher Call-On buttons) & Live Chat/Feedback */}
          <div className="space-y-5 lg:col-span-4">
            <div className="card space-y-3 p-4">
              <h2 className="font-display text-base font-bold">
                {en ? `Members (${participants.length})` : `Thành viên trong lớp (${participants.length})`}
              </h2>
              <div className="thin-scroll max-h-64 space-y-2 overflow-y-auto pr-1">
                {participants.map((p) => (
                  <div key={p.user_id} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {p.hand_raised && <span title="Raised hand">✋</span>}
                        <span className="truncate font-semibold">{p.display_name}</span>
                      </div>
                      <div className="text-[10px] text-muted">
                        {p.role === "teacher"
                          ? (en ? "Teacher" : "Giáo viên")
                          : p.mic_allowed
                            ? "🎙 Live"
                            : p.mode === "practice"
                              ? (en ? "🎻 Practicing" : "🎻 Đang tự tập")
                              : (en ? "🎧 Listening" : "🎧 Đang nghe")}
                      </div>
                    </div>
                    {isTeacher && p.role === "student" && joined && (
                      <button
                        type="button"
                        onClick={() => void post({ action: "callStudent", targetUserId: p.user_id, allowMic: !p.mic_allowed })}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                          p.mic_allowed
                            ? "bg-rose/20 text-rose hover:bg-rose/30"
                            : p.hand_raised
                              ? "bg-amber text-ink"
                              : "border border-gold/40 text-gold hover:bg-gold/15"
                        }`}
                      >
                        {p.mic_allowed ? (en ? "Mute" : "Tắt mic") : (en ? "Listen" : "Nghe HV")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Live Chat & Teacher Voice/Text Notes */}
            <div className="card flex h-80 flex-col p-4">
              <h2 className="mb-2 font-display text-base font-bold">
                {en ? "Live Class Chat & Notes" : "Trao đổi & Nhận xét buổi học"}
              </h2>
              <div className="thin-scroll flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3 py-2 ${
                      m.kind === "feedback" ? "border border-gold/30 bg-gold/10" : "bg-white/5"
                    }`}
                  >
                    <span className="font-semibold text-gold">{m.sender_name}: </span>
                    <span className="text-cream/90">{String(m.payload?.text ?? "")}</span>
                  </div>
                ))}
                {messages.length === 0 && <p className="text-muted">{en ? "No messages yet." : "Chưa có tin nhắn nào."}</p>}
              </div>
              {joined && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendChat(chatInput, "chat");
                  }}
                  className="mt-2 flex gap-1.5"
                >
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={en ? "Message class..." : "Nhắn trong lớp..."}
                    className="input flex-1 !py-1.5 text-xs"
                  />
                  <button type="submit" className="btn btn-gold !px-3 !py-1.5 text-xs">
                    {en ? "Send" : "Gửi"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
