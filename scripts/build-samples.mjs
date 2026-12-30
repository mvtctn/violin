#!/usr/bin/env node
/**
 * Dựng mẫu đàn thu thật cho phần hòa tấu, ghi vào public/samples/real/ và hai bảng liệt kê dùng trong mã.
 *   violin, viola, cello: VSCO 2 Community Edition (CC0)     piano: Salamander Grand Piano V3, Alexander Holm (CC-BY 3.0)
 * Mỗi nốt có bản nhẹ (p) và mạnh (f); với kỹ thuật gảy và nảy vĩ thì p, f là hai lượt thu. Bản gốc (khoảng 300 MB) tải về .cache/raw-samples, không đưa lên git.
 *
 * Cần ffmpeg: đặt biến FFMPEG trỏ tới tệp chạy. Dùng: node scripts/build-samples.mjs [thư mục bản gốc]
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const RAW = resolve(process.argv[2] ?? join(ROOT, ".cache", "raw-samples"));
const OUT = join(ROOT, "public", "samples", "real");
const FF = process.env.FFMPEG || "ffmpeg";
const SR = 48000;

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (n) => {
  const [, l, s, o] = /([A-G])(#?)(\d)/.exec(n);
  return 12 * (Number(o) + 1) + PC[l] + (s ? 1 : 0);
};
/** `clean`: lọc tiếng vĩ cọ dây. `skip`: bản thu rung gằn, bỏ đi để nốt đó lấy từ nốt bên cạnh. */
/** VSCO ghi tên nốt viola và cello thấp hơn thật một quãng tám. */
const SETS = [
  { inst: "violin", repo: "sgossner/VSCO-2-CE", dir: "Strings/Solo Violin/Arco Vib/", re: /_([A-G]#?\d)_([pf])\.wav$/, up: 0, soft: "p", clean: true, skip: ["A3"] },
  { inst: "viola", repo: "sgossner/VSCO-2-CE", dir: "Strings/Viola Section/susvib/", re: /_([A-G]#?\d)_v([12])_1\.wav$/, up: 12, soft: "1" },
  { inst: "cello", repo: "sgossner/VSCO-2-CE", dir: "Strings/Cello Section/susvib/", re: /_([A-G]#?\d)_v([13])_1\.wav$/, up: 12, soft: "1" },
  // Kỹ thuật tay phải. pizz: gảy, spic: nảy vĩ (mỗi thứ hai lượt thu, chơi xen kẽ cho nốt lặp lại khỏi giống hệt nhau), trem: rung vĩ
  ...[
    ["violin", "Solo Violin/Pizz/", /_([A-G]#?\d)_f_RR([12])\.wav$/, 0, "Solo Violin/spic/", /_([A-G]#?\d)_v2_rr([12])\.wav$/, 12, "Solo Violin/Trem/", /_([A-G]#?\d)_v1_rr(1)\.wav$/, 12],
    ["viola", "Viola Section/pizz/", /_([A-G]#?\d)_v2_rr([12])\.wav$/, 12, "Viola Section/spic/", /_([A-G]#?\d)_v2_rr([12])\.wav$/, 12, "Viola Section/trem/", /_([A-G]#?\d)_v1_rr(1)\.wav$/, 12],
    ["cello", "Cello Section/pizzT/", /_([A-G]#?\d)_v2_RR([12])\.wav$/, 12, "Cello Section/spic/", /_([A-G]#?\d)_v2_RR([12])\.wav$/, 12, "Cello Section/trem/", /_([A-G]#?\d)_v1_(1)\.wav$/, 12],
  ].flatMap(([inst, pd, pr, pu, sd, sr, su, td, tr, tu]) => [
    { inst: `${inst}-pizz`, art: "pizz", repo: "sgossner/VSCO-2-CE", dir: `Strings/${pd}`, re: pr, up: pu, soft: "1" },
    { inst: `${inst}-spic`, art: "spic", repo: "sgossner/VSCO-2-CE", dir: `Strings/${sd}`, re: sr, up: su, soft: "1" },
    { inst: `${inst}-trem`, art: "trem", repo: "sgossner/VSCO-2-CE", dir: `Strings/${td}`, re: tr, up: tu, soft: "1", every: 2 },
  ]),
  { inst: "piano", repo: "sfzinstruments/SalamanderGrandPiano", dir: "Samples/", re: /\/((?:A|C|D#|F#)[1-7])v(5|10)\.flac$/, up: 0, soft: "5" },
];

const run = (args) => new Promise((ok, no) => execFile(FF, ["-v", "error", "-y", ...args], { encoding: "buffer", maxBuffer: 1 << 28 }, (e, out) => (e ? no(e) : ok(out))));
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

async function sources() {
  const trees = {};
  const jobs = [];
  for (const s of SETS) {
    trees[s.repo] ??= (await (await fetch(`https://api.github.com/repos/${s.repo}/git/trees/HEAD?recursive=1`)).json()).tree;
    for (const f of trees[s.repo]) {
      const m = f.path.startsWith(s.dir) && s.re.exec(f.path);
      if (m && !s.skip?.includes(m[1])) jobs.push({ inst: s.inst, art: s.art, midi: midiOf(m[1]) + s.up, layer: m[2] === s.soft ? "p" : "f", clean: s.clean, file: join(RAW, s.inst, basename(f.path)), url: `https://raw.githubusercontent.com/${s.repo}/HEAD/${f.path.split("/").map(encodeURIComponent).join("/")}`, size: f.size });
    }
  }
  // Tiếng rung vĩ dài nên nặng: chỉ giữ cách một nốt lấy một, bộ phát tự đổi cao độ cho nốt ở giữa
  for (const s of SETS.filter((q) => q.every)) {
    const mids = [...new Set(jobs.filter((j) => j.inst === s.inst).map((j) => j.midi))].sort((a, b) => a - b).filter((_, i) => i % s.every === 0);
    for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].inst === s.inst && !mids.includes(jobs[i].midi)) jobs.splice(i, 1);
  }
  await pool(jobs, 8, async (j) => {
    if (existsSync(j.file) && statSync(j.file).size === j.size) return;
    mkdirSync(join(RAW, j.inst), { recursive: true });
    const r = await fetch(j.url);
    if (!r.ok) throw new Error(`${r.status} ${j.url}`);
    writeFileSync(j.file, Buffer.from(await r.arrayBuffer()));
  });
  return jobs;
}

/** Độ to theo thời gian: mỗi 10 ms một số, lấy trung bình trong `win` giây quanh đó. */
function envelope([l, r], win) {
  const hop = SR / 100;
  const n = Math.floor(l.length / hop);
  const e = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) s += l[j] * l[j] + r[j] * r[j];
    e[i + 1] = e[i] + s / (2 * hop);
  }
  const h = Math.max(1, Math.round((win * 100) / 2));
  return Float64Array.from({ length: n }, (_, i) => {
    const a = Math.max(0, i - h);
    const b = Math.min(n, i + h);
    return Math.sqrt((e[b] - e[a]) / (b - a));
  });
}

const LEVEL = 0.065; // độ to tai nghe được (xem `heard`) của mọi nốt kéo vĩ
const KEEP = 5; // giây giữ lại của nốt kéo vĩ
const FADE = 0.2; // đoạn chuyển vào vòng lặp
const PURE = 0.06; // hai bên chỗ nối giống hệt nhau chừng này, để bộ giải mã lệch vài chục ms vẫn không nghe tiếng tách

/** Bộ lọc bậc hai: "low" cắt cao, "high" cắt trầm, "shelf" nâng hoặc hạ cả vùng cao, "peak" nâng hoặc hạ quanh một tần số. */
function filter(x, type, f, dB = 0) {
  const w = (2 * Math.PI * f) / SR, cs = Math.cos(w), al = Math.sin(w) / Math.SQRT2;
  let b, a;
  if (type === "peak") {
    const A = 10 ** (dB / 40);
    b = [1 + al * A, -2 * cs, 1 - al * A];
    a = [1 + al / A, -2 * cs, 1 - al / A];
  } else if (type === "shelf") {
    const A = 10 ** (dB / 40), q = 2 * Math.sqrt(A) * al;
    b = [A * (A + 1 + (A - 1) * cs + q), -2 * A * (A - 1 + (A + 1) * cs), A * (A + 1 + (A - 1) * cs - q)];
    a = [A + 1 - (A - 1) * cs + q, 2 * (A - 1 - (A + 1) * cs), A + 1 - (A - 1) * cs - q];
  } else {
    const k = type === "low" ? 1 - cs : 1 + cs;
    b = [k / 2, type === "low" ? k : -k, k / 2];
    a = [1 + al, -2 * cs, 1 - al];
  }
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = (b[0] * x[i] + b[1] * (x[i - 1] ?? 0) + b[2] * (x[i - 2] ?? 0) - a[1] * (y[i - 1] ?? 0) - a[2] * (y[i - 2] ?? 0)) / a[0];
  return y;
}

/** Tiếng như tai nghe được: qua các bộ lọc lúc phát (bank.ts, engine.ts) rồi nâng vùng 2 kHz mà tai nhạy hơn (chuẩn K). */
function heard([l, r], midi) {
  let x = l.map((v, i) => (v + r[i]) / 2);
  x = filter(x, "low", Math.max(2400, 6700 * 2 ** ((-0.35 * Math.max(0, midi - 67)) / 12)));
  x = filter(filter(x, "shelf", 2000, -4), "shelf", 1500, 4);
  x = filter(x, "high", 60);
  return [x, x];
}

const BANDS = [350, 700, 1400, 2800, 5600];
/** Độ to (dB) của từng dải tần so với cả nốt; dải nằm dưới âm gốc thì bỏ qua. */
function colour([l, r], midi) {
  const x = l.map((v, i) => (v + r[i]) / 2);
  const db = (y) => { let q = 0; for (let i = SR * 0.1; i < SR * 4; i++) q += y[i] ** 2; return 10 * Math.log10(q + 1e-12); };
  const all = db(x);
  return BANDS.map((f) => (f * 1.35 < 440 * 2 ** ((midi - 69) / 12) ? null : db(filter(filter(filter(filter(x, "high", f / 1.41), "high", f / 1.41), "low", f * 1.41), "low", f * 1.41)) - all));
}

/**
 * Mỗi nốt lấy từ một bản thu khác nhau nên màu tiếng lệch nhau, đi từ nốt thấp lên nốt cao nghe như đổi đàn.
 * Kéo từng dải tần của mọi bản thu cùng nhạc cụ về một đường thẳng thoai thoải theo cao độ.
 */
function matchColour(group) {
  for (const j of group) j.lift = BANDS.map(() => 0);
  for (let pass = 0; pass < 3; pass++) {
    const seen = group.map((j) => colour(j.ch, j.midi));
    BANDS.forEach((f, b) => {
      const pts = group.map((j, i) => [j.midi, seen[i][b], i]).filter((p) => p[1] !== null);
      if (pts.length < 4) return;
      // Đường chung tính từ bản kéo nhẹ, là bản được dùng nhiều nhất
      const soft = pts.filter((p) => group[p[2]].layer === "p");
      const mx = soft.reduce((a, p) => a + p[0], 0) / soft.length;
      const my = soft.map((p) => p[1]).sort((a, c) => a - c)[soft.length >> 1];
      const slope = soft.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / soft.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
      if (pass === 0) group.line = { ...group.line, [b]: [mx, my, slope * 0.4] };
      const [x0, y0, k] = group.line[b];
      for (const [m, v, i] of pts) {
        const j = group[i];
        // Nốt thấp nhiều họa âm sát nhau, vùng cao mạnh thì nghe rè: càng thấp càng cho tối hơn
        const dark = j.clean && f > 2000 ? 1.5 + (f > 4000 ? 0.7 : 0.6) * Math.max(0, Math.min(10, 72 - m)) : 0;
        const want = y0 + k * (m - x0) + (j.layer === "f" ? (b > 2 ? 2 : 0) : 0) - dark;
        let fix = Math.max(-9, Math.min(9, (want - v) * 0.7));
        // Nâng vùng cao của bản thu là nâng cả tiếng vĩ cọ dây, nên chỉ được nâng rất ít
        if (j.clean && f > 1000) fix = Math.min(fix, (m > 69 ? 5 : f > 2000 ? 2.5 : 2) - j.lift[b]);
        j.lift[b] += fix;
        group[i].ch = group[i].ch.map((x) => filter(x, "peak", f, fix));
      }
    });
  }
  const left = group.map((j) => colour(j.ch, j.midi));
  return BANDS.map((f, b) => `${f}Hz ${Math.max(...left.map((c, i) => (c[b] === null ? 0 : Math.abs(c[b] - group.line[b][1] - group.line[b][2] * (group[i].midi - group.line[b][0]))))).toFixed(1)}`).join(", ");
}

/**
 * Bỏ tiếng vĩ cọ dây: tiếng đàn lặp lại đều theo từng chu kỳ rung của dây, tiếng cọ thì không.
 * Bám theo chu kỳ (kể cả lúc rung ngón) rồi lấy trung bình vài chu kỳ liền nhau.
 */
function deRasp(ch, midi) {
  const P0 = SR / (440 * 2 ** ((midi - 69) / 12));
  const x = ch[0].map((v, i) => (v + ch[1][i]) / 2);
  const y = filter(filter(x, "low", 2200), "high", 120);
  const hop = 240, W = Math.round(P0 * 3), n = Math.floor(x.length / hop);
  const lags = [];
  for (let L = Math.floor(P0 * 0.95); L <= Math.ceil(P0 * 1.05); L++) lags.push(L);
  const raw = Array.from({ length: n }, (_, h) => {
    const o = h * hop - (W >> 1);
    if (o < 0 || o + W + P0 * 1.1 > x.length) return P0;
    const cc = lags.map((L) => {
      let ab = 0, bb = 0;
      for (let i = 0; i < W; i++) { ab += y[o + i] * y[o + i + L]; bb += y[o + i + L] ** 2; }
      return ab / Math.sqrt(bb + 1e-12);
    });
    let k = 0;
    cc.forEach((v, i) => { if (v > cc[k]) k = i; });
    if (k === 0 || k === cc.length - 1) return P0;
    return lags[k] + (cc[k - 1] - cc[k + 1]) / (2 * (cc[k - 1] - 2 * cc[k] + cc[k + 1]) || 1);
  });
  // Chu kỳ đổi từ từ: lấy số giữa rồi làm mượt
  const med = raw.map((_, i) => { const a = raw.slice(Math.max(0, i - 3), i + 4).sort((p, q) => p - q); return a[a.length >> 1]; });
  const per = med.map((_, i) => { const a = med.slice(Math.max(0, i - 2), i + 3); return a.reduce((p, q) => p + q, 0) / a.length; });
  const at = (t) => { const k = Math.max(0, Math.min(n - 1.001, t / hop)), a = Math.floor(k); return per[a] + (per[a + 1] - per[a]) * (k - a); };
  const cubic = (z, t) => {
    const i = Math.floor(t), f = t - i;
    if (i < 1 || i + 2 >= z.length) return 0;
    const [a, b, c, d] = [z[i - 1], z[i], z[i + 1], z[i + 2]];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };
  const out = ch.map((z) => new Float32Array(z.length));
  for (let i = 0; i < x.length; i++) {
    // Chu kỳ đo từ i tới i + P nên ứng với thời điểm giữa hai đầu
    const f1 = i + at(i), b1 = i - at(i - P0), f2 = f1 + at(f1), b2 = b1 - at(b1 - P0);
    const pts = [[i, 3], [f1, 2], [b1, 2], [f2, 1], [b2, 1]].filter(([t]) => t >= 1 && t < x.length - 3);
    const w = pts.reduce((a, q) => a + q[1], 0) || 1;
    ch.forEach((z, k) => { out[k][i] = pts.reduce((a, [t, g]) => a + g * (t === i ? z[i] : cubic(z, t)), 0) / w; });
  }
  return out;
}

/**
 * Người chơi rung ngón sẵn trong bản thu, mỗi nốt một kiểu. Kéo cao độ về một đường thẳng để bộ phát tự rung theo ý mình:
 * đo chu kỳ từng 5 ms rồi đọc bản thu nhanh hoặc chậm đi đúng chừng đó. Trả về độ rung còn lại đo được (cent).
 */
function flatten(ch, midi) {
  const P0 = SR / (440 * 2 ** ((midi - 69) / 12));
  const x = ch[0].map((v, i) => (v + ch[1][i]) / 2);
  const f0 = SR / P0;
  const y = filter(filter(x, "low", Math.min(9000, Math.max(2200, f0 * 3))), "high", Math.min(120, f0 * 0.6));
  const M = Math.max(1, Math.round((0.007 * SR) / P0)), W = Math.round(Math.max(P0 * 3, 0.01 * SR)), hop = 240;
  const n = Math.floor(x.length / hop), lo = Math.floor(P0 * M * 0.965), hi = Math.ceil(P0 * M * 1.035);
  const raw = Array.from({ length: n }, (_, h) => {
    const o = Math.round(h * hop - (W + P0 * M) / 2);
    if (o < 0 || o + W + hi + 1 > x.length) return null;
    const cc = [];
    for (let L = lo; L <= hi; L++) {
      let ab = 0, aa = 0, bb = 0;
      for (let i = 0; i < W; i++) { const a = y[o + i], b = y[o + i + L]; ab += a * b; aa += a * a; bb += b * b; }
      cc.push(ab / Math.sqrt(aa * bb + 1e-12));
    }
    let k = 0;
    cc.forEach((v, i) => { if (v > cc[k]) k = i; });
    if (cc[k] < 0.6 || k === 0 || k === cc.length - 1) return null;
    return (lo + k + (cc[k - 1] - cc[k + 1]) / (2 * (cc[k - 1] - 2 * cc[k] + cc[k + 1]) || 1)) / M;
  });
  const good = raw.filter((v) => v !== null).sort((a, b) => a - b);
  const mean = good[good.length >> 1] ?? P0;
  for (let i = 0; i < n; i++) raw[i] ??= raw[i - 1] ?? mean;
  const med = raw.map((_, i) => { const a = raw.slice(Math.max(0, i - 2), i + 3).sort((p, q) => p - q); return a[a.length >> 1]; });
  const per = med.map((_, i) => { const a = med.slice(Math.max(0, i - 1), i + 2); return a.reduce((p, q) => p + q, 0) / a.length; });
  const out = ch.map((z) => new Float32Array(z.length));
  let u = 0;
  for (let i = 0; i < x.length && u < x.length - 3; i++) {
    const k = Math.min(n - 1.001, u / hop), a = Math.floor(k);
    const j = Math.floor(u), f = u - j;
    ch.forEach((z, c) => {
      const [q, b, d, e] = [z[j - 1] ?? 0, z[j], z[j + 1], z[j + 2]];
      out[c][i] = b + 0.5 * f * (d - q + f * (2 * q - 5 * b + 4 * d - e + f * (3 * (b - d) + e - q)));
    });
    u += (per[a] + (per[a + 1] - per[a]) * (k - a)) / mean;
  }
  return out;
}

/** Tạp âm nằm giữa các họa âm ở 1-4 kHz so với chính các họa âm (dB): càng cao thì tiếng càng rè. */
function rasp([l, r], midi) {
  const x = l.map((v, i) => (v + r[i]) / 2);
  const y = filter(filter(x, "high", 1000), "low", 4000);
  const P = SR / (440 * 2 ** ((midi - 69) / 12));
  // Trừ chính nó lùi một chu kỳ: họa âm mất đi, tạp âm còn lại
  let left = 0, all = 0;
  for (let o = SR * 0.6; o < SR * 3.4; o += 2400) {
    let best = Infinity, e = 0;
    for (let i = 0; i < 2400; i++) e += y[o + i] ** 2;
    for (let L = P * 0.97; L <= P * 1.03; L += 0.25) {
      const a = Math.floor(L), k = L - a;
      let d = 0;
      for (let i = 0; i < 2400; i++) d += (y[o + i] - y[o + i + a] * (1 - k) - y[o + i + a + 1] * k) ** 2;
      best = Math.min(best, d);
    }
    left += best / 2;
    all += e;
  }
  return 10 * Math.log10(left / all);
}

/** Chỗ nối cho nốt ngân dài: hai thời điểm mà sóng âm giống nhau nhất, tính cả nhịp rung. */
function findLoop(x, art) {
  // Rung vĩ ngắn hơn cho nhẹ tệp
  const [s0, s1, e0, e1] = art === "trem" ? [0.5, 0.9, 2.2, 2.8] : [1.2, 1.9, 3.9, KEEP - 0.25];
  const step = 6; // tìm thô ở 8 kHz
  const n = Math.floor(x.length / step);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < step; k++) y[i] += x[i * step + k] / step;
  const W = Math.round((0.16 * SR) / step);
  const score = (d, a, b, w) => {
    let ab = 0, aa = 0, bb = 0;
    for (let i = -w; i < w; i++) { ab += d[a + i] * d[b + i]; aa += d[a + i] ** 2; bb += d[b + i] ** 2; }
    return ab / Math.sqrt(aa * bb + 1e-12);
  };
  let best = { v: -1, s: 0, e: 0 };
  for (let s = s0; s <= s1; s += 0.1)
    for (let e = Math.round((e0 * SR) / step); e < (e1 * SR) / step; e++) {
      const v = score(y, Math.round((s * SR) / step), e, W);
      if (v > best.v) best = { v, s: Math.round((s * SR) / step) * step, e: e * step };
    }
  let fine = best;
  for (let e = best.e - 8; e <= best.e + 8; e++) {
    const v = score(x, best.s, e, W * step);
    if (e === best.e - 8 || v > fine.v) fine = { v, s: best.s, e };
  }
  return fine;
}

/** Độ lệch cao độ của bản thu so với La 440 (phần trăm nửa cung), lấy số giữa để bỏ qua nhịp rung. */
function centsOff(x, midi) {
  const P = SR / (440 * 2 ** ((midi - 69) / 12));
  const M = Math.max(2, Math.ceil(300 / P));
  const all = [];
  for (let at = 0.5; at < 4; at += 0.05) {
    const o = Math.round(at * SR);
    const lo = Math.floor(P * M * 0.97);
    const cc = [];
    for (let L = lo; L <= P * M * 1.03 + 1; L++) {
      let u = 0, v = 0, w = 0;
      for (let i = 0; i < 2400; i++) { const a = x[o + i], b = x[o + i + L]; u += a * b; v += a * a; w += b * b; }
      cc.push(u / Math.sqrt(v * w + 1e-12));
    }
    let k = 0;
    cc.forEach((v, i) => { if (v > cc[k]) k = i; });
    if (cc[k] < 0.8 || k === 0 || k === cc.length - 1) continue;
    const d = (cc[k - 1] - cc[k + 1]) / (2 * (cc[k - 1] - 2 * cc[k] + cc[k + 1]) || 1);
    all.push(1200 * Math.log2((P * M) / (lo + k + d)));
  }
  all.sort((a, b) => a - b);
  const c = all[all.length >> 1] ?? 0;
  return Math.abs(c) <= 30 ? Math.round(c) : 0;
}

/** Như trên cho tiếng gảy và nảy vĩ: quá ngắn để so chu kỳ, nên dò đỉnh phổ quanh âm gốc và họa âm thứ hai. */
function centsShort(x, midi) {
  const from = Math.round(0.04 * SR), N = Math.min(x.length - from, Math.round(0.35 * SR));
  let best = 0, at = 0;
  for (let c = -60; c <= 60; c++) {
    let p = 0;
    for (const h of [1, 2]) {
      const w = (2 * Math.PI * 440 * h * 2 ** ((midi - 69 + c / 100) / 12)) / SR;
      let re = 0, im = 0;
      for (let i = 0; i < N; i++) {
        const v = (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)) * x[from + i];
        re += v * Math.cos(w * i);
        im += v * Math.sin(w * i);
      }
      p += Math.hypot(re, im);
    }
    if (p > best) [best, at] = [p, c];
  }
  return Math.abs(at) <= 40 ? at : 0;
}

/** Giải mã, cắt đúng chỗ vào tiếng. */
async function prepare(j) {
  const raw = await run(["-i", j.file, "-ac", "2", "-ar", String(SR), "-f", "f32le", "-"]);
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  let ch = [0, 1].map((c) => Float32Array.from({ length: all.length / 2 }, (_, i) => all[i * 2 + c]));
  if (j.inst === "piano") {
    const env = envelope(ch, 0.02);
    const peak = Math.max(...env);
    const on = Math.max(0, env.findIndex((v) => v > peak * 0.1) / 100 - 0.01);
    const end = env.findLastIndex((v) => v > peak * 0.004) / 100;
    const len = Math.min(6, end - on);
    ch = ch.map((x) => x.slice(on * SR, (on + len) * SR));
    // Mỗi lớp lực một mức cố định, giữ nguyên tương quan to nhỏ giữa các phím của đàn thật
    const g = j.layer === "p" ? 2.2 : 1.1;
    const F = 0.5 * SR;
    for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, (x.length - i) / F);
  } else if (j.art === "pizz" || j.art === "spic") {
    const env = envelope(ch, 0.01);
    const peak = Math.max(...env);
    // Gảy phải vang ngay khi tới nhịp nên cắt sát lúc bật dây; nảy vĩ thì chừa một chút tiếng vĩ chạm
    const on = Math.max(0, env.findIndex((v) => v > peak * 0.25) / 100 - (j.art === "pizz" ? 0.006 : 0.015));
    const end = env.findLastIndex((v) => v > peak * 0.02) / 100;
    const len = Math.min(j.art === "pizz" ? 1.2 : 0.45, end - on);
    ch = ch.map((x) => x.slice(on * SR, (on + len) * SR));
    const F = (j.art === "pizz" ? 0.35 : 0.12) * SR;
    for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, (x.length - i) / F);
  } else {
    const quick = envelope(ch, 0.03);
    const body = envelope(ch, 0.4);
    const mid = [...body.slice(50, 500)].sort((a, b) => a - b)[Math.floor(Math.min(450, body.length - 50) / 2)];
    // Vào tiếng: lúc đạt nửa độ to thân nốt, lùi 20 ms để còn tiếng vĩ bắt dây
    const on = Math.max(0, quick.findIndex((v) => v > mid * 0.5) / 100 - 0.02);
    ch = ch.map((x) => x.slice(on * SR, (on + KEEP + 0.5) * SR));
  }
  j.ch = ch;
}

async function finish(j) {
  let { ch } = j;
  let meta = [0];
  const short = j.art === "pizz" || j.art === "spic";
  if (short) {
    const mono = ch[0].map((a, i) => (a + ch[1][i]) / 2);
    // Tai nghe độ to của tiếng ngắn theo lúc vang nhất
    const lv = Math.max(...envelope(heard(ch, j.midi), 0.1));
    const g = (j.art === "pizz" ? 0.1 : 0.085) / lv;
    for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= g;
    meta = [centsShort(mono, j.midi)];
  } else if (j.inst !== "piano") {
    // Cân lại chỗ to nhỏ thất thường của người chơi, chừa lại một phần cho tự nhiên
    // Hai lượt: lượt đầu kéo cả nốt về một mức, lượt sau làm êm chỗ rung mạnh nhẹ nhanh
    for (const [win, power] of j.art === "trem" ? [[0.5, 0.95]] : [[0.25, 0.95], [0.1, 0.7]]) {
    const env = envelope(heard(ch, j.midi), win);
    const usual = [...env.slice(10, 450)].sort((a, b) => a - b)[220];
    const gain = Array.from(env, (v) => Math.max(0.3, Math.min(4, usual / v)) ** power);
    for (let i = 0; i < 5; i++) gain[i] = gain[5];
    for (const x of ch) for (let i = 0; i < x.length; i++) {
      const k = Math.min(gain.length - 1.001, i / 480);
      const a = Math.floor(k);
      x[i] *= gain[a] + (gain[a + 1] - gain[a]) * (k - a);
    }
    }
    const lv = envelope(heard(ch, j.midi), 0.4).slice(5, 450);
    const g = LEVEL / (lv.reduce((a, b) => a + b, 0) / lv.length);
    for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= g;
    const mono = ch[0].map((a, i) => (a + ch[1][i]) / 2);
    const { v, s, e } = findLoop(mono, j.art);
    const cents = centsOff(mono, j.midi);
    const P = PURE * SR, F = FADE * SR;
    ch = ch.map((x) => {
      const y = x.slice(0, e + P);
      for (let i = e - P - F; i < e + P; i++) {
        const b = Math.min(1, (i - (e - P - F)) / F);
        const a = 1 - b;
        // Hai đoạn càng ít giống nhau thì cộng lại càng hụt tiếng: bù theo độ giống
        y[i] = (x[i] * a + x[i - (e - s)] * b) / Math.sqrt(a * a + b * b + 2 * a * b * Math.max(0, v));
      }
      return y;
    });
    // Chỗ chuyển có thể hụt tiếng vì hai sóng lệch pha: kéo về đúng độ to của hai đầu
    const from = Math.round(e - P - F);
    const level = (at) => {
      let q = 0;
      for (let i = at - 1920; i < at + 1920; i++) q += ch[0][i] ** 2 + ch[1][i] ** 2;
      return Math.sqrt(q / 7680);
    };
    const [la, lb] = [level(from - 1920), level(from + F + 960)];
    const fix = Array.from({ length: F / 240 + 1 }, (_, k) => Math.max(1, Math.min(3, (la + ((lb - la) * k * 240) / F) / level(from + k * 240))));
    fix[0] = fix[fix.length - 1] = 1;
    for (const x of ch) for (let i = 0; i < F; i++) {
      const k = Math.floor(i / 240);
      x[from + i] *= fix[k] + ((fix[k + 1] - fix[k]) * (i % 240)) / 240;
    }
    meta = [cents, Number((s / SR).toFixed(5)), Number((e / SR).toFixed(5))];
    j.fit = v;
    const plain = envelope(ch, 0.4).slice(5, 400);
    j.rms = plain.reduce((a, b) => a + b, 0) / plain.length;
  }
  // Vào êm vài ms cho khỏi tiếng tách
  const soft = short ? 48 : 240;
  for (const x of ch) for (let i = 0; i < soft; i++) x[i] *= i / soft;
  j.peak = Math.max(...ch.map((x) => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0)));
  const pcm = new Float32Array(ch[0].length * 2);
  for (let i = 0; i < ch[0].length; i++) { pcm[i * 2] = ch[0][i]; pcm[i * 2 + 1] = ch[1][i]; }
  const tmp = join(RAW, `${j.inst}-${j.midi}${j.layer}.f32`);
  writeFileSync(tmp, Buffer.from(pcm.buffer));
  const out = join(OUT, j.inst, `${j.midi}${j.layer}.mp3`);
  await run(["-f", "f32le", "-ar", String(SR), "-ac", "2", "-i", tmp, ...(j.art ? ["-ac", "1"] : []), "-ar", "44100", "-c:a", "libmp3lame", ...(j.art ? ["-b:a", "56k"] : ["-q:a", "5"]), out]);
  rmSync(tmp);
  j.meta = meta;
  delete j.ch;
  j.bytes = statSync(out).size;
}

const jobs = await sources();
for (const s of SETS) mkdirSync(join(OUT, s.inst), { recursive: true });
await pool(jobs, 6, prepare);
for (const j of jobs.filter((q) => q.clean && q.midi < 74)) {
  const before = rasp(j.ch, j.midi);
  j.ch = deRasp(j.ch, j.midi);
  console.log(j.inst, `${j.midi}${j.layer}`, `tạp âm ${before.toFixed(1)} -> ${rasp(j.ch, j.midi).toFixed(1)} dB`);
}
for (const j of jobs.filter((q) => q.clean)) j.ch = flatten(j.ch, j.midi);
for (const s of SETS) if (s.inst !== "piano" && !s.art) console.log(s.inst, "màu tiếng còn lệch nhiều nhất (dB):", matchColour(jobs.filter((j) => j.inst === s.inst)));
await pool(jobs, 6, finish);
jobs.sort((a, b) => a.midi - b.midi || a.layer.localeCompare(b.layer));

const table = {};
for (const s of SETS) table[s.inst] = Object.fromEntries(jobs.filter((j) => j.inst === s.inst).map((j) => [`${j.midi}${j.layer}`, j.meta]));
const lines = SETS.map((s) => `  "${s.inst}": {${Object.entries(table[s.inst]).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(",")}}`);
// Mã phiên bản gắn vào đường dẫn tải: tiếng đổi thì mã đổi, máy đang giữ tệp cũ mới chịu tải lại
const hash = createHash("sha256");
for (const j of jobs) hash.update(`${j.inst}${j.midi}${j.layer}`).update(readFileSync(join(OUT, j.inst, `${j.midi}${j.layer}.mp3`)));
const rev = hash.digest("hex").slice(0, 8);
writeFileSync(join(ROOT, "src", "lib", "audio", "real-samples.ts"), `/** Tạo tự động bởi scripts/build-samples.mjs: [độ lệch cao độ, đầu vòng lặp, cuối vòng lặp] của từng bản thu. */\nconst real = {\n${lines.join(",\n")}\n};\nexport default real;\n/** Đổi mỗi khi tệp tiếng đàn đổi. */\nexport const REV = "${rev}";\n`);
writeFileSync(
  join(ROOT, "mobile", "src", "lib", "real-samples.ts"),
  `/** Tạo tự động bởi scripts/build-samples.mjs. */\nexport const REAL: Record<string, number> = {\n${jobs.map((j) => `  "/samples/real/${j.inst}/${j.midi}${j.layer}.mp3": require("../../../public/samples/real/${j.inst}/${j.midi}${j.layer}.mp3"),`).join("\n")}\n};\n`,
);
for (const s of SETS) {
  const q = jobs.filter((j) => j.inst === s.inst);
  console.log(s.inst, q.length, "mẫu", (q.reduce((a, j) => a + j.bytes, 0) / 1e6).toFixed(1), "MB, đỉnh", Math.max(...q.map((j) => j.peak)).toFixed(2), q[0].fit === undefined ? "" : `độ to trung bình ${(q.reduce((a, j) => a + j.rms, 0) / q.length).toFixed(3)}, độ khớp chỗ nối thấp nhất ${q.map((j) => [j.fit, `${j.midi}${j.layer}`]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(([v, k]) => `${k}=${v.toFixed(2)}`).join(" ")}`);
}
