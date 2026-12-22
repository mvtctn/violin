"use client";
/**
 * Kết nối âm thanh hai chiều giữa hai người trong phòng trực tiếp, tự nối lại khi rớt mạng.
 *
 * - Chỉ một bên gửi lời mời (`caller`), nên không bao giờ có hai lời mời đụng nhau.
 * - Đường tiếng mở sẵn hai chiều ngay từ đầu, bật micro lúc nào cũng chỉ cần thay track, không phải đàm phán lại.
 * - Mỗi lần dựng kết nối có mã riêng (`cid`): tín hiệu của kết nối cũ bị bỏ, ICE tới sớm được giữ lại chờ.
 */
export type LinkSignal = { kind: "offer" | "answer" | "ice"; payload: Record<string, unknown> };
export type LinkState = "connecting" | "connected" | "reconnecting";

export type PeerLinkOptions = {
  caller: boolean;
  /** Lấy máy chủ ICE mới mỗi lần dựng lại: thông tin TURN chỉ có hạn vài phút. */
  iceServers: (fresh: boolean) => Promise<RTCIceServer[]>;
  send: (s: LinkSignal) => Promise<unknown>;
  onTrack: (track: MediaStreamTrack) => void;
  onState: (s: LinkState) => void;
  /** Quá thời gian này chưa nối được thì thử lại. */
  connectTimeoutMs?: number;
  /** Mất kết nối ngắn thường tự hồi; quá thời gian này mới nối lại. */
  graceMs?: number;
};

const MAX_WAIT_MS = 30_000;
const REDIAL_QUIET_MS = 4000;

export class PeerLink {
  private pc: RTCPeerConnection | null = null;
  private cid = "";
  private track: MediaStreamTrack | null = null;
  private early = new Map<string, RTCIceCandidateInit[]>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private calledAt = 0;
  private closed = false;
  private wasConnected = false;
  private queue: Promise<void> = Promise.resolve();
  private readonly o: PeerLinkOptions;

  constructor(o: PeerLinkOptions) {
    this.o = o;
    o.onState("connecting");
    if (o.caller) this.run(() => this.call(false));
    else this.redial();
  }

  /** Gắn hoặc bỏ tiếng micro; có hiệu lực ngay cả khi đã kết nối từ trước. */
  setTrack(track: MediaStreamTrack | null) {
    this.track = track;
    const sender = this.pc?.getTransceivers()[0]?.sender;
    if (sender) void sender.replaceTrack(track).catch(() => undefined);
  }

  /** Tín hiệu từ người kia. Xử lý lần lượt để ICE không chen ngang lúc đang đặt mô tả phiên. */
  handle(s: LinkSignal) {
    this.run(() => this.receive(s));
  }

  close() {
    this.closed = true;
    this.clearTimer();
    this.drop();
  }

  private run(fn: () => Promise<void>) {
    this.queue = this.queue.then(() => (this.closed ? undefined : fn())).catch(() => this.watch());
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private drop() {
    if (!this.pc) return;
    this.pc.onicecandidate = this.pc.ontrack = this.pc.onconnectionstatechange = null;
    this.pc.close();
    this.pc = null;
  }

  /** Hẹn thử lại, giãn dần để không dồn tín hiệu khi người kia đang mất mạng lâu. */
  private watch(ms = Math.min(MAX_WAIT_MS, (this.o.connectTimeoutMs ?? 10_000) * 1.5 ** this.attempt)) {
    if (this.closed) return;
    this.clearTimer();
    this.timer = setTimeout(() => this.retry(), ms);
  }

  private retry() {
    if (this.closed || this.pc?.connectionState === "connected") return;
    this.attempt++;
    if (this.wasConnected) this.o.onState("reconnecting");
    if (this.o.caller) this.run(() => this.call(true));
    else {
      this.redial();
    }
  }

  /** Bên nhận không tự mời được: nhắc bên kia mời lại (mới vào phòng, tải lại trang, hoặc rớt mạng). */
  private redial() {
    void this.o.send({ kind: "ice", payload: { redial: true } }).catch(() => undefined);
    this.watch();
  }

  private async open(cid: string, fresh: boolean): Promise<RTCPeerConnection> {
    this.drop();
    this.cid = cid;
    const iceServers = await this.o.iceServers(fresh);
    const pc = new RTCPeerConnection({ iceServers });
    this.pc = pc;
    pc.onicecandidate = (e) => {
      if (e.candidate) void this.o.send({ kind: "ice", payload: { cid, candidate: e.candidate.toJSON() } }).catch(() => undefined);
    };
    pc.ontrack = (e) => this.o.onTrack(e.track);
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === "connected") {
        this.clearTimer();
        this.attempt = 0;
        this.wasConnected = true;
        this.o.onState("connected");
      } else if (pc.connectionState === "failed") {
        this.retry();
      } else if (pc.connectionState === "disconnected") {
        this.o.onState("reconnecting");
        this.watch(this.o.graceMs ?? 5000);
      }
    };
    return pc;
  }

  private async call(fresh: boolean) {
    this.calledAt = Date.now();
    const pc = await this.open(crypto.randomUUID(), fresh);
    if (this.closed) return this.drop();
    const tr = pc.addTransceiver("audio", { direction: "sendrecv" });
    await tr.sender.replaceTrack(this.track);
    await pc.setLocalDescription(await pc.createOffer());
    this.watch();
    await this.o.send({ kind: "offer", payload: { cid: this.cid, sdp: pc.localDescription?.toJSON() } });
  }

  private async receive({ kind, payload }: LinkSignal) {
    const cid = typeof payload.cid === "string" ? payload.cid : "";
    if (kind === "ice" && payload.redial) {
      // Vừa mời xong thì để lời mời đó chạy, tránh dựng lại liên tục
      if (this.o.caller && Date.now() - this.calledAt > REDIAL_QUIET_MS) await this.call(true);
      return;
    }
    if (kind === "offer" && !this.o.caller && payload.sdp) {
      const pc = await this.open(cid, this.attempt > 0);
      if (this.closed) return this.drop();
      this.watch();
      await pc.setRemoteDescription(payload.sdp as RTCSessionDescriptionInit);
      const tr = pc.getTransceivers()[0];
      tr.direction = "sendrecv";
      await tr.sender.replaceTrack(this.track);
      await pc.setLocalDescription(await pc.createAnswer());
      await this.flushEarly(pc, cid);
      await this.o.send({ kind: "answer", payload: { cid, sdp: pc.localDescription?.toJSON() } });
      return;
    }
    if (kind === "answer" && this.pc && cid === this.cid && this.pc.signalingState === "have-local-offer") {
      await this.pc.setRemoteDescription(payload.sdp as RTCSessionDescriptionInit);
      await this.flushEarly(this.pc, cid);
      return;
    }
    if (kind === "ice" && payload.candidate) {
      const cand = payload.candidate as RTCIceCandidateInit;
      if (this.pc && cid === this.cid && this.pc.remoteDescription) {
        await this.pc.addIceCandidate(cand).catch(() => undefined);
      } else {
        const list = this.early.get(cid) ?? [];
        if (list.length < 100) this.early.set(cid, [...list, cand]);
        while (this.early.size > 4) this.early.delete(this.early.keys().next().value!);
      }
    }
  }

  private async flushEarly(pc: RTCPeerConnection, cid: string) {
    for (const c of this.early.get(cid) ?? []) await pc.addIceCandidate(c).catch(() => undefined);
    this.early.delete(cid);
  }
}
