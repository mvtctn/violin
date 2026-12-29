import { createContext, isValidElement, useContext, useMemo, useRef, type ReactNode } from "react";
import { View, type GestureResponderEvent } from "react-native";
import * as S from "react-native-svg";
import { a11y, domify, event, flat, giveRef, Parent, useEnv, type Props } from "./core";
import { hosts } from "./registry";
import { cssColor, palette, resolve, type Env, type Style } from "./tw";

/** SVG của web → react-native-svg. Hiệu ứng CSS và bộ lọc (bóng đổ, nhiễu vân gỗ) được bỏ qua. */
const EnvCtx = createContext<Env | null>(null);
const SKIP = /^(className|style|ref|key|children|filter|vectorEffect|xmlns|aria-|role|data-|onMouse|onPointer|onClick|tabIndex|pointerEvents|shapeRendering|transformBox|suppress|focusable|title)/;
const num = (v: unknown) => (typeof v === "string" && /^-?[\d.]+$/.test(v) ? Number(v) : v);

/** `style` trên phần tử SVG: thuộc tính vẽ và transform kiểu CSS. */
function fromStyle(style: Style | undefined, env: Env): Style {
  if (!style) return {};
  const o: Style = {};
  for (const [k, v] of Object.entries(style)) {
    if (["fill", "stroke", "opacity", "strokeWidth", "strokeDasharray", "strokeDashoffset", "fillOpacity", "strokeOpacity", "fontSize", "fontWeight"].includes(k)) o[k] = typeof v === "string" ? cssColor(v, env.light) : v;
    if (k === "transform" && typeof v === "string") {
      const [ox, oy] = String(style.transformOrigin ?? "0 0").split(/\s+/).map((x) => parseFloat(x) || 0);
      const t = v.replace(/px|deg/g, "").replace(/translateX\(([^)]+)\)/g, "translate($1 0)").replace(/translateY\(([^)]+)\)/g, "translate(0 $1)");
      o.transform = ox || oy ? `translate(${ox} ${oy}) ${t} translate(${-ox} ${-oy})` : t;
    }
  }
  return o;
}
function clean(p: Props, env: Env): Style {
  const o: Style = {};
  for (const [k, v] of Object.entries(p)) {
    if (SKIP.test(k) || v === undefined || v === null) continue;
    o[k] = typeof v === "string" && /var\(--color|color-mix/.test(v) ? cssColor(v, env.light) : k === "d" || k === "viewBox" || k === "points" || k === "transform" || k === "id" ? v : num(v);
  }
  if (typeof p.className === "string" && p.className) {
    const r = resolve(p.className, env);
    if (r.stroke) o.stroke = r.stroke;
    if (r.fill) o.fill = r.fill;
    if (r.text.color && (o.fill === "currentColor" || o.fill === undefined)) o.color = r.text.color;
    if (r.box.opacity !== undefined) o.opacity = r.box.opacity;
    if (r.display === "none") o.display = "none";
  }
  Object.assign(o, fromStyle(p.style, env));
  if (typeof p.onClick === "function") o.onPress = (e: GestureResponderEvent) => (p.onClick as (e: unknown) => void)(event(e, null));
  return o;
}

const shape = (tag: string, C: React.ComponentType<never>) => {
  const Comp = C as unknown as React.ComponentType<Style & { children?: ReactNode }>;
  const El = (p: Props) => {
    const env = useContext(EnvCtx)!;
    const o = clean(p, env);
    if (o.display === "none") return null;
    if (p.filter) {
      // Hình chỉ để bộ lọc vẽ vân lên: không có bộ lọc thì bỏ, nếu không sẽ thành mảng đen
      if (p.fill === undefined && tag !== "g") return null;
      // Mảng làm mờ không nhòe được thì vẽ nhạt đi cho khỏi lộ viền
      if (tag === "ellipse") o.opacity = Number(o.opacity ?? 1) * 0.6;
    }
    return <Comp {...o}>{p.children}</Comp>;
  };
  El.tag = tag;
  hosts[tag] = El as never;
};
shape("g", S.G as never);
shape("path", S.Path as never);
shape("circle", S.Circle as never);
shape("ellipse", S.Ellipse as never);
shape("rect", S.Rect as never);
shape("line", S.Line as never);
shape("polyline", S.Polyline as never);
shape("polygon", S.Polygon as never);
shape("defs", S.Defs as never);
// react-native-svg đọc thẳng thuộc tính của <Stop> con, nên con phải là chính lớp Stop với số và màu đã đổi
for (const [tag, C] of [["linearGradient", S.LinearGradient], ["radialGradient", S.RadialGradient]] as const) {
  const G = C as unknown as React.ComponentType<Style & { children?: ReactNode }>;
  const El = (p: Props) => {
    const env = useContext(EnvCtx)!;
    return <G {...clean(p, env)}>{flat(p.children).map((c, i) => (isValidElement(c) ? <S.Stop key={i} {...(clean(c.props as Props, env) as object)} /> : null))}</G>;
  };
  hosts[tag] = Object.assign(El, { tag }) as never;
}
shape("clipPath", S.ClipPath as never);
shape("pattern", S.Pattern as never);
shape("mask", S.Mask as never);
shape("use", S.Use as never);
shape("tspan", S.TSpan as never);

hosts.stop = Object.assign(S.Stop as never as object, { tag: "stop" }) as never;
for (const t of ["animate", "animateTransform", "filter", "feDropShadow", "feTurbulence", "feColorMatrix", "feGaussianBlur", "feComposite", "feBlend", "title", "desc"]) hosts[t] = Object.assign(() => null, { tag: t }) as never;

function SvgText(p: Props) {
  const env = useContext(EnvCtx)!;
  const o = clean(p, env);
  const music = /Noto Music/.test(String(p.fontFamily ?? ""));
  const w = Number(o.fontWeight ?? 400);
  delete o.fontWeight;
  const text = flat(p.children).map((c) => (typeof c === "string" ? c.replace(/\s*\n\s*/g, "") : c));
  return (
    <S.Text fill={palette(env.light).cream} {...o} fontFamily={music ? "NotoMusic_400Regular" : w >= 600 ? "BeVietnamPro_700Bold" : "BeVietnamPro_400Regular"}>
      {text.every((c) => !isValidElement(c)) ? text.join("") : text}
    </S.Text>
  );
}
SvgText.tag = "text";
hosts.text = SvgText as never;

function Svg(p: Props) {
  const env = useEnv();
  const up = useContext(Parent);
  const node = useRef<unknown>(null);
  const r = resolve(String(p.className ?? ""), env);
  const vb = String(p.viewBox ?? "").split(/[\s,]+/).map(Number);
  const ratio = vb.length === 4 && vb[3] ? vb[2] / vb[3] : undefined;
  const box: Style = { ...r.box };
  for (const [k, v] of Object.entries(p.style ?? {})) if (/^(min|max)?(w|W)idth$|^(min|max)?(h|H)eight$|^(top|left|right|bottom|opacity|position)$/.test(k)) box[k] = v;
  if (p.width !== undefined && box.width === undefined && num(p.width) !== "100%") box.width = num(p.width);
  if (p.height !== undefined && box.height === undefined) box.height = num(p.height);
  for (const k of ["width", "height"]) if (box[k] === "auto") delete box[k];
  if (r.display === "none") return null;
  const none = p.preserveAspectRatio === "none";
  // Trình duyệt suy ra cạnh còn thiếu từ viewBox
  if (ratio && !none && (box.width === undefined || box.height === undefined) && !(box.left !== undefined && box.right !== undefined)) {
    if (box.width === undefined && box.height === undefined) box.width = "100%";
    box.aspectRatio = ratio;
  } else if (none && box.width === undefined) box.width = "100%";
  if (box.marginHorizontal === "auto") box.alignSelf ??= "center";
  else if (up.dir === "block" && box.width !== "100%") box.alignSelf ??= up.text.textAlign === "center" ? "center" : "flex-start";
  if (up.dir === "row") box.flexShrink ??= box.width === undefined ? 1 : 0;
  const color = (r.text.color ?? (p.style?.color as string | undefined) ?? up.text.color ?? palette(env.light).cream) as string;
  const o = clean({ ...p, className: undefined, style: undefined, width: undefined, height: undefined, onClick: undefined }, env);
  const html = (p.dangerouslySetInnerHTML as { __html: string } | undefined)?.__html;
  const press = p.onClick as ((e: unknown) => void) | undefined;
  return (
    <EnvCtx.Provider value={env}>
      <View
        ref={(n) => {
          node.current = domify(n as never, env);
          giveRef(p.ref, node.current);
        }}
        style={box}
        pointerEvents={press || hasPress(p.children) ? undefined : "none"}
        {...(press && { onStartShouldSetResponder: () => true, onResponderRelease: (e: GestureResponderEvent) => press(event(e, node.current)) })}
        {...a11y(p, "svg")}
      >
        {html ? <S.SvgXml xml={html} width="100%" height="100%" /> : <S.Svg {...o} color={cssColor(color, env.light)} width="100%" height="100%">{p.children}</S.Svg>}
      </View>
    </EnvCtx.Provider>
  );
}
Svg.tag = "svg";
hosts.svg = Svg as never;

/** Hình có phần tử bấm được không; không thì cho chạm xuyên qua. Thành phần con không nhìn được vào trong thì coi là có. */
function hasPress(n: ReactNode): boolean {
  return flat(n).some((c) => {
    if (!isValidElement(c)) return false;
    const p = c.props as Props;
    return typeof p.onClick === "function" || (!(c.type as { tag?: string }).tag && typeof c.type === "function") || hasPress(p.children);
  });
}

/** Chuỗi SVG hoàn chỉnh (biểu trưng Violit). */
export function RawSvg({ xml, style }: { xml: string; style: Style }) {
  const vb = /viewBox="([^"]+)"/.exec(xml)?.[1].split(/\s+/).map(Number);
  const src = useMemo(() => xml.replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, "<svg$1").replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, "<svg$1"), [xml]);
  return (
    <View style={[style, vb && (style.width === undefined || style.height === undefined) ? { aspectRatio: vb[2] / vb[3] } : null]} pointerEvents="none">
      <S.SvgXml xml={src} width="100%" height="100%" />
    </View>
  );
}
export { EnvCtx as SvgEnv };
