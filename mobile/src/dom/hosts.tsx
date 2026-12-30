import * as DocumentPicker from "expo-document-picker";
import { File as FsFile } from "expo-file-system";
import { isValidElement, useCallback, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Image, Linking, Modal, Pressable, ScrollView, Text, TextInput, View, type GestureResponderEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SITE } from "../config";
import { getLang } from "../shims/i18n-client";
import { getToken } from "../lib/session-token";
import { event, flat, FormCtx, Host, LabelCtx, nativeText, Parent, useEnv, type Props } from "./core";
import { hosts } from "./registry";
import { RawSvg } from "./svg";
import { inline, palette, resolve, type Style } from "./tw";

const put = (tag: string, C: (p: Props) => ReactNode) => {
  (C as unknown as { tag: string }).tag = tag;
  hosts[tag] = C as never;
};
type Handler = (e: unknown) => void;
const call = (f: unknown, e: unknown) => typeof f === "function" && (f as Handler)(e);

/* ---------- Khối và chữ ---------- */
for (const tag of ["div", "span", "p", "section", "article", "header", "footer", "main", "aside", "nav", "ul", "ol", "li", "h1", "h2", "h3", "h4", "b", "strong", "em", "i", "small", "code", "kbd", "sub", "sup", "u", "mark", "figure", "figcaption", "fieldset", "legend", "dl", "dt", "dd", "time", "pre", "blockquote", "abbr"]) {
  const El = (p: Props) => {
    const raw = (p.dangerouslySetInnerHTML as { __html: string } | undefined)?.__html;
    if (raw?.startsWith("<svg")) return <Raw p={p} xml={raw} />;
    return <Host tag={tag} p={p} press={p.onClick as never} />;
  };
  put(tag, El);
}
function Raw({ p, xml }: { p: Props; xml: string }) {
  const env = useEnv();
  const r = resolve(String(p.className ?? ""), env);
  const s: Style = {};
  for (const k of ["width", "height", "margin", "marginBottom", "marginTop", "marginHorizontal"]) if (r.box[k] !== undefined && r.box[k] !== "auto") s[k] = r.box[k];
  return <RawSvg xml={xml} style={s} />;
}
put("br", () => "\n");
put("hr", (p) => <Host tag="div" p={{ ...p, className: `border-t border-white/10 ${p.className ?? ""}` }} />);

put("button", (p) => {
  const submit = useContext(FormCtx);
  const type = p.type ?? "submit";
  return (
    <Host
      tag="button"
      p={p}
      press={(e) => {
        call(p.onClick, e);
        if (type === "submit") submit?.();
      }}
    />
  );
});
put("a", (p) => {
  const href = p.href as string | undefined;
  return (
    <Host
      tag="a"
      p={p}
      press={(e) => {
        call(p.onClick, e);
        if (href && /^(https?:|mailto:|\/)/.test(href)) void Linking.openURL(href[0] === "/" ? SITE + href : href);
      }}
    />
  );
});

put("form", (p) => {
  const latest = useRef(p.onSubmit);
  latest.current = p.onSubmit;
  const submit = useCallback(() => void call(latest.current, event(null, null)), []);
  return (
    <FormCtx.Provider value={submit}>
      <Host tag="div" p={{ ...p, onSubmit: undefined }} />
    </FormCtx.Provider>
  );
});

put("label", (p) => {
  const target = useRef<(() => void) | null>(null);
  const [has, setHas] = useState(false);
  useEffect(() => setHas(!!target.current));
  return (
    <LabelCtx.Provider value={target}>
      <Host tag="label" p={p} press={has || p.onClick ? (e) => (call(p.onClick, e), target.current?.()) : undefined} />
    </LabelCtx.Provider>
  );
});

put("summary", (p) => <Host tag="div" p={p} press={p.onClick as never} />);
put("details", (p) => {
  const [open, setOpen] = useState(Boolean(p.open));
  const kids = flat(p.children);
  const Summary = hosts.summary;
  return (
    <Host
      tag="div"
      p={{
        ...p,
        open: undefined,
        children: kids.flatMap((k, i) => {
          if (isValidElement(k) && (k.type as { tag?: string }).tag === "summary") {
            const sp = k.props as Props;
            return [<Summary key="s" {...sp} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? "▾ " : "▸ "}{sp.children}</Summary>];
          }
          return open ? [isValidElement(k) ? k : <Text key={i}>{k}</Text>] : [];
        }),
      }}
    />
  );
});

