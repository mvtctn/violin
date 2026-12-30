import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { SONGS } from "../src/content/songs.ts";
import { Bank, realNotes } from "../src/lib/audio/bank.ts";
import { buildTimeline } from "../src/lib/audio/engine.ts";
import real from "../src/lib/audio/real-samples.ts";

test("nốt nào trong bảng cũng có tệp thu thật; kỹ thuật ngắn có hai lượt thu, tiếng dài có vòng lặp", () => {
  for (const [inst, takes] of Object.entries(real)) {
    const art = inst.split("-")[1];
    for (const m of realNotes(inst)) assert.ok(takes[`${m}p`] && (art === "trem" || takes[`${m}f`]), `${inst} ${m}`);
    for (const [k, [cents, start, end]] of Object.entries(takes)) {
      assert.ok(existsSync(`public/samples/real/${inst}/${k}.mp3`), `${inst}/${k}`);
      assert.ok(Math.abs(cents) <= 40, `${inst}/${k}`);
      if (inst !== "piano" && art !== "pizz" && art !== "spic") assert.ok(end - start > (art === "trem" ? 1.2 : 1.5), `${inst}/${k} cần vòng lặp`);
    }
  }
});

/** AudioContext giả: chỉ ghi lại nguồn phát đã tạo. */
function fakeContext() {
  const made = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {}, setValueCurveAtTime(v, t, d) { this.curve = { v, t, d }; } });
  const node = () => ({ connect: (d) => d, disconnect() {}, gain: param(), frequency: param(), Q: param() });
  return {
    made,
    currentTime: 0,
    createGain: node,
    createBiquadFilter: node,
    createBufferSource: () => {
      const s = { ...node(), playbackRate: param(), start() {}, stop() {} };
      made.push(s);
      return s;
    },
  };
}

test("lực đánh chọn bản thu, nốt lấy mẫu gần nhất và chỉnh cả độ lệch của bản thu", () => {
  const c = fakeContext();
  const p = { buffer: "nhẹ", cents: 0, loop: [1, 4] };
  const f = { buffer: "mạnh", cents: 20 };
  const bank = new Bank(c, {}, true, new Map([[60, { p, f }], [67, { p, f }]]));
  bank.start({ note: 61, time: 0, duration: 9, velocity: 50 });
  bank.start({ note: 67, time: 0, duration: 1, velocity: 110 });
  const [soft, loud] = c.made;
  assert.equal(soft.buffer, "nhẹ");
  assert.equal(soft.loop, true);
  assert.deepEqual([soft.loopStart, soft.loopEnd], [1, 4]);
  assert.ok(Math.abs(soft.playbackRate.value - 2 ** (1 / 12)) < 1e-9);
  assert.equal(loud.buffer, "mạnh");
  assert.ok(Math.abs(loud.playbackRate.value - 2 ** (-0.2 / 12)) < 1e-9);
});

test("bè violin có mạnh nhẹ, phách đầu ô nhịp nhấn hơn", () => {
  for (const s of SONGS) {
    const { violin } = buildTimeline(s, s.bpm, 0);
    for (const n of violin.filter((x) => !x.tied)) assert.ok(n.vel >= 78 && n.vel <= 94, `${s.id} ${n.vel}`);
    if (violin.length > 12) assert.ok(new Set(violin.map((n) => n.vel)).size > 2, s.id);
  }
});

test("đổi vĩ ở phách mạnh, nối liền trong vĩ, ngắt nhẹ ở nốt lặp, thả hơi cuối câu", () => {
  const song = { id: "x", bpm: 60, beatsPerBar: 4, piano: "block", cello: "root", measures: [{ n: "A4:1 B4:1 C5:1 C5:1", c: "C" }, { n: "D5:2 R:2", c: "C" }] };
  const { violin } = buildTimeline(song, 60, 0);
  assert.deepEqual(violin.map((n) => [!!n.slur, n.end]), [[false, "slur"], [true, undefined], [false, "gap"], [false, undefined], [false, "breath"]]);
});
