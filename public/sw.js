/* Service worker Violit: cache tài nguyên tĩnh, mẫu thu âm thanh, trang ngoại tuyến khi mất mạng. */
const VERSION = "violit-v7";
const STATIC = `${VERSION}-static`;
const SAMPLES = `${VERSION}-samples`;
const PAGES = `${VERSION}-pages`;
const OFFLINE = "/offline";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE, "/", "/len-day-violin", "/icon.svg"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return; // dữ liệu cá nhân & admin: luôn đi mạng

  // Mẫu thu thật, AudioWorklet & MediaPipe WASM/models: cache-first để dùng offline
  if (url.pathname.startsWith("/samples/") || url.pathname.startsWith("/worklets/") || url.pathname.startsWith("/mediapipe/")) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SAMPLES).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Tài nguyên build bất biến: cache trước
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/icon.svg") {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(STATIC).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // Trang: mạng trước, mất mạng thì lấy bản cache hoặc trang ngoại tuyến
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && ["/", "/giao-trinh", "/len-day-violin"].includes(url.pathname)) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match(OFFLINE))),
    );
  }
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
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
