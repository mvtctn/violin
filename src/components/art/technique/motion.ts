/**
 * Kịch bản chuyển động của 8 kỹ thuật: hàm thuần `poseAt(kỹ thuật, giây)` trả về mọi tham số của một khung hình.
 * Cả ba góc máy, dải cao độ và phụ đề đều đọc chung hàm này nên luôn khớp nhau; tạm dừng hay tua đều cho đúng một hình.
 * Đơn vị: cm, giây, nửa cung. Dây 0..3 = Sol, Rê, La, Mi. Khoảng cách dọc dây đo từ ngựa đàn.
 */
export type TechId = "vibrato" | "tremolo" | "trill" | "spiccato" | "pizzicato" | "harmonic" | "bariolage" | "shifting";

/** Chiều dài dây rung của violin 4/4. */
export const STRING_LEN = 32.8;
/** Chiều dài phần lông vĩ. */
export const HAIR_LEN = 65;

export type FingerPose = {
  /** Khoảng cách từ ngựa đàn tới điểm bấm */
  y: number;
  str: number;
  /** Độ cao đầu ngón so với dây khi chưa bấm; 0 = chạm dây */
  lift: number;
  /** 1 = ấn dây chạm bàn phím, 0 = không ấn */
  press: number;
};
export type StringPose = { amp: number; /** 0 = một bụng sóng, 1 = hai bụng (bồi âm) */ mode: number; /** điểm chặn dây */ stop: number };

export type Pose = {
  /** Vị trí chạm dây trên lông vĩ, tính từ gót */
  bowS: number;
  bowLift: number;
  /** Mặt phẳng dây: 2 = La, 2.5 = chạm cả La và Mi */
  bowPlane: number;
  /** Khoảng cách từ ngựa đàn tới điểm kéo */
  bowY: number;
  /** Độ cong thêm của cán vĩ khi ép xuống dây */
  bowFlex: number;
  /** Gập cổ tay phải, −1..1 */
  wrist: number;
  /** 0 = cầm vĩ kéo, 1 = tay gẩy dây */
  pizz: number;
  pluckStr: number;
  pluckX: number;
  pluckZ: number;
  fingers: FingerPose[];
  /** Khoảng cách từ ngựa đàn tới gốc ngón trỏ */
  handY: number;
  /** Bàn tay trái lăn về phía cuộn đàn, 0..1 */
  rock: number;
  strings: StringPose[];
  /** Cao độ nghe được, tính bằng nửa cung trên La 4 */
  pitch: number;
  /** Độ to 0..1 */
  level: number;

  /* --- Chỉ dùng trong hoạt hình bài học --- */
  /** 1 = đàn trên vai, 0 = đàn dựng trước ngực */
  raise: number;
  /** 1 = cằm tựa lên cằm tì, 0 = đầu ngẩng thẳng */
  chin: number;
  /** 0 = giấu đàn (bài tập cầm vĩ) */
  violin: number;
  /** 1 = tay trái buông xuống bên hông */
  leftOff: number;
  /** 1 = tay trái đỡ giữa cán vĩ */
  leftBow: number;
  /** 1 = tay trái vặn trục dây La */
  leftPeg: number;
  /** Góc xoay của trục dây La (rad) */
  pegTurn: number;
  /** 1 = tay phải cầm vĩ buông bên hông */
  bowRest: number;
  /** 1 = vĩ đưa ra trước ngực để xem cách cầm */
  bowShow: number;
  /** Độ nhấc của năm ngón tay phải khỏi cán vĩ: trỏ, giữa, áp út, út, cái */
  grip: number[];
  /** Bàn tay phải nhún: −1 duỗi … 1 co */
  squeeze: number;
};

export type Script = { len: number; /** mốc bắt đầu của từng phụ đề */ cues: number[] };

export const SCRIPTS: Record<TechId, Script> = {
  vibrato: { len: 11, cues: [0, 1.4, 4.4, 7] },
  tremolo: { len: 9, cues: [0, 1.2, 3.6, 5.4] },
  trill: { len: 9, cues: [0, 1.2, 4, 6] },
  spiccato: { len: 8, cues: [0, 1, 4.2] },
  pizzicato: { len: 5.6, cues: [0, 0.35, 0.72] },
  harmonic: { len: 10, cues: [0, 2.6, 3.6, 7] },
  bariolage: { len: 9, cues: [0, 1, 4.6] },
  shifting: { len: 7, cues: [0, 1.2, 1.55, 2.3] },
};

