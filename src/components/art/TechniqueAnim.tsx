"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from "react";
import { useLang } from "@/lib/i18n-client";
import { cueAt, poseAt, SCRIPTS, type TechId } from "./technique/motion";
import type { Anchor, TechniqueStage, ViewId } from "./technique/stage";

export type { TechId };

const VIEWS: ViewId[] = ["bow", "left", "body"];
/** Góc máy nơi thấy rõ nhất chuyển động chính */
const HOME: Record<TechId, ViewId> = {
  vibrato: "left",
  tremolo: "bow",
  trill: "left",
  spiccato: "bow",
  pizzicato: "bow",
  harmonic: "left",
  bariolage: "bow",
  shifting: "left",
};
/** Các nốt làm mốc trên dải cao độ: [nửa cung trên La 4, tên Việt, tên Anh] */
const GUIDES: Record<TechId, [number, string, string][]> = {
  vibrato: [[4, "Đô♯5", "C♯5"]],
  tremolo: [[7, "Mi5", "E5"], [9, "Fa♯5", "F♯5"]],
  trill: [[2, "Si4", "B4"], [4, "Đô♯5", "C♯5"]],
  spiccato: [[-2, "Sol4", "G4"]],
  pizzicato: [[-7, "Rê4", "D4"], [0, "La4", "A4"], [5, "Rê5", "D5"], [9, "Fa♯5", "F♯5"]],
  harmonic: [[0, "La4", "A4"], [12, "La5", "A5"]],
  bariolage: [[0, "La4", "A4"], [9, "Fa♯5", "F♯5"]],
  shifting: [[2, "Si4", "B4"], [5, "Rê5", "D5"]],
};

