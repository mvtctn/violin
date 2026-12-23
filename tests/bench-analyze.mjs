/** So độ chính xác của phân tích bản ghi: node --import ./tests/register.mjs tests/bench-analyze.mjs */
import { analyzeSamples } from "../src/lib/audio/analyze-core.ts";
import { PLAYER, SCENES, SR, targetsFor, violin } from "./violin-synth.mjs";
const targets = targetsFor();
for (const [name, scene] of Object.entries(SCENES)) {
  const t0 = performance.now();
  const r = await analyzeSamples(violin(targets, { ...PLAYER, ...scene }), SR, targets, 120);
  const real = r.notes.filter((n) => !PLAYER.skip(n.index));
  const got = real.filter((n) => n.detectedMidi !== null);
  const err = got.map((n) => Math.abs(n.centsOff - PLAYER.cents(null, n.index))).sort((a, b) => a - b);
  const late = got.map((n) => Math.abs(n.timingMs - PLAYER.late(n.index) * 1000)).sort((a, b) => a - b);
  console.log(name.padEnd(10), "đúng ±10c:", `${err.filter((e) => e <= 10).length}/46`, "sót:", 46 - got.length, "sai >100c:", err.filter((e) => e > 100).length, "trung vị:", err[err.length >> 1], "c | nhịp p80:", late[Math.floor(late.length * 0.8)], "ms | bắt đúng nốt bỏ:", 2 - r.notes.filter((n) => PLAYER.skip(n.index) && n.detectedMidi !== null).length + "/2", Math.round(performance.now() - t0) + "ms");
}