/** Phụ đề đang chạy. Gẩy dây lặp theo từng tiếng nên tính theo pha của một lần gẩy. */
export function cueAt(tech: TechId, time: number): number {
  const { len, cues } = SCRIPTS[tech];
  let t = mod(time, len);
  if (tech === "pizzicato") t = mod(t, PLUCK) / PLUCK;
  if (tech === "shifting" && t >= 3.5) t -= 3.5;
  let k = 0;
  cues.forEach((c, i) => {
    if (t >= c) k = i;
  });
  return k;
}

/* ---------- Hàm nhịp chuyển động ---------- */
const TAU = Math.PI * 2;
export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Vào chậm – ra chậm */
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return clamp(k * k * k * (k * (k * 6 - 15) + 10));
};
/** Tới đích rồi lố nhẹ và về lại, như lò xo tắt dần */
export const settle = (a: number, b: number, x: number, over = 0.12) => {
  const k = (x - a) / (b - a);
  if (k <= 0) return 0;
  if (k < 1) return smooth(0, 1, k) * (1 + over * smooth(0.6, 1, k));
  return 1 + over * Math.exp(-(k - 1) * 4) * Math.cos((k - 1) * 9);
};
/** Lấy đà ngược chiều trước khi đi */
const windup = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return Math.sin(k * Math.PI) * (1 - k);
};

/** Số chu kỳ đã qua khi tần số đổi dần theo các mốc [giây, Hz] (tích phân đoạn thẳng nên không bị giật pha). */
export function cycles(keys: [number, number][], t: number): number {
  let sum = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, f0] = keys[i];
    const [t1, f1] = keys[i + 1];
    if (t <= t0) break;
    const x = Math.min(t, t1) - t0;
    sum += f0 * x + ((f1 - f0) * x * x) / (2 * (t1 - t0));
  }
  return sum;
}

/** Điểm bấm của nốt cao hơn dây buông `semi` nửa cung. */
export const stopY = (semi: number) => STRING_LEN * 2 ** (-semi / 12);
export const OPEN = [-14, -7, 0, 7];

/** Kéo vĩ dài qua lại giữa hai điểm, chậm lại ở chỗ đổi chiều. */
export function legato(t: number, period: number, from: number, to: number) {
  const p = mod(t / period, 1);
  const tri = p < 0.5 ? p * 2 : 2 - p * 2;
  const e = 0.08;
  const k = tri < e ? (tri * tri) / (2 * e) : tri > 1 - e ? 1 - e - ((1 - tri) * (1 - tri)) / (2 * e) : tri - e / 2;
  return lerp(from, to, clamp(k / (1 - e)));
}

/** Búa đàn: rơi nhanh dần, nằm trên dây, bật lên. Trả về độ cao 0..1. */
function hammer(p: number) {
  const x = mod(p, 1);
  if (x < 0.16) return 1 - (x / 0.16) ** 2;
  if (x < 0.5) return 0;
  if (x < 0.74) return settle(0, 1, (x - 0.5) / 0.24, 0.1);
  return 1;
}

export function base(): Pose {
  return {
    bowS: 30,
    bowLift: 0,
    bowPlane: 2,
    bowY: 3.2,
    bowFlex: 0,
    wrist: 0,
    pizz: 0,
    pluckStr: 1,
    pluckX: 0,
    pluckZ: 1,
    fingers: [2, 4, 5, 7].map((s, i) => ({ y: stopY(s), str: 2, lift: 1.1 + i * 0.12, press: 0 })),
    handY: stopY(2) + 0.6,
    rock: 0,
    strings: [0, 1, 2, 3].map(() => ({ amp: 0, mode: 0, stop: STRING_LEN })),
    pitch: 0,
    level: 0,
    raise: 1,
    chin: 1,
    violin: 1,
    leftOff: 0,
    leftBow: 0,
    leftPeg: 0,
    pegTurn: 0,
    bowRest: 0,
    bowShow: 0,
    grip: [0, 0, 0, 0, 0],
    squeeze: 0,
  };
}