const TXT = {
  vi: {
    bow: "Cây vĩ và dây",
    left: "Ngón tay trái",
    body: "Toàn thân",
    slow: "0.5× Chậm",
    normal: "1× Chuẩn",
    pause: "❚❚ Tạm dừng",
    play: "▶ Chạy hoạt hình",
    stage: "Hoạt hình 3D",
    drag: "Kéo để xoay góc nhìn",
    pitch: "Cao độ nghe được",
    seek: "Tua hoạt hình",
    loading: "Đang dựng sân khấu…",
    failed: "Trình duyệt này không hiện được hình 3D. Bạn vẫn có thể đọc các bước và nghe mẫu ở bên cạnh.",
    point: {
      vibrato: "Đầu ngón giữ nguyên chỗ",
      tremolo: "Chỉ dùng 2–3 cm lông vĩ",
      trill: "Ngón rơi xuống như búa đàn",
      spiccato: "Vĩ vẽ hình chữ U",
      pizzicato: "Gẩy bằng thịt đầu ngón",
      harmonic: "Nút ½ dây: chạm hờ, không ấn",
      bariolage: "Vĩ lăn giữa dây La và dây Mi",
      shifting: "Ngón vẫn chạm dây khi lướt",
    },
    driver: {
      vibrato: "Cổ tay trái lắc",
      tremolo: "Cổ tay phải lắc",
      trill: "Khớp gốc ngón tay",
      spiccato: "Cổ tay phải mềm",
      pizzicato: "Ngón trỏ phải",
      harmonic: "Ngón út chạm nhẹ",
      bariolage: "Cổ tay phải xoay",
      shifting: "Cả bàn tay cùng trượt",
    },
    cues: {
      vibrato: ["Bấm nốt, thả lỏng", "Lăn chậm về phía cuộn đàn rồi trở lại", "Nhanh dần, biên độ nhỏ lại", "Đều 5–6 lần mỗi giây"],
      tremolo: ["Đặt vĩ ở 1/3 phía ngọn", "Lắc cổ tay chậm", "Nhanh dần, biên độ nhỏ lại", "Rung liên tục, cánh tay trên yên"],
      trill: ["Ngón 1 giữ dây, ngón 2 chờ phía trên", "Thả rơi, rồi để ngón bật lên", "Nhanh dần, nhấc thấp dần", "Láy đều, bàn tay lỏng"],
      spiccato: ["Tìm điểm cân bằng của vĩ", "Vẽ chữ U chậm: rơi, chạm, nảy", "Để cán vĩ tự nảy theo nhịp"],
      pizzicato: ["Đặt thịt đầu ngón lên dây", "Kéo dây sang ngang", "Thả ra, tay vẽ vòng tròn"],
      harmonic: ["Dây buông: rung một bụng sóng", "Ngón út hạ xuống giữa dây", "Chạm hờ: dây chia thành hai bụng", "Vĩ nhanh và nhẹ, gần ngựa đàn"],
      bariolage: ["Giữ ngón 1 trên dây Mi", "Lăn vĩ chậm: Mi, La, Mi, La", "Cổ tay vẽ số 8 nhỏ, đều nhịp"],
      shifting: ["Bấm chắc nốt", "Thả lỏng, ngón vẫn chạm dây", "Bàn tay và ngón cái trượt cùng lúc", "Tới nơi rồi mới bấm lại"],
    },
    bowNote: {
      vibrato: "Kéo vĩ dài đều ở nửa giữa, gần ngựa đàn vừa phải",
      tremolo: "Rung cổ tay ở 1/3 ngọn vĩ, biên độ nhỏ 2–3 cm",
      trill: "Kéo vĩ liền tiếng ổn định làm nền cho ngón trái láy",
      spiccato: "Vĩ nảy hình chữ U tại điểm cân bằng (1/3 từ gót)",
      pizzicato: "Ngón cái tựa góc bàn phím, ngón trỏ gẩy ngang dây",
      harmonic: "Kéo vĩ nhanh & nhẹ gần ngựa đàn để bồi âm vang",
      bariolage: "Lắc cổ tay đổi góc giữa mặt phẳng dây La và dây Mi",
      shifting: "Giữ vĩ nhẹ và đều khi tay trái trượt chuyển thế",
    },
    leftNote: {
      vibrato: "Đầu ngón giữ nguyên điểm bấm, đốt 1 lăn lùi – tiến",
      tremolo: "Ngón trái bấm ổn định, tập trung hoàn toàn vào cổ tay phải",
      trill: "Ngón 1 giữ cố định; ngón 2 thả rơi từ khớp gốc (~5 mm)",
      spiccato: "Ngón trái bấm gọn, dứt khoát khớp nhịp với độ nảy vĩ",
      pizzicato: "Ngón trái bấm chắc đầu ngón để nốt gẩy ngân vang",
      harmonic: "Chạm hờ tại ½ dây (còn khe hở), sóng dừng rung 2 nửa",
      bariolage: "Giữ ngón bấm trên dây Mi trong khi dây La buông vang",
      shifting: "Ngón cái + bàn tay trượt cùng lúc như một khối thống nhất",
    },
    bodyNote: {
      vibrato: "Chuyển động từ cổ tay / cẳng tay trái, vai & ngón cái thả lỏng",
      tremolo: "Chỉ cổ tay phải lắc nhanh; cánh tay trên giữ yên",
      trill: "Chỉ khớp gốc ngón tay trái hoạt động; cổ tay không gồng",
      spiccato: "Cổ tay phải mềm làm lò xo kiểm soát độ nảy tại điểm cân bằng",
      pizzicato: "Cánh tay phải thu gọn, chuyển động chỉ ở ngón trỏ",
      harmonic: "Tay trái nhẹ tối đa, tốc độ vĩ tay phải nhanh và thoáng",
      bariolage: "Cẳng tay phải xoay nhẹ đổi mặt phẳng dây, không nhún vai",
      shifting: "Cả cẳng tay trái đưa bàn tay trượt mượt lên thân đàn",
    },
  },
  en: {
    bow: "Bow and strings",
    left: "Left-hand fingers",
    body: "Whole body",
    slow: "0.5× Slow",
    normal: "1× Normal",
    pause: "❚❚ Pause",
    play: "▶ Animate",
    stage: "3D animation",
    drag: "Drag to turn the view",
    pitch: "Pitch you hear",
    seek: "Scrub the animation",
    loading: "Setting the stage…",
    failed: "This browser cannot show 3D. You can still read the steps and play the demo alongside.",
    point: {
      vibrato: "Fingertip stays in place",
      tremolo: "Only 2–3 cm of hair",
      trill: "Finger drops like a hammer",
      spiccato: "The bow draws a U",
      pizzicato: "Pluck with the fleshy pad",
      harmonic: "½ node: touch, do not press",
      bariolage: "Bow rolls between A and E",
      shifting: "Finger stays on the string",
    },
    driver: {
      vibrato: "Left wrist rocks",
      tremolo: "Right wrist shakes",
      trill: "Base knuckle",
      spiccato: "Supple right wrist",
      pizzicato: "Right index finger",
      harmonic: "Pinky touches lightly",
      bariolage: "Right wrist rolls",
      shifting: "Whole hand glides",
    },
    cues: {
      vibrato: ["Stop the note, stay loose", "Roll slowly towards the scroll and back", "Faster, with a narrower swing", "Steady at 5–6 per second"],
      tremolo: ["Set the bow in the upper third", "Shake the wrist slowly", "Faster, with a smaller swing", "Continuous, upper arm still"],
      trill: ["Finger 1 holds, finger 2 waits above", "Drop, then let it spring up", "Faster, lifting less", "Even trill, loose hand"],
      spiccato: ["Find the balance point", "Slow U shape: drop, brush, bounce", "Let the stick bounce in time"],
      pizzicato: ["Place the pad on the string", "Pull the string sideways", "Release and circle back"],
      harmonic: ["Open string: one loop", "Pinky comes down at the middle", "Light touch: the string splits in two", "Fast, light bow near the bridge"],
      bariolage: ["Hold finger 1 on E", "Roll slowly: E, A, E, A", "Small figure-8 in the wrist, in time"],
      shifting: ["Stop the note firmly", "Release, finger still on the string", "Hand and thumb glide together", "Press again only on arrival"],
    },
    bowNote: {
      vibrato: "Sustained legato stroke in the middle bow",
      tremolo: "Rapid wrist strokes in the upper third (2–3 cm)",
      trill: "Steady legato bow supporting rapid left-hand trills",
      spiccato: "Shallow U-arc bounce at the balance point (1/3 from frog)",
      pizzicato: "Thumb anchored at fingerboard corner; index plucks across",
      harmonic: "Fast, light bow stroke closer to the bridge",
      bariolage: "Rock bow angle smoothly between A and E string planes",
      shifting: "Lighten bow slightly as the left hand glides",
    },
    leftNote: {
      vibrato: "Fingertip pad stays anchored; 1st knuckle rocks back & upright",
      tremolo: "Left fingers stay steady so focus remains on right wrist",
      trill: "Finger 1 anchored; finger 2 drops from base knuckle (~5 mm)",
      spiccato: "Crisp left-finger placement timed with each bow bounce",
      pizzicato: "Firm left fingertips so plucked notes ring clearly",
      harmonic: "Light touch at ½ string (visible gap); 2-loop standing wave",
      bariolage: "Hold fingered note on E while open A rings freely",
      shifting: "Thumb and hand glide together as one unified frame",
    },
    bodyNote: {
      vibrato: "Driven by left wrist/forearm; thumb and shoulder relaxed",
      tremolo: "Right wrist drives the motion; upper arm stays calm",
      trill: "Motion isolated to left MCP knuckle; zero wrist tension",
      spiccato: "Supple right wrist acts as a spring at the balance point",
      pizzicato: "Right arm relaxed; motion isolated to index finger",
      harmonic: "Feather-light left touch paired with brisk, airy bow",
      bariolage: "Gentle right-forearm rotation between planes, no shoulder lift",
      shifting: "Left forearm carries hand and thumb smoothly up the neck",
    },
  },
};

