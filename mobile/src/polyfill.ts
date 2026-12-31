/**
 * Những thứ của trình duyệt mà mã dùng chung với web cần tới, viết bằng thành phần native:
 * Web Audio, localStorage, sự kiện ẩn/hiện, và fetch hiểu đường dẫn tương đối của trang web.
 */
import "expo-sqlite/localStorage/install";
import * as Clipboard from "expo-clipboard";
import { AppState, Dimensions, Linking, Platform, Share } from "react-native";
import * as RNAudio from "react-native-audio-api";
import { SITE } from "./config";
import { offlineSongs } from "./lib/offline-songs";
import { readSample } from "./lib/samples";
import { blobAt, installMedia, MemBlob } from "./shims/media";
import { getToken, sessionExpired } from "./lib/session-token";

const g = globalThis as unknown as Record<string, unknown>;

/* ---------- Sự kiện window / document ---------- */

type Fn = (e: { type: string }) => void;
function eventHub() {
  const all = new Map<string, Set<Fn>>();
  return {
    addEventListener: (type: string, fn: Fn) => void (all.get(type) ?? all.set(type, new Set()).get(type)!).add(fn),
    removeEventListener: (type: string, fn: Fn) => void all.get(type)?.delete(fn),
    dispatchEvent: (e: { type: string }) => {
      all.get(e.type)?.forEach((f) => f(e));
      return true;
    },
  };
}
class SimpleEvent {
  constructor(
    readonly type: string,
    init?: { detail?: unknown },
  ) {
    this.detail = init?.detail;
  }
  detail: unknown;
}
g.Event ??= SimpleEvent;
g.CustomEvent ??= SimpleEvent;

const win = (g.window ?? g) as Record<string, unknown>;
if (typeof win.addEventListener !== "function") Object.assign(win, eventHub());
if (g.window !== win) g.window = win;
/** Máy cảm ứng: mã âm thanh dựa vào đây để giữ ít mẫu đàn hơn trong bộ nhớ. */
win.matchMedia = (q: string) => ({ matches: /coarse/.test(q) || (/orientation: landscape/.test(q) && Dimensions.get("window").width > Dimensions.get("window").height), addEventListener() {}, removeEventListener() {} });

/** Phần tử tạm cho mã dựng hình; phần tử thật do React Native giữ. */
const fake = (): Record<string, unknown> => ({ style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {}, addEventListener() {}, removeEventListener() {}, append() {}, appendChild() {}, remove() {}, click() {}, contains: () => false });
// eslint-disable-next-line @typescript-eslint/no-require-imports
const canvas = () => require("./dom/canvas") as typeof import("./dom/canvas");

const doc = {
  title: "",
  cookie: "",
  referrer: "",
  activeElement: null,
  body: fake(),
  head: fake(),
  documentElement: fake(),
  createElement: (tag: string) => (tag === "canvas" ? canvas().offscreenCanvas() : fake()),
  createElementNS: (_: string, tag: string) => (tag === "path" ? canvas().measurePath() : tag === "canvas" ? canvas().offscreenCanvas() : fake()),
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  ...eventHub(),
  get hidden() {
    return AppState.currentState !== "active";
  },
  get visibilityState() {
    return AppState.currentState === "active" ? "visible" : "hidden";
  },
};
AppState.addEventListener("change", () => doc.dispatchEvent({ type: "visibilitychange" }));

/* ---------- Đo đạc và tiện ích của trình duyệt ---------- */

type Rect = { width: number; height: number };
type Measurable = { getBoundingClientRect?: () => Rect; __css?: Record<string, string> };
/** Theo dõi kích thước bằng cách hỏi lại 5 lần mỗi giây; mỗi màn hình chỉ có vài phần tử cần. */
g.ResizeObserver = class {
  private seen = new Map<Measurable, string>();
  private timer = 0;
  constructor(private cb: (entries: unknown[], o: unknown) => void) {}
  private look = () => {
    if (doc.hidden) return; // chạy nền thì không ai nhìn, nhường máy cho âm thanh
    let moved = false;
    for (const [el, old] of this.seen) {
      const r = el.getBoundingClientRect?.();
      const now = r ? `${Math.round(r.width)}x${Math.round(r.height)}` : "";
      if (now !== old) [moved] = [true, this.seen.set(el, now)];
    }
    if (moved) this.cb([], this);
  };
  observe(el: Measurable) {
    this.seen.set(el, "?");
    if (!this.timer) this.timer = setInterval(this.look, 200) as unknown as number;
    setTimeout(this.look, 0);
  }
  unobserve(el: Measurable) {
    this.seen.delete(el);
  }
  disconnect() {
    this.seen.clear();
    clearInterval(this.timer);
    this.timer = 0;
  }
};
/** Phần tử có nằm trong màn hình không: đo lại vài lần mỗi giây vì React Native không báo việc này. */
g.IntersectionObserver = class {
  private seen = new Map<Measurable, boolean | null>();
  private timer = 0;
  private margin: number;
  constructor(private cb: (e: { isIntersecting: boolean; target: Measurable }[], o: unknown) => void, o?: { rootMargin?: string }) {
    this.margin = parseFloat(o?.rootMargin ?? "0") || 0;
  }
  private look = () => {
    if (doc.hidden) return;
    const h = Dimensions.get("window").height;
    const out: { isIntersecting: boolean; target: Measurable }[] = [];
    for (const [el, old] of this.seen) {
      const r = el.getBoundingClientRect?.() as { top?: number; height: number } | undefined;
      const now = !r || r.top === undefined || (r.height > 0 && r.top < h + this.margin && r.top + r.height > -this.margin);
      if (now !== old) {
        this.seen.set(el, now);
        out.push({ isIntersecting: now, target: el });
      }
    }
    if (out.length) this.cb(out, this);
  };
  observe(el: Measurable) {
    this.seen.set(el, null);
    if (!this.timer) this.timer = setInterval(this.look, 250) as unknown as number;
  }
  unobserve(el: Measurable) {
    this.seen.delete(el);
  }
  disconnect() {
    this.seen.clear();
    clearInterval(this.timer);
    this.timer = 0;
  }
};
g.getComputedStyle = (el: Measurable) => el.__css ?? { paddingLeft: "0", paddingRight: "0", overflowX: "visible", overflowY: "visible" };
Object.defineProperties(win, {
  innerWidth: { get: () => Dimensions.get("window").width, configurable: true },
  innerHeight: { get: () => Dimensions.get("window").height, configurable: true },
  devicePixelRatio: { get: () => Dimensions.get("window").scale, configurable: true },
});
win.scrollTo = () => win.dispatchEvent && (win.dispatchEvent as (e: unknown) => void)({ type: "violit:scrolltop" });
win.open = (u: string) => void Linking.openURL(u);
g.location ??= { origin: SITE, href: SITE + "/", pathname: "/", search: "", hash: "", assign() {}, replace() {}, reload() {} };
win.location = g.location;
Object.assign((g.navigator ??= {}) as object, {
  onLine: true,
  clipboard: { writeText: (s: string) => Clipboard.setStringAsync(s) },
  share: async ({ url, title, text }: { url?: string; title?: string; text?: string }) => {
    const r = await Share.share({ message: [text ?? title, url].filter(Boolean).join("\n"), title });
    if (r.action === Share.dismissedAction) throw new DOMException("dismissed", "AbortError");
  },
});

