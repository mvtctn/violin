"use client";
import { useState } from "react";
import { playSpec } from "@/lib/audio/engine";
import { api } from "@/lib/client";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { Fingerboard, Staff } from "../MusicArt";
import { TechniqueAnim, type TechId } from "../art/TechniqueAnim";
import { parseSeq } from "@/lib/music";

type TechItem = {
  id: TechId;
  name: { vi: string; en: string };
  level: { vi: string; en: string };
  bpm: number;
  spec: string;
  seq: string;
  goal: { vi: string; en: string };
  steps: { vi: string[]; en: string[] };
};

const TECHNIQUES: TechItem[] = [
  {
    id: "vibrato",
    name: { vi: "Rung ngón (Vibrato)", en: "Vibrato" },
    level: { vi: "Trung cấp – Nâng cao", en: "Intermediate – Advanced" },
    bpm: 60,
    spec: "VIBRATO2:A4:2 C#5:4",
    seq: "A4:2 C#5:4",
    goal: { vi: "Tạo độ ngân ấm áp 5–6 dao động/giây bằng cổ tay hoặc cánh tay trái.", en: "Produce a warm 5–6 Hz pitch oscillation from the left wrist or arm." },
    steps: {
      vi: [
        "Đặt ngón 2 trên dây La (Đô#), ngón cái thả lỏng.",
        "Lăn đầu ngón về phía cuộn đàn (hơi thấp xuống) rồi trở lại nốt chính như con lắc.",
        "Tập theo nhịp: 2 dao động/phách → 4 dao động/phách → liên tục mượt mà.",
      ],
      en: [
        "Place finger 2 on the A string (C♯) with a relaxed left thumb.",
        "Roll the fingertip slightly towards the scroll and back to pitch like a pendulum.",
        "Practise rhythmically: 2 pulses/beat → 4 pulses/beat → continuous smooth vibrato.",
      ],
    },
  },
  {
    id: "tremolo",
    name: { vi: "Rung vĩ (Tremolo)", en: "Bowed Tremolo" },
    level: { vi: "Nâng cao", en: "Advanced" },
    bpm: 72,
    spec: "TREMOLO:E5:4 F#5:4",
    seq: "E5:4 F#5:4",
    goal: { vi: "Đẩy/kéo vĩ cực nhanh bằng cổ tay phải ở phần ngọn hoặc giữa vĩ, tạo hiệu ứng kịch tính.", en: "Rapid wrist-driven down/up bow strokes in the upper-middle bow for dramatic shimmer." },
    steps: {
      vi: [
        "Đưa vĩ lên 1/3 phía ngọn vĩ, cổ tay và các ngón tay phải thật mềm.",
        "Lắc cổ tay nhanh và nhỏ (biên độ chỉ 2–3 cm lông vĩ), giữ cánh tay trên yên tĩnh.",
        "Tập tăng dần tốc độ từ móc kép (16th) lên tremolo tự do không đếm phách.",
      ],
      en: [
        "Play in the upper third of the bow with a supple right wrist and fingers.",
        "Use tiny 2–3 cm wrist oscillations while keeping the upper arm calm.",
        "Accelerate gradually from measured 16th notes into unmeasured orchestral tremolo.",
      ],
    },
  },
  {
    id: "trill",
    name: { vi: "Láy rền (Trill)", en: "Trill" },
    level: { vi: "Nâng cao", en: "Advanced" },
    bpm: 76,
    spec: "TRILL:A4:3 B4:3",
    seq: "A4:3 B4:3",
    goal: { vi: "Đập và nhấc ngón tay trái nhanh, đều và nhẹ nhàng giữa nốt chính và nốt trên liền kề.", en: "Fast, even, tension-free finger alternation between the main note and upper neighbour." },
    steps: {
      vi: [
        "Giữ ngón dưới cố định trên dây, chỉ nâng nhẹ ngón trên (cách dây ~5 mm).",
        "Thả rơi ngón từ khớp gốc (knuckle) như búa đàn piano, nhấc lên bằng độ bật tự nhiên.",
        "Tập nhóm 2 – 4 – 8 nốt trong một phách trước khi láy tự do.",
      ],
      en: [
        "Anchor the lower finger lightly; lift the trilling finger only ~5 mm above the string.",
        "Drop from the base knuckle cleanly and let the string rebound the finger up.",
        "Practise measured groups of 2, 4, then 8 notes per beat before free trilling.",
      ],
    },
  },
  {
    id: "spiccato",
    name: { vi: "Vĩ nảy (Spiccato)", en: "Spiccato" },
    level: { vi: "Trung cấp – Nâng cao", en: "Intermediate – Advanced" },
    bpm: 108,
    spec: "STACCATO:G4:0.5 G4:0.5 B4:0.5 G4:0.5 D5:0.5 B4:0.5 G5:1",
    seq: "G4:0.5 G4:0.5 B4:0.5 G4:0.5 D5:0.5 B4:0.5 G5:1",
    goal: { vi: "Tận dụng độ đàn hồi của cán vĩ tại điểm cân bằng để vĩ tự nảy khỏi dây.", en: "Use the stick's natural spring at the balance point so the bow bounces cleanly." },
    steps: {
      vi: [
        "Tìm điểm cân bằng của vĩ (khoảng 1/3 từ gót vĩ).",
        "Vẽ hình chữ U nông trên dây thay vì đập thẳng xuống; ngón út phải giúp kiểm soát độ nảy.",
        "Giữ tiếng 'ping' tròn, không bị rít hoặc lạch cạch.",
      ],
      en: [
        "Locate the balance point (roughly a third up from the frog).",
        "Brush the string in a shallow U-shape rather than dropping straight down; balance with the pinky.",
        "Aim for a round, ringing 'ping' on every stroke.",
      ],
    },
  },
  {
    id: "pizzicato",
    name: { vi: "Gẩy dây (Pizzicato)", en: "Pizzicato" },
    level: { vi: "Sơ cấp – Nâng cao", en: "Elementary – Advanced" },
    bpm: 88,
    spec: "PIZZ:D4 A4 F#5 D5 G4 B4 D5 G5",
    seq: "D4 A4 F#5 D5 G4 B4 D5 G5",
    goal: { vi: "Gẩy dây bằng thịt đầu ngón trỏ phải, tạo tiếng vang tròn và đều nhịp.", en: "Pluck with the fleshy pad of the right index finger for a warm, resonant tone." },
    steps: {
      vi: [
        "Tựa nhẹ ngón cái phải vào góc bên phải của bàn phím (cách cuối bàn phím ~3 cm).",
        "Gẩy ngang dây bằng phần thịt ngón trỏ (không dùng móng tay), giữ vĩ gọn trong lòng bàn tay.",
        "Ngón tay trái vẫn bấm chắc đầu ngón để nốt pizzicato ngân dài.",
      ],
      en: [
        "Anchor your right thumb against the side of the fingerboard (~3 cm from the end).",
        "Pluck across the string with the fleshy index pad while cradling the bow.",
        "Keep left fingers firm so each plucked note rings clearly.",
      ],
    },
  },
  {
    id: "harmonic",
    name: { vi: "Bồi âm tự nhiên (Harmonics)", en: "Natural Harmonics" },
    level: { vi: "Nâng cao", en: "Advanced" },
    bpm: 64,
    spec: "HARMONIC:A5:2 E6:2 D5:2 A5:2",
    seq: "A5:2 E6:2 D5:2 A5:2",
    goal: { vi: "Chạm thật nhẹ tại điểm chia 1/2 hoặc 1/3 dây để tạo âm thanh trong suốt như tiếng sáo.", en: "Touch the string lightly at nodal points (1/2 or 1/3) for a pure flute-like tone." },
    steps: {
      vi: [
        "Chạm hờ đầu ngón út (hoặc ngón 3 ở thế 3) đúng điểm giữa dây (quãng 8), KHÔNG ấn xuống bàn phím.",
        "Kéo vĩ nhanh và nhẹ gần ngựa đàn hơn bình thường một chút.",
        "Thử trên cả 4 dây buông Sol – Rê – La – Mi để cảm nhận điểm nút.",
      ],
      en: [
        "Touch the string lightly at its exact midpoint (octave node) WITHOUT pressing to the fingerboard.",
        "Use a fast, light bow stroke slightly closer to the bridge.",
        "Practise across all four open strings G – D – A – E.",
      ],
    },
  },
  {
    id: "bariolage",
    name: { vi: "Chuyển dây lượn sóng (Bariolage)", en: "Bariolage (Wave Crossing)" },
    level: { vi: "Trung cấp – Nâng cao", en: "Intermediate – Advanced" },
    bpm: 96,
    spec: "E5:0.5 A4:0.5 E5:0.5 A4:0.5 F#5:0.5 A4:0.5 E5:0.5 A4:0.5",
    seq: "E5:0.5 A4:0.5 E5:0.5 A4:0.5 F#5:0.5 A4:0.5 E5:0.5 A4:0.5",
    goal: { vi: "Luân phiên nhanh giữa dây bấm và dây buông liền kề bằng cổ tay phải mềm mại.", en: "Alternate rapidly between a stopped string and an adjacent open string from the right wrist." },
    steps: {
      vi: [
        "Kéo luân phiên dây La (buông) và dây Mi (bấm) như chuyển động số 8 nhỏ ở cổ tay.",
        "Cánh tay trên giữ ở mặt phẳng giữa hai dây, không giật cả vai.",
        "Tập với metronome từ 72 → 96 → 120 BPM.",
      ],
      en: [
        "Alternate between open A and fingered E using a small figure-8 wrist motion.",
        "Keep the upper arm steady in the plane between the two strings.",
        "Build tempo with the metronome from 72 → 96 → 120 BPM.",
      ],
    },
  },
  {
    id: "shifting",
    name: { vi: "Chuyển thế bấm 1 → 3 (Shifting)", en: "1st to 3rd Position Shifting" },
    level: { vi: "Nâng cao", en: "Advanced" },
    bpm: 72,
    spec: "A4:1 B4:1 D5:2 E5:1 F#5:1 A5:2",
    seq: "A4:1 B4:1 D5:2 E5:1 F#5:1 A5:2",
    goal: { vi: "Trượt nhẹ cả bàn tay và ngón cái lên thế 3 đúng cao độ, không giật cục.", en: "Glide the left hand and thumb smoothly up to 3rd position with clean intonation." },
    steps: {
      vi: [
        "Từ thế 1 (ngón 1 bấm Si4 trên dây La), thả lỏng lực bấm nhưng giữ ngón chạm dây.",
        "Trượt cả bàn tay và ngón cái lên cho tới khi ngón 1 nằm ở nốt Rê5.",
        "Kiểm tra độ chuẩn bằng cách so nốt Rê5 với dây Rê buông (quãng 8).",
      ],
      en: [
        "From 1st position (finger 1 on B4 on A), release finger pressure while staying on the string.",
        "Glide hand and thumb together until finger 1 lands on D5.",
        "Check intonation by comparing D5 against the open D string (octave).",
      ],
    },
  },
];

