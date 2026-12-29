import { BlurStyle, ClipOp, matchFont, PaintStyle, Skia, SkiaPictureView, StrokeCap, TileMode, AlphaType, ColorType, type SkCanvas, type SkFont, type SkImage, type SkPaint, type SkPath, type SkPathBuilder, type SkPicture, type SkShader } from "@shopify/react-native-skia";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { useImperativeHandle, useMemo, useRef, useState } from "react";
import { PixelRatio, View } from "react-native";
import { a11y, pointers, useEnv, type Props } from "./core";
import { inline, resolve, type Style } from "./tw";

/** Canvas 2D của web vẽ bằng Skia. Mỗi lần xóa hoặc vẽ khung mới tạo một "ảnh lệnh vẽ" rồi giao cho máy hiển thị. */

const deg = (r: number) => (r * 180) / Math.PI;
class Gradient {
  private stops: [number, string][] = [];
  constructor(
    private x: number,
    private y: number,
    private r: number,
  ) {}
  addColorStop(at: number, color: string) {
    this.stops.push([at, color]);
  }
  shader(): SkShader {
    return Skia.Shader.MakeRadialGradient({ x: this.x, y: this.y }, this.r, this.stops.map((s) => Skia.Color(s[1])), this.stops.map((s) => s[0]), TileMode.Clamp);
  }
}
class NativePath {
  readonly path: SkPath;
  constructor(d: string) {
    this.path = Skia.Path.MakeFromSVGString(d) ?? Skia.PathBuilder.Make().build();
  }
}
(globalThis as unknown as Record<string, unknown>).Path2D ??= NativePath;

const fonts = new Map<string, SkFont>();
function fontOf(css: string): SkFont {
  let f = fonts.get(css);
  if (!f) {
    const m = /(\d{3}|bold)?\s*([\d.]+)px/.exec(css);
    f = matchFont({ fontFamily: "sans-serif", fontSize: Number(m?.[2] ?? 12), fontWeight: Number(m?.[1] ?? 400) >= 600 ? "bold" : "normal" });
    fonts.set(css, f);
  }
  return f;
}

