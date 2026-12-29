/** Phần vẽ khuông nhạc dùng chung cho web và ứng dụng: bố cục, toạ độ và hình từng nốt. */
import type { Ev } from "@/lib/music";
import { evWidth, STAFF_PAD } from "@/lib/sheet-lines";

const LETTERS = "CDEFGAB";
function step(note: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(note)!;
  return LETTERS.indexOf(m[1]) + 7 * Number(m[3]);
}
export const BOTTOM = 110;
export const GAP = 10;
const E4 = 30;
/** Mép dưới của khuông trong khung lớn, chừa chỗ cho nốt thấp và ký hiệu chấm. */
export const STAFF_FOOT = 156;

/** Mép trên cần chừa cho nốt cao nhất của bài: bài toàn nốt thấp thì các dòng xếp sát nhau hơn. */
export function staffTop(events: Ev[]): number {
  let top = 28; // đỉnh khóa Sol
  for (const ev of events) {
    if (!ev.note) continue;
    const s = step(ev.note);
    top = Math.min(top, BOTTOM - (s - E4) * (GAP / 2) - (s < 34 ? 38 : 12));
  }
  return top;
}

export type StaffNotePos = { cx: number; beat: number; beats: number; noteIdx: number | null };
export type StaffLayout = { width: number; bars: number[]; positions: StaffNotePos[]; totalBeats: number };

/** `fit`: giãn hoặc ép khoảng cách nốt cho khuông rộng đúng ngần này. */
export function computeStaffLayout(events: Ev[], beatsPerBar?: number, fit?: number): StaffLayout {
  const room = fit ? (fit - STAFF_PAD.left - STAFF_PAD.right) / events.reduce((sum, ev) => sum + evWidth(ev), 0) : 1;
  let x = STAFF_PAD.left;
  let beatAcc = 0;
  let noteIdx = 0;
  const bars: number[] = [];
  const positions: StaffNotePos[] = [];
  events.forEach((ev, i) => {
    const w = evWidth(ev) * room;
    const cx = x + 12;
    positions.push({
      cx,
      beat: beatAcc,
      beats: ev.beats,
      noteIdx: ev.note ? noteIdx++ : null,
    });
    x += w;
    beatAcc += ev.beats;
    // Chùm ba (0.3333…) cộng dồn có thể hụt một chút trước vạch nhịp
    const past = beatsPerBar ? beatAcc % beatsPerBar : 0;
    if (beatsPerBar && Math.min(past, beatsPerBar - past) < 0.001 && i < events.length - 1) {
      bars.push(x - 4);
    }
  });
  return { width: x + STAFF_PAD.right, bars, positions, totalBeats: beatAcc };
}

/** Số điểm ảnh ứng với một đơn vị viewBox. Khuông ngắn nằm trong khung rộng hơn nó nên không thể lấy bề rộng khung mà chia. */
export function staffScale(svg: Element, width: number): number {
  const r = svg.getBoundingClientRect();
  return Math.min(r.width / Math.max(1, width), r.height / 160);
}

export function beatToStaffX(layout: StaffLayout, beat: number): number {
  const { positions, width } = layout;
  if (positions.length === 0) return 70;
  if (beat <= 0) return positions[0].cx;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const endBeat = p.beat + p.beats;
    if (beat < endBeat) {
      const nextX = i + 1 < positions.length ? positions[i + 1].cx : width - 14;
      const frac = p.beats > 0 ? (beat - p.beat) / p.beats : 0;
      return p.cx + frac * (nextX - p.cx);
    }
  }
  return width - 14;
}

export function staffXToBeat(layout: StaffLayout, svgX: number): number {
  const { positions, totalBeats, width } = layout;
  if (positions.length === 0) return 0;
  if (svgX <= positions[0].cx) return 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const nextX = i + 1 < positions.length ? positions[i + 1].cx : width - 14;
    if (svgX < nextX) {
      const span = Math.max(1, nextX - p.cx);
      const frac = Math.max(0, Math.min(1, (svgX - p.cx) / span));
      return p.beat + frac * p.beats;
    }
  }
  return totalBeats;
}

export type StaffMark = { color: string; sign: string } | null;
export const staffColors = (isLight: boolean) =>
  isLight
    ? { ink: "#1F1727", staff: "#6E6054", barNum: "#5F5347", gold: "#A37524" }
    : { ink: "#f6eddf", staff: "#cbbfae", barNum: "#b8ab9b", gold: "#e2b45b" };

/** Bố cục một khuông; `frame` là một dòng trong khung lớn. */
export function frameLayout(events: Ev[], beatsPerBar?: number, frame?: { width: number; last: boolean }): StaffLayout {
  // Dòng cuối bài thường ngắn: để tự nhiên, trừ khi một ô quá dài phải ép lại cho vừa
  const natural = computeStaffLayout(events, beatsPerBar);
  return frame && (!frame.last || natural.width > frame.width) ? computeStaffLayout(events, beatsPerBar, frame.width) : natural;
}