/* ---------- Bảng ---------- */
put("table", (p) => <Host tag="div" p={p} />);
put("thead", (p) => <Host tag="div" p={p} />);
put("tbody", (p) => <Host tag="div" p={p} />);
put("tr", (p) => <Host tag="div" p={{ ...p, className: `flex ${p.className ?? ""}` }} />);
put("td", (p) => <Host tag="div" p={{ ...p, className: `flex-1 ${p.className ?? ""}` }} />);
put("th", (p) => <Host tag="div" p={{ ...p, className: `flex-1 font-bold ${p.className ?? ""}` }} />);

/* ---------- Ảnh ---------- */
put("img", (p) => {
  const env = useEnv();
  const r = resolve(String(p.className ?? ""), env);
  const src = String(p.src ?? "");
  const token = getToken();
  return <Image source={src[0] === "/" ? { uri: SITE + src, headers: token ? { Authorization: `Bearer ${token}` } : undefined } : { uri: src }} accessibilityLabel={p.alt as string} style={[r.box, inline(p.style, env).box, { resizeMode: r.box.objectFit === "cover" ? "cover" : "contain" }] as never} />;
});

/* ---------- Ô nhập ---------- */
function useLabel(run: (() => void) | null) {
  const label = useContext(LabelCtx);
  useEffect(() => {
    if (label && run) label.current = run;
    return () => {
      if (label) label.current = null;
    };
  });
}

function useBox(p: Props) {
  const env = useEnv(Boolean(p.disabled));
  const up = useContext(Parent);
  const r = resolve(String(p.className ?? ""), env);
  const st = inline(p.style, env);
  const box: Style = { ...r.box, ...st.box };
  for (const k of ["width", "height"]) if (box[k] === "auto") delete box[k];
  if (up.dir === "row") box.flexShrink ??= 1;
  else if (box.flexBasis === 0) box.flexBasis = "auto";
  if (box.marginHorizontal === "auto") ((box.alignSelf = "center"), delete box.marginHorizontal);
  if (!box.borderColor && box.borderWidth) box.borderColor = "#ffffff26";
  return { env, up, r, box, text: { ...up.text, ...r.text, ...st.text } };
}

function Field({ p, multi }: { p: Props; multi?: boolean }) {
  const { env, r, box, text } = useBox(p);
  const submit = useContext(FormCtx);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [own, setOwn] = useState(String(p.defaultValue ?? ""));
  const value = p.value === undefined ? own : String(p.value ?? "");
  const [focus, setFocus] = useState(false);
  const type = String(p.type ?? "text");
  const target = { value, blur: () => input.current?.blur(), focus: () => input.current?.focus(), select() {}, scrollIntoView() {} };
  useImperativeHandle(p.ref as React.Ref<unknown>, () => ({ ...target, get value() { return value; } }));
  useLabel(() => input.current?.focus());
  if (r.display === "none" || r.srOnly) return null;
  const t = nativeText({ ...text, leading: undefined }, env.light);
  delete t.lineHeight;
  if (t.fontSize === undefined) t.fontSize = 16;
  const num = type === "number" || p.inputMode === "numeric" || p.inputMode === "decimal";
  return (
    <TextInput
      ref={input}
      value={value}
      editable={!p.disabled && !p.readOnly}
      multiline={multi}
      numberOfLines={multi ? Number(p.rows ?? 3) : 1}
      placeholder={(p.placeholder as string) ?? (type === "date" ? "YYYY-MM-DD" : type === "time" ? "HH:MM" : undefined)}
      placeholderTextColor={palette(env.light).muted}
      keyboardType={type === "email" ? "email-address" : num && !(Number(p.min) < 0) ? "number-pad" : num ? "numbers-and-punctuation" : type === "date" || type === "time" ? "numbers-and-punctuation" : type === "url" ? "url" : "default"}
      autoCapitalize={type === "email" || type === "url" || p.autoCapitalize === "none" ? "none" : "sentences"}
      secureTextEntry={type === "password"}
      maxLength={p.maxLength as number | undefined}
      selectTextOnFocus={num}
      returnKeyType={type === "search" ? "search" : "done"}
      onChangeText={(v) => {
        setOwn(v);
        const at = { ...target, value: v };
        call(p.onChange, { target: at, currentTarget: at, preventDefault() {} });
      }}
      onFocus={() => (setFocus(true), call(p.onFocus, { target, currentTarget: target }))}
      onBlur={() => (setFocus(false), call(p.onBlur, { target, currentTarget: target }))}
      onSubmitEditing={() => {
        if (multi) return;
        call(p.onKeyDown, { key: "Enter", target, currentTarget: target, preventDefault() {}, stopPropagation() {}, nativeEvent: {} });
        submit?.();
      }}
      accessibilityLabel={p["aria-label"] as string}
      style={[{ minHeight: multi ? 80 : box.height ? undefined : 40, paddingVertical: 6, textAlignVertical: multi ? "top" : "center" }, t as object, box as object, focus && { borderColor: palette(env.light).gold }]}
    />
  );
}