type Paintish = string | Gradient;
class Context2D {
  fillStyle: Paintish = "#000";
  strokeStyle: Paintish = "#000";
  lineWidth = 1;
  lineCap: "butt" | "round" | "square" = "butt";
  globalAlpha = 1;
  font = "10px sans-serif";
  textAlign: "left" | "center" | "right" = "left";
  textBaseline = "alphabetic";
  shadowColor = "transparent";
  shadowBlur = 0;
  private stack: Style[] = [];
  private shape: SkPathBuilder = Skia.PathBuilder.Make();
  constructor(
    private surface: () => SkCanvas,
    private clear: () => void,
  ) {}
  private paint(stroke: boolean): SkPaint {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    const s = stroke ? this.strokeStyle : this.fillStyle;
    if (typeof s === "string") p.setColor(Skia.Color(s));
    else p.setShader(s.shader());
    if (this.globalAlpha < 1) p.setAlphaf(p.getAlphaf() * this.globalAlpha);
    if (stroke) {
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeWidth(this.lineWidth);
      p.setStrokeCap({ butt: StrokeCap.Butt, round: StrokeCap.Round, square: StrokeCap.Square }[this.lineCap]);
    }
    return p;
  }
  private put(path: SkPath, stroke: boolean) {
    const p = this.paint(stroke);
    if (this.shadowBlur > 0) {
      const glow = p.copy();
      glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, this.shadowBlur / 2, true));
      this.surface().drawPath(path, glow);
    }
    this.surface().drawPath(path, p);
  }
  save() {
    const { fillStyle, strokeStyle, lineWidth, lineCap, globalAlpha, font, textAlign, textBaseline, shadowColor, shadowBlur } = this;
    this.stack.push({ fillStyle, strokeStyle, lineWidth, lineCap, globalAlpha, font, textAlign, textBaseline, shadowColor, shadowBlur });
    this.surface().save();
  }
  restore() {
    const s = this.stack.pop();
    if (s) Object.assign(this, s);
    this.surface().restore();
  }
  scale(x: number, y: number) {
    this.surface().scale(x, y);
  }
  translate(x: number, y: number) {
    this.surface().translate(x, y);
  }
  clearRect() {
    this.clear();
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.surface().drawRect(Skia.XYWHRect(x, y, w, h), this.paint(false));
  }
  beginPath() {
    this.shape = Skia.PathBuilder.Make();
  }
  closePath() {
    this.shape.close();
  }
  moveTo(x: number, y: number) {
    this.shape.moveTo(x, y);
  }
  lineTo(x: number, y: number) {
    this.shape.lineTo(x, y);
  }
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number) {
    this.shape.cubicTo(a, b, c, d, x, y);
  }
  arc(x: number, y: number, r: number, from: number, to: number) {
    if (Math.abs(to - from) >= Math.PI * 2 - 0.001) this.shape.addCircle(x, y, r);
    else this.shape.arcToOval(Skia.XYWHRect(x - r, y - r, r * 2, r * 2), deg(from), deg(to - from), false);
  }
  roundRect(x: number, y: number, w: number, h: number, r: number) {
    const k = Math.min(r, w / 2, h / 2);
    this.shape.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), k, k));
  }
  fill(p?: NativePath) {
    this.put(p?.path ?? this.shape.build(), false);
  }
  stroke(p?: NativePath) {
    this.put(p?.path ?? this.shape.build(), true);
  }
  clip(p?: NativePath) {
    this.surface().clipPath(p?.path ?? this.shape.build(), ClipOp.Intersect, true);
  }
  createRadialGradient(_x0: number, _y0: number, _r0: number, x: number, y: number, r: number) {
    return new Gradient(x, y, r);
  }
  measureText(s: string) {
    return { width: fontOf(this.font).measureText(s).width };
  }
  fillText(s: string, x: number, y: number) {
    const f = fontOf(this.font);
    // Phông của máy không có ký hiệu kéo vĩ xuống nên vẽ thẳng bằng nét
    if (s === "⊓") {
      const k = f.getSize() * 0.36;
      const left = this.textAlign === "center" ? x - k : this.textAlign === "left" ? x : x - k * 2;
      const mid = this.textBaseline === "middle" ? y : y - k;
      const p = this.paint(false);
      for (const [a, b, w, h] of [[0, -k, k * 2, k * 0.55], [0, -k, k * 0.3, k * 2], [k * 1.7, -k, k * 0.3, k * 2]]) this.surface().drawRect(Skia.XYWHRect(left + a, mid + b, w, h), p);
      return;
    }
    const w = this.textAlign === "left" ? 0 : f.measureText(s).width;
    const m = f.getMetrics();
    this.surface().drawText(s, x - (this.textAlign === "center" ? w / 2 : w), this.textBaseline === "middle" ? y - (m.ascent + m.descent) / 2 : y, this.paint(false), f);
  }
  /** Chép một góc của khung 3D sang ô nhỏ. */
  drawImage(src: GlCanvas | { image?: SkImage }, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) {
    const img = src instanceof GlCanvas ? src.grab(sx, sy, sw, sh) : src.image;
    if (!img) return;
    const c = this.surface();
    c.save();
    if (src instanceof GlCanvas) {
      // OpenGL đọc từ dưới lên
      c.translate(0, dh);
      c.scale(1, -1);
    }
    c.drawImageRect(img, Skia.XYWHRect(0, 0, img.width(), img.height()), Skia.XYWHRect(dx, dy, dw, dh), Skia.Paint());
    c.restore();
  }
}

