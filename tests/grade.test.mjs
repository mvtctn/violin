import test from "node:test";
import assert from "node:assert/strict";
import { gradeRun, skippedAfterSeek } from "../src/lib/audio/grade.ts";
import { advise, skillScores, weakBars } from "../src/lib/audio/advice.ts";
import { noteToMidi } from "../src/lib/music.ts";

const HOP = 512 / 48000;
/** Bài thử: các nốt đen, 4 nốt một ô. */
const tune = (names, dur = 0.5) => names.map((note, i) => ({ note, midi: noteToMidi(note), t: i * dur, dur, bar: Math.floor(i / 4) }));
/** Người chơi giả lập: mỗi nốt lệch `cents`, vào trễ `late` giây; trả null là không kéo. */
function perform(notes, how = () => ({}), { latency = 0 } = {}) {
  const plan = notes.map((n, i) => ({ n, ...how(n, i) }));
  const end = notes.at(-1).t + notes.at(-1).dur + 0.3;
  const out = [];
  for (let t = -0.3; t < end; t += HOP) {
    const at = t - latency;
    let midi = null;
    for (const p of plan) {
      const a = p.n.t + (p.late ?? 0);
      if (!p.mute && at >= a && at < p.n.t + p.n.dur * 0.97) midi = (p.midi ?? p.n.midi) + ((p.cents ?? 0) + (p.vib ? p.vib * Math.sin(2 * Math.PI * 5.5 * at) : 0)) / 100;
    }
    out.push({ t, midi });
  }
  return out;
}
const SCALE = ["G3", "A3", "B3", "C4", "D4", "E4", "F#4", "G4", "A4", "B4", "C#5", "D5", "E5", "F#5", "G5", "A5"];
const grade = (n, s, o = {}) => gradeRun(n, s, { level: "easy", calibrated: true, ...o });

test("kéo đúng cả bài được 100 ở mọi mức", () => {
  const n = tune(SCALE);
  for (const level of ["easy", "medium", "hard"]) {
    const g = grade(n, perform(n), { level });
    assert.equal(g.score, 100, level);
    assert.equal(g.rhythm, 100, level);
  }
});

test("mức khó bắt lệch 25 cent, mức dễ thì cho qua và vẫn báo số cent", () => {
  const n = tune(SCALE);
  const s = perform(n, () => ({ cents: 25 }));
  assert.equal(grade(n, s).score, 100);
  const hard = grade(n, s, { level: "hard" });
  assert.ok(hard.notes.every((r) => r.status === "sharp" && Math.abs(r.cents - 25) <= 1), JSON.stringify(hard.notes[0]));
});

test("rung ngón không bị tính là lệch hay trôi cao độ", () => {
  const n = tune(SCALE, 1);
  const g = grade(n, perform(n, () => ({ vib: 30 })), { level: "hard" });
  assert.equal(g.pitch, 100);
  assert.ok(g.notes.every((r) => Math.abs(r.drift) < 20));
});

test("phân biệt sai quãng tám, sai nốt, bỏ nốt", () => {
  const n = tune(SCALE);
  const g = grade(n, perform(n, (x, i) => (i === 2 ? { midi: x.midi + 12 } : i === 5 ? { midi: x.midi + 2 } : i === 9 ? { mute: true } : {})));
  assert.deepEqual([g.notes[2].status, g.notes[5].status, g.notes[9].status], ["octave", "wrong", "missed"]);
  assert.equal(g.notes[5].heard, n[5].midi + 2);
  assert.equal(g.notes.filter((r) => r.status === "good").length, 13);
});

test("đo được vào nốt trễ và sớm", () => {
  const n = tune(SCALE);
  const late = grade(n, perform(n, (_, i) => (i ? { late: 0.15 } : {})), { level: "medium" });
  assert.ok(late.notes.slice(1).every((r) => Math.abs(r.onset - 0.15) < 0.03), JSON.stringify(late.notes[1]));
  assert.ok(late.rhythm < 20);
  assert.equal(late.pitch, 100);
  const early = grade(n, perform(n, (_, i) => (i ? { late: -0.12 } : {})), { level: "hard" });
  assert.ok(early.notes.slice(1).every((r) => r.onset < -0.08));
});

test("thiết bị trễ 160 ms: chưa đo thì tự bù, không trừ điểm oan", () => {
  const n = tune(SCALE);
  const g = grade(n, perform(n, () => ({}), { latency: 0.16 }), { level: "hard", calibrated: false });
  assert.equal(g.score, 100);
  assert.ok(Math.abs(g.offset - 0.16) < 0.03);
  assert.ok(grade(n, perform(n, () => ({}), { latency: 0.16 }), { level: "hard" }).score < 100);
});

