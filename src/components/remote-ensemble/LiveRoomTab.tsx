"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { audio, click, getAudioLatency, makeBus } from "@/lib/audio/engine";
import { openMic, pickRecordMime } from "@/lib/audio/session";
import { useWakeLock } from "@/lib/use-wake-lock";
import { computePeaks } from "@/lib/ensemble-dsp";
import { uploadTakeChunked, type PendingTake, savedLatencyMs } from "@/lib/audio/upload-queue";
import { TakeQueuePanel, takeErrorText, useTakeQueue } from "./TakeQueue";
import { BlockButton, ReportButton } from "../ReportUser";
import { useLang } from "@/lib/i18n-client";
import type { PartItem } from "./types";

type LiveSession = {
  id: string;
  host_id: string;
  mode: string;
  locked: boolean;
  status: string;
  tempo_bpm: number;
  start_at_ms: string | null;
};

type LiveParticipant = {
  user_id: string;
  role: string;
  status: string;
  display_name: string;
};

type PeerState = "new" | "connecting" | "connected" | "disconnected" | "failed" | "closed";

export function LiveRoomTab({
  projectId,
  defaultTempo,
  isOwnerOrEditor,
  isOwner = false,
  myUserId,
  parts = [],
  onTakeUploaded,
}: {
  projectId: string;
  defaultTempo: number;
  isOwnerOrEditor: boolean;
  isOwner?: boolean;
  myUserId?: string;
  parts?: PartItem[];
  onTakeUploaded?: () => void;
}) {
  const en = useLang() === "en";
  const [session, setSession] = useState<LiveSession | null>(null);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [hasTurn, setHasTurn] = useState(false);
  const [mode, setMode] = useState<"jam" | "recital">("jam");
  const [micMuted, setMicMuted] = useState(false);
  const [joined, setJoined] = useState(false);
  useWakeLock(joined);
  const [myRole, setMyRole] = useState<"performer" | "listener">("listener");
  const [localRecOn, setLocalRecOn] = useState(true);
  const [localRecPartId, setLocalRecPartId] = useState(parts[0]?.id ?? "");
  const [peerStates, setPeerStates] = useState<Record<string, PeerState>>({});
  const [peerLevels, setPeerLevels] = useState<Record<string, number>>({});
  const [reactions, setReactions] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const queue = useTakeQueue(projectId, () => onTakeUploaded?.());
  const keepTake = queue.keep;

  const esRef = useRef<EventSource | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const iceRef = useRef<RTCIceServer[]>([{ urls: ["stun:stun.l.google.com:19302"] }]);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const metersRef = useRef<Map<string, { src: MediaStreamAudioSourceNode; raf: number }>>(new Map());
  const recRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStartedAtRef = useRef<number>(0);
  const metroRef = useRef<number>(0);
  const metroRunRef = useRef(0);
  const metroNodesRef = useRef<{ stop: (t?: number) => void }[]>([]);
  /** Giờ máy này lúc hết ô nhịp đếm vào, để đặt bản thu đúng chỗ trên dòng thời gian. */
  const musicStartRef = useRef<number | null>(null);
  const serverOffsetRef = useRef<number>(0);
  const lastEventIdRef = useRef<string>("");
  const seenIdsRef = useRef<Set<string>>(new Set());

  const stopMetro = useCallback(() => {
    metroRunRef.current++;
    window.clearInterval(metroRef.current);
    metroRef.current = 0;
    for (const n of metroNodesRef.current) n.stop();
    metroNodesRef.current = [];
  }, []);

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      const r = await fetch(`/api/remote-ensemble/${projectId}/live`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (j.error === "room_full") setMsg(en ? "The room is full. Remove someone first." : "Phòng đã đủ người. Hãy cho một người rời phòng trước.");
      return j;
    },
    [projectId, en],
  );

  const closePeer = useCallback((peerId: string) => {
    const pc = pcsRef.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pcsRef.current.delete(peerId);
    }
    const el = audioElsRef.current.get(peerId);
    if (el) {
      el.srcObject = null;
      el.remove();
      audioElsRef.current.delete(peerId);
    }
    const meter = metersRef.current.get(peerId);
    if (meter) {
      cancelAnimationFrame(meter.raf);
      meter.src.disconnect();
      metersRef.current.delete(peerId);
    }
    setPeerStates((p) => {
      const n = { ...p };
      delete n[peerId];
      return n;
    });
    setPeerLevels((p) => {
      const n = { ...p };
      delete n[peerId];
      return n;
    });
  }, []);

  const closeAllPeers = useCallback(() => {
    for (const id of Array.from(pcsRef.current.keys())) closePeer(id);
  }, [closePeer]);

  const stopLocalRecording = useCallback(() => {
    if (recRef.current?.state === "recording") {
      recRef.current.stop();
    }
    recRef.current = null;
  }, []);

  const startLocalRecording = useCallback(
    (stream: MediaStream) => {
      if (!localRecOn || !localRecPartId) return;
      const mime = pickRecordMime();
      try {
        const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : undefined);
        recChunksRef.current = [];
        recStartedAtRef.current = Date.now();
        musicStartRef.current = null;
        mr.onstart = () => {
          recStartedAtRef.current = Date.now();
        };
        mr.ondataavailable = (e) => {
          if (e.data.size > 0) recChunksRef.current.push(e.data);
        };
        mr.onstop = async () => {
          const chunks = recChunksRef.current;
          recChunksRef.current = [];
          if (!chunks.length) return;
          const durMs = Math.max(200, Date.now() - recStartedAtRef.current);
          const cleanMime = (mr.mimeType || "audio/webm").split(";")[0];
          const blob = new Blob(chunks, { type: cleanMime });
          let peaks: number[] = [];
          try {
            const decoded = await audio().decodeAudioData(await blob.arrayBuffer());
            peaks = computePeaks(decoded.getChannelData(0), 600);
          } catch {
            /* ignore */
          }
          setMsg(en ? "Uploading local Live HQ take..." : "Đang tải bản thu cục bộ chất lượng cao từ phòng Live...");
          const item: Omit<PendingTake, "id" | "createdAt"> = {
            projectId,
            partId: localRecPartId,
            mime: cleanMime,
            durationMs: durMs,
            tempoBpm: defaultTempo,
            latencyMs: savedLatencyMs(),
            countInMs: Math.max(0, Math.round((musicStartRef.current ?? recStartedAtRef.current) - recStartedAtRef.current)),
            peaks,
            note: "Live HQ",
            blob,
          };
          const res = await uploadTakeChunked(item);
          if (res.ok) {
            setMsg(en ? "Live HQ take saved!" : "Đã lưu bản thu cục bộ từ phòng Live!");
            onTakeUploaded?.();
          } else {
            await keepTake(item, res.error);
            const why = takeErrorText(res.error, en);
            setMsg(en ? `Live HQ upload failed (${why}). The take is kept below.` : `Chưa tải lên được (${why}). Bản thu được giữ ở bên dưới.`);
          }
        };
        mr.start(500);
        recRef.current = mr;
      } catch {
        /* browser may reject codec */
      }
    },
    [defaultTempo, en, localRecOn, localRecPartId, keepTake, onTakeUploaded, projectId],
  );

  const attachRemoteAudio = useCallback((peerId: string, stream: MediaStream) => {
    let el = audioElsRef.current.get(peerId);
    if (!el) {
      el = document.createElement("audio");
      el.autoplay = true;
      el.setAttribute("playsinline", "true");
      el.dataset.peerId = peerId;
      document.body.appendChild(el);
      audioElsRef.current.set(peerId, el);
    }
    el.srcObject = stream;
    void el.play().catch(() => undefined);

    if (!metersRef.current.has(peerId)) {
      try {
        const ctx = audio();
        const an = ctx.createAnalyser();
        an.fftSize = 256;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(an);
        const buf = new Float32Array(an.fftSize);
        let raf = 0;
        let drawn = 0;
        const tick = (now: number) => {
          if (now - drawn >= 100) {
            drawn = now;
            an.getFloatTimeDomainData(buf);
            let peak = 0;
            for (const v of buf) peak = Math.max(peak, Math.abs(v));
            setPeerLevels((prev) => ({ ...prev, [peerId]: Math.min(1, peak * 2) }));
          }
          raf = requestAnimationFrame(tick);
          const m = metersRef.current.get(peerId);
          if (m) m.raf = raf;
        };
        raf = requestAnimationFrame(tick);
        metersRef.current.set(peerId, { src, raf });
      } catch {
        /* ignore meter init error */
      }
    }
  }, []);

  const ensurePeer = useCallback(
    (peerId: string, sessionId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(peerId);
      if (existing && existing.connectionState !== "closed") return existing;

      const pc = new RTCPeerConnection({ iceServers: iceRef.current });
      pcsRef.current.set(peerId, pc);
      setPeerStates((p) => ({ ...p, [peerId]: "connecting" }));

      if (streamRef.current) {
        for (const tr of streamRef.current.getAudioTracks()) {
          pc.addTrack(tr, streamRef.current);
        }
      } else {
        // Listener still wants to receive remote audio
        pc.addTransceiver("audio", { direction: "recvonly" });
      }

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        void act({
          action: "signal",
          sessionId,
          toUser: peerId,
          kind: "ice",
          payload: ev.candidate.toJSON() as Record<string, unknown>,
        });
      };

      pc.ontrack = (ev) => {
        const remote = ev.streams[0];
        if (remote) attachRemoteAudio(peerId, remote);
      };

      pc.onconnectionstatechange = () => {
        setPeerStates((p) => ({ ...p, [peerId]: pc.connectionState as PeerState }));
      };

      return pc;
    },
    [act, attachRemoteAudio],
  );

  const load = useCallback(async () => {
    try {
      const tReq = Date.now();
      const r = await fetch(`/api/remote-ensemble/${projectId}/live`, { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as {
        session: LiveSession | null;
        participants: LiveParticipant[];
        iceServers?: RTCIceServer[];
        hasTurn: boolean;
        serverNowMs?: number;
      };
      const tRes = Date.now();
      if (typeof d.serverNowMs === "number") {
        serverOffsetRef.current = d.serverNowMs - (tReq + tRes) / 2;
      }
      if (Array.isArray(d.iceServers) && d.iceServers.length > 0) {
        iceRef.current = d.iceServers;
      }
      setSession(d.session);
      setParticipants(d.participants ?? []);
      setHasTurn(d.hasTurn);
      if (!d.session || d.session.status !== "open") {
        stopMetro();
        closeAllPeers();
        stopLocalRecording();
      }
    } catch {
      /* ignore */
    }
  }, [closeAllPeers, projectId, stopLocalRecording, stopMetro]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(id);
  }, [load]);

  // Deterministic WebRTC mesh offer initiation (lower userId always sends offer to avoid glare)
  useEffect(() => {
    if (!joined || !session || session.status !== "open" || !myUserId) return;
    const amActive = participants.some((p) => p.user_id === myUserId && p.status === "active");
    if (!amActive) return;

    const activeIds = new Set(participants.filter((p) => p.status === "active").map((p) => p.user_id));
    for (const pid of Array.from(pcsRef.current.keys())) {
      if (!activeIds.has(pid)) closePeer(pid);
    }

    for (const p of participants) {
      if (p.user_id === myUserId || p.status !== "active") continue;
      if (pcsRef.current.has(p.user_id)) continue;
      if (myUserId < p.user_id) {
        const pc = ensurePeer(p.user_id, session.id);
        void pc
          .createOffer({ offerToReceiveAudio: true })
          .then(async (offer) => {
            await pc.setLocalDescription(offer);
            await act({
              action: "signal",
              sessionId: session.id,
              toUser: p.user_id,
              kind: "offer",
              payload: offer as unknown as Record<string, unknown>,
            });
          })
          .catch(() => setPeerStates((s) => ({ ...s, [p.user_id]: "failed" })));
      }
    }
  }, [act, closePeer, ensurePeer, joined, myUserId, participants, session]);

  const scheduleSyncedMetro = useCallback(
    (startAtMs: number, bpm: number) => {
      stopMetro();
      setMsg(en ? `Starting synced count-in at ${bpm} BPM...` : `Đếm vào đồng bộ ở ${bpm} BPM...`);
      const run = metroRunRef.current;
      const spb = 60 / Math.max(40, bpm);
      const localStart = startAtMs - serverOffsetRef.current;
      musicStartRef.current = localStart + 4 * spb * 1000;
      const c = audio();
      // Hẹn từng tiếng gõ theo đồng hồ âm thanh: bộ hẹn giờ của trình duyệt trôi và bị bóp khi chuyển tab
      void c.resume().then(() => {
        if (metroRunRef.current !== run) return;
        const bus = makeBus(0.75, 0, undefined, 0);
        const t0 = c.currentTime + (localStart - Date.now()) / 1000 - getAudioLatency();
        let beat = Math.max(0, Math.ceil((c.currentTime - t0) / spb));
        const fill = () => {
          for (; t0 + beat * spb < c.currentTime + 1.5; beat++) {
            const at = t0 + beat * spb;
            if (at >= c.currentTime) click(bus, at, beat % 4 === 0, metroNodesRef.current);
          }
          metroNodesRef.current.splice(0, metroNodesRef.current.length - 16);
        };
        fill();
        metroRef.current = window.setInterval(fill, 250);
      }, () => undefined);
    },
    [en, stopMetro],
  );

  const connectEvents = (sessionId: string) => {
    esRef.current?.close();
    const qs = new URLSearchParams({ sessionId });
    if (lastEventIdRef.current) qs.set("afterId", lastEventIdRef.current);
    const es = new EventSource(`/api/remote-ensemble/${projectId}/live/events?${qs}`);
    es.addEventListener("signal", async (e) => {
      try {
        const me = e as MessageEvent;
        const s = JSON.parse(me.data) as {
          id?: string;
          from_user?: string;
          kind: string;
          payload: Record<string, unknown>;
        };
        if (s.id) {
          if (seenIdsRef.current.has(s.id)) return;
          seenIdsRef.current.add(s.id);
          lastEventIdRef.current = s.id;
        }
        const fromUser = s.from_user;
        if (s.kind === "offer" && fromUser) {
          const pc = ensurePeer(fromUser, sessionId);
          await pc.setRemoteDescription(new RTCSessionDescription(s.payload as unknown as RTCSessionDescriptionInit));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await act({
            action: "signal",
            sessionId,
            toUser: fromUser,
            kind: "answer",
            payload: answer as unknown as Record<string, unknown>,
          });
        } else if (s.kind === "answer" && fromUser) {
          const pc = pcsRef.current.get(fromUser);
          if (pc && pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(s.payload as unknown as RTCSessionDescriptionInit));
          }
        } else if (s.kind === "ice" && fromUser) {
          const pc = ensurePeer(fromUser, sessionId);
          await pc.addIceCandidate(new RTCIceCandidate(s.payload as unknown as RTCIceCandidateInit)).catch(() => undefined);
        } else if (s.kind === "count_in" && typeof s.payload?.startAtMs === "number") {
          scheduleSyncedMetro(s.payload.startAtMs, Number(s.payload.tempoBpm ?? defaultTempo));
        } else if (s.kind === "session_ended") {
          stopMetro();
          closeAllPeers();
          stopLocalRecording();
          setJoined(false);
          void load();
        } else if (s.kind === "heart" || s.kind === "applause") {
          setReactions((prev) => [...prev.slice(-5), s.kind === "heart" ? "♥" : "👏"]);
        }
      } catch {
        /* ignore malformed signaling message */
      }
    });
    es.addEventListener("closed", () => {
      stopMetro();
      closeAllPeers();
      es.close();
    });
    esRef.current = es;
  };

  useEffect(
    () => () => {
      esRef.current?.close();
      stopLocalRecording();
      closeAllPeers();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopMetro();
    },
    [closeAllPeers, stopLocalRecording, stopMetro],
  );

  const startRoom = async () => {
    try {
      streamRef.current = await openMic();
    } catch {
      setMsg(en ? "Microphone denied — opening room without mic." : "Không mở được micro — mở phòng ở chế độ điều phối.");
    }
    const d = (await act({ action: "start", mode, tempoBpm: defaultTempo })) as { sessionId?: string };
    if (d.sessionId) {
      await load(); // fetch fresh ephemeral TURN creds for active host
      connectEvents(d.sessionId);
      setJoined(true);
      setMyRole("performer");
      if (streamRef.current) startLocalRecording(streamRef.current);
    }
  };

  const joinRoom = async (role: "performer" | "listener") => {
    if (!session) return;
    if (role === "performer") {
      try {
        streamRef.current = await openMic();
      } catch {
        setMsg(en ? "Microphone denied." : "Không mở được micro.");
        return;
      }
    }
    const d = (await act({ action: "join", sessionId: session.id, role })) as { status?: string; role?: "performer" | "listener"; error?: string };
    if (d.error) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setMsg(
        d.error === "kicked"
          ? en ? "The host removed you from this session." : "Chủ phòng đã đưa bạn ra khỏi buổi này."
          : d.error === "room_locked"
            ? en ? "The room is locked." : "Phòng đang khóa."
            : d.error === "performers_full" || d.error === "listeners_full"
              ? en ? "The room is full." : "Phòng đã đủ người."
              : en ? "Could not join the room." : "Không vào được phòng.",
      );
      return;
    }
    setJoined(true);
    setMyRole(d.role ?? role);
    await load(); // refresh ICE/TURN if active
    connectEvents(session.id);
    if (d.status === "pending") {
      setMsg(en ? "Waiting for host approval..." : "Đang chờ chủ phòng duyệt...");
    } else if (role === "performer" && streamRef.current) {
      startLocalRecording(streamRef.current);
    }
  };

  const leaveRoom = async () => {
    if (!session) return;
    esRef.current?.close();
    stopMetro();
    stopLocalRecording();
    closeAllPeers();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    await act({ action: "leave", sessionId: session.id });
    setJoined(false);
    await load();
  };

  const isHost = Boolean(session && ((myUserId && session.host_id === myUserId) || isOwner));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#CFA55B]/40 bg-[#2A1B37] p-4 text-xs text-[#EED9A4]">
        <b>{en ? "Internet latency notice:" : "Lưu ý độ trễ Internet:"}</b>{" "}
        {en
          ? "Live WebRTC P2P over the Internet has ~30–150 ms latency. Audio flows directly between browsers (up to 4 performers + 12 listeners). For tight rhythm, use local HQ self-recording or the Record tab."
          : "Âm thanh Live WebRTC P2P truyền trực tiếp giữa trình duyệt (tối đa 4 người chơi + 12 khán giả, độ trễ 30–150 ms). Để khớp nhịp tuyệt đối, hãy bật tự thu cục bộ chất lượng cao hoặc thu từng bè ở tab Thu bè."}
      </div>

      {!hasTurn && (
        <div className="rounded-2xl border border-white/10 bg-[#171020] px-4 py-2.5 text-xs text-muted">
          {en
            ? "No TURN server configured yet: some 4G/corporate networks may fail to connect peer-to-peer."
            : "Chưa cấu hình TURN trong Admin: một số mạng (4G, mạng công ty) có thể không kết nối được trực tiếp."}
        </div>
      )}

      {parts.length > 0 && !joined && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#171020] px-4 py-2.5 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={localRecOn} onChange={(e) => setLocalRecOn(e.target.checked)} className="accent-[#CFA55B]" />
            <span>{en ? "Auto-record HQ local copy & upload when leaving Live" : "Tự thu bản cục bộ chất lượng cao & tải lên khi rời phòng"}</span>
          </label>
          {localRecOn && (
            <select value={localRecPartId} onChange={(e) => setLocalRecPartId(e.target.value)} className="input w-auto bg-[#2A1B37] py-1 text-xs">
              {parts.map((pt) => (
                <option key={pt.id} value={pt.id}>{pt.label}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {msg && <p className="text-xs font-semibold text-[#5FB3A1]">{msg}</p>}
      <TakeQueuePanel queue={queue} />

      {!session ? (
        <div className="space-y-3 card p-6 text-center">
          <h3 className="font-display text-2xl font-bold text-[#F6EDDF]">
            {en ? "No active live room" : "Chưa có phòng Live nào đang mở"}
          </h3>
          {isOwnerOrEditor ? (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <select value={mode} onChange={(e) => setMode(e.target.value as "jam" | "recital")} className="input w-auto bg-[#171020] text-xs">
                <option value="jam">{en ? "Jam room (max 4 players + 12 listeners)" : "Phòng tập (4 người chơi + 12 người nghe)"}</option>
                <option value="recital">{en ? "Live Recital (1 player + 12 listeners)" : "Biểu diễn trực tiếp (1 người chơi + 12 người nghe)"}</option>
              </select>
              <button type="button" onClick={() => void startRoom()} className="rounded-xl bg-[#CFA55B] px-5 py-3 text-xs font-semibold text-[#171020]">
                {en ? "Open Live Room" : "Mở phòng Live"}
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted">{en ? "Ask the project owner to start a session." : "Chờ chủ dự án mở phòng Live."}</p>
          )}
        </div>
      ) : (
        <div className="space-y-4 card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-full bg-[#5FB3A1] px-2.5 py-0.5 text-[10px] font-bold text-[#171020]">
                LIVE · {session.mode.toUpperCase()}
              </span>
              <span className="ml-2 text-xs text-muted tabular-nums">{session.tempo_bpm} BPM</span>
              {joined && myRole === "performer" && localRecOn && (
                <span className="ml-2 rounded-full bg-[#C55D8A]/25 px-2 py-0.5 text-[10px] font-semibold text-[#C55D8A]">
                  ● REC LOCAL
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {!joined && (
                <>
                  <button type="button" onClick={() => void joinRoom("performer")} className="rounded-xl bg-[#CFA55B] px-4 py-2.5 text-xs font-semibold text-[#171020]">
                    {en ? "Join as Performer" : "Vào chơi"}
                  </button>
                  <button type="button" onClick={() => void joinRoom("listener")} className="rounded-xl border border-white/20 px-4 py-2.5 text-xs">
                    {en ? "Listen" : "Vào nghe"}
                  </button>
                </>
              )}
              {joined && (
                <>
                  {myRole === "performer" && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !micMuted;
                        setMicMuted(next);
                        streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
                      }}
                      className="rounded-full bg-[#171020] px-3 py-1.5 text-xs"
                    >
                      {micMuted ? (en ? "Unmute" : "Bật micro") : en ? "Mute" : "Tắt micro"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void act({ action: "signal", sessionId: session.id, kind: "heart", payload: {} })}
                    className="rounded-full bg-[#171020] px-3 py-1.5 text-xs text-[#C55D8A]"
                  >
                    ♥
                  </button>
                  <button
                    type="button"
                    onClick={() => void act({ action: "signal", sessionId: session.id, kind: "applause", payload: {} })}
                    className="rounded-full bg-[#171020] px-3 py-1.5 text-xs"
                  >
                    👏
                  </button>
                  <button type="button" onClick={() => void leaveRoom()} className="rounded-full border border-white/20 px-3 py-1.5 text-xs">
                    {en ? "Leave" : "Rời phòng"}
                  </button>
                </>
              )}
              {isHost && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = (await act({ action: "countIn", sessionId: session.id, tempoBpm: defaultTempo })) as { startAtMs?: number };
                      if (typeof res.startAtMs === "number") {
                        scheduleSyncedMetro(res.startAtMs, defaultTempo);
                      }
                    }}
                    className="rounded-full bg-[#5FB3A1] px-3 py-1.5 text-xs font-bold text-[#171020]"
                  >
                    {en ? "Synced Count-in" : "Đếm vào & Bắt đầu"}
                  </button>
                  <button type="button" onClick={() => void act({ action: "lock", sessionId: session.id, locked: !session.locked }).then(load)} className="rounded-full border border-white/20 px-3 py-1.5 text-xs">
                    {session.locked ? (en ? "Unlock" : "Mở phòng") : en ? "Lock" : "Khoá phòng"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await act({ action: "end", sessionId: session.id });
                      stopMetro();
                      stopLocalRecording();
                      closeAllPeers();
                      setJoined(false);
                      await load();
                    }}
                    className="rounded-full border border-red-400/40 px-3 py-1.5 text-xs text-red-300"
                  >
                    {en ? "End" : "Kết thúc"}
                  </button>
                </>
              )}
            </div>
          </div>

          {reactions.length > 0 && <div className="flex gap-2 text-lg">{reactions.map((r, i) => <span key={i}>{r}</span>)}</div>}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {participants.map((p) => {
              const st = peerStates[p.user_id];
              const lvl = peerLevels[p.user_id] ?? 0;
              return (
                <div key={p.user_id} className="space-y-1.5 rounded-2xl bg-[#171020] px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#F6EDDF]">{p.display_name}</div>
                      <div className="text-[10px] text-muted">
                        {p.role} · {p.status}
                        {st && <span className={`ml-1 ${st === "connected" ? "text-[#5FB3A1]" : st === "failed" ? "text-red-300" : "text-[#EED9A4]"}`}>· {st}</span>}
                      </div>
                    </div>
                    {isHost && p.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => void act({ action: "approve", sessionId: session.id, userId: p.user_id }).then(load)}
                        className="rounded-full bg-[#5FB3A1] px-2.5 py-1 text-[10px] font-bold text-[#171020]"
                      >
                        {en ? "Approve" : "Duyệt"}
                      </button>
                    )}
                  </div>
                  {p.user_id !== myUserId && (
                    <div className="flex gap-4">
                      <ReportButton target={{ type: "profile", id: p.user_id }} name={p.display_name} />
                      <BlockButton userId={p.user_id} blocked={false} onChange={() => void load()} />
                    </div>
                  )}
                  {p.user_id !== myUserId && p.role === "performer" && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-[#5FB3A1] transition-all duration-75" style={{ width: `${Math.round(lvl * 100)}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
