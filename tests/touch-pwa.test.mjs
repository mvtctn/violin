import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import { createPlayhead } from "../src/lib/audio/playhead.ts";
import { keepNotes, nearestNote, samplesFor } from "../src/lib/audio/sample-notes.ts";
import { isIOS } from "../src/lib/pwa.ts";
import { SPLASH } from "../src/lib/splash.ts";

test("chỉ giải mã những mẫu đàn gần nhất với nốt của bài", () => {
  assert.equal(nearestNote([60, 63, 66], 64), 63);
  assert.equal(nearestNote([60, 62], 61), 60);
  assert.equal(nearestNote([], 60), null);
  assert.deepEqual(samplesFor([60, 62, 64], [64, 60, 60, 65]), [60, 64]);
  assert.deepEqual(keepNotes([1, 2], [2, 3], 3).sort(), [1, 2, 3]);
  assert.deepEqual(keepNotes([1, 2, 4], [2, 3], 3), [2, 3]);
});

test("con trỏ báo cho nơi vẽ khi đổi vị trí, và ngừng báo sau khi hủy đăng ký", () => {
  const p = createPlayhead();
  let n = 0;
  const off = p.subscribe(() => n++);
  p.set(1);
  p.set(1);
  p.set(2.5);
  assert.equal(n, 2);
  assert.equal(p.get(), 2.5);
  off();
  p.set(3);
  assert.equal(n, 2);
});

test("nhận ra iPad tự xưng là máy Mac", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
  assert.equal(isIOS({ userAgent: mac, platform: "MacIntel", maxTouchPoints: 5 }), true);
  assert.equal(isIOS({ userAgent: mac, platform: "MacIntel", maxTouchPoints: 0 }), false);
  assert.equal(isIOS({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5 }), true);
  assert.equal(isIOS({ userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/140", platform: "Win32", maxTouchPoints: 10 }), false);
});

test("ảnh màn hình chờ: iPad có cả hai chiều, không trùng điều kiện", () => {
  assert.equal(new Set(SPLASH.map((s) => s.media)).size, SPLASH.length);
  assert.ok(SPLASH.some((s) => s.size === "1170x2532"));
  assert.ok(SPLASH.some((s) => s.size === "2732x2048") && SPLASH.some((s) => s.size === "2048x2732"));
});

/* ---------------- Service worker chạy trong môi trường giả ---------------- */
const ORIGIN = "https://violin.test";
async function boot(fetchImpl, seed = {}) {
  const store = new Map();
  const keyOf = (r) => new URL(typeof r === "string" ? r : r.url, ORIGIN).href;
  const cacheOf = (m) => ({
    match: async (r) => m.get(keyOf(r))?.clone(),
    put: async (r, res) => void m.set(keyOf(r), res),
    delete: async (r) => m.delete(keyOf(r)),
    keys: async () => [...m.keys()].map((url) => ({ url })),
  });
  const caches = {
    open: async (n) => cacheOf(store.get(n) ?? store.set(n, new Map()).get(n)),
    keys: async () => [...store.keys()],
    delete: async (n) => store.delete(n),
    match: async (r) => {
      for (const m of store.values()) if (m.has(keyOf(r))) return m.get(keyOf(r)).clone();
    },
  };
  for (const [n, files] of Object.entries(seed)) for (const f of files) await (await caches.open(n)).put(f, new Response("old"));
  const on = {};
  const self = { location: { origin: ORIGIN }, addEventListener: (k, f) => (on[k] = f), skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: {} };
  const src = (await readFile(new URL("../src/sw/sw.js", import.meta.url), "utf8")).replace('"__BUILD__"', '"b1"');
  // Response.redirect trong trình duyệt nhận đường dẫn tương đối, Node thì không
  const Res = class extends Response {
    static redirect = (to, status) => Response.redirect(new URL(to, ORIGIN), status);
  };
  vm.runInNewContext(src, { self, caches, fetch: async (r, o) => fetchImpl(keyOf(r).slice(ORIGIN.length), o), Response: Res, URL, Set, Promise, console });
  const fire = async (k, extra = {}) => {
    let out;
    on[k]({ ...extra, waitUntil: (p) => (out = p), respondWith: (p) => (out = p) });
    return out === undefined ? undefined : await out;
  };
  const go = (path, mode = "navigate") => fire("fetch", { request: { method: "GET", url: ORIGIN + path, mode } });
  return { store, fire, go };
}
const site = (path) =>
  path === "/offline" ? new Response('<script src="/_next/static/chunks/a.js"></script>OFF') : path.startsWith("/_next") ? new Response("js") : new Response(`page ${path}`);

test("mất mạng: công cụ công khai vẫn mở, trang riêng về trang ngoại tuyến", async () => {
  let up = true;
  const asked = [];
  const sw = await boot((p, o) => {
    if (!up) throw new TypeError("offline");
    asked.push([p, o?.credentials]);
    return site(p);
  });
  await sw.fire("install");
  assert.deepEqual(asked.filter(([p]) => p === "/offline" || p === "/metronome").map(([, c]) => c), ["omit", "omit"]);
  up = false;
  assert.equal(await (await sw.go("/metronome")).text(), "page /metronome");
  assert.match(await (await sw.go("/dashboard")).text(), /OFF/);
  assert.ok(sw.store.has("violit-offline-b1"));
  assert.equal((await sw.go("/tuner")).headers.get("location"), `${ORIGIN}/len-day-violin`);
  assert.equal(await (await sw.go("/_next/static/chunks/a.js", "cors")).text(), "js");
});

test("không cất câu trả lời lỗi, không đụng tới /api và /admin", async () => {
  let code = 500;
  const sw = await boot(() => new Response("x", { status: code }));
  assert.equal((await sw.go("/_next/static/chunks/b.js", "cors")).status, 500);
  code = 200;
  assert.equal((await sw.go("/_next/static/chunks/b.js", "cors")).status, 200);
  assert.equal(await sw.go("/api/profile", "cors"), undefined);
  assert.equal(await sw.go("/admin"), undefined);
});

test("lên bản mới giữ lại mẫu đàn đã tải, bỏ kho cũ", async () => {
  const sw = await boot(site, { "violit-v7-samples": ["/samples/fluidr3/violin.gz", "/worklets/pitch-processor.js"], "violit-v7-pages": ["/"], "khác": ["/x"] });
  await sw.fire("activate");
  assert.deepEqual([...sw.store.keys()].sort(), ["khác", "violit-media-1"]);
  assert.deepEqual([...sw.store.get("violit-media-1").keys()], [`${ORIGIN}/samples/fluidr3/violin.gz`]);
});