export function hold(p: Pose, finger: number, str: number, semi: number, press = 1) {
  p.fingers[finger] = { y: stopY(semi), str, lift: 0, press };
  if (press > 0.5) p.strings[str].stop = stopY(semi);
}

/** Thời điểm của mỗi lần gẩy */
const PLUCK = 1.4;
const PLUCKS = [
  { str: 1, finger: -1, semi: 0 },
  { str: 2, finger: -1, semi: 0 },
  { str: 3, finger: 0, semi: 2 },
  { str: 2, finger: 2, semi: 5 },
];
const RELEASE = 0.46;

export function poseAt(tech: TechId, time: number): Pose {
  const { len } = SCRIPTS[tech];
  const t = mod(time, len);
  const p = base();

  if (tech === "vibrato") {
    hold(p, 0, 2, 2);
    hold(p, 1, 2, 4);
    const ph = cycles([[1.4, 0.9], [4, 1.4], [5.5, 3], [7.4, 5.6], [10.2, 5.6], [11, 2]], t);
    const env = smooth(1.2, 1.7, t) * (1 - smooth(10.1, 10.8, t));
    // Nhanh hơn thì biên độ hẹp lại
    const wide = lerp(1, 0.62, smooth(4, 7.4, t));
    p.rock = env * wide * (0.5 - 0.5 * Math.cos(ph * TAU));
    p.bowS = legato(t, len, 12, 52);
    p.strings[2].amp = 0.9;
    p.pitch = 4 - 0.55 * p.rock;
    p.level = 0.85;
  } else if (tech === "tremolo") {
    const ph = cycles([[1.2, 1.5], [3.2, 2.4], [5, 7.5], [8.2, 7.5]], t);
    const on = smooth(0.7, 1.2, t) * (1 - smooth(8.2, 8.7, t));
    const wide = lerp(1.6, 1.05, smooth(3, 5, t));
    const env = smooth(1.2, 1.5, t) * (1 - smooth(8, 8.3, t));
    const swing = Math.sin(ph * TAU);
    p.bowPlane = 3;
    p.bowS = 51 + wide * env * swing;
    p.wrist = env * swing * (wide / 1.3);
    p.bowLift = (1 - on) * 2.4;
    p.bowFlex = on * 0.5;
    const second = smooth(5.6, 5.75, t) * (1 - smooth(8.6, 8.8, t));
    p.fingers.forEach((f) => (f.str = 3));
    p.fingers[0].lift = lerp(1.1, 0, second);
    p.fingers[0].press = second;
    p.strings[3].stop = second > 0.5 ? stopY(2) : STRING_LEN;
    // Tiếng ngắt ở mỗi lần đổi chiều vĩ
    const speed = Math.abs(Math.cos(ph * TAU)) ** 0.5;
    p.level = on * env * speed;
    p.strings[3].amp = on * env * (0.35 + 0.6 * speed);
    p.pitch = OPEN[3] + (second > 0.5 ? 2 : 0);
  } else if (tech === "trill") {
    hold(p, 0, 2, 2);
    const ph = cycles([[1.2, 0.9], [3.8, 1.3], [5.4, 4], [6.4, 6.4], [8.4, 6.4]], t);
    const act = t >= 1.2 && t < 8.35;
    const h = act ? hammer(ph) : 1;
    // Càng nhanh ngón càng nhấc thấp
    const high = lerp(1.5, 0.75, smooth(3.8, 6.4, t) * (1 - smooth(8.4, 8.95, t))) * (1 + 0.35 * windup(0.6, 1.2, t));
    p.fingers[1] = { y: stopY(4), str: 2, lift: h * high, press: h < 0.05 ? 1 : 0 };
    const down = h < 0.05;
    p.strings[2].stop = down ? stopY(4) : stopY(2);
    p.bowS = legato(t, len, 12, 52);
    p.strings[2].amp = 0.85;
    p.pitch = down ? 4 : 2;
    p.level = 0.85;
  } else if (tech === "spiccato") {
    // Mỗi nửa chu kỳ là một nốt nảy; vĩ vẽ hình chữ U
    const ph = cycles([[1, 0.65], [3.6, 0.8], [4.8, 1.8], [7.4, 1.8]], t);
    const env = smooth(0.7, 1.05, t) * (1 - smooth(7.3, 7.7, t));
    const a = ph * TAU;
    const high = lerp(2.6, 1.35, smooth(3.6, 4.8, t));
    const c = Math.cos(a);
    const air = Math.max(0, c * c - 0.16) / 0.84;
    p.bowPlane = 1;
    p.bowS = 21.7 + lerp(0, 3.2, env) * c;
    p.bowLift = lerp(2.2, high * air ** 0.85, env);
    p.bowFlex = env * clamp(1 - air * 6);
    p.wrist = -env * c * 0.55;
    p.fingers.forEach((f) => (f.str = 1));
    hold(p, 2, 1, 5);
    // Thời gian từ lần chạm gần nhất → tiếng ngân tắt dần
    const since = mod(ph - 0.25, 0.5) / 0.5;
    const ring = t > 1.1 ? Math.exp(-since * 2.4) * (1 - smooth(7.4, 7.9, t)) : 0;
    p.level = ring;
    p.strings[1].amp = ring;
    p.pitch = OPEN[1] + 5;
  } else if (tech === "pizzicato") {
    const k = Math.floor(t / PLUCK) % PLUCKS.length;
    const now = PLUCKS[k];
    const next = PLUCKS[(k + 1) % PLUCKS.length];
    const x = mod(t, PLUCK) / PLUCK;
    p.pizz = 1;
    // Ngón 1 chờ sẵn trên dây Mi nên không phải nhảy dây giữa chừng
    p.fingers[0].str = 3;
    p.bowLift = 9;
    p.pluckStr = lerp(now.str, next.str, smooth(0.62, 0.92, x));
    if (x < 0.18) {
      p.pluckX = -0.25;
      p.pluckZ = 0.55 * (1 - smooth(0, 0.18, x));
    } else if (x < RELEASE) {
      // Kéo dây sang ngang, chậm dần vì dây căng
      const pull = Math.sin((clamp((x - 0.18) / (RELEASE - 0.18)) * Math.PI) / 2);
      p.pluckX = lerp(-0.25, 0.55, pull);
      p.pluckZ = 0;
      p.strings[now.str].amp = 0;
    } else {
      const k2 = (x - RELEASE) / (1 - RELEASE);
      p.pluckX = lerp(0.55, 2.2, settle(0, 0.28, k2, 0.15)) * (1 - smooth(0.45, 1, k2)) - 0.25 * smooth(0.45, 1, k2);
      p.pluckZ = lerp(0, 1.7, Math.sin(clamp(k2 / 0.5) * (Math.PI / 2))) * (1 - smooth(0.5, 1, k2)) + 0.55 * smooth(0.5, 1, k2);
    }
    PLUCKS.forEach((q, i) => {
      const since = mod(t - (i + RELEASE) * PLUCK, len);
      const a = Math.exp(-since * 1.5);
      const s = p.strings[q.str];
      // Lần gẩy sau trên cùng dây thay lần trước; dây đang bị giữ thì im
      if (a > s.amp && !(q.str === now.str && x > 0.16 && x < RELEASE)) s.amp = a;
    });
    // Ngón trái đặt sẵn trước khi gẩy và giữ cho tới lúc sang nốt sau
    const prev = PLUCKS[(k + 3) % 4];
    [0, 1, 2, 3].forEach((i) => {
      const on = Math.max(
        now.finger === i ? 1 - smooth(0.9, 1, x) : 0,
        next.finger === i ? smooth(0.72, 0.9, x) : 0,
      );
      const src = now.finger === i ? now : next.finger === i ? next : null;
      if (src) p.fingers[i] = { y: stopY(src.semi), str: src.str, lift: 1.1 * (1 - on), press: on };
    });
    const last = x >= RELEASE ? now : prev;
    const since = x >= RELEASE ? (x - RELEASE) * PLUCK : (x + 1 - RELEASE) * PLUCK;
    if (now.finger >= 0) p.strings[now.str].stop = stopY(now.semi);
    p.pitch = OPEN[last.str] + last.semi;
    p.level = x >= 0.18 && x < RELEASE ? 0 : Math.exp(-since * 2);
  } else if (tech === "harmonic") {
    const touch = settle(2.6, 3.4, t, 0.04) * (1 - smooth(8.7, 9.3, t));
    const mode = smooth(3.25, 3.7, t) * (1 - smooth(8.9, 9.4, t));
    // Bàn tay ở thế cao để ngón út tới giữa dây
    p.handY = stopY(8) + 0.4;
    [8, 9, 11].forEach((s, i) => (p.fingers[i] = { y: stopY(s), str: 2, lift: 1.3, press: 0 }));
    p.fingers[3] = { y: STRING_LEN / 2, str: 2, lift: 1.9 * (1 - Math.min(1, touch)), press: 0 };
    p.bowY = lerp(3.2, 2.1, mode);
    p.bowS = legato(t, 5, 8, 56);
    p.strings[2] = { amp: lerp(1, 0.8, mode), mode, stop: STRING_LEN };
    p.pitch = mode > 0.5 ? 12 : 0;
    p.level = 0.8 * (1 - 0.6 * Math.sin(clamp((t - 3.2) / 0.5) * Math.PI));
  } else if (tech === "bariolage") {
    const ph = cycles([[1, 0.8], [3.8, 1], [5, 1.7], [9, 1.7]], t);
    const env = smooth(0.6, 1, t) * (1 - smooth(8.5, 8.95, t));
    const w = Math.cos(ph * TAU);
    // Dừng một chút trên mỗi dây rồi mới lăn sang dây kia
    const sq = Math.tanh(w * 2) / Math.tanh(2);
    p.bowPlane = lerp(3, 2.5 + 0.5 * sq, env);
    p.wrist = 0.75 * env * Math.sin(ph * TAU - 0.6);
    p.bowS = legato(t, len / 2, 20, 44);
    p.bowY = 3.2 + 0.25 * env * Math.sin(ph * TAU);
    p.fingers.forEach((f) => (f.str = 3));
    hold(p, 0, 3, 2);
    const e = clamp((p.bowPlane - 2.35) / 0.3);
    p.strings[3].amp = lerp(0.18, 0.9, e);
    p.strings[2].amp = lerp(0.9, 0.18, e);
    p.pitch = e > 0.5 ? OPEN[3] + 2 : OPEN[2];
    p.level = 0.55 + 0.3 * Math.abs(e - 0.5) * 2;
  } else {
    // Chuyển thế 1 → 3 rồi về lại; mỗi chiều 3,5 giây
    const half = len / 2;
    const up = t < half;
    const x = up ? t : t - half;
    const free = smooth(1.2, 1.5, x) * (1 - smooth(2.2, 2.45, x));
    const go = settle(1.55, 2.25, x, 0.035) - 0.06 * windup(1.2, 1.6, x);
    const semi = up ? lerp(2, 5, go) : lerp(5, 2, go);
    const y1 = stopY(semi);
    const scale = y1 / stopY(2);
    p.handY = y1 + 0.6;
    p.fingers.forEach((f, i) => {
      f.y = i === 0 ? y1 : y1 - (stopY(2) - stopY([2, 4, 5, 7][i])) * scale;
      f.lift += 0.35 * free;
    });
    p.fingers[0].lift = 0;
    p.fingers[0].press = 1 - free;
    // Bàn tay ngả theo quán tính khi lướt
    p.rock = (up ? 0.35 : -0.35) * free;
    p.bowS = legato(t, len, 12, 52);
    p.strings[2].stop = y1;
    p.strings[2].amp = lerp(0.9, 0.35, free);
    p.pitch = semi;
    p.level = lerp(0.85, 0.35, free);
  }
  return p;
}

/** Trộn hai tư thế để đổi kỹ thuật không bị nhảy hình. */
export function mixPose(a: Pose, b: Pose, k: number): Pose {
  const mix = <T,>(x: T, y: T): T => {
    if (typeof x === "number") return lerp(x, y as number, k) as T;
    if (Array.isArray(x)) return x.map((v, i) => mix(v, (y as unknown[])[i])) as T;
    const out: Record<string, unknown> = {};
    for (const key in x) out[key] = mix((x as Record<string, unknown>)[key], (y as Record<string, unknown>)[key]);
    return out as T;
  };
  return mix(a, b);
}