function Check({ p, radio }: { p: Props; radio?: boolean }) {
  const { env, r, box } = useBox({ ...p, className: String(p.className ?? "") });
  const [own, setOwn] = useState(Boolean(p.defaultChecked));
  const on = p.checked === undefined ? own : Boolean(p.checked);
  const flip = () => {
    if (p.disabled || (radio && on)) return;
    const target = { checked: !on, value: p.value ?? "on", name: p.name, type: radio ? "radio" : "checkbox" };
    setOwn(!on);
    call(p.onChange, { target, currentTarget: target, preventDefault() {} });
    call(p.onClick, event(null, target));
  };
  useLabel(flip);
  if (r.srOnly || r.display === "none") return null;
  const c = palette(env.light);
  const size = typeof box.width === "number" ? Math.max(20, box.width) : 22;
  return (
    <Pressable
      onPress={flip}
      hitSlop={10}
      accessibilityRole={radio ? "radio" : "checkbox"}
      accessibilityLabel={p["aria-label"] as string}
      accessibilityState={{ checked: on, disabled: Boolean(p.disabled) }}
      style={{ width: size, height: size, flexShrink: 0, marginTop: box.marginTop as number, borderRadius: radio ? 99 : 6, borderWidth: 2, borderColor: on ? c.gold : c.muted, backgroundColor: on ? c.gold : "transparent", alignItems: "center", justifyContent: "center", opacity: p.disabled ? 0.45 : 1 }}
    >
      {on && <Text style={{ color: env.light ? "#fff" : "#171020", fontSize: 13, lineHeight: 16, fontWeight: "700" }}>{radio ? "●" : "✓"}</Text>}
    </Pressable>
  );
}

