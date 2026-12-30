import { Children, createContext, isValidElement, memo, useContext, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { PixelRatio, Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import { Fragment } from "react/jsx-runtime";
import { Dialog, Portal } from "./portal";
import { DarkStage, useLight } from "./theme";
import { BTN_RADIUS, inline, palette, resolve, type Env, type Resolved, type Style, type Track } from "./tw";

export type Props = Record<string, unknown> & { className?: string; style?: Style; children?: ReactNode; ref?: Ref<unknown> };

/** Những gì con cần biết về cha: hướng xếp, kiểu chữ kế thừa, đang nằm trong đoạn chữ hay không. */
export type Ctx = { dir: "block" | "row" | "col"; text: Style; inText: boolean; item?: Style; pair?: boolean; cell?: boolean };
export const Parent = createContext<Ctx>({ dir: "block", text: { fontSize: 16, leading: 1.56, fontWeight: "400" }, inText: false });
export const FormCtx = createContext<(() => void) | null>(null);
/** Nhãn bao quanh ô nhập: chạm vào nhãn như chạm vào ô. */
export const LabelCtx = createContext<{ current: (() => void) | null } | null>(null);

/** Khung cuộn ngang gần nhất: khuông nhạc đọc vị trí cuộn để biết khúc nào cần vẽ. */
export type ScrollInfo = { x: number; w: number; staff?: { width: number; scale: number }; watch: Set<() => void> };
export const ScrollX = createContext<ScrollInfo | null>(null);

export function useEnv(disabled = false): Env {
  const { width, height } = useWindowDimensions();
  const light = useLight();
  return useMemo(() => ({ w: width, h: height, light, disabled }), [width, height, light, disabled]);
}

/** iOS không có phông tên "monospace". */
const MONO = Platform.OS === "ios" ? "Menlo" : "monospace";
/** Chữ hệ thống phóng to hơn mức này thì vỡ các hàng nút và thanh nhạc. */
const MAX_FONT = 1.2;
const FAMILY: Record<string, string> = { "400": "BeVietnamPro_400Regular", "500": "BeVietnamPro_500Medium", "600": "BeVietnamPro_600SemiBold", "700": "BeVietnamPro_700Bold" };
export function nativeText(t: Style, light: boolean): Style {
  const { leading, fontWeight, fontFamily, lineHeight, ...rest } = t;
  const size = (t.fontSize as number) ?? 16;
  const serif = fontFamily === "display" && size >= 20;
  const w = String(fontWeight ?? "400");
  const near = w === "bold" || Number(w) >= 700 ? "700" : Number(w) >= 600 ? "600" : Number(w) >= 500 ? "500" : "400";
  const lh = typeof lineHeight === "number" ? (lineHeight <= 4 ? lineHeight * size : lineHeight) : size * ((leading as number) ?? 1.6);
  return {
    color: palette(light).cream,
    ...rest,
    fontSize: size,
    // Dấu tiếng Việt cao: dòng quá sát sẽ bị cắt mất dấu
    lineHeight: Math.round(Math.max(lh, size * 1.22)),
    ...(fontFamily === "monospace" ? { fontFamily: MONO, fontWeight: near } : serif ? { fontFamily: size >= 30 ? "PlayfairDisplay_700Bold" : "PlayfairDisplay_600SemiBold", fontVariant: ["lining-nums", ...((t.fontVariant as string[]) ?? [])] } : { fontFamily: FAMILY[near === "700" ? "600" : near] }),
  };
}

const INLINE = new Set(["span", "b", "strong", "em", "i", "code", "kbd", "small", "sub", "sup", "br", "u", "mark", "a", "abbr", "time"]);
const INLINE_BOX = new Set([...INLINE, "button", "label", "svg", "img", "select", "input"]);
const BOXY = /(^|\s)!?(flex|inline-flex|grid|inline-grid|block|inline-block|absolute|fixed|hidden|chip|btn|h-|w-|p[xy]?-|size-|rounded|bg-|border|truncate)/;
const BLOCKY = /(^|\s)(flex|grid|block|absolute|w-full)(\s|$)/;

type El = { type: { tag?: string }; props: Props };
const tagOf = (n: ReactNode) => (isValidElement(n) ? ((n as unknown as El).type as { tag?: string } | undefined)?.tag : undefined);
export function flat(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  Children.forEach(children, (c) => {
    if (c === null || c === undefined || typeof c === "boolean") return;
    if (isValidElement(c) && c.type === Fragment) out.push(...flat((c.props as Props).children));
    else out.push(c);
  });
  return out;
}
const isText = (n: ReactNode) => typeof n === "string" || typeof n === "number" || typeof n === "bigint";
function isInline(n: ReactNode): boolean {
  if (isText(n)) return true;
  const tag = tagOf(n);
  if (!tag || !INLINE.has(tag)) return false;
  const p = (n as unknown as El).props;
  if (typeof p.className === "string" && BOXY.test(p.className)) return false;
  if (p.style && ("width" in p.style || "display" in p.style || "background" in p.style)) return false;
  return (tag !== "a" || !p.onClick) && flat(p.children).every(isInline);
}
const isInlineBox = (n: ReactNode) => {
  const tag = tagOf(n);
  if (!tag) return !isText(n) ? undefined : false;
  return INLINE_BOX.has(tag) && !BLOCKY.test(String((n as unknown as El).props.className ?? ""));
};

/** JSX của web xuống dòng giữa các đoạn: gom khoảng trắng thừa như trình duyệt. */
/** iOS vẽ ▶ thành biểu tượng màu xanh, nên phải ghi rõ đây là chữ. */
const plain = (s: string) => (Platform.OS === "ios" ? s.replace(/[▶◀](?!\uFE0E)/g, "$&\uFE0E") : s);
const tidy = (n: ReactNode) => (typeof n === "string" ? plain(n.replace(/[ \t]*\n\s*/g, " ")) : n);

/** Sự kiện giống trình duyệt, đủ cho mã dùng chung. */
export function event(e: GestureResponderEvent | null, target: unknown, extra: Style = {}) {
  const n = e?.nativeEvent;
  // Chạm vào nền hộp thoại hay vào phần tử con bên trong: mã web so sánh target với currentTarget
  const outer = (e as { currentTarget?: unknown } | null)?.currentTarget;
  const at = outer && (e as { target?: unknown }).target !== outer ? (e as { target?: unknown }).target : target;
  const ev = {
    defaultPrevented: false, preventDefault() { ev.defaultPrevented = true; }, stopPropagation() {}, persist() {}, target: at, currentTarget: target, clientX: n?.pageX ?? 0, clientY: n?.pageY ?? 0,
    pageX: n?.pageX ?? 0, pageY: n?.pageY ?? 0, pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, buttons: 1, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, detail: 1, nativeEvent: {}, key: "", ...extra,
  };
  return ev;
}

/** `el.textContent = …`: chữ đổi liên tục (đồng hồ tua) mà không qua state của React. */
const setText = new WeakMap<object, (v: string) => void>();
type Node = Record<string, unknown> & { setNativeProps?: (p: Style) => void; measure?: unknown };
/** Thêm cho phần tử native những thuộc tính DOM mà mã web gọi tới. */
export function domify(n: Node | null, env: Env): Node | null {
  if (!n || n.__dom) return n;
  const set = (style: Style) => {
    const s = inline(style, env);
    n.setNativeProps?.({ style: { ...s.box, ...s.text } });
  };
  const add = (k: string, v: unknown) => {
    if (!(k in n)) Object.defineProperty(n, k, { value: v, configurable: true, writable: true });
  };
  Object.defineProperty(n, "__dom", { value: true });
  Object.defineProperty(n, "style", { value: new Proxy({} as Style, { set: (o, k, v) => ((o[k as string] = v), set({ [k as string]: v }), true) }), configurable: true });
  Object.defineProperty(n, "textContent", { set: (v: string) => setText.get(n)?.(v), get: () => "", configurable: true });
  add("setPointerCapture", () => undefined);
  add("releasePointerCapture", () => undefined);
  add("hasPointerCapture", () => true);
  add("setAttribute", () => undefined);
  add("scrollIntoView", () => undefined);
  add("blur", () => undefined);
  add("focus", () => undefined);
  return n;
}
export function giveRef(ref: Ref<unknown> | undefined, v: unknown) {
  if (typeof ref === "function") return ref(v);
  if (ref) (ref as { current: unknown }).current = v;
}

const a11yRole: Record<string, string> = { button: "button", link: "link", tab: "tab", switch: "switch", checkbox: "checkbox", radio: "radio", slider: "adjustable", dialog: "none", alert: "alert", img: "image", progressbar: "progressbar" };
export function a11y(p: Props, tag: string): Style {
  const role = (p.role as string) ?? (tag === "button" ? "button" : tag === "a" ? "link" : /^h[1-4]$/.test(tag) ? "header" : undefined);
  const pick = p["aria-pressed"] ?? p["aria-selected"] ?? p["aria-current"];
  const o: Style = {};
  if (p["aria-label"]) o.accessibilityLabel = p["aria-label"];
  if (role) o.accessibilityRole = a11yRole[role] ?? (role === "header" ? "header" : undefined);
  if (pick !== undefined || p.disabled || p["aria-expanded"] !== undefined)
    o.accessibilityState = { selected: Boolean(pick), disabled: Boolean(p.disabled), ...(p["aria-expanded"] !== undefined && { expanded: Boolean(p["aria-expanded"]) }) };
  if (p["aria-hidden"] === true || p["aria-hidden"] === "true") Object.assign(o, { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" });
  if (p["aria-live"]) o.accessibilityLiveRegion = p["aria-live"] === "off" ? "none" : p["aria-live"];
  return o;
}

const INNER = ["flexDirection", "flexWrap", "alignItems", "justifyContent", "gap", "rowGap", "columnGap", "padding", "paddingHorizontal", "paddingVertical", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight"];
const BASE: Record<string, string> = {
  h1: "text-2xl font-bold font-display", h2: "text-xl font-bold font-display", h3: "font-bold", h4: "font-bold", b: "font-bold", strong: "font-bold", em: "italic", i: "italic",
  code: "font-mono", kbd: "font-mono", th: "font-bold", small: "text-xs",
};
const INHERIT_SIZE = new Set(["h3", "h4", "th"]);

export type BoxProps = { tag: string; p: Props; press?: (e: ReturnType<typeof event>) => void };

export const hairline = (light: boolean) => (light ? "#1F17271f" : "#F6EDDF1f");

function gridRows(kids: ReactNode[], cols: Track[], box: Style, env: Env) {
  const gx = (box.columnGap ?? box.gap ?? 0) as number;
  const gy = (box.rowGap ?? box.gap ?? 0) as number;
  const rows: { node: ReactNode; from: number; span: number }[][] = [];
  let at = cols.length;
  for (const node of kids) {
    const cls = isValidElement(node) ? String((node.props as Props).className ?? "") : "";
    const r = cls ? resolve(cls, env) : null;
    if (r?.display === "none" || r?.srOnly) continue;
    const span = Math.min(cols.length, r?.span ?? 1);
    if (at + span > cols.length) {
      rows.push([]);
      at = 0;
    }
    rows[rows.length - 1].push({ node, from: at, span });
    at += span;
  }
  return (
    <>
      {rows.map((row, i) => {
        const used = row.reduce((a, c) => a + c.span, 0);
        const rest = cols.slice(used);
        return (
          <View key={i} style={{ flexDirection: "row", columnGap: gx, marginTop: i ? gy : 0, alignItems: (box.alignItems as "center") ?? "stretch" }}>
            {row.map((c, k) => {
              const t = cols.slice(c.from, c.from + c.span);
              const fr = t.reduce((a, x) => a + ("fr" in x ? x.fr : 0), 0);
              const px = t.reduce((a, x) => a + ("px" in x ? x.px : 0), 0);
              const max = "auto" in t[0] ? t[0].max : undefined;
              const style: Style = fr ? { flexGrow: fr, flexShrink: 1, flexBasis: (c.span - 1) * gx, minWidth: 0 } : px ? { width: px + (c.span - 1) * gx } : { flexShrink: max ? 1 : 0, maxWidth: max, flexGrow: max ? 1 : 0 };
              return (
                <Item key={(isValidElement(c.node) && c.node.key) || k} cell style={style} item={box.alignItems ? undefined : { flexGrow: 1 }}>
                  {c.node}
                </Item>
              );
            })}
            {rest.map((t, k) => ("fr" in t ? <View key={`x${k}`} style={{ flexGrow: t.fr, flexBasis: 0 }} /> : null))}
          </View>
        );
      })}
    </>
  );
}

function Item({ children, style, item, cell }: { children: ReactNode; style: Style; item?: Style; cell?: boolean }) {
  const up = useContext(Parent);
  const ctx = useMemo<Ctx>(() => ({ dir: "col", text: up.text, inText: false, item, cell }), [up.text, item, cell]);
  return (
    <Parent.Provider value={ctx}>
      <View style={style}>{isText(children) ? <Str>{children}</Str> : children}</View>
    </Parent.Provider>
  );
}

/** Một đoạn chữ kế thừa kiểu chữ của cha. */
export function Str({ children, lines, style }: { children: ReactNode; lines?: number; style?: Style }) {
  const up = useContext(Parent);
  const light = useLight();
  const ctx = useMemo<Ctx>(() => ({ ...up, inText: true, item: undefined }), [up]);
  return (
    <Parent.Provider value={ctx}>
      <Text maxFontSizeMultiplier={MAX_FONT} style={[nativeText(up.text, light), up.dir === "row" && { flexShrink: 1 }, style]} numberOfLines={lines}>
        {children}
      </Text>
    </Parent.Provider>
  );
}

/** Khung `card` chỉ để gom nhóm thì bỏ, dùng khoảng trống thay thế; hàng có nội dung nằm ngang thì ngăn bằng đường kẻ. */
function frameless(cls: string, tappable: boolean, inGrid: boolean): "section" | "row" | null {
  if (!/(^|\s)card(\s|$)/.test(cls) || /(^|\s)!?(relative|absolute|fixed|overflow-|border-|bg-|shadow-|max-w-)|animate-pop/.test(cls)) return null;
  const row = /(^|\s)flex(\s|$)/.test(cls) && !/(^|\s)flex-(wrap|col)(\s|$)/.test(cls) && /(^|\s)(items-|gap-)/.test(cls);
  if (row) return inGrid ? null : "row";
  return tappable ? null : "section";
}

function Box({ tag, p, press }: BoxProps) {
  const up = useContext(Parent);
  const stage = Boolean(p["data-dark-stage"]);
  const outer = useEnv(Boolean(p.disabled));
  const env = useMemo(() => (stage ? { ...outer, light: false } : outer), [outer, stage]);
  const node = useRef<unknown>(null);
  const sx = useRef<ScrollInfo>({ x: 0, w: 0, watch: new Set() }).current;
  const [live, setLive] = useState<string | null>(null);
  const cls = ((BASE[tag] && !(INHERIT_SIZE.has(tag) && false) ? BASE[tag] + " " : "") + ((p.className as string) ?? "")).trim();
  const r: Resolved = resolve(cls, env);
  const st = p.style ? inline(p.style, env) : null;
  const isInl = INLINE.has(tag) || tag === "button" || tag === "label";
  const display = r.display === "block" && isInl && !/(^|\s|:)block(\s|$)/.test(cls) ? "inline" : r.display;

  const pair = /(^|\s)btn-row(\s|$)/.test(cls) && flat(p.children).filter((k) => isValidElement(k) && /(^|\s)btn(\s|$)/.test(String((k.props as Props).className ?? ""))).length > 1;
  const ctx = useMemo<Ctx>(() => {
    const flex = display === "flex" || display === "inline-flex";
    const dir = flex ? (String(r.box.flexDirection ?? "row").startsWith("row") ? "row" : "col") : display === "grid" ? "col" : "block";
    const own: Style = { ...(stage && { color: "#F6EDDF" }), ...r.text, ...st?.text };
    // Thẻ chuyển: chữ và gạch chân, không tô nền
    if (p.role === "tab") Object.assign(own, { color: p["aria-selected"] ? palette(env.light).cream : palette(env.light).muted, fontWeight: p["aria-selected"] ? "600" : "500" });
    if (/^h[1-4]$/.test(tag)) {
      // Tiêu đề nhóm: một cỡ duy nhất, màu chữ chính
      const size = Number(own.fontSize ?? 0);
      if (own.fontFamily === "display" && size >= 18 && size < 34) Object.assign(own, tag === "h1" || tag === "h2" ? { fontSize: 24, lineHeight: 32 } : { fontSize: 20, lineHeight: 28 });
      if (own.color === palette(env.light).gold) delete own.color;
    }
    // Đổi cỡ chữ mà không nói giãn dòng thì dùng tỉ lệ mặc định, không giữ số đo của cha
    const base = own.fontSize !== undefined && own.lineHeight === undefined ? { ...up.text, lineHeight: undefined, leading: own.leading ?? 1.5 } : own.leading !== undefined ? { ...up.text, lineHeight: undefined } : up.text;
    const btn = tag === "button" && own.textAlign === undefined ? { textAlign: "center" } : null;
    return { dir, text: Object.keys(own).length || btn ? { ...base, ...btn, ...own } : up.text, inText: false, pair };
  }, [pair, up.text, r, display, tag, env.light, p.role, p["aria-selected"], JSON.stringify(st?.text ?? null)]);

  // data-web-only: phần chỉ có ích trên web, như nút quay lại đã có sẵn ở thanh đầu trang của ứng dụng
  if (display === "none" || st?.none || r.srOnly || p["data-web-only"] !== undefined || (p["data-app-roomy"] !== undefined && env.h < 800)) return null;

  const raw = live !== null ? [live] : flat(p.children);
  const parts = raw.map(tidy);
  // Các mảnh chữ liền nhau trong JSX ({a}:{b}) là một đoạn chữ duy nhất
  const joined: ReactNode[] = [];
  for (const k of parts) {
    const last = joined.length - 1;
    if ((typeof k === "string" || typeof k === "number") && typeof joined[last] === "string") joined[last] = (joined[last] as string) + k;
    else joined.push(typeof k === "number" ? String(k) : k);
  }
  // Chữ trên nút không kèm mũi tên
  if (press) joined.forEach((k, i) => typeof k === "string" && (joined[i] = k.replace(/^\s*[←→]\s+(?=\S)/, "").replace(/(\S)\s+→\s*$/, "$1")));
  // Khoảng trắng đứng riêng giữa các phần tử của flex/grid thì bỏ, như trình duyệt
  const kids = joined.filter((k) => !(k === " " && joined.length > 1 && display !== "inline" && ctx.dir !== "block"));
  const onlyInline = kids.length > 0 && kids.every(isInline);
  const onPress = press;

  // Chữ lồng trong chữ
  if (up.inText && display === "inline") {
    const own = { ...r.text, ...st?.text };
    const t = nativeText(ctx.text, env.light);
    const bg = r.box.backgroundColor ?? st?.box.backgroundColor;
    return (
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...(own.fontSize ? { fontSize: t.fontSize as number } : null), color: t.color as string, fontFamily: t.fontFamily as string, textDecorationLine: t.textDecorationLine as "none", ...(bg ? { backgroundColor: bg as string } : null) }} onPress={onPress ? (e) => onPress(event(e, null)) : undefined}>
        <Parent.Provider value={{ ...ctx, inText: true }}>
          {Number(r.box.marginLeft ?? 0) >= 4 && "\u00A0"}
          {kids}
          {Number(r.box.marginRight ?? 0) >= 4 && "\u00A0"}
        </Parent.Provider>
      </Text>
    );
  }

  const box: Style = { ...r.box, ...st?.box };
  // Phòng hòa tấu lấp đầy khoảng giữa thanh đầu và thanh dưới
  if (/(^|\s)stage-card(\s|$)/.test(cls)) delete box.maxHeight;
  if (p.role === "tab") {
    for (const k of Object.keys(box)) if (/^(background|border)/.test(k)) delete box[k];
    if (box.flexDirection === "column") for (const k of ["paddingHorizontal", "paddingLeft", "paddingRight"]) delete box[k];
    Object.assign(box, { minHeight: 48, borderBottomWidth: 2, borderColor: p["aria-selected"] ? palette(env.light).cream : "transparent" });
  } else if (p.role === "tablist") {
    for (const k of Object.keys(box)) if (/^(background|border|padding)/.test(k)) delete box[k];
  }
  // Mọi nút có chữ dùng chung một góc bo; chỉ nút biểu tượng tròn (rộng bằng cao) giữ dạng tròn
  if (press && Number(box.borderRadius) > BTN_RADIUS && Number(box.paddingHorizontal ?? box.paddingLeft ?? 0) > 0 && ![box.width, box.minWidth].some((w) => w !== undefined && (w === box.height || w === box.minHeight))) box.borderRadius = BTN_RADIUS;
  const bare = frameless(cls, Boolean(press), Boolean(up.cell));
  if (bare) {
    for (const k of Object.keys(box)) if (/^(padding|background|border)/.test(k)) delete box[k];
    if (bare === "section") box.paddingVertical = 10;
    else Object.assign(box, { paddingVertical: 14, minHeight: 56, borderBottomWidth: 1, borderBottomColor: hairline(env.light) });
  }
  if (box.borderColor && box.borderWidth === undefined && ["Top", "Bottom", "Left", "Right"].every((s) => box[`border${s}Width`] === undefined)) delete box.borderColor;
  else if (!box.borderColor && (box.borderWidth || box.borderTopWidth || box.borderBottomWidth)) box.borderColor = env.light ? "#1f172721" : "#ffffff26";
  // width/height: auto là mặc định
  for (const k of ["width", "height"]) if (box[k] === "auto") delete box[k];

  const flex = display === "flex" || display === "inline-flex";
  if (flex) box.flexDirection ??= "row";
  const cols = display === "grid" ? (st?.cols ?? r.cols) : undefined;
  // .btn-row > .btn trong globals.css: từ hai nút trở lên thì chia đều chiều ngang, một nút thì vừa chữ
  if (up.pair && /(^|\s)btn(\s|$)/.test(cls)) Object.assign(box, { flexGrow: 1, flexShrink: 1, flexBasis: 140 * Math.min(MAX_FONT, Math.max(1, PixelRatio.getFontScale())), paddingHorizontal: Math.min(12, Number(box.paddingHorizontal ?? 12)) });

  if (up.dir === "row") {
    box.flexShrink ??= typeof box.width === "number" || box.minWidth ? 0 : 1;
  } else {
    if (box.flexBasis === 0) box.flexBasis = "auto";
    const auto = (box.marginHorizontal === "auto" || (box.marginLeft === "auto" && box.marginRight === "auto")) && !flexItem(box);
    if (auto) {
      box.alignSelf ??= "center";
      if (box.maxWidth && box.width === undefined) box.width = "100%";
    } else if ((display === "inline-flex" || display === "inline") && up.dir === "block") box.alignSelf ??= up.text.textAlign === "center" ? "center" : up.text.textAlign === "right" ? "flex-end" : "flex-start";
  }
  if (up.item && box.position !== "absolute") for (const [k, v] of Object.entries(up.item)) box[k] ??= v;
  if (p.disabled && tag === "button" && !/disabled:/.test(cls)) box.opacity ??= 0.45;

  // Trình duyệt luôn đặt chữ vào giữa chiều cao của nút
  if (tag === "button" && !flex && !cols) box.justifyContent ??= "center";

  const style = box;
  const lines = r.lines ?? (p.style?.whiteSpace === "nowrap" ? 1 : undefined);
  let body: ReactNode;
  let single = false;

  if (cols && cols.length > 1) {
    body = gridRows(kids, cols, { ...box }, env);
    // gridRows đã tự cách các hàng: để nguyên gap thì khoảng cách bị cộng hai lần
    delete box.gap;
    delete box.rowGap;
  }
  else if (onlyInline && (!flex || kids.length === 1)) {
    single = !flex && !onPress && !hasBox(box) && !p.onPointerDown;
    if (display === "grid" || flex) single = false;
    body = kids;
  } else if (r.divide) {
    body = kids.map((k, i) => (
      <Item key={(isValidElement(k) && k.key) || i} style={i < kids.length - 1 ? { borderBottomWidth: 1, borderBottomColor: env.light && /^#ffffff/i.test(r.divide!) ? "#1f172721" : r.divide } : {}}>
        {k}
      </Item>
    ));
  } else if (display === "grid" && r.rows?.some((x) => "fr" in x)) {
    // Lưới một cột có chia hàng (1fr auto): hàng 1fr lấy hết chỗ còn lại
    body = kids.map((k, i) => {
      const t = r.rows![i];
      const shrinks = t && "auto" in t && t.min === 0;
      return (
        <Item key={(isValidElement(k) && k.key) || i} item={shrinks ? { flexShrink: 1 } : undefined} style={t && "fr" in t ? { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: t.min ?? 0, alignSelf: "stretch" } : { flexShrink: shrinks ? 1 : 0, alignSelf: "stretch" }}>
          {k}
        </Item>
      );
    });
  } else if (flex || display === "grid") body = kids.map((k, i) => (isText(k) ? <Str key={`s${i}`} lines={lines}>{flex && typeof k === "string" ? k.trim() : k}</Str> : k));
  else {
    // Khối thường: các đoạn chữ liền nhau gộp thành một dòng chữ
    const inlineRow = kids.length > 1 && kids.every((k) => isInline(k) || isInlineBox(k) === true || (isInlineBox(k) === undefined && kids.some(isText))) && !onlyInline;
    if (inlineRow) Object.assign(style, { flexDirection: "row", flexWrap: "wrap", alignItems: style.alignItems ?? "center", justifyContent: style.justifyContent ?? (ctx.text.textAlign === "center" ? "center" : undefined), columnGap: style.columnGap ?? 5 });
    const out: ReactNode[] = [];
    let run: ReactNode[] = [];
    const flush = () => {
      if (run.some((x) => !(typeof x === "string" && !x.trim()))) out.push(<Str key={`r${out.length}`} lines={lines}>{run}</Str>);
      run = [];
    };
    for (const k of kids) {
      if (isInline(k)) run.push(k);
      else {
        flush();
        out.push(k);
      }
    }
    flush();
    body = out;
  }

  const ref = (n: unknown) => {
    node.current = domify(n as Node | null, env);
    if (n && p.ref && onlyInline) setText.set(n as object, setLive);
    giveRef(p.ref, node.current);
  };
  const acc = a11y(p, tag);
  const pointer = pointers(p, node);

  let el: ReactNode;
  if (single) {
    el = (
      <Text maxFontSizeMultiplier={MAX_FONT} ref={ref as never} style={[nativeText(ctx.text, env.light), style as object]} numberOfLines={lines} {...acc}>
        <Parent.Provider value={{ ...ctx, inText: true }}>{body}</Parent.Provider>
      </Text>
    );
    return r.fixed ? floating(el, box, p, onPress) : el;
  }
  if (onlyInline && (!flex || kids.length === 1) && !cols) body = <Str lines={lines}>{body}</Str>;
  let inner = <Parent.Provider value={ctx}>{body}</Parent.Provider>;
  if (stage) inner = <DarkStage.Provider value={true}>{inner}</DarkStage.Provider>;

  const scroll = r.scrollY || r.scrollX || style.overflowY === "auto" || style.overflowX === "auto" || style.overflow === "auto";
  if (scroll) {
    const x = !(r.scrollY || style.overflowY === "auto") && (r.scrollX || style.overflowX === "auto");
    const outer: Style = { ...style };
    const content: Style = {};
    for (const k of INNER) if (k in outer) ((content[k] = outer[k]), delete outer[k]);
    delete outer.overflow; delete outer.overflowX; delete outer.overflowY;
    if (!outer.flexGrow) outer.flexGrow = 0;
    // Con `flex-1` lấp đầy khung khi nội dung thấp hơn khung
    if (!x) content.flexGrow = 1;
    if (x) {
      content.minWidth = "100%";
      // ScrollView ngang tự xếp con thành hàng; khối thường của web xếp chồng từ trên xuống
      if (kids.length > 1) content.flexDirection ??= "column";
    }
    el = (
      <ScrollView
        ref={(n) => {
          node.current = n && scrollNode(n as unknown as ScrollNode, sx, { paddingLeft: String(content.paddingLeft ?? content.paddingHorizontal ?? content.padding ?? 0), paddingRight: String(content.paddingRight ?? content.paddingHorizontal ?? content.padding ?? 0), overflowX: x ? "auto" : "hidden", overflowY: x ? "hidden" : "auto" });
          giveRef(p.ref, node.current);
        }}
        horizontal={x}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={outer}
        contentContainerStyle={content}
        scrollEventThrottle={32}
        onLayout={(e) => {
          sx.w = e.nativeEvent.layout.width;
          sx.watch.forEach((f) => f());
        }}
        onScroll={(e) => {
          const n = node.current as ScrollNode | null;
          if (n) n.__at({ x: (sx.x = e.nativeEvent.contentOffset.x), y: e.nativeEvent.contentOffset.y });
          sx.watch.forEach((f) => f());
          (p.onScroll as ((e: unknown) => void) | undefined)?.({ currentTarget: n, target: n });
        }}
        onScrollBeginDrag={() => {
          (node.current as ScrollNode | null)?.dispatchEvent({ type: "touchstart" });
          (p.onTouchMove as ((e: unknown) => void) | undefined)?.(event(null, node.current));
        }}
        onScrollEndDrag={() => (node.current as ScrollNode | null)?.dispatchEvent({ type: "touchend" })}
        {...acc}
      >
        {x ? <ScrollX.Provider value={sx}>{inner}</ScrollX.Provider> : inner}
      </ScrollView>
    );
  } else if (onPress) {
    el = (
      <Pressable ref={ref as never} disabled={Boolean(p.disabled)} onPress={(e) => onPress(event(e, node.current))} style={({ pressed }) => [style as object, pressed && { opacity: 0.65 }]} hitSlop={4} {...pointer} {...(pointer.onTouchStart && /(^|\s)touch-none/.test(cls) ? { cancelable: false, blockNativeResponder: true } : null)} {...acc}>
        {inner}
      </Pressable>
    );
  } else
    el = (
      <View ref={ref as never} style={style} {...pointer} {...acc}>
        {inner}
      </View>
    );
  return r.fixed ? floating(el, box, p, onPress) : el;
}

/** `position: fixed`: phủ kín màn hình thì là hộp thoại, còn lại là thanh nổi. */
function floating(el: ReactNode, box: Style, p: Props, press?: BoxProps["press"]) {
  const full = [box.top, box.left, box.right, box.bottom].every((v) => v === 0) && box.pointerEvents !== "none";
  if (!full) return <Portal>{el}</Portal>;
  const back = () => {
    const key = event(null, null, { type: "keydown", key: "Escape" });
    window.dispatchEvent(key as never);
    document.dispatchEvent(key as never);
    (p.onKeyDown as ((e: unknown) => void) | undefined)?.(key);
    press?.(event(null, null));
  };
  return <Dialog onBack={back}>{el}</Dialog>;
}

const flexItem = (b: Style) => b.position === "absolute";
const hasBox = (b: Style) => Object.keys(b).some((k) => /^(padding|background|border|experimental|height|minHeight|maxHeight|boxShadow|overflow|gap|rowGap|alignItems|justifyContent)/.test(k));

/** onPointer… của web → hệ chạm của React Native (giữ ngón tay kéo ra ngoài vẫn nhận tiếp). */
export function pointers(p: Props, node: { current: unknown }): Style {
  const f = (k: string) => p[k] as ((e: unknown) => void) | undefined;
  if (!f("onPointerDown")) return {};
  const go = (k: string) => (e: GestureResponderEvent) => f(k)?.(event(e, node.current));
  if (!f("onPointerMove") && !f("onPointerUp")) {
    // Chỉ có onPointerDown: phần kéo tiếp theo được mã web nghe trên window
    const win = (type: string) => (e: GestureResponderEvent) => void window.dispatchEvent(event(e, node.current, { type }) as never);
    return {
      ...(!p.onClick && { onStartShouldSetResponder: () => !p.className?.includes("cursor-ew-resize") }),
      onTouchStart: (e: GestureResponderEvent) => f("onPointerDown")?.({ ...event(e, node.current), stopPropagation: () => e.stopPropagation() }),
      onTouchMove: win("pointermove"),
      onTouchEnd: win("pointerup"),
      onTouchCancel: win("pointercancel"),
    };
  }
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => Boolean(f("onPointerMove")),
    onResponderTerminationRequest: () => !f("onPointerMove"),
    onResponderGrant: go("onPointerDown"),
    onResponderMove: go("onPointerMove"),
    onResponderRelease: go("onPointerUp"),
    onResponderTerminate: go(f("onPointerCancel") ? "onPointerCancel" : "onPointerUp"),
  };
}

type ScrollNode = Node & { __s?: boolean; __at: (p: { x: number; y: number }) => void; dispatchEvent: (e: { type: string }) => void };
/** Phần tử cuộn: `scrollTo({ top, left })`, `scrollTop`, `scrollLeft` của web; nhớ vị trí vừa đặt mà không chờ máy báo lại. */
function scrollNode(n: ScrollNode, sx: ScrollInfo, css: Record<string, string>): ScrollNode {
  if (n.__s) return n;
  const native = n as unknown as { scrollTo: (o: object) => void; firstElementChild?: { firstElementChild?: unknown } };
  const go = native.scrollTo.bind(n);
  let pos = { x: 0, y: 0 };
  const to = (x: number, y: number, animated: boolean) => {
    pos = { x: Math.max(0, x), y: Math.max(0, y) };
    go({ ...pos, animated });
  };
  const inner = () => {
    let o: object | null = n;
    while ((o = Object.getPrototypeOf(o))) {
      const d = Object.getOwnPropertyDescriptor(o, "firstElementChild");
      if (d?.get) return (d.get.call(n) as { firstElementChild?: unknown } | null)?.firstElementChild ?? null;
    }
    return null;
  };
  const hub = new Map<string, Set<(e: { type: string }) => void>>();
  // useFollowPlayhead và InteractiveSheet chỉ cần kích thước của khuông nhạc
  const staff = { getBoundingClientRect: () => ({ left: -sx.x, top: 0, width: (sx.staff?.scale ?? 0) * (sx.staff?.width ?? 0), height: (sx.staff?.scale ?? 0) * 160 }) };
  Object.defineProperties(n, {
    __s: { value: true },
    __css: { value: css },
    __at: { value: (p: { x: number; y: number }) => void (pos = p) },
    addEventListener: { value: (k: string, f: (e: { type: string }) => void) => void (hub.get(k) ?? hub.set(k, new Set()).get(k)!).add(f) },
    removeEventListener: { value: (k: string, f: (e: { type: string }) => void) => void hub.get(k)?.delete(f) },
    dispatchEvent: { value: (e: { type: string }) => hub.get(e.type)?.forEach((f) => f(e)) },
    querySelector: { value: (q: string) => (q === "svg" && sx.staff ? staff : null) },
    firstElementChild: { get: inner, configurable: true },
    scrollTo: { value: (a: { top?: number; left?: number; behavior?: string } = {}) => to(a.left ?? pos.x, a.top ?? pos.y, a.behavior === "smooth") },
    scrollTop: { get: () => pos.y, set: (v: number) => to(pos.x, v, false), configurable: true },
    scrollLeft: { get: () => pos.x, set: (v: number) => to(v, pos.y, false), configurable: true },
    style: { value: {} },
    focus: { value: () => undefined },
  });
  return n;
}

export const Host = memo(Box);
