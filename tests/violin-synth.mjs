/** Tiếng violin giả lập cho kiểm thử: âm cơ bản yếu ở dây Sol, có rung ngón, vang phòng, tiếng ồn và nhạc đệm lọt vào micro. */
export const SR = 22050;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

export function violin(targets, { cents = () => 0, late = () => 0, skip = () => false, vibrato = 0, noise = 0, reverb = 0, backing = 0, legato = 0.97 } = {}) {
  seed = 7;
  const last = targets.at(-1);
  const out = new Float32Array(Math.ceil((last.start + last.dur + 0.6) * SR));
  targets.forEach((t, i) => {
    if (skip(i)) return;
    const f0 = hz(t.midi + cents(t, i) / 100);
    const from = Math.max(0, Math.floor((t.start + late(i)) * SR));
    const len = Math.floor(t.dur * legato * SR);
    let ph = 0;
    for (let k = 0; k < len && from + k < out.length; k++) {
      const s = k / SR;
      const vib = vibrato && t.dur > 0.4 ? (vibrato / 1200) * Math.sin(2 * Math.PI * 5.6 * s) * Math.min(1, s * 4) : 0;
      ph += (2 * Math.PI * f0 * 2 ** vib) / SR;
      const env = Math.min(1, k / 700, (len - k) / 500) * 0.2;
      for (let h = 1; h <= 10 && f0 * h < SR / 2; h++) {
        // Thân đàn hầu như không vang dưới 260 Hz nên họa âm bậc 1 của dây Sol rất yếu
        const body = f0 * h < 260 ? 0.18 : 1;
        out[from + k] += (env * body * Math.sin(ph * h + h)) / h ** 0.9;
      }
    }
  });
  if (backing) {
    for (let b = 0; b * 0.5 < last.start + last.dur; b++) {
      const root = [48, 53, 55, 48][Math.floor(b / 4) % 4];
      for (const m of [root, root + 4 + (b % 2) * 3, root + 12]) {
        const at = Math.floor(b * 0.5 * SR);
        for (let k = 0; k < SR * 0.6 && at + k < out.length; k++) for (let h = 1; h <= 4; h++) out[at + k] += (backing * 0.2 * Math.exp((-4 * k) / SR) * Math.sin((2 * Math.PI * hz(m) * h * k) / SR)) / h ** 1.5;
      }
    }
  }
  if (reverb) for (const [d, g] of [[0.029, 0.5], [0.047, 0.4], [0.083, 0.3], [0.131, 0.2]]) for (let k = out.length - 1; k >= d * SR; k--) out[k] += reverb * g * out[k - Math.floor(d * SR)];
  if (noise) for (let k = 0; k < out.length; k++) out[k] += noise * 0.2 * rnd();
  return out;
}

/** Gam rải qua cả bốn dây, có nốt đen và móc đơn. */
export function targetsFor(n = 48, spb = 0.5) {
  const line = [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 79, 76, 73, 69, 66, 62, 59, 57];
  let t = 0;
  return Array.from({ length: n }, (_, i) => {
    const dur = (i % 6 > 3 ? 0.5 : 1) * spb;
    const o = { note: "A4", midi: line[i % line.length], start: t, dur };
    t += dur;
    return o;
  });
}

export const SCENES = {
  "sạch": {},
  "rung ngón": { vibrato: 35 },
  "vang": { reverb: 0.7, vibrato: 25 },
  "ồn": { noise: 0.35, vibrato: 25 },
  "đệm nhỏ": { backing: 0.35, vibrato: 25 },
  "đệm to": { backing: 0.8, vibrato: 25, reverb: 0.4 },
};
/** Người chơi giả lập: mỗi nốt lệch riêng -40..40 cent, vài nốt vào trễ, hai nốt bị bỏ. */
export const PLAYER = { cents: (_, i) => ((i * 37) % 81) - 40, late: (i) => (i % 7 === 3 ? 0.06 : 0), skip: (i) => i === 13 || i === 30 };