function Range({ p }: { p: Props }) {
  const { env, r, box } = useBox(p);
  const [min, max] = [Number(p.min ?? 0), Number(p.max ?? 100)];
  const step = p.step === "any" ? 0 : Number(p.step ?? 1);
  const [own, setOwn] = useState(Number(p.defaultValue ?? p.value ?? min));
  const v = p.value === undefined ? own : Number(p.value);
  const track = useRef<ComponentRef<typeof View>>(null);
  const size = useRef({ w: 1, h: 1, x: 0, y: 0 });
  const vertical = (p.style as Style | undefined)?.writingMode === "vertical-lr";
  const last = useRef(v);
  const accent = /accent-\[(#[0-9a-fA-F]{6})\]/.exec(String(p.className ?? ""))?.[1] ?? palette(env.light).gold;
  useImperativeHandle(p.ref as React.Ref<unknown>, () => ({
    get value() {
      return String(last.current);
    },
    set value(x: string) {
      last.current = Number(x);
      setOwn(Number(x));
    },
  }));
  if (r.display === "none") return null;
  const at = (e: GestureResponderEvent) => {
    const s = size.current;
    const f = vertical ? 1 - (e.nativeEvent.pageY - s.y) / s.h : (e.nativeEvent.pageX - s.x - 10) / Math.max(1, s.w - 20);
    let x = min + Math.max(0, Math.min(1, f)) * (max - min);
    if (step) x = min + Math.round((x - min) / step) * step;
    x = Number(Math.max(min, Math.min(max, x)).toFixed(6));
    if (x === last.current) return;
    last.current = x;
    setOwn(x);
    const target = { value: String(x), valueAsNumber: x };
    call(p.onChange, { target, currentTarget: target });
    call(p.onInput, { target, currentTarget: target });
  };
  const frac = max > min ? Math.max(0, Math.min(1, (v - min) / (max - min))) : 0;
  const end = (f: "onPointerUp" | "onMouseUp" | "onTouchEnd") => call(p[f], event(null, { value: String(last.current) }));
  const invisible = box.opacity === 0;
  delete box.opacity;
  return (
    <View
      ref={track}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={p["aria-label"] as string}
      accessibilityValue={{ min: Math.round(min), max: Math.round(max), now: Math.round(v) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const d = (step || (max - min) / 20) * (e.nativeEvent.actionName === "increment" ? 1 : -1);
        const target = { value: String(Math.max(min, Math.min(max, v + d))) };
        setOwn(Number(target.value));
        call(p.onChange, { target, currentTarget: target });
      }}
      onStartShouldSetResponder={() => !p.disabled}
      onMoveShouldSetResponder={() => !p.disabled}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        last.current = v;
        const q = e.nativeEvent;
        track.current?.measureInWindow((x, y, w, h) => {
          size.current = { x, y, w, h };
          at({ nativeEvent: q } as GestureResponderEvent);
        });
      }}
      onResponderMove={at}
      onResponderRelease={() => (end("onPointerUp"), end("onMouseUp"), end("onTouchEnd"))}
      style={[vertical ? { width: 32, height: 96 } : { height: 32, minWidth: 60 }, { justifyContent: "center", opacity: p.disabled ? 0.45 : 1 }, (vertical ? { ...box, width: 32 } : { ...box, height: Math.max(32, Number(box.height) || 0) }) as object]}
    >
      {!invisible &&
        (vertical ? (
          <View style={{ flex: 1, width: 4, borderRadius: 2, alignSelf: "center", backgroundColor: "#ffffff26", justifyContent: "flex-end" }}>
            <View style={{ height: `${frac * 100}%`, borderRadius: 2, backgroundColor: accent }} />
            <View style={{ position: "absolute", left: -8, bottom: `${frac * 100}%`, marginBottom: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: accent }} />
          </View>
        ) : (
          <View style={{ height: 4, borderRadius: 2, marginHorizontal: 10, backgroundColor: env.light ? "#1f172726" : "#ffffff26" }}>
            <View style={{ width: `${frac * 100}%`, height: 4, borderRadius: 2, backgroundColor: accent }} />
            <View style={{ position: "absolute", top: -8, left: `${frac * 100}%`, marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: accent }} />
          </View>
        ))}
    </View>
  );
}