const STRIP = { w: 600, h: 74, pad: 14 };

/** Dải cao độ: vị trí dọc là nốt đang nghe, bề dày là độ to. */
function pitchRibbon(tech: TechId) {
  const guides = GUIDES[tech].map((g) => g[0]);
  let lo = Math.min(...guides), hi = Math.max(...guides);
  if (hi - lo < 1.6) {
    lo -= 0.9;
    hi += 0.7;
  }
  const y = (p: number) => STRIP.pad + (1 - (p - lo) / (hi - lo)) * (STRIP.h - STRIP.pad * 2);
  const n = 1100;
  const top: string[] = [], bottom: string[] = [];
  for (let i = 0; i <= n; i++) {
    const q = poseAt(tech, (Math.min(i, n - 0.01) / n) * SCRIPTS[tech].len);
    const x = ((i / n) * STRIP.w).toFixed(1);
    const h = q.level * 3.4 + 0.15;
    top.push(`${x},${(y(q.pitch) - h).toFixed(1)}`);
    bottom.push(`${x},${(y(q.pitch) + h).toFixed(1)}`);
  }
  return { d: `M${top.join("L")}L${bottom.reverse().join("L")}Z`, y };
}

export function TechniqueAnim({ tech }: { tech: TechId }) {
  const lang = useLang();
  const l = TXT[lang];
  const [picked, setPicked] = useState<{ tech: TechId; view: ViewId } | null>(null);
  // Đổi kỹ thuật thì về lại góc máy phù hợp nhất
  const view = picked?.tech === tech ? picked.view : HOME[tech];
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [cue, setCue] = useState(0);

  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const small = useRef<Partial<Record<ViewId, HTMLCanvasElement | null>>>({});
  const label = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const stage = useRef<TechniqueStage | null>(null);
  const ribbon = useMemo(() => pitchRibbon(tech), [tech]);
  const live = useRef({ tech, view, playing, slow });

  const point = view === "body" ? l.driver[tech] : view === HOME[tech] ? l.point[tech] : null;

  useEffect(() => {
    let gone = false;
    let tidy = () => {};
    import("./technique/stage")
      .then(({ TechniqueStage }) => {
        if (gone || !canvas.current || !box.current) return;
        const s = new TechniqueStage(canvas.current);
        stage.current = s;
        const now = live.current;
        s.tech = now.tech;
        s.view = now.view;
        s.rate = now.slow ? 0.5 : 1;
        // Người dùng chọn giảm chuyển động: đứng ở một khung hình rõ ý, bấm chạy khi muốn
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          s.seek(SCRIPTS[now.tech].cues[1] + 0.2);
          s.playing = false;
          setPlaying(false);
        } else s.playing = now.playing;
        s.thumbs = VIEWS.flatMap((v) => (small.current[v] ? [{ view: v, canvas: small.current[v] }] : []));
        const fit = () => {
          const r = box.current?.getBoundingClientRect();
          if (!r?.width) return;
          const d = Math.min(window.devicePixelRatio || 1, 2);
          for (const t of s.thumbs) {
            const q = t.canvas.getBoundingClientRect();
            t.canvas.width = Math.round(q.width * d);
            t.canvas.height = Math.round(q.height * d);
          }
          s.resize(Math.round(r.width), Math.round(r.height));
        };
        s.onFrame = (time: number, anchors: Anchor[]) => {
          const k = time / SCRIPTS[s.tech].len;
          if (head.current) head.current.style.left = `${k * 100}%`;
          if (range.current) range.current.value = String(k);
          setCue(cueAt(s.tech, time));
          const a = anchors[s.view === "body" ? 1 : 0];
          const el = label.current;
          if (el) {
            const w = box.current?.clientWidth ?? 0;
            const half = el.offsetWidth / 2 + 8;
            const x = Math.max(half, Math.min(w - half, a.x));
            el.style.transform = `translateX(${x}px) translateX(-50%)`;
            el.style.opacity = a.show ? "1" : "0";
          }
          if (pin.current) {
            // Đường dẫn thẳng đứng từ nhãn xuống đúng chỗ đang nói tới
            pin.current.style.transform = `translateX(${a.x}px)`;
            pin.current.style.height = `${Math.max(0, a.y - 40)}px`;
            pin.current.style.opacity = a.show ? "1" : "0";
          }
        };
        fit();
        s.start();
        setStatus("ready");
        const ro = new ResizeObserver(fit);
        ro.observe(box.current);
        const io = new IntersectionObserver(([e]) => (s.visible = e.isIntersecting));
        io.observe(box.current);
        tidy = () => {
          ro.disconnect();
          io.disconnect();
          s.dispose();
          stage.current = null;
        };
      })
      .catch(() => {
        if (!gone) setStatus("failed");
      });
    return () => {
      gone = true;
      tidy();
    };
  }, []);

  useEffect(() => {
    live.current = { tech, view, playing, slow };
    const s = stage.current;
    if (!s) return;
    s.setTech(tech);
    s.view = view;
    s.playing = playing;
    s.rate = slow ? 0.5 : 1;
  }, [tech, view, playing, slow]);

  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const move = (e: RPointer) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    stage.current?.drag(e.clientX - d.x, e.clientY - d.y);
    drag.current = { id: d.id, x: e.clientX, y: e.clientY };
  };
  const drop = () => {
    drag.current = null;
    stage.current?.release();
  };

  if (status === "failed") return <p className="rounded-xl bg-white/5 p-4 text-sm text-cream/85">{l.failed}</p>;

  const cues = l.cues[tech];
  const note = view === "bow" ? l.bowNote[tech] : view === "left" ? l.leftNote[tech] : l.bodyNote[tech];

  return (
    <div className="space-y-3">
      <div
        ref={box}
        data-dark-stage="true"
        className="relative aspect-[4/3] w-full touch-pan-y overflow-hidden rounded-2xl bg-[#110c16] ring-1 ring-white/10 select-none sm:aspect-[16/10]"
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label={`${l.stage}: ${l[view]}. ${note}`}
          title={l.drag}
          className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
        />
        {status === "loading" && <div className="absolute inset-0 grid place-items-center text-sm text-cream/70">{l.loading}</div>}
        <div ref={pin} className={`pointer-events-none absolute top-10 left-0 w-px bg-gold/80 ${status === "ready" && point ? "" : "hidden"}`}>
          <span className="absolute -bottom-1 -left-1 h-2 w-2 rounded-full bg-gold ring-2 ring-black/50" />
        </div>
        <div
          ref={label}
          className={`pointer-events-none absolute top-3 left-0 rounded-full bg-[#110c16]/85 px-3 py-1 text-xs font-semibold whitespace-nowrap text-cream ring-1 ring-gold/60 ${status === "ready" && point ? "" : "hidden"}`}
        >
          {point}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent px-4 pt-10 pb-3">
          <p key={`${tech}-${cue}`} className="animate-fade-up text-center text-sm font-semibold text-cream sm:text-base">
            {cues[cue] ?? cues[0]}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" aria-hidden="true">
          {cues.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === cue ? "w-7 bg-gold" : "w-3 bg-white/20"}`} />
          ))}
        </div>
        <div className="flex gap-1.5">
          <button type="button" aria-pressed={slow} onClick={() => setSlow((s) => !s)} className={`chip min-h-10 !px-3 text-xs ${slow ? "!border-teal/50 !text-teal" : ""}`}>
            {slow ? l.slow : l.normal}
          </button>
          <button type="button" onClick={() => setPlaying((p) => !p)} className="chip min-h-10 !px-3 text-xs">
            {playing ? l.pause : l.play}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setPicked({ tech, view: v })}
            className={`overflow-hidden rounded-xl text-left ring-1 transition ${view === v ? "ring-2 ring-gold" : "ring-white/10 hover:ring-white/35"}`}
          >
            <canvas
              ref={(el) => {
                small.current[v] = el;
              }}
              aria-hidden="true"
              className="aspect-[16/10] w-full bg-[#110c16]"
            />
            <span className={`block px-2 py-1.5 text-xs leading-snug font-semibold ${view === v ? "text-gold" : "text-cream/85"}`}>{l[v]}</span>
          </button>
        ))}
      </div>
      <p className="text-sm leading-snug text-cream/85">{note}</p>

      <div>
        <div className="mb-1 text-xs font-semibold text-cream/85">{l.pitch}</div>
        <div className="relative overflow-hidden rounded-xl bg-white/5">
          <svg viewBox={`0 0 ${STRIP.w} ${STRIP.h}`} preserveAspectRatio="none" className="block h-[74px] w-full" aria-hidden="true">
            {GUIDES[tech].map(([p]) => (
              <line key={p} x1="0" x2={STRIP.w} y1={ribbon.y(p)} y2={ribbon.y(p)} stroke="currentColor" strokeOpacity=".22" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={ribbon.d} fill="var(--color-gold)" />
          </svg>
          <div ref={head} className="pointer-events-none absolute inset-y-0 w-0.5 bg-teal" />
          {GUIDES[tech].map(([p, vi, en]) => (
            <span key={p} className="pointer-events-none absolute left-1.5 -translate-y-1/2 rounded bg-[#171020]/85 px-1 text-[11px] leading-4 font-semibold text-cream" style={{ top: ribbon.y(p) }}>
              {lang === "en" ? en : vi}
            </span>
          ))}
          <input
            ref={range}
            type="range"
            min={0}
            max={0.999}
            step={0.001}
            defaultValue={0}
            aria-label={l.seek}
            onChange={(e) => stage.current?.seek(Number(e.target.value) * SCRIPTS[tech].len)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
      </div>
    </div>
  );
}