/** Phần chung của canvas hiện trên màn hình và canvas chạy ngầm. */
class Canvas2D {
  private _w = 300;
  private _h = 150;
  private rec = Skia.PictureRecorder();
  private cv: SkCanvas | null = null;
  private last: SkPicture | null = null;
  private ctx: Context2D | null = null;
  private queued = false;
  show: ((p: SkPicture, w: number, h: number) => void) | null = null;
  style: Style = {};
  get width() {
    return this._w;
  }
  set width(v: number) {
    this._w = v;
    this.reset();
  }
  get height() {
    return this._h;
  }
  set height(v: number) {
    this._h = v;
    this.reset();
  }
  private reset() {
    this.cv = null;
    this.last = null;
    this.rec = Skia.PictureRecorder();
  }
  getContext(kind: string) {
    if (kind !== "2d") return null;
    const open = () => {
      if (!this.cv) {
        this.cv = this.rec.beginRecording(Skia.XYWHRect(0, 0, this._w, this._h));
        // Vẽ tiếp lên hình cũ, trừ khi khung hình này đã xóa sạch
        if (this.last) this.cv.drawPicture(this.last);
      }
      if (!this.queued) {
        this.queued = true;
        queueMicrotask(() => {
          this.queued = false;
          this.flush();
        });
      }
      return this.cv;
    };
    return (this.ctx ??= new Context2D(open, () => {
      this.reset();
      open();
    }));
  }
  private flush() {
    if (!this.cv) return;
    const pic = this.rec.finishRecordingAsPicture();
    this.cv = null;
    this.rec = Skia.PictureRecorder();
    // Mỗi khung hình của trò chơi tô kín nền trước: không giữ hình cũ để chuỗi lệnh không dài mãi
    this.last = this.show && this.frames++ > 0 ? null : pic;
    this.show?.(pic, this._w, this._h);
  }
  private frames = 0;
  /** Điểm ảnh RGBA cho kết cấu 3D. */
  pixels(): Uint8Array {
    this.flush();
    const s = Skia.Surface.Make(this._w, this._h)!;
    if (this.last) s.getCanvas().drawPicture(this.last);
    s.flush();
    const px = s.makeImageSnapshot().makeNonTextureImage()!.readPixels(0, 0, { width: this._w, height: this._h, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
    return px as Uint8Array;
  }
  toDataURL() {
    return "";
  }
  addEventListener() {}
  removeEventListener() {}
}
export const offscreenCanvas = () => new Canvas2D();

/** <path> ngoài màn hình, để đo và lấy điểm dọc theo nét. */
export function measurePath() {
  let d = "";
  const contour = () => Skia.ContourMeasureIter(Skia.Path.MakeFromSVGString(d)!, false, 1).next()!;
  let c: ReturnType<typeof contour> | null = null;
  return {
    setAttribute: (_: string, v: string) => ((d = v), (c = null)),
    getTotalLength: () => (c ??= contour()).length(),
    getPointAtLength: (at: number) => (c ??= contour()).getPosTan(at)[0],
  };
}

/** Canvas WebGL: vỏ bọc quanh ngữ cảnh của expo-gl, đủ cho three.js. */
class GlCanvas {
  width = 1;
  height = 1;
  style: Style = {};
  ready: Promise<void>;
  private ok!: () => void;
  private gl: ExpoWebGLRenderingContext | null = null;
  private grabbed = 0;
  /** Thời gian tối thiểu giữa hai khung hình (ms), tự tăng khi GPU không theo kịp. */
  frameGap = 1;
  private frames = 0;
  rect: () => { width: number; height: number } = () => ({ width: 0, height: 0 });
  constructor() {
    this.ready = new Promise((r) => (this.ok = r));
  }
  attach(gl: ExpoWebGLRenderingContext) {
    this.gl = gl;
    // Khung vẽ của máy có cỡ cố định; three.js đặt width/height thì chỉ được nhận đúng cỡ này
    Object.defineProperty(this, "width", { get: () => gl.drawingBufferWidth, set() {} });
    Object.defineProperty(this, "height", { get: () => gl.drawingBufferHeight, set() {} });
    let due = false;
    const present = () => {
      if (due) return;
      due = true;
      queueMicrotask(() => {
        due = false;
        gl.endFrameEXP();
        // Lệnh vẽ được xếp hàng cho luồng GPU. Thỉnh thoảng chờ hàng đợi cạn để biết GPU mất bao lâu,
        // không thì máy yếu dồn hàng trăm khung hình và cả ứng dụng đứng lại.
        if (++this.frames % 8 && this.frames > 3) return;
        const t = performance.now();
        gl.getError();
        const cost = performance.now() - t;
        this.frameGap = cost > 14 ? Math.min(400, cost * 1.6) : Math.max(1, this.frameGap * 0.6);
      });
    };
    const g = gl as unknown as Record<string, (...a: unknown[]) => unknown>;
    for (const k of ["drawArrays", "drawElements", "clear"]) {
      const f = g[k].bind(gl);
      g[k] = (...a) => (present(), f(...a));
    }
    // Kết cấu lấy từ canvas: đổi sang mảng điểm ảnh
    for (const k of ["texImage2D", "texSubImage2D"]) {
      const f = g[k].bind(gl);
      const n = k === "texImage2D" ? 6 : 7;
      g[k] = (...a) => {
        const s = a[n - 1];
        if (a.length !== n || !(s instanceof Canvas2D)) return f(...a);
        const px = flip(s.pixels(), s.width);
        return k === "texImage2D" ? f(a[0], a[1], a[2], s.width, s.height, 0, a[3], a[4], px) : f(a[0], a[1], a[2], a[3], s.width, s.height, a[4], a[5], px);
      };
    }
    const store = g.pixelStorei.bind(gl);
    g.pixelStorei = (k, v) => (k === gl.UNPACK_FLIP_Y_WEBGL || k === gl.UNPACK_ALIGNMENT ? store(k, k === gl.UNPACK_FLIP_Y_WEBGL ? false : v) : undefined);
    this.ok();
  }
  getContext(kind: string) {
    return kind === "webgl2" ? this.gl : null;
  }
  /** Đọc điểm ảnh khá tốn nên mỗi ô nhỏ chỉ vẽ lại vài lần mỗi giây. */
  resting = () => performance.now() - this.grabbed < Math.max(180, this.frameGap * 8);
  grab(x: number, _y: number, w: number, h: number): SkImage | null {
    if (!this.gl) return null;
    this.grabbed = performance.now();
    const [pw, ph] = [Math.floor(w), Math.floor(h)];
    const px = new Uint8Array(pw * ph * 4);
    this.gl.readPixels(x, 0, pw, ph, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
    return Skia.Image.MakeImage({ width: pw, height: ph, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Opaque }, Skia.Data.fromBytes(px), pw * 4);
  }
  getBoundingClientRect() {
    return this.rect();
  }
  setPointerCapture() {}
  addEventListener() {}
  removeEventListener() {}
}
/** Kết cấu 3D tính gốc ở mép dưới. */
function flip(px: Uint8Array, w: number): Uint8Array {
  const row = w * 4;
  const out = new Uint8Array(px.length);
  for (let y = 0, h = px.length / row; y < h; y++) out.set(px.subarray(y * row, (y + 1) * row), (h - 1 - y) * row);
  return out;
}

type SkiaApi = { setJsiProperty: (id: number, k: string, v: unknown) => void; requestRedraw: (id: number) => void };

const GL_SCALE = Math.max(1, PixelRatio.get() / 2);

export function CanvasHost({ p }: { p: Props }) {
  const env = useEnv();
  const r = resolve(String(p.className ?? ""), env);
  const box: Style = { ...r.box, ...inline(p.style, env).box };
  const is3d = Boolean(p["data-gl"]);
  const size = useRef({ width: 0, height: 0 });
  const view = useRef<SkiaPictureView>(null);
  const [first, setFirst] = useState<SkPicture | undefined>();
  const el = useMemo(() => {
    if (is3d) return new GlCanvas();
    const c = new Canvas2D();
    if (p.width) c.width = Number(p.width);
    if (p.height) c.height = Number(p.height);
    let shown = false;
    c.show = (pic, w, h) => {
      // Hình vẽ theo kích thước riêng của canvas, co giãn cho vừa khung như trình duyệt
      const rec = Skia.PictureRecorder();
      const cv = rec.beginRecording(Skia.XYWHRect(0, 0, 4096, 4096));
      if (size.current.width) cv.scale(size.current.width / w, size.current.height / h);
      cv.drawPicture(pic);
      const fit = rec.finishRecordingAsPicture();
      const api = (globalThis as unknown as { SkiaViewApi?: SkiaApi }).SkiaViewApi;
      const id = view.current?.nativeId;
      if (!shown || !api || id === undefined) {
        shown = true;
        setFirst(fit);
      } else {
        api.setJsiProperty(id, "picture", fit);
        api.requestRedraw(id);
      }
    };
    return c;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const target = useRef<unknown>(el);
  useImperativeHandle(p.ref as React.Ref<unknown>, () => {
    const rect = () => ({ ...size.current, left: 0, top: 0, right: size.current.width, bottom: size.current.height, x: 0, y: 0 });
    Object.defineProperties(el, {
      clientWidth: { get: () => size.current.width, configurable: true },
      clientHeight: { get: () => size.current.height, configurable: true },
      getBoundingClientRect: { value: rect, configurable: true },
      setPointerCapture: { value: () => undefined, configurable: true },
    });
    return el;
  });
  return (
    <View
      style={box}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        size.current = { width, height };
      }}
      {...pointers(p, target)}
      {...a11y(p, "canvas")}
    >
      {el instanceof GlCanvas ? (
        <GLView
          // Màn hình rất nét thì vẽ ở mật độ 2x rồi phóng lên, như bản web
          style={GL_SCALE === 1 ? { flex: 1 } : { width: `${100 / GL_SCALE}%`, height: `${100 / GL_SCALE}%`, transformOrigin: "0% 0%", transform: [{ scale: GL_SCALE }] }}
          msaaSamples={4} onContextCreate={(gl) => el.attach(gl)} />
      ) : (
        <SkiaPictureView ref={view} style={{ flex: 1 }} picture={first} />
      )}
    </View>
  );
}
