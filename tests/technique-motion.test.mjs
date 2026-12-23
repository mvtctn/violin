import test from "node:test";
import assert from "node:assert/strict";
import { cueAt, cycles, HAIR_LEN, poseAt, SCRIPTS, stopY, STRING_LEN } from "@/components/art/technique/motion";

const TECHS = Object.keys(SCRIPTS);
const DT = 1 / 120;
const frames = (tech, from = 0, to = SCRIPTS[tech].len) => {
  const out = [];
  for (let t = from; t < to; t += DT) out.push([t, poseAt(tech, t)]);
  return out;
};

test("mọi khung hình hợp lệ và vĩ không vượt khỏi phần lông", () => {
  for (const tech of TECHS)
    for (const [t, p] of frames(tech)) {
      for (const v of [p.bowS, p.bowLift, p.bowPlane, p.wrist, p.rock, p.pitch, p.level, p.handY]) assert.ok(Number.isFinite(v), `${tech} ${t}`);
      assert.ok(p.bowS >= 0 && p.bowS <= HAIR_LEN, `${tech} ${t}: bowS ${p.bowS}`);
      assert.ok(p.bowLift >= 0, `${tech} ${t}: vĩ chìm qua dây`);
      assert.ok(p.bowPlane >= 0 && p.bowPlane <= 3);
      for (const f of p.fingers) assert.ok(f.lift >= -0.01, `${tech} ${t}: ngón chìm qua dây`);
    }
});

test("chuyển động liền mạch, kể cả chỗ nối vòng lặp", () => {
  for (const tech of TECHS) {
    const list = frames(tech);
    list.push([SCRIPTS[tech].len, poseAt(tech, 0)]);
    for (let i = 1; i < list.length; i++) {
      const [t, b] = list[i];
      const a = list[i - 1][1];
      const near = (x, y, max, what) => assert.ok(Math.abs(x - y) <= max, `${tech} ${t.toFixed(2)}s ${what}: ${x} → ${y}`);
      near(a.bowS, b.bowS, 0.8, "bowS");
      near(a.bowLift, b.bowLift, 0.35, "bowLift");
      near(a.bowPlane, b.bowPlane, 0.12, "bowPlane");
      near(a.wrist, b.wrist, 0.5, "wrist");
      near(a.rock, b.rock, 0.2, "rock");
      near(a.handY, b.handY, 0.25, "handY");
      near(a.pluckX, b.pluckX, 0.3, "pluckX");
      near(a.pluckZ, b.pluckZ, 0.3, "pluckZ");
      a.fingers.forEach((f, k) => near(f.lift, b.fingers[k].lift, 0.45, `ngón ${k + 1}`));
    }
  }
});

test("rung ngón: đầu ngón đứng yên, cao độ chỉ đi xuống từ nốt chính, đạt 5–6 lần mỗi giây", () => {
  let peaks = 0;
  const list = frames("vibrato", 8, 10);
  for (const [, p] of list) {
    assert.equal(p.fingers[1].y, stopY(4));
    assert.equal(p.fingers[1].press, 1);
    assert.ok(p.pitch <= 4 && p.pitch > 3.4);
  }
  for (let i = 1; i < list.length - 1; i++) if (list[i][1].rock > list[i - 1][1].rock && list[i][1].rock >= list[i + 1][1].rock) peaks++;
  assert.ok(peaks / 2 >= 5 && peaks / 2 <= 6.5, `${peaks / 2} Hz`);
});

test("tremolo dùng 2–3 cm lông vĩ ở 1/3 phía ngọn", () => {
  const s = frames("tremolo", 6, 7.5).map(([, p]) => p.bowS);
  const span = Math.max(...s) - Math.min(...s);
  assert.ok(span >= 2 && span <= 3, `${span}`);
  assert.ok(Math.min(...s) > (HAIR_LEN * 2) / 3);
});

test("spiccato nảy quanh điểm cân bằng và rời dây giữa hai nốt", () => {
  const list = frames("spiccato", 5, 7);
  const touch = list.filter(([, p]) => p.bowLift === 0);
  assert.ok(touch.length > 0 && touch.length < list.length);
  for (const [, p] of touch) assert.ok(Math.abs(p.bowS - HAIR_LEN / 3) < 2.5);
});

test("bồi âm chạm đúng giữa dây và không ấn", () => {
  const p = poseAt("harmonic", 5);
  assert.equal(p.fingers[3].y, STRING_LEN / 2);
  assert.equal(p.fingers[3].press, 0);
  assert.ok(p.fingers[3].lift < 0.05);
  assert.equal(p.strings[2].mode, 1);
  assert.equal(p.pitch, 12);
});

test("chuyển thế đi từ Si4 tới Rê5, ngón không rời dây", () => {
  assert.ok(Math.abs(poseAt("shifting", 0.5).pitch - 2) < 0.05);
  assert.ok(Math.abs(poseAt("shifting", 3.3).pitch - 5) < 0.05);
  for (const [, p] of frames("shifting")) assert.equal(p.fingers[0].lift, 0);
});

test("phụ đề chạy đủ các bước", () => {
  for (const tech of TECHS) {
    const seen = new Set(frames(tech).map(([t]) => cueAt(tech, t)));
    assert.equal(seen.size, SCRIPTS[tech].cues.length, tech);
  }
});

test("đếm chu kỳ khi tần số đổi dần", () => {
  assert.equal(cycles([[0, 2], [3, 2]], 3), 6);
  assert.equal(cycles([[0, 0], [2, 4]], 2), 4);
  assert.equal(cycles([[1, 2], [3, 2]], 0.5), 0);
});