export function TechniqueLab() {
  const lang = useLang();
  const en = lang === "en";
  const [sel, setSel] = useState(TECHNIQUES[0].id);
  const [done, setDone] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const tech = TECHNIQUES.find((x) => x.id === sel) ?? TECHNIQUES[0];
  const events = parseSeq(tech.seq);
  const firstNote = events.find((e) => e.note)?.note ?? "A4";

  async function markPracticed() {
    try {
      const res = await api<{ xp: number }>("/api/practice", "POST", { minutes: 5, kind: "free", note: `${tech.name.vi}` });
      setDone((d) => (d.includes(tech.id) ? d : [...d, tech.id]));
      setMsg(
        res.xp > 0
          ? en ? `Logged +${res.xp} XP for technique practice!` : `Đã ghi nhận +${res.xp} XP luyện kỹ thuật!`
          : en ? "Marked as practiced. This time is already logged." : "Đã đánh dấu. Thời gian này đã được ghi trước đó.",
      );
    } catch {
      setMsg(en ? "Could not log session." : "Không lưu được buổi tập.");
    }
  }

  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-2xl">
            <Icon name="sparkle" className="h-5 w-5 text-gold" />
            {en ? "Advanced Technique Lab" : "Phòng tập kỹ thuật nâng cao"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {en
              ? "Essential bowing and left-hand drills (vibrato, tremolo, trill, spiccato, harmonics, shifting) — always unlocked."
              : "Các bài tập tay vĩ & tay trái thiết yếu (rung ngón, tremolo, láy rền, spiccato, bồi âm, chuyển thế) — mở sẵn để tập mỗi ngày."}
          </p>
        </div>
        <span className="chip">
          {done.length}/{TECHNIQUES.length} {en ? "practised" : "đã tập"}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {TECHNIQUES.map((x) => (
          <button
            key={x.id}
            onClick={() => {
              setSel(x.id);
              setMsg(null);
            }}
            className={`chip !px-3 !py-1.5 transition ${sel === x.id ? "!bg-gold !text-ink" : done.includes(x.id) ? "!border-teal/50 !text-teal" : "hover:bg-white/15"}`}
          >
            {done.includes(x.id) && "✓ "}
            {x.name[lang]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        <div className="space-y-4">
          <div>
            <div className="text-xs font-semibold tracking-widest text-gold uppercase">{tech.level[lang]} · {tech.bpm} BPM</div>
            <h3 className="mt-1 font-display text-2xl">{tech.name[lang]}</h3>
            <p className="mt-1 text-sm text-cream/85">{tech.goal[lang]}</p>
          </div>
          <ol className="space-y-2 text-sm">
            {tech.steps[lang].map((s, i) => (
              <li key={i} className="flex gap-3 rounded-xl bg-white/5 p-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold/20 text-xs font-bold text-gold">{i + 1}</span>
                <span className="text-cream/90">{s}</span>
              </li>
            ))}
          </ol>
          <div className="btn-row flex flex-wrap items-center gap-3">
            <button onClick={() => playSpec(tech.spec, tech.bpm)} className="btn btn-gold">
              {en ? "▶ Hear technique demo" : "▶ Nghe mẫu kỹ thuật"}
            </button>
            <button onClick={markPracticed} className="btn btn-ghost">
              {en ? "✓ Log 5 min (+10 XP)" : "✓ Đánh dấu đã tập 5′ (+10 XP)"}
            </button>
          </div>
          {msg && <p className="text-sm text-teal">{msg}</p>}
        </div>

        <div className="min-w-0 space-y-3 rounded-2xl bg-black/25 p-4">
          <TechniqueAnim tech={tech.id} />
          <div className="overflow-x-auto">
            <Staff events={events} className="h-24" />
          </div>
          <Fingerboard note={firstNote} showMap className="w-full" />
        </div>
      </div>
    </div>
  );
}