test("nốt lặp kéo liền không bị báo sai nhịp", () => {
  const n = tune(["A4", "A4", "A4", "A4", "B4", "B4", "B4", "B4"]);
  const s = perform(n).map((x) => ({ ...x, midi: x.midi ?? (x.t > 0 && x.t < 2 ? 69 : null) }));
  const g = grade(n, s, { level: "hard" });
  assert.equal(g.score, 100);
  assert.equal(g.notes[2].onset, null);
});

test("nốt rất ngắn vẫn chấm được", () => {
  const n = tune(SCALE, 0.12);
  assert.equal(grade(n, perform(n)).score, 100);
});

test("nốt bị tua qua không tính, im lặng thì 0 điểm", () => {
  const n = tune(SCALE);
  const skipped = n.map((_, i) => i < 8);
  const g = grade(n, perform(n, (_, i) => (i < 8 ? { mute: true } : {})), { skipped });
  assert.equal(g.score, 100);
  assert.equal(grade(n, perform(n, () => ({ mute: true }))).score, 0);
  assert.equal(grade(n, []).score, null);
});

const six = Array.from({ length: 6 }, (_, i) => ({ t: i, dur: 1 }));
const flags = (r) => r.map((s) => (s ? "x" : "-")).join("");
test("tua lùi chấm lại, tua tới bỏ nốt bị nhảy qua", () => {
  const none = six.map(() => false);
  assert.equal(flags(skippedAfterSeek(none, six, 5, 2)), "------");
  assert.equal(flags(skippedAfterSeek(none, six, 2, 4)), "--xx--");
  assert.equal(flags(skippedAfterSeek(skippedAfterSeek(none, six, 1, 5), six, 5, 0)), "------");
});

const keys = (n, s, level = "medium", calibrated = true) => advise(n, grade(n, s, { level, calibrated }).notes, level);

test("lời khuyên chỉ đúng ngón hay lệch", () => {
  const n = tune([...SCALE, ...SCALE, ...SCALE]);
  const a = keys(n, perform(n, (x) => (x.note === "C#5" ? { cents: -35 } : { cents: 2 })));
  assert.equal(a[0].key, "adv.fingerFlat");
  assert.deepEqual([a[0].string, a[0].params.f, a[0].params.c, a[0].notes.note], [2, 2, 35, "C#5"]);
});

test("cả bài cao đều thì khuyên lên dây, không đổ lỗi từng ngón", () => {
  const n = tune([...SCALE, ...SCALE]);
  assert.deepEqual(keys(n, perform(n, () => ({ cents: 28 }))).map((a) => a.key), ["adv.allSharp"]);
});

test("dây buông lệch thì khuyên lên lại đúng dây đó", () => {
  const n = tune([...SCALE, ...SCALE]);
  const a = keys(n, perform(n, (x) => (x.note === "A4" ? { cents: -22 } : {})));
  assert.deepEqual([a[0].key, a[0].string], ["adv.openFlat", 2]);
});

test("nhầm dấu hóa, kéo vội, mất tiếng, chơi tốt", () => {
  const n = tune([...SCALE, ...SCALE]);
  const swap = keys(n, perform(n, (x) => (x.note === "F#4" ? { midi: x.midi - 1 } : {})));
  assert.deepEqual([swap[0].key, swap[0].notes.want, swap[0].notes.got], ["adv.wrongNote", "F#4", "F4"]);
  assert.ok(keys(n, perform(n, (_, i) => (i ? { late: -0.1 } : {}))).some((a) => a.key === "adv.rushing"));
  assert.deepEqual(keys(n, perform(n, () => ({ mute: true }))).map((a) => a.key), ["adv.noSound"]);
  assert.deepEqual(keys(n, perform(n)).map((a) => a.key), ["adv.levelUp"]);
});

test("tìm đúng đoạn yếu và gộp ô liền nhau", () => {
  const n = tune([...SCALE, ...SCALE]);
  const g = grade(n, perform(n, (x) => (x.bar === 2 || x.bar === 3 || (x.bar === 6 && x.midi > 74) ? { midi: x.midi + 3 } : {})));
  const w = weakBars(n, g.notes);
  assert.deepEqual([w[0].from, w[0].to, w[0].score], [2, 3, 0]);
  assert.ok(w.every((r) => [2, 6].includes(r.from)));
  assert.deepEqual(weakBars(n, grade(n, perform(n)).notes), []);
});

test("điểm kỹ năng theo ngón", () => {
  const n = tune([...SCALE, ...SCALE, ...SCALE]);
  const g = grade(n, perform(n, (x) => (x.note === "B4" ? { cents: 40 } : {})), { level: "easy" });
  const s = Object.fromEntries(skillScores(n, g.notes, g.rhythm).map((x) => [x.skillKey, x.score]));
  assert.equal(g.score, 100);
  assert.equal(s["finger:A:1"], 52);
  assert.equal(s["finger:A:2"], 100);
  assert.equal(s.rhythm, 100);
});
