import test from "node:test";
import assert from "node:assert/strict";
import { demoText } from "@/components/art/technique/demo-text";
import { demoOf } from "@/components/art/technique/demos";
import { HAIR_LEN, OPEN, stopY } from "@/components/art/technique/motion";
import { LEVELS } from "@/content/curriculum";
import { LESSONS_EN } from "@/content/en";
import { lessonFor } from "@/content/localize";
import { noteToMidi } from "@/lib/music";

const LESSONS = LEVELS.flatMap((l) => l.lessons);
const DEMOS = [...new Set(LESSONS.flatMap((l) => l.steps.filter((s) => s.kind === "anim").map((s) => s.demo)))];
const DT = 1 / 60;

test("bài học nào cũng có hoạt hình", () => {
  for (const l of LESSONS) assert.ok(l.steps.some((s) => s.kind === "anim"), l.id);
});

test("bản tiếng Anh vẫn khớp từng bước dù có thêm hoạt hình", () => {
  for (const l of LESSONS) {
    const tr = LESSONS_EN[l.id];
    const plain = lessonFor(l.id, "en").steps.filter((s) => s.kind !== "anim");
    assert.equal(lessonFor(l.id, "en").steps.length, l.steps.length);
    tr.steps.forEach((e, i) => {
      for (const k of ["title", "text", "caption"]) if (e?.[k] !== undefined) assert.equal(plain[i][k], e[k], `${l.id} bước ${i}`);
      if (e?.body) assert.deepEqual(plain[i].body, e.body, `${l.id} bước ${i}`);
    });
  }
});

test("phụ đề, nhãn và ghi chú đủ cho cả hai ngôn ngữ", () => {
  for (const id of DEMOS)
    for (const lang of ["vi", "en"]) {
      const d = demoOf(id), x = demoText(id, lang);
      assert.equal(x.cues.length, d.cues.length, `${id} ${lang}`);
      for (const v of d.views) assert.ok(x.notes[v] && x.views[v], `${id} ${lang} ${v}`);
      const seen = new Set();
      for (let t = 0; t < d.len; t += DT / 2) seen.add(d.cue(t));
      assert.equal(seen.size, d.cues.length, `${id}: có phụ đề không bao giờ hiện`);
    }
});

test("chuyển động hợp lệ và liền mạch, kể cả chỗ nối vòng lặp", () => {
  for (const id of DEMOS) {
    const d = demoOf(id);
    let a = d.pose(0);
    const n = Math.round(d.len / DT);
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * d.len;
      const b = d.pose(i === n ? 0 : t);
      const near = (x, y, max, what) => {
        assert.ok(Number.isFinite(y), `${id} ${t.toFixed(2)}s ${what}`);
        assert.ok(Math.abs(x - y) <= max, `${id} ${t.toFixed(2)}s ${what}: ${x} → ${y}`);
      };
      assert.ok(b.bowS >= 0 && b.bowS <= HAIR_LEN && b.bowLift >= 0 && b.bowPlane >= 0 && b.bowPlane <= 3, `${id} ${t}`);
      near(a.bowS, b.bowS, 2.6, "bowS");
      near(a.bowLift, b.bowLift, 0.7, "bowLift");
      near(a.bowPlane, b.bowPlane, 0.9, "bowPlane");
      near(a.handY, b.handY, 1, "handY");
      for (const k of ["raise", "chin", "leftOff", "leftPeg", "leftBow", "bowRest", "bowShow", "squeeze", "rock"]) near(a[k], b[k], 0.2, k);
      b.grip.forEach((g, k) => near(a.grip[k], g, 0.2, `ngón phải ${k}`));
      b.fingers.forEach((f, k) => {
        near(a.fingers[k].lift, f.lift, 0.8, `ngón ${k + 1}`);
        assert.ok(f.lift >= -0.01, `${id} ${t}`);
      });
      a = b;
    }
  }
});

test("bài có nốt: đúng dây, đúng chỗ bấm, vĩ đảo chiều", () => {
  for (const id of DEMOS) {
    const m = demoOf(id).melody;
    if (!m) continue;
    m.notes.forEach((n, k) => {
      const semi = noteToMidi(n.note) - 69;
      assert.equal(OPEN[n.str] + n.off, semi, `${id} nốt ${k}`);
      assert.equal(n.finger === 0, n.off === 0, `${id} nốt ${k}`);
      assert.ok(n.off >= 0 && n.off <= 12, `${id} nốt ${k}: ngoài tầm tay`);
      assert.equal(Math.sign(n.to - n.from), n.dir, `${id} nốt ${k}: vĩ đi ngược hướng ghi`);
      const p = demoOf(id).pose(n.t + Math.min(n.dur * 0.5, 0.2));
      assert.ok(Math.abs(p.pitch - semi) < 1e-9);
      if (!n.finger) return;
      const f = p.fingers[n.finger - 1];
      assert.ok(Math.abs(f.y - stopY(n.off)) < 0.6 && Math.abs(f.str - n.str) < 0.3 && f.lift < 0.3, `${id} nốt ${k}: ngón ${n.finger} chưa tới nơi`);
    });
  }
});

test("đô bình và đô thăng: ngón 2 đứng ở hai chỗ khác nhau", () => {
  const two = demoOf("low2").melody.notes.filter((n) => n.finger === 2).map((n) => n.off);
  assert.deepEqual([...new Set(two)].sort(), [3, 4]);
});

test("lên dây: cao độ chỉ đi lên cho tới đúng La", () => {
  const d = demoOf("tuning");
  let last = -2;
  for (let t = 0; t < 10; t += 0.05) {
    const { pitch } = d.pose(t);
    assert.ok(pitch >= last - 1e-9 && pitch <= 1e-9);
    last = pitch;
  }
  assert.ok(Math.abs(d.pose(9).pitch) < 1e-9);
});
