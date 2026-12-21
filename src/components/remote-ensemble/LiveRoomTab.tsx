"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { audio, click, makeBus } from "@/lib/audio/engine";
import { useLang } from "@/lib/i18n-client";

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

export function LiveRoomTab({
  projectId,
  defaultTempo,
  isOwnerOrEditor,
  isOwner = false,
  myUserId,
}: {
  projectId: string;
  defaultTempo: number;
  isOwnerOrEditor: boolean;
  isOwner?: boolean;
  myUserId?: string;
}) {
  const en = useLang() === "en";
  const [session, setSession] = useState<LiveSession | null>(null);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [hasTurn, setHasTurn] = useState(false);
  const [mode, setMode] = useState<"jam" | "recital">("jam");
  const [micMuted, setMicMuted] = useState(false);
  const [joined, setJoined] = useState(false);
  const [reactions, setReactions] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const metroRef = useRef<number>(0);
  const metroTimeoutRef = useRef<number>(0);
  const serverOffsetRef = useRef<number>(0);
  const lastEventIdRef = useRef<string>("");
  const seenIdsRef = useRef<Set<string>>(new Set());

  const stopMetro = useCallback(() => {
    window.clearTimeout(metroTimeoutRef.current);
    window.clearInterval(metroRef.current);
    metroTimeoutRef.current = 0;
    metroRef.current = 0;
  }, []);

  const load = useCallback(async () => {
    try {
      const tReq = Date.now();
      const r = await fetch(`/api/remote-ensemble/${projectId}/live`, { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as {
        session: LiveSession | null;
        participants: LiveParticipant[];
        hasTurn: boolean;
        serverNowMs?: number;
      };
      const tRes = Date.now();
      if (typeof d.serverNowMs === "number") {
        // Compensate clock skew using RTT/2
        serverOffsetRef.current = d.serverNowMs - (tReq + tRes) / 2;
      }
      setSession(d.session);
      setParticipants(d.participants ?? []);
      setHasTurn(d.hasTurn);
      if (!d.session || d.session.status !== "open") {
        stopMetro();
      }
    } catch {
      /* ignore */
    }
  }, [projectId, stopMetro]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(id);
  }, [load]);

  const scheduleSyncedMetro = useCallback(
    (startAtMs: number, bpm: number) => {
      stopMetro();
      const estServerNow = Date.now() + serverOffsetRef.current;
      const delay = Math.max(0, startAtMs - estServerNow);
      setMsg(en ? `Starting synced count-in at ${bpm} BPM...` : `Đếm vào đồng bộ ở ${bpm} BPM...`);
      metroTimeoutRef.current = window.setTimeout(() => {
        const c = audio();
        void c.resume().catch(() => undefined);
        const bus = makeBus(0.75, 0, undefined, 0);
        let beat = 0;
        const intervalMs = 60_000 / Math.max(40, bpm);
        metroRef.current = window.setInterval(() => {
          click(bus, c.currentTime + 0.02, beat % 4 === 0);
          beat++;
        }, intervalMs);
      }, delay);
    },
    [en, stopMetro],
  );

  const connectEvents = (sessionId: string) => {
    esRef.current?.close();
    const qs = new URLSearchParams({ sessionId });
    if (lastEventIdRef.current) qs.set("afterId", lastEventIdRef.current);
    const es = new EventSource(`/api/remote-ensemble/${projectId}/live/events?${qs}`);
    es.addEventListener("signal", (e) => {
      try {
        const me = e as MessageEvent;
        const s = JSON.parse(me.data) as { id?: string; kind: string; payload: Record<string, unknown> };
        if (s.id) {
          if (seenIdsRef.current.has(s.id)) return;
          seenIdsRef.current.add(s.id);
          lastEventIdRef.current = s.id;
        }
        if (s.kind === "count_in" && typeof s.payload?.startAtMs === "number") {
          scheduleSyncedMetro(s.payload.startAtMs, Number(s.payload.tempoBpm ?? defaultTempo));
        } else if (s.kind === "session_ended") {
          stopMetro();
          setJoined(false);
          void load();
        } else if (s.kind === "heart" || s.kind === "applause") {
          setReactions((prev) => [...prev.slice(-5), s.kind === "heart" ? "♥" : "👏"]);
        }
      } catch {
        /* ignore */
      }
    });
    es.addEventListener("closed", () => {
      stopMetro();
      es.close();
    });
    esRef.current = es;
  };

  useEffect(
    () => () => {
      esRef.current?.close();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopMetro();
    },
    [stopMetro],
  );

  const isHost = Boolean(session && ((myUserId && session.host_id === myUserId) || isOwner));

  const act = async (body: Record<string, unknown>) => {
    const r = await fetch(`/api/remote-ensemble/${projectId}/live`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.json().catch(() => ({}));
  };

  const startRoom = async () => {
    const d = (await act({ action: "start", mode, tempoBpm: defaultTempo })) as { sessionId?: string };
    if (d.sessionId) {
      connectEvents(d.sessionId);
      setJoined(true);
      await load();
    }
  };

  const joinRoom = async (role: "performer" | "listener") => {
    if (!session) return;
    if (role === "performer") {
      try {
        streamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
      } catch {
        setMsg(en ? "Microphone denied." : "Không mở được micro.");
      }
    }
    const d = (await act({ action: "join", sessionId: session.id, role })) as { status?: string };
    connectEvents(session.id);
    setJoined(true);
    setMsg(d.status === "pending" ? (en ? "Waiting for host approval..." : "Đang chờ chủ phòng duyệt...") : null);
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#CFA55B]/40 bg-[#2A1B37] p-4 text-xs text-[#EED9A4]">
        <b>{en ? "Internet latency notice:" : "Lưu ý độ trễ Internet:"}</b>{" "}
        {en
          ? "Live WebRTC over the Internet always has 30–150 ms latency. Use Live for jamming together or recitals; for tight rhythm, record individual parts in the Record tab."
          : "Chơi trực tiếp qua Internet luôn có độ trễ (30–150 ms). Để hòa tấu khớp nhịp tuyệt đối, hãy thu từng bè ở tab Thu bè của tôi."}
      </div>

      {!hasTurn && (
        <div className="rounded-2xl border border-white/10 bg-[#171020] px-4 py-2.5 text-xs text-muted">
          {en
            ? "No TURN server configured yet: some 4G/corporate networks may fail to connect peer-to-peer."
            : "Chưa cấu hình TURN trong Admin: một số mạng (4G, mạng công ty) có thể không kết nối được trực tiếp."}
        </div>
      )}

      {msg && <p className="text-xs font-semibold text-[#5FB3A1]">{msg}</p>}

      {!session ? (
        <div className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-6 text-center">
          <h3 className="font-display text-2xl font-bold text-[#F6EDDF]">
            {en ? "No active live room" : "Chưa có phòng Live nào đang mở"}
          </h3>
          {isOwnerOrEditor ? (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <select value={mode} onChange={(e) => setMode(e.target.value as "jam" | "recital")} className="input w-auto bg-[#171020] text-xs">
                <option value="jam">{en ? "Jam room (max 4 players + 12 listeners)" : "Phòng tập (4 người chơi + 12 người nghe)"}</option>
                <option value="recital">{en ? "Live Recital (1 player + 12 listeners)" : "Biểu diễn trực tiếp (1 người chơi + 12 người nghe)"}</option>
              </select>
              <button type="button" onClick={() => void startRoom()} className="rounded-full bg-[#CFA55B] px-6 py-2 text-xs font-bold text-[#171020]">
                {en ? "Open Live Room" : "Mở phòng Live"}
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted">{en ? "Ask the project owner to start a session." : "Chờ chủ dự án mở phòng Live."}</p>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-full bg-[#5FB3A1] px-2.5 py-0.5 text-[10px] font-bold text-[#171020]">
                LIVE · {session.mode.toUpperCase()}
              </span>
              <span className="ml-2 text-xs text-muted tabular-nums">{session.tempo_bpm} BPM</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {!joined && (
                <>
                  <button type="button" onClick={() => void joinRoom("performer")} className="rounded-full bg-[#CFA55B] px-4 py-1.5 text-xs font-bold text-[#171020]">
                    {en ? "Join as Performer" : "Vào chơi"}
                  </button>
                  <button type="button" onClick={() => void joinRoom("listener")} className="rounded-full border border-white/20 px-4 py-1.5 text-xs">
                    {en ? "Listen" : "Vào nghe"}
                  </button>
                </>
              )}
              {joined && (
                <>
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
            {participants.map((p) => (
              <div key={p.user_id} className="flex items-center justify-between rounded-2xl bg-[#171020] px-3 py-2 text-xs">
                <div>
                  <div className="font-semibold text-[#F6EDDF]">{p.display_name}</div>
                  <div className="text-[10px] text-muted">{p.role} · {p.status}</div>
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
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