/** Hình của nốt (hoặc dấu lặng) thứ `i`. `on`: nốt đang chơi. */
export function drawStaffEvent(
  ev: Ev,
  i: number,
  on: boolean,
  { layout: { positions, width }, marks, isLight, onSeekBeat }: { layout: StaffLayout; marks?: StaffMark[]; isLight: boolean; onSeekBeat?: (beat: number) => void },
): React.ReactNode {
  const { ink: inkColor, staff: staffColor, gold: goldColor } = staffColors(isLight);
  const pos = positions[i];
  const cx = pos.cx;
  if (!ev.note) {
    return (
      <text key={i} x={cx - 6} y={BOTTOM - 14} fontSize="30" fontFamily="'Noto Music'" fill={staffColor}>
        𝄽
      </text>
    );
  } else {
    const myIdx = pos.noteIdx!;
    const s = step(ev.note);
    const y = BOTTOM - (s - E4) * (GAP / 2);
    const mark = marks?.[myIdx];
    const color = on ? goldColor : (mark?.color ?? inkColor);
    const hollow = ev.beats >= 2;
    const up = s < 34;
    const ledgers: number[] = [];
    for (let ly = BOTTOM + GAP; ly <= y + 0.1; ly += GAP) ledgers.push(ly);
    for (let ly = BOTTOM - 5 * GAP; ly >= y - 0.1; ly -= GAP) ledgers.push(ly);
    return (
      <g
        key={i}
        className={onSeekBeat ? "cursor-pointer" : undefined}
        onClick={
          onSeekBeat
            ? (e) => {
                e.stopPropagation();
                onSeekBeat(pos.beat);
              }
            : undefined
        }
      >
        {on && <circle cx={cx} cy={y} r="16" fill={goldColor} opacity=".2" />}
        {mark?.sign && (
          <text x={cx} y={152} fontSize="13" fontWeight="700" textAnchor="middle" fill={mark.color}>
            {mark.sign}
          </text>
        )}
        {ledgers.map((ly) => (
          <line key={ly} x1={cx - 11} x2={cx + 11} y1={ly} y2={ly} stroke={staffColor} strokeWidth="1.2" />
        ))}
        {ev.note.includes("#") && (
          <text x={cx - 22} y={y + 5} fontSize="16" fill={color} fontFamily="'Noto Music', serif">
            ♯
          </text>
        )}
        {ev.note.includes("b") && (
          <text x={cx - 22} y={y + 5} fontSize="16" fill={color} fontFamily="'Noto Music', serif">
            ♭
          </text>
        )}
        <ellipse cx={cx} cy={y} rx="7.6" ry="5.6" transform={`rotate(-20 ${cx} ${y})`} fill={hollow ? "none" : color} stroke={color} strokeWidth={hollow ? 2.2 : 1} />
        {ev.beats < 4 &&
          (up ? (
            <line x1={cx + 6} x2={cx + 6} y1={y - 1} y2={y - 34} stroke={color} strokeWidth="1.5" />
          ) : (
            <line x1={cx - 6} x2={cx - 6} y1={y + 1} y2={y + 34} stroke={color} strokeWidth="1.5" />
          ))}
        {ev.beats <= 0.75 &&
          (up ? (
            <path d={`M${cx + 6},${y - 34} q 10,8 8,22`} fill="none" stroke={color} strokeWidth="2" />
          ) : (
            <path d={`M${cx - 6},${y + 34} q 10,-8 8,-22`} fill="none" stroke={color} strokeWidth="2" />
          ))}
        {ev.beats <= 0.25 &&
          (up ? (
            <path d={`M${cx + 6},${y - 26} q 10,8 8,20`} fill="none" stroke={color} strokeWidth="2" />
          ) : (
            <path d={`M${cx - 6},${y + 26} q 10,-8 8,-20`} fill="none" stroke={color} strokeWidth="2" />
          ))}
        {(ev.beats === 0.75 || ev.beats === 1.5 || ev.beats === 3) && <circle cx={cx + 11} cy={y - 2} r="1.8" fill={color} />}
        {ev.tie && !positions[i + 1] && (
          <path d={`M${cx + 4},${up ? y + 9 : y - 9} Q${(cx + width) / 2},${up ? y + 18 : y - 18} ${width - 8},${up ? y + 14 : y - 14}`} fill="none" stroke={color} strokeWidth="1.6" />
        )}
        {ev.tie && positions[i + 1] && (
          <path
            d={up ? `M${cx + 4},${y + 9} Q${(cx + positions[i + 1].cx) / 2},${y + 20} ${positions[i + 1].cx - 4},${y + 9}` : `M${cx + 4},${y - 9} Q${(cx + positions[i + 1].cx) / 2},${y - 20} ${positions[i + 1].cx - 4},${y - 9}`}
            fill="none"
            stroke={color}
            strokeWidth="1.6"
          />
        )}
      </g>
    );
  }
}
