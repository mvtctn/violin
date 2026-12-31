import { memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { beatToStaffX, BOTTOM, drawStaffEvent, frameLayout, GAP, STAFF_FOOT, staffColors, staffXToBeat, type StaffLayout, type StaffMark } from "@/components/staff/draw";
import type { Playhead } from "@/lib/audio/playhead";
import type { Ev } from "@/lib/music";
import { ScrollX, useEnv } from "../dom/core";
import { useLight } from "../dom/theme";
import { resolve, type Style } from "../dom/tw";

/** Khuông nhạc của ứng dụng: chia thành từng khúc ảnh ngắn, chỉ vẽ khúc đang thấy, con trỏ là một lớp riêng. */
const CHUNK = 420; // đơn vị viewBox

type Frame = { width: number; top: number; last: boolean };
type Look = { layout: StaffLayout; events: Ev[]; marks?: StaffMark[]; isLight: boolean; frame?: Frame; firstBar: number };

const Chunk = memo(function Chunk({ from, to, scale, top, height, ...o }: Look & { from: number; to: number; scale: number; top: number; height: number }) {
  const { layout, events, isLight, frame, firstBar } = o;
  const { width, bars, positions } = layout;
  const c = staffColors(isLight);
  const total = frame ? frame.width : width;
  const end = (x: number, w: number) => x >= from - 2 && x <= to + 2 && <line x1={x} x2={x} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke={c.staff} strokeWidth={w} />;
  return (
    <svg viewBox={`${from} ${top} ${to - from} ${height}`} preserveAspectRatio="none" style={{ position: "absolute", top: 0, left: from * scale, width: (to - from) * scale, height: height * scale }}>
      {[0, 1, 2, 3, 4].map((k) => (
        <line key={k} x1={Math.max(4, from)} x2={Math.min(width - 6, to)} y1={BOTTOM - k * GAP} y2={BOTTOM - k * GAP} stroke={c.staff} strokeOpacity={isLight ? 0.85 : 0.7} strokeWidth="1" />
      ))}
      {from < 60 && (
        <text x="6" y={BOTTOM - 1} fontSize="62" fontFamily="'Noto Music'" fill={c.gold}>
          𝄞
        </text>
      )}
      {frame && from < 80 && (
        <text x="58" y={BOTTOM - 4 * GAP - 8} fontSize="9" fill={c.barNum}>
          {firstBar}
        </text>
      )}
      {bars.map((bx, i) =>
        bx < from - 30 || bx > to + 4 ? null : (
          <g key={bx}>
            <line x1={bx} x2={bx} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke={c.staff} strokeOpacity={i % 4 === 3 ? 0.95 : isLight ? 0.7 : 0.55} strokeWidth={i % 4 === 3 ? 1.5 : 1} />
            {!frame && (
              <text x={bx + 4} y={BOTTOM - 4 * GAP - 8} fontSize="9" fill={c.barNum} fillOpacity={isLight ? 0.9 : 0.7}>
                {i + 1 + firstBar}
              </text>
            )}
          </g>
        ),
      )}
      {(!frame || frame.last) && end(width - 10, 1)}
      {end(Math.min(width, total) - 6, !frame || frame.last ? 3 : 1)}
      {events.map((ev, i) => (positions[i].cx < from - 60 || positions[i].cx > to + 40 ? null : drawStaffEvent(ev, i, false, o)))}
    </svg>
  );
});

export function Staff({
  events, active = -1, beatsPerBar, className, playhead, onSeekBeat, preserveAspectRatio = "xMinYMid meet", marks, firstBar = 1, frame,
}: {
  frame?: Frame;
  marks?: StaffMark[];
  firstBar?: number;
  events: Ev[];
  active?: number;
  beatsPerBar?: number;
  className?: string;
  playhead?: Playhead | null;
  onSeekBeat?: (beat: number) => void;
  preserveAspectRatio?: string;
}) {
  const isLight = useLight();
  const env = useEnv();
  const sx = useContext(ScrollX);
  const layout = useMemo(() => frameLayout(events, beatsPerBar, frame), [events, beatsPerBar, frame]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const top = frame ? frame.top : 0;
  const vh = frame ? STAFF_FOOT - top : 160;
  const vw = frame ? frame.width : layout.width;

  const box: Style = { ...resolve(className ?? "", env).box };
  const known = !frame && typeof box.height === "number" ? (box.height as number) / vh : 0;
  if (!box.width || box.width === "auto") box.width = known ? Math.max(vw * known, Math.min(layout.width, 900) * (sx ? 1 : 0)) : "100%";
  if (box.marginHorizontal === "auto") box.alignSelf = "center";
  // Khuông cao theo khung ("h-full"): đo chiều cao rồi mới tính bề ngang, nếu không cả bài bị ép vào một màn hình
  if (sx && !frame && box.height === "100%" && size.h) box.width = (vw * size.h) / vh;
  const scale = size.w ? Math.min(size.w / vw, size.h / vh) : typeof box.width === "number" ? known : 0;
  const pad = preserveAspectRatio.startsWith("xMid") ? Math.max(0, (size.w - vw * scale) / 2) : 0;
  const padY = Math.max(0, (size.h - vh * scale) / 2);

  // Khung cuộn ngang: cho biết tỉ lệ để khung tự cuộn theo con trỏ, và chỉ dựng các khúc gần chỗ đang xem
  const [view, setView] = useState({ a: 0, b: 3 });
  const count = Math.ceil(vw / CHUNK);
  useEffect(() => {
    if (!sx || !scale || frame) return;
    sx.staff = { width: layout.width, scale };
    const see = () => {
      const unit = CHUNK * scale;
      const a = Math.max(0, Math.floor(sx.x / unit) - 1);
      const b = Math.ceil((sx.x + (sx.w || env.w)) / unit) + 1;
      setView((v) => (v.a === a && v.b === b ? v : { a, b }));
    };
    see();
    sx.watch.add(see);
    return () => void sx.watch.delete(see);
  }, [sx, scale, layout, frame, env.w]);

  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!playhead || !scale) return;
    const draw = () => x.setValue(beatToStaffX(layout, playhead.get()) * scale);
    draw();
    return playhead.subscribe(draw);
  }, [playhead, layout, scale, x]);

  const at = active >= 0 ? layout.positions.findIndex((p) => p.noteIdx === active) : -1;
  const look = { layout, events, marks, isLight, frame, firstBar };
  const gold = staffColors(isLight).gold;
  const cut = sx && !frame ? view : { a: 0, b: count };
  return (
    <Pressable
      disabled={!onSeekBeat}
      onPress={(e) => scale && onSeekBeat?.(staffXToBeat(layout, (e.nativeEvent.locationX - pad) / scale))}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((s) => (Math.abs(s.w - w) < 0.5 && Math.abs(s.h - h) < 0.5 ? s : { w, h }));
      }}
      style={[{ height: 144 }, box as object, frame && { height: "100%", width: "100%" }, { overflow: "hidden" }]}
    >
      {scale > 0 && (
        <View pointerEvents="none" style={{ position: "absolute", left: pad, top: padY, width: vw * scale, height: vh * scale }}>
          {Array.from({ length: Math.max(0, Math.min(count, cut.b) - cut.a) }, (_, k) => cut.a + k).map((i) => (
            <Chunk key={i} from={i * CHUNK} to={Math.min(vw, (i + 1) * CHUNK)} scale={scale} top={top} height={vh} {...look} />
          ))}
          {at >= 0 && (
            <svg viewBox={`${layout.positions[at].cx - 40} ${top} 130 ${vh}`} preserveAspectRatio="none" style={{ position: "absolute", top: 0, left: (layout.positions[at].cx - 40) * scale, width: 130 * scale, height: vh * scale }}>
              {drawStaffEvent(events[at], at, true, look)}
            </svg>
          )}
          {playhead && (
            <Animated.View style={{ position: "absolute", left: -6, top: (Math.max(24, top + 3) - top) * scale - 3, width: 12, height: (138 - Math.max(24, top + 3)) * scale, alignItems: "center", transform: [{ translateX: x }] }}>
              <View style={{ width: 8, height: 5, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: gold }} />
              <View style={{ flex: 1, width: 2, backgroundColor: gold, opacity: 0.9 }} />
            </Animated.View>
          )}
        </View>
      )}
    </Pressable>
  );
}
