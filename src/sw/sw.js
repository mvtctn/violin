/* Service worker Violit: tài nguyên tĩnh, mẫu thu âm thanh, các công cụ dùng được khi mất mạng, thông báo đẩy.
   Tệp này được src/app/sw.js/route.ts phát ra sau khi thay __BUILD__, nên mỗi lần lên bản mới trình duyệt đều nhận ra. */
const BUILD = "__BUILD__";
/** Trang ngoại tuyến và mọi tệp các trang đó cần, theo từng bản. */
const OFFLINE = `violit-offline-${BUILD}`;
/** Tệp build có mã băm trong tên, dùng chung giữa các bản. */
const STATIC = "violit-static";
/** Mẫu đàn, mô hình nhận dạng: vài chục MB và hiếm khi đổi, nên không xóa theo từng bản. Đổi tệp thì tăng số này. */
const MEDIA = "violit-media-1";
const STATIC_MAX = 250;
const FALLBACK = "/offline";
/** Trang công khai chạy được không cần máy chủ. */
const TOOLS = ["/len-day-violin", "/metronome", "/am-giai-violin"];
/** Trang trong ứng dụng → trang công khai cùng chức năng. */
const TWIN = { "/tuner": "/len-day-violin" };
const WORKLET = "/worklets/pitch-processor.js";

/** Lưu một trang cùng script, css và phông chữ của nó. Lấy bản dành cho khách, để máy không giữ dữ liệu cá nhân. */
async function savePage(cache, path) {
  const res = await fetch(path, { credentials: "omit", cache: "reload" });
  if (!res.ok || res.redirected) throw new Error(`${path}: ${res.status}`);
  const html = await res.clone().text();
  const files = new Set(html.match(/\/_next\/static\/[^"'\\)\s<>]+/g) ?? []);
  await Promise.all([...files].map((f) => saveFile(cache, f)));
  await cache.put(path, res);
}

async function saveFile(cache, url) {
  if (await cache.match(url)) return;
  const res = (await caches.match(url)) ?? (await fetch(url));
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (/\.css(\?|$)/.test(url)) {
    const css = await res.clone().text();
    const fonts = [...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => new URL(m[1], new URL(url, self.location.origin)).pathname).filter((f) => /latin|vietnamese|music/.test(f));
    await Promise.allSettled(fonts.map((f) => saveFile(cache, f)));
  }
  await cache.put(url, res);
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(OFFLINE);
      await savePage(cache, FALLBACK);
      // Thiếu một công cụ thì vẫn cài được, lúc mất mạng công cụ đó về trang ngoại tuyến
      for (const path of TOOLS) await savePage(cache, path).catch(() => undefined);
      await saveFile(cache, WORKLET).catch(() => undefined);
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (!name.startsWith("violit-") || [OFFLINE, STATIC, MEDIA].includes(name)) continue;
        // Bản cũ để mẫu đàn trong kho theo phiên bản: chuyển sang, khỏi bắt người dùng tải lại 9 MB
        if (name.endsWith("-samples")) {
          const [from, to] = await Promise.all([caches.open(name), caches.open(MEDIA)]);
          for (const req of await from.keys()) {
            const res = isMedia(new URL(req.url).pathname) ? await from.match(req) : null;
            if (res) await to.put(req, res).catch(() => undefined);
          }
        }
        await caches.delete(name);
      }
      await self.registration.navigationPreload?.enable().catch(() => undefined);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") void self.skipWaiting();
  if (e.data?.type === "BUILD") e.ports[0]?.postMessage(BUILD);
});

const isMedia = (path) => path.startsWith("/samples/") || path.startsWith("/mediapipe/");

/** Lấy trong kho trước, chưa có thì tải rồi cất. Chỉ cất câu trả lời thành công: cất nhầm lỗi là hỏng luôn tới bản sau. */
async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.status === 200) {
    const copy = res.clone();
    void caches.open(name).then(async (c) => {
      // Tiếng đàn có mã phiên bản sau dấu ?: cất bản mới thì bỏ bản cũ của cùng tệp
      if (name === MEDIA) await c.delete(new URL(req.url).pathname, { ignoreSearch: true });
      await c.put(req, copy);
      if (name === STATIC) await trim(c);
    }).catch(() => undefined); // hết dung lượng
  }
  return res;
}

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - STATIC_MAX))) await cache.delete(k);
}

async function page(e, url) {
  try {
    return (await e.preloadResponse) ?? (await fetch(e.request));
  } catch {
    const twin = TWIN[url.pathname];
    if (twin) return Response.redirect(twin, 302);
    const cache = await caches.open(OFFLINE);
    const same = { ignoreSearch: true, ignoreVary: true };
    return (TOOLS.includes(url.pathname) && (await cache.match(url.pathname, same))) || (await cache.match(FALLBACK, same)) || Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (path.startsWith("/api/") || path.startsWith("/admin")) return; // dữ liệu cá nhân & admin: luôn đi mạng

  if (req.mode === "navigate") e.respondWith(page(e, url));
  else if (isMedia(path)) e.respondWith(cacheFirst(req, MEDIA));
  else if (path.startsWith("/_next/static/") || path.startsWith("/icons/") || path === "/icon.svg") e.respondWith(cacheFirst(req, STATIC));
  else if (path === WORKLET) e.respondWith(cacheFirst(req, OFFLINE));
});

// Web Push nhắc lịch tập & thông báo lớp học
self.addEventListener("push", (e) => {
  if (!e.data) return;
  let data = { title: "Violit", body: "", url: "/practice" };
  try {
    data = { ...data, ...e.data.json() };
  } catch {
    data.body = e.data.text();
  }
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/192",
      badge: "/icons/192",
      data: { url: data.url || "/practice" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = e.notification.data?.url || "/practice";
  e.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of list) {
        try {
          // Cửa sổ chưa do service worker này quản lý thì không chuyển trang được: mở cửa sổ mới
          await c.navigate(target);
          return await c.focus();
        } catch {
          /* thử cửa sổ kế tiếp */
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