/* ---------- Web Audio ---------- */

/** Đường cong nén mềm: dưới 0,7 giữ nguyên, trên đó uốn dần về 1 để loa không vỡ tiếng. */
const softCurve = (() => {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 1;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
  }
  return c;
})();
const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {} });

/** react-native-audio-api chưa có DynamicsCompressor: thay bằng WaveShaper chống vỡ tiếng. */
function compressor(this: InstanceType<typeof RNAudio.BaseAudioContext>) {
  const node = this.createWaveShaper();
  node.curve = softCurve;
  return Object.assign(node, { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), reduction: 0 });
}
const proto = RNAudio.BaseAudioContext.prototype as unknown as Record<string, unknown>;
proto.createDynamicsCompressor = compressor;
proto.addEventListener = function (this: { onstatechange: (() => void) | null }, type: string, fn: () => void) {
  if (type === "statechange") this.onstatechange = fn;
};
/**
 * iPhone: "interactive" xin bộ đệm 128 mẫu (chưa tới 3 ms). Khi ứng dụng chạy nền, iOS giảm tốc bộ xử lý nên không kịp
 * tính từng mẩu ngắn như vậy và tiếng bị rè. "balanced" là 1024 mẫu (khoảng 21 ms), độ trễ này đã được trừ khi vẽ con trỏ và chấm nhịp.
 */
class AppAudioContext extends RNAudio.AudioContext {
  constructor(o?: ConstructorParameters<typeof RNAudio.AudioContext>[0]) {
    super(Platform.OS === "ios" ? { ...o, latencyHint: "balanced" } : o);
  }
}
g.AudioContext = AppAudioContext;
g.OfflineAudioContext = RNAudio.OfflineAudioContext;

installMedia();

/* ---------- fetch ---------- */

const nativeFetch = globalThis.fetch;
const bytesResponse = (b: Uint8Array) => ({
  ok: true,
  status: 200,
  body: null,
  headers: new Headers(),
  arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
  text: async () => new TextDecoder().decode(b),
  json: async () => JSON.parse(new TextDecoder().decode(b)),
  blob: async () => new MemBlob([b]),
});

/** `/samples/…` đọc từ gói ứng dụng; đường dẫn tương đối khác gửi tới máy chủ Violit kèm mã phiên. */
globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("blob:")) {
    const b = blobAt(url);
    return b ? { ...bytesResponse(b.data), blob: async () => b } : { ...bytesResponse(new Uint8Array()), ok: false, status: 404 };
  }
  if (!url.startsWith("/")) return nativeFetch(input, init);
  if (url.startsWith("/samples/")) {
    const b = await readSample(url);
    return b ? bytesResponse(b) : { ...bytesResponse(new Uint8Array()), ok: false, status: 404 };
  }
  const headers = new Headers(init.headers);
  const body = init.body as unknown;
  if (body instanceof MemBlob && body.type && !headers.has("Content-Type")) headers.set("Content-Type", body.type);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  headers.set("x-lang", localStorage.getItem("lang") === "vi" ? "vi" : "en");
  const read = !init.method || init.method === "GET";
  const send = () => nativeFetch(SITE + url, { ...init, ...(body instanceof MemBlob && { body: body.data as unknown as BodyInit }), headers, credentials: "omit" }).catch((e: Error) => {
    // Trình duyệt báo mất mạng bằng TypeError, thư viện của Expo thì không
    throw init.signal?.aborted || e instanceof TypeError ? e : new TypeError(e?.message ?? "Network request failed");
  });
  const res = await (read ? send().catch((e) => offlineSongs(url) ?? Promise.reject(e)) : send());
  if (res.status === 401 && token && token === getToken()) sessionExpired();
  // Vừa lưu xong thì số liệu trên các màn hình đang mở phải đổi theo
  if (!read && res.ok) (win.dispatchEvent as (e: unknown) => void)({ type: "violit:saved" });
  return res;
}) as typeof fetch;

// Đặt sau cùng: nhiều thư viện coi có `document` nghĩa là đang chạy trên web
g.document ??= doc;