/** Ô chọn tệp: mở trình chọn tệp của máy, trả về đối tượng giống File của trình duyệt. */
function FileField({ p }: { p: Props }) {
  const { env, r, box, text } = useBox(p);
  const [name, setName] = useState("");
  const pick = async () => {
    if (p.disabled) return;
    const accept = String(p.accept ?? "*/*").split(",").map((x) => x.trim());
    const mimes = accept.filter((x) => x.includes("/"));
    const res = await DocumentPicker.getDocumentAsync({ type: mimes.length === accept.length ? mimes : "*/*", copyToCacheDirectory: true, multiple: Boolean(p.multiple) });
    if (res.canceled) return;
    const files = await Promise.all(res.assets.map(async (a) => new File([await new FsFile(a.uri).bytes()], a.name, { type: a.mimeType ?? "" })));
    setName(files.map((f) => f.name).join(", "));
    const target = { files, value: "" };
    call(p.onChange, { target, currentTarget: target });
  };
  useImperativeHandle(p.ref as React.Ref<unknown>, () => ({ click: () => void pick(), value: "" }));
  useLabel(() => void pick());
  if (r.display === "none" || r.srOnly) return null;
  return (
    <Pressable onPress={() => void pick()} disabled={Boolean(p.disabled)} accessibilityRole="button" style={[box as object, { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }]}>
      <View style={{ backgroundColor: palette(env.light).gold, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}>
        <Text style={nativeText({ ...text, color: "#171020", fontWeight: "600", fontSize: 14 }, env.light)}>{String(p["data-pick"] ?? (getLang() === "en" ? "Choose file" : "Chọn tệp"))}</Text>
      </View>
      <Text numberOfLines={1} style={[nativeText({ ...text, fontSize: 14 }, env.light), { flexShrink: 1 }]}>{name}</Text>
    </Pressable>
  );
}

put("input", (p) => {
  switch (p.type) {
    case "checkbox": return <Check p={p} />;
    case "radio": return <Check p={p} radio />;
    case "range": return <Range p={p} />;
    case "file": return <FileField p={p} />;
    case "hidden": return null;
    default: return <Field p={p} />;
  }
});
put("textarea", (p) => <Field p={p} multi />);

/* ---------- Danh sách chọn ---------- */
type Opt = { value: string; label: string; disabled?: boolean; group?: string };
const words = (n: ReactNode): string => flat(n).map((c) => (isValidElement(c) ? words((c.props as Props).children) : String(c).replace(/\s*\n\s*/g, " "))).join("").trim();
function options(n: ReactNode, group?: string): Opt[] {
  return flat(n).flatMap((c): Opt[] => {
    if (!isValidElement(c)) return [];
    const p = c.props as Props;
    if ((c.type as { tag?: string }).tag === "optgroup") return options(p.children, String(p.label ?? ""));
    const label = words(p.children);
    return [{ value: String(p.value ?? label), label, disabled: Boolean(p.disabled), group }];
  });
}
put("option", () => null);
put("optgroup", () => null);
put("select", (p) => {
  const { env, r, box, text } = useBox(p);
  const [open, setOpen] = useState(false);
  const list = useMemo(() => options(p.children), [p.children]);
  const [own, setOwn] = useState(String(p.defaultValue ?? list[0]?.value ?? ""));
  const value = p.value === undefined ? own : String(p.value ?? "");
  useLabel(() => setOpen(true));
  if (r.display === "none") return null;
  const c = palette(env.light);
  const cur = list.find((o) => o.value === value);
  const t = nativeText(text, env.light);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} disabled={Boolean(p.disabled)} accessibilityRole="combobox" accessibilityLabel={p["aria-label"] as string} accessibilityValue={{ text: cur?.label }} hitSlop={6} style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 36, opacity: p.disabled ? 0.45 : 1 }, box as object]}>
        <Text numberOfLines={1} style={[t as object, { flexShrink: 1, textAlign: "left" }]}>{cur?.label ?? ""}</Text>
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d="M6 9l6 6 6-6" stroke={c.muted} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "#000000a6", justifyContent: "center", padding: 24 }}>
          <View style={{ backgroundColor: env.light ? "#fff" : "#1d1526", borderRadius: 20, maxHeight: "80%", overflow: "hidden", width: "100%", maxWidth: 480, alignSelf: "center" }}>
            <ScrollView>
              {list.map((o, i) => (
                <View key={o.value + i}>
                  {o.group && o.group !== list[i - 1]?.group && <Text style={[nativeText({ fontSize: 12, fontWeight: "700", color: c.gold }, env.light), { padding: 16, paddingBottom: 4 }]}>{o.group}</Text>}
                  <Pressable
                    disabled={o.disabled}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: o.value === value }}
                    onPress={() => {
                      setOpen(false);
                      setOwn(o.value);
                      const target = { value: o.value };
                      if (o.value !== value) call(p.onChange, { target, currentTarget: target });
                    }}
                    style={({ pressed }) => ({ paddingHorizontal: 18, paddingVertical: 14, backgroundColor: o.value === value ? c.gold + "26" : pressed ? "#ffffff14" : undefined, opacity: o.disabled ? 0.4 : 1 })}
                  >
                    <Text style={nativeText({ fontSize: 16, fontWeight: o.value === value ? "700" : "400", color: o.value === value ? c.gold : c.cream }, env.light)}>{o.label}</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
});

/* ---------- Âm thanh ---------- */
put("audio", (p) => {
  // Tải chậm: thành phần này kéo theo bộ âm thanh, không cần khi mới mở ứng dụng
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { AudioPlayer } = require("./audio-tag") as typeof import("./audio-tag");
  return <AudioPlayer p={p} />;
});
put("canvas", (p) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { CanvasHost } = require("./canvas") as typeof import("./canvas");
  return <CanvasHost p={p} />;
});
put("video", () => null);
