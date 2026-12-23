/** Giáo trình: 8 cấp độ từ Cơ bản tới Nâng cao & Hòa tấu. Dùng chung client + server (không chứa đáp án bài kiểm tra). */

import type { DemoId } from "@/components/art/technique/demos";

export type Step =
  | { kind: "text"; title: string; body: string[] }
  | { kind: "tip"; text: string }
  /** Hoạt hình 3D. Không có chữ cần dịch nên bản tiếng Anh bỏ qua bước này khi ghép theo thứ tự. */
  | { kind: "anim"; demo: DemoId }
  | { kind: "violin-parts" }
  | { kind: "posture" }
  | { kind: "bow-hold" }
  | { kind: "bow-anim"; pattern: ("down" | "up")[]; caption: string }
  | { kind: "listen"; title: string; seq: string; bpm: number; caption?: string; vibrato?: boolean; staccato?: boolean; pizzicato?: boolean; tremolo?: boolean; trill?: boolean; harmonic?: boolean }
  | { kind: "tuner-link" }
  | { kind: "song-preview"; songId: string }
  | { kind: "note-values" };

export type MiniQ = { q: string; options: string[]; answer: number; explain?: string; audio?: string };

export type Exercise =
  | { type: "quiz"; questions: MiniQ[] }
  | { type: "pitch"; notes: string[]; tolerance: number; title: string }
  | { type: "ear"; pool: string[]; rounds: number; title: string }
  | { type: "rhythm"; bpm: number; beats: number; title: string; bowing?: boolean }
  | { type: "play-along"; songId: string }
  | { type: "record"; prompt: string; songId?: string };

export type Lesson = { id: string; title: string; summary: string; minutes: number; icon: string; steps: Step[]; exercise: Exercise };
export type Level = { id: string; order: number; title: string; tier: string; color: string; description: string; lessons: Lesson[] };

export const LEVELS: Level[] = [
  {
    id: "l1",
    order: 1,
    title: "Làm quen với Violin",
    tier: "Cơ bản",
    color: "#d4a24c",
    description: "Cấu tạo cây đàn, tư thế, cách cầm vĩ và lên dây.",
    lessons: [
      {
        id: "l1-parts",
        title: "Cấu tạo cây đàn",
        summary: "Gọi đúng tên từng bộ phận của violin và vĩ.",
        minutes: 8,
        icon: "🎻",
        steps: [
          {
            kind: "text",
            title: "Cây đàn của bạn",
            body: [
              "Violin là nhạc cụ dây cao nhất trong họ vĩ cầm (violin – viola – cello – contrabass). Âm thanh sinh ra khi lông vĩ cọ xát làm dây rung, rung động truyền qua ngựa đàn xuống mặt đàn và được hộp cộng hưởng khuếch đại.",
              "Hãy di chuột (hoặc chạm) vào từng bộ phận trên hình để xem tên và chức năng.",
            ],
          },
          { kind: "anim", demo: "parts" },
          { kind: "violin-parts" },
          { kind: "tip", text: "Không chạm tay vào lông vĩ: dầu trên da làm lông vĩ mất độ bám, âm thanh sẽ bị trượt." },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Bộ phận nào đỡ dây đàn và truyền rung động xuống mặt đàn?", options: ["Bàn phím", "Ngựa đàn", "Cuộn đàn", "Cằm tì"], answer: 1 },
            { q: "Dùng gì để lên dây tinh chỉnh từng chút một?", options: ["Trục lên dây", "Khóa vĩ", "Vít tinh chỉnh (fine tuner)", "Tai đàn"], answer: 2 },
            { q: "Nhựa thông (rosin) được bôi vào đâu?", options: ["Lông vĩ", "Dây đàn", "Mặt đàn", "Bàn phím"], answer: 0 },
          ],
        },
      },
      {
        id: "l1-posture",
        title: "Tư thế đứng & giữ đàn",
        summary: "Đặt đàn trên vai, cằm tì nhẹ, cổ tay thẳng.",
        minutes: 10,
        icon: "🧍",
        steps: [
          {
            kind: "text",
            title: "Tư thế cơ bản",
            body: [
              "Đứng thẳng, hai chân rộng bằng vai, trọng tâm hơi dồn về chân trái. Vai thả lỏng.",
              "Đặt đàn lên xương đòn bên trái, hàm dưới tựa nhẹ vào cằm tì. Đầu đàn hướng sang trái khoảng 45° và hơi chếch lên.",
              "Tay trái đỡ cần đàn bằng gốc ngón trỏ và ngón cái – không bóp chặt. Cổ tay trái thẳng, không gập vào cần đàn.",
            ],
          },
          { kind: "anim", demo: "posture" },
          { kind: "posture" },
          { kind: "tip", text: "Mẹo tự kiểm tra: bỏ tay trái ra, đàn vẫn đứng vững nhờ vai và cằm? Nếu được, tư thế của bạn đã đúng." },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Đàn được đặt lên vai nào?", options: ["Vai phải", "Vai trái", "Giữa ngực", "Tùy thích"], answer: 1 },
            { q: "Cổ tay trái khi giữ cần đàn nên thế nào?", options: ["Gập vào cần đàn", "Thẳng, thả lỏng", "Cong ra ngoài", "Tì vào thân đàn"], answer: 1 },
            { q: "Đầu đàn hướng về đâu?", options: ["Thẳng ra trước", "Sang trái khoảng 45°", "Sang phải", "Chúc xuống đất"], answer: 1 },
          ],
        },
      },
      {
        id: "l1-bowhold",
        title: "Cách cầm vĩ",
        summary: "Bàn tay mềm mại như cầm một chú chim nhỏ.",
        minutes: 10,
        icon: "🪶",
        steps: [
          {
            kind: "text",
            title: "Năm ngón – năm nhiệm vụ",
            body: [
              "Ngón cái hơi cong, đặt ở góc giữa khóa vĩ và cán vĩ. Ngón giữa và ngón áp út vòng qua cán vĩ, đối diện ngón cái.",
              "Ngón trỏ đặt trên cán vĩ ở đốt thứ hai – đây là ngón điều khiển sức nặng. Ngón út cong, đầu ngón đứng trên cán vĩ để giữ thăng bằng.",
            ],
          },
          { kind: "anim", demo: "bowhold" },
          { kind: "bow-hold" },
          { kind: "tip", text: "Tập 'nhện bò': cầm vĩ dựng đứng, bò các ngón lên xuống cán vĩ để bàn tay mềm dẻo." },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Ngón nào giữ thăng bằng cho vĩ, đứng cong trên cán vĩ?", options: ["Ngón cái", "Ngón trỏ", "Ngón út", "Ngón giữa"], answer: 2 },
            { q: "Ngón cái nên như thế nào?", options: ["Duỗi thẳng cứng", "Hơi cong, mềm", "Đặt dưới lông vĩ", "Không chạm vĩ"], answer: 1 },
            { q: "Ngón nào điều khiển sức nặng tì lên dây?", options: ["Ngón trỏ", "Ngón út", "Ngón áp út", "Ngón cái"], answer: 0 },
          ],
        },
      },
      {
        id: "l1-tuning",
        title: "Lên dây đàn",
        summary: "Sol – Rê – La – Mi và cách dùng tuner.",
        minutes: 12,
        icon: "🎚️",
        steps: [
          {
            kind: "text",
            title: "Bốn dây, cách nhau quãng 5",
            body: [
              "Từ trầm đến bổng: Sol (G3), Rê (D4), La (A4 = 440 Hz), Mi (E5). Hai dây cạnh nhau luôn cách nhau một quãng 5 đúng.",
              "Luôn lên dây La trước, rồi Rê, Sol và cuối cùng là Mi. Dùng vít tinh chỉnh cho lệch nhỏ, chỉ dùng trục lên dây khi lệch nhiều.",
            ],
          },
          { kind: "anim", demo: "tuning" },
          { kind: "listen", title: "Nghe 4 dây buông", seq: "G3:2 D4:2 A4:2 E5:2", bpm: 70, caption: "Sol – Rê – La – Mi" },
          { kind: "tuner-link" },
          { kind: "tip", text: "Vặn trục lên dây thì đồng thời ấn nhẹ vào trong để trục không bị tuột. Đừng lên quá căng – dây Mi rất dễ đứt!" },
        ],
        exercise: { type: "ear", pool: ["G3", "D4", "A4", "E5"], rounds: 6, title: "Nghe và đoán dây buông" },
      },
    ],
  },
  {
    id: "l2",
    order: 2,
    title: "Dây buông & Kéo vĩ",
    tier: "Cơ bản",
    color: "#d9734e",
    description: "Tạo âm thanh đầu tiên, kéo vĩ xuống – lên, giữ nhịp và chuyển dây.",
    lessons: [
      {
        id: "l2-open",
        title: "Âm thanh đầu tiên",
        summary: "Kéo vĩ trên dây La và dây Rê buông.",
        minutes: 10,
        icon: "🎵",
        steps: [
          {
            kind: "text",
            title: "Điểm tiếp xúc",
            body: [
              "Đặt vĩ giữa ngựa đàn và cuối bàn phím, vĩ song song với ngựa đàn. Để sức nặng tự nhiên của cánh tay rơi xuống dây qua ngón trỏ.",
              "Kéo chậm, đều. Âm thanh tốt là âm 'tròn', không rít, không sột soạt.",
            ],
          },
          { kind: "anim", demo: "contact" },
          { kind: "listen", title: "Dây La buông", seq: "A4:4", bpm: 60 },
          { kind: "listen", title: "Dây Rê buông", seq: "D4:4", bpm: 60 },
        ],
        exercise: { type: "pitch", notes: ["A4", "A4", "D4", "D4"], tolerance: 40, title: "Kéo dây buông: La, La, Rê, Rê" },
      },
      {
        id: "l2-bowing",
        title: "Kéo vĩ xuống & lên",
        summary: "Ký hiệu ⊓ (kéo xuống) và V (đẩy lên).",
        minutes: 10,
        icon: "↕️",
        steps: [
          {
            kind: "text",
            title: "Hai hướng kéo vĩ",
            body: [
              "Kéo xuống (down-bow, ký hiệu ⊓): từ gót vĩ ra mũi vĩ, cánh tay mở ra. Đẩy lên (up-bow, ký hiệu V): từ mũi vĩ về gót vĩ.",
              "Phách mạnh thường dùng kéo xuống. Hãy xem hoạt hình và đếm theo.",
            ],
          },
          { kind: "anim", demo: "fullbow" },
          { kind: "bow-anim", pattern: ["down", "up", "down", "up"], caption: "⊓ V ⊓ V – mỗi hướng 1 phách" },
        ],
        exercise: { type: "rhythm", bpm: 60, beats: 8, title: "Gõ theo nhịp kéo vĩ (⊓ V ⊓ V…)", bowing: true },
      },
      {
        id: "l2-rhythm",
        title: "Nhịp và phách",
        summary: "Nốt tròn, trắng, đen, móc đơn và máy đếm nhịp.",
        minutes: 10,
        icon: "⏱️",
        steps: [
          {
            kind: "text",
            title: "Trường độ nốt nhạc",
            body: [
              "Trong nhịp 4/4: nốt tròn = 4 phách, nốt trắng = 2 phách, nốt đen = 1 phách, nốt móc đơn = ½ phách.",
              "Máy đếm nhịp (metronome) giúp bạn giữ tốc độ đều. Tốc độ đo bằng BPM – số phách mỗi phút.",
            ],
          },
          { kind: "anim", demo: "rhythm" },
          { kind: "note-values" },
          { kind: "listen", title: "Đen – đen – trắng", seq: "A4:1 A4:1 A4:2 D4:1 D4:1 D4:2", bpm: 80 },
        ],
        exercise: { type: "rhythm", bpm: 80, beats: 12, title: "Gõ đúng phách ở 80 BPM" },
      },
      {
        id: "l2-crossing",
        title: "Chuyển dây",
        summary: "Đổi độ cao cánh tay phải để sang dây khác.",
        minutes: 12,
        icon: "🔀",
        steps: [
          {
            kind: "text",
            title: "Mỗi dây một 'tầng'",
            body: [
              "Mỗi dây có một độ cao riêng của khuỷu tay phải. Dây Sol: khuỷu tay cao nhất; dây Mi: khuỷu tay thấp nhất.",
              "Khi chuyển dây, chỉ đổi độ cao cánh tay, không xoay cổ tay đột ngột.",
            ],
          },
          { kind: "anim", demo: "crossing" },
          { kind: "listen", title: "Rê – La – Mi – La", seq: "D4:2 A4:2 E5:2 A4:2", bpm: 72 },
          { kind: "song-preview", songId: "open-strings" },
        ],
        exercise: { type: "play-along", songId: "open-strings" },
      },
    ],
  },
  {
    id: "l3",
    order: 3,
    title: "Thế bấm thứ nhất",
    tier: "Sơ cấp",
    color: "#5fb3a1",
    description: "Đặt ngón 1-2-3 trên dây La và Rê, gam Rê trưởng và đọc nốt.",
    lessons: [
      {
        id: "l3-astring",
        title: "Ngón 1-2-3 trên dây La",
        summary: "La – Si – Đô thăng – Rê.",
        minutes: 12,
        icon: "☝️",
        steps: [
          {
            kind: "text",
            title: "Thế bấm thứ nhất",
            body: [
              "Ngón 1 cách đầu cần đàn khoảng 1 cung (Si). Ngón 2 cao cách ngón 1 một cung (Đô thăng). Ngón 3 sát ngón 2, cách nửa cung (Rê).",
              "Bấm bằng đầu ngón tay, ngón cong như hình chiếc cầu. Nhiều người mới dán băng keo đánh dấu vị trí trên bàn phím – rất nên làm!",
            ],
          },
          { kind: "anim", demo: "astring" },
          { kind: "listen", title: "Dây La: ngón 0-1-2-3", seq: "A4 B4 C#5 D5:2 C#5 B4 A4:2", bpm: 70 },
        ],
        exercise: { type: "pitch", notes: ["A4", "B4", "C#5", "D5"], tolerance: 35, title: "Chơi La – Si – Đô# – Rê" },
      },
      {
        id: "l3-dstring",
        title: "Ngón 1-2-3 trên dây Rê",
        summary: "Rê – Mi – Fa thăng – Sol.",
        minutes: 12,
        icon: "✌️",
        steps: [
          {
            kind: "text",
            title: "Cùng khuôn ngón, khác dây",
            body: [
              "Khuôn ngón giống hệt dây La: ngón 1 – khoảng 1 cung – ngón 2 – nửa cung – ngón 3. Trên dây Rê ta được Mi, Fa thăng, Sol.",
              "Nâng nhẹ khuỷu tay phải để vĩ nằm trên dây Rê mà không chạm dây Sol hay dây La.",
            ],
          },
          { kind: "anim", demo: "dstring" },
          { kind: "listen", title: "Dây Rê: ngón 0-1-2-3", seq: "D4 E4 F#4 G4:2 F#4 E4 D4:2", bpm: 70 },
        ],
        exercise: { type: "pitch", notes: ["D4", "E4", "F#4", "G4"], tolerance: 35, title: "Chơi Rê – Mi – Fa# – Sol" },
      },
      {
        id: "l3-dscale",
        title: "Gam Rê trưởng",
        summary: "8 nốt trên 2 dây, có piano & cello đệm.",
        minutes: 15,
        icon: "🎼",
        steps: [
          {
            kind: "text",
            title: "Gam đầu tiên",
            body: [
              "Ghép dây Rê và dây La: Rê Mi Fa# Sol | La Si Đô# Rê. Đây là gam Rê trưởng – nền tảng của rất nhiều bài nhạc violin.",
              "Ở chế độ hòa tấu, piano rải hợp âm và cello giữ âm trầm. Bạn có thể giảm tốc độ, tắt từng nhạc cụ.",
            ],
          },
          { kind: "anim", demo: "song:scale-d" },
          { kind: "song-preview", songId: "scale-d" },
          { kind: "song-preview", songId: "hrimaly-d-major" },
          { kind: "song-preview", songId: "wohlfahrt-45-1" },
        ],
        exercise: { type: "play-along", songId: "scale-d" },
      },
      {
        id: "l3-reading",
        title: "Đọc nốt nhạc",
        summary: "Khuông nhạc, khóa Sol và vị trí các nốt.",
        minutes: 12,
        icon: "📖",
        steps: [
          {
            kind: "text",
            title: "Khóa Sol",
            body: [
              "Violin đọc ở khóa Sol. Năm dòng kẻ từ dưới lên: Mi – Sol – Si – Rê – Fa. Bốn khe: Fa – La – Đô – Mi.",
              "Dây Sol buông nằm dưới 2 dòng kẻ phụ bên dưới khuông, dây Rê ở dưới dòng 1, dây La ở khe thứ 2, dây Mi ở khe thứ 4.",
            ],
          },
          { kind: "anim", demo: "reading" },
          { kind: "listen", title: "Nốt trên khuông", seq: "E4 G4 B4 D5 F#5:2", bpm: 70, caption: "Các nốt nằm trên 5 dòng kẻ" },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Violin đọc nhạc ở khóa nào?", options: ["Khóa Fa", "Khóa Đô", "Khóa Sol", "Khóa Rê"], answer: 2 },
            { q: "Nốt nằm ở khe thứ 2 (từ dưới lên) của khuông khóa Sol là?", options: ["Fa", "La", "Đô", "Mi"], answer: 1 },
            { q: "Nghe đoạn sau. Đây là dây buông nào?", options: ["Sol", "Rê", "La", "Mi"], answer: 3, audio: "E5:3" },
            { q: "Dòng kẻ thứ nhất (dưới cùng) của khóa Sol là nốt?", options: ["Mi", "Sol", "Si", "Rê"], answer: 0 },
          ],
        },
      },
    ],
  },
  {
    id: "l4",
    order: 4,
    title: "Những bài nhạc đầu tiên",
    tier: "Sơ cấp",
    color: "#c55d8a",
    description: "Chơi trọn bài cùng ban nhạc đệm và ghi âm lại tiếng đàn.",
    lessons: [
      {
        id: "l4-twinkle",
        title: "Lấp lánh ngôi sao nhỏ",
        summary: "Bài nhạc kinh điển cho người mới, có đệm.",
        minutes: 15,
        icon: "⭐",
        steps: [
          { kind: "text", title: "Bài nhạc đầu tay", body: ["Bài nằm trên dây La và dây Mi, dùng ngón 1-2-3. Mỗi nốt đen kéo một vĩ ngắn, nốt trắng kéo vĩ dài gấp đôi."] },
          { kind: "anim", demo: "song:twinkle" },
          { kind: "song-preview", songId: "twinkle" },
        ],
        exercise: { type: "play-along", songId: "twinkle" },
      },
      {
        id: "l4-mary",
        title: "Chú cừu nhỏ của Mary",
        summary: "Luyện ngón 1 và 2 trên dây La.",
        minutes: 12,
        icon: "🐑",
        steps: [
          { kind: "anim", demo: "song:mary" },
          { kind: "song-preview", songId: "mary" },
        ],
        exercise: { type: "play-along", songId: "mary" },
      },
      {
        id: "l4-ode",
        title: "Khúc ca Niềm vui",
        summary: "Beethoven trên dây Rê, nhịp chấm dôi.",
        minutes: 15,
        icon: "🎉",
        steps: [
          { kind: "text", title: "Nốt đen chấm dôi", body: ["Dấu chấm sau nốt kéo dài thêm một nửa trường độ: đen chấm dôi = 1½ phách, theo sau thường là một móc đơn ½ phách."] },
          { kind: "anim", demo: "song:ode" },
          { kind: "song-preview", songId: "ode" },
        ],
        exercise: { type: "play-along", songId: "ode" },
      },
      {
        id: "l4-record",
        title: "Ghi âm & tự nghe lại",
        summary: "Ghi lại tiếng đàn, nghe và tự nhận xét.",
        minutes: 10,
        icon: "🎙️",
        steps: [
          {
            kind: "text",
            title: "Nghe chính mình",
            body: [
              "Khi đang chơi, tai ta tập trung vào ngón tay nên khó nghe chính xác. Ghi âm giúp bạn nhận ra chỗ lệch cao độ, vĩ bị rít hay nhịp không đều.",
              "Mẹo: ghi âm mỗi tuần một lần cùng một bài để thấy rõ sự tiến bộ. Các bản ghi được lưu trong mục Luyện tập.",
            ],
          },
          { kind: "anim", demo: "song:twinkle" },
        ],
        exercise: { type: "record", prompt: "Ghi âm bạn chơi 'Lấp lánh ngôi sao nhỏ' (hoặc gam Rê trưởng).", songId: "twinkle" },
      },
    ],
  },
  {
    id: "l5",
    order: 5,
    title: "Mở rộng kỹ thuật",
    tier: "Trung cấp",
    color: "#6c8fe0",
    description: "Dây Mi, gam La trưởng, legato – staccato và bài nhạc dài hơn.",
    lessons: [
      {
        id: "l5-estring",
        title: "Dây Mi",
        summary: "Mi – Fa thăng – Sol thăng – La.",
        minutes: 12,
        icon: "✨",
        steps: [
          { kind: "text", title: "Dây cao nhất", body: ["Dây Mi mỏng và sáng. Hạ thấp khuỷu tay phải, giảm lực tì vĩ một chút để tiếng không bị chói."] },
          { kind: "anim", demo: "estring" },
          { kind: "listen", title: "Dây Mi: ngón 0-1-2-3", seq: "E5 F#5 G#5 A5:2 G#5 F#5 E5:2", bpm: 70 },
        ],
        exercise: { type: "pitch", notes: ["E5", "F#5", "G#5", "A5"], tolerance: 30, title: "Chơi Mi – Fa# – Sol# – La" },
      },
      {
        id: "l5-ascale",
        title: "Gam La trưởng",
        summary: "Hai dây La và Mi, có hòa tấu.",
        minutes: 15,
        icon: "🎼",
        steps: [
          { kind: "anim", demo: "song:scale-a" },
          { kind: "song-preview", songId: "scale-a" },
        ],
        exercise: { type: "play-along", songId: "scale-a" },
      },
      {
        id: "l5-articulation",
        title: "Legato & Staccato",
        summary: "Liền tiếng và nảy tiếng.",
        minutes: 12,
        icon: "〰️",
        steps: [
          {
            kind: "text",
            title: "Hai cách nói của cây vĩ",
            body: [
              "Legato: các nốt nối liền nhau, nhiều nốt trên một hướng vĩ (ký hiệu dấu luyến). Staccato: nốt ngắn, tách rời, dừng vĩ trên dây giữa các nốt.",
            ],
          },
          { kind: "anim", demo: "articulation" },
          { kind: "listen", title: "Legato", seq: "D4 E4 F#4 G4 A4:4", bpm: 72 },
          { kind: "listen", title: "Staccato", seq: "D4 E4 F#4 G4 A4:4", bpm: 72, staccato: true },
        ],
        exercise: { type: "rhythm", bpm: 96, beats: 16, title: "Gõ đều 16 phách ở 96 BPM" },
      },
      {
        id: "l5-lightly",
        title: "Chèo thuyền nhẹ nhàng",
        summary: "Chuyển dây và giữ nhịp ở tốc độ vừa.",
        minutes: 15,
        icon: "⛵",
        steps: [
          { kind: "anim", demo: "song:lightly-row" },
          { kind: "song-preview", songId: "lightly-row" },
        ],
        exercise: { type: "play-along", songId: "lightly-row" },
      },
    ],
  },
  {
    id: "l6",
    order: 6,
    title: "Nâng cao & Hòa tấu",
    tier: "Nâng cao",
    color: "#9b6ad6",
    description: "Ngón 2 thấp, gam Sol, vibrato và hòa tấu cùng piano, cello.",
    lessons: [
      {
        id: "l6-gscale",
        title: "Ngón 2 thấp & Gam Sol trưởng",
        summary: "Đô bình trên dây La, bắt đầu từ dây Sol.",
        minutes: 15,
        icon: "🎼",
        steps: [
          { kind: "text", title: "Ngón 2 thấp", body: ["Ngón 2 thấp đặt sát ngón 1 (cách nửa cung). Trên dây La ta được Đô bình (C5), trên dây Sol được Si giáng… Gam Sol trưởng dùng cả ngón 2 cao (Fa#) và ngón 2 thấp (Đô)."] },
          { kind: "anim", demo: "low2" },
          { kind: "song-preview", songId: "scale-g" },
          { kind: "song-preview", songId: "hrimaly-g-major" },
          { kind: "song-preview", songId: "wohlfahrt-45-2" },
        ],
        exercise: { type: "play-along", songId: "scale-g" },
      },
      {
        id: "l6-minuet",
        title: "Minuet Sol trưởng",
        summary: "Điệu 3/4 Baroque với piano & cello.",
        minutes: 18,
        icon: "👑",
        steps: [
          { kind: "anim", demo: "song:minuet" },
          { kind: "song-preview", songId: "minuet" },
        ],
        exercise: { type: "play-along", songId: "minuet" },
      },
      {
        id: "l6-vibrato",
        title: "Giới thiệu vibrato",
        summary: "Làm tiếng đàn 'hát' và ấm hơn.",
        minutes: 12,
        icon: "🌊",
        steps: [
          {
            kind: "text",
            title: "Rung ngón",
            body: [
              "Vibrato là dao động nhẹ cao độ quanh nốt chính (khoảng 5–6 lần mỗi giây), tạo bởi chuyển động lăn của đầu ngón tay trái từ cổ tay hoặc cánh tay.",
              "Tập chậm: đặt ngón 2 trên dây La, lăn đầu ngón về phía cuộn đàn rồi trở lại, đều như con lắc. So sánh hai đoạn dưới đây.",
            ],
          },
          { kind: "anim", demo: "vibrato" },
          { kind: "listen", title: "Không vibrato", seq: "C#5:4", bpm: 60 },
          { kind: "listen", title: "Có vibrato", seq: "C#5:4", bpm: 60, vibrato: true },
        ],
        exercise: { type: "record", prompt: "Ghi âm một nốt dài có vibrato trên dây La (ngón 2), 4 phách." },
      },
      {
        id: "l6-canon",
        title: "Canon cung Rê – Hòa tấu",
        summary: "Bài hòa tấu trọn vẹn cùng piano và cello.",
        minutes: 20,
        icon: "🏛️",
        steps: [
          { kind: "text", title: "Trình diễn cùng ban nhạc", body: ["Cello lặp vòng bass 8 nốt, piano rải hợp âm, còn bạn là giọng chính. Nghe kỹ cello để vào đúng nhịp."] },
          { kind: "anim", demo: "song:canon" },
          { kind: "song-preview", songId: "canon" },
        ],
        exercise: { type: "play-along", songId: "canon" },
      },
    ],
  },
  {
    id: "l7",
    order: 7,
    title: "Chuyển thế bấm & Kỹ thuật vĩ nâng cao",
    tier: "Nâng cao",
    color: "#e0675e",
    description: "Thế bấm thứ 3, spiccato, hợp âm hai dây và trình diễn Vivaldi.",
    lessons: [
      {
        id: "l7-pos3",
        title: "Thế bấm thứ 3 (3rd Position)",
        summary: "Dịch tay trái lên cần đàn để mở rộng âm vực lên Đô6 – Mi6.",
        minutes: 18,
        icon: "☝️",
        steps: [
          {
            kind: "text",
            title: "Nguyên tắc chuyển thế",
            body: [
              "Ở thế thứ 3, ngón 1 đặt đúng vị trí cũ của ngón 3 ở thế 1: trên dây La là nốt Rê (D5), trên dây Mi là nốt La (A5).",
              "Giữ ngón cái đi cùng bàn tay một cách thả lỏng, không bóp cần đàn khi trượt nhẹ lên.",
            ],
          },
          { kind: "anim", demo: "shifting" },
          { kind: "anim", demo: "position3" },
          { kind: "listen", title: "Âm vực thế 3 trên dây Mi", seq: "A5 B5 C#6 D6:2 C#6 B5 A5:2", bpm: 72 },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Ở thế bấm thứ 3, ngón 1 trên dây La là nốt nào?", options: ["Si (B4)", "Đô thăng (C#5)", "Rê (D5)", "Mi (E5)"], answer: 2 },
            { q: "Ở thế bấm thứ 3, ngón 1 trên dây Mi là nốt nào?", options: ["Fa thăng (F#5)", "Sol thăng (G#5)", "La (A5)", "Si (B5)"], answer: 2 },
            { q: "Khi chuyển từ thế 1 lên thế 3, ngón cái trái nên…", options: ["Giữ cố định ở hạ ẩn", "Trượt nhẹ cùng bàn tay, không bóp cần", "Nhấc hẳn khỏi đàn", "Kẹp chặt vào thân đàn"], answer: 1 },
          ],
        },
      },
      {
        id: "l7-spiccato",
        title: "Spiccato & Martelé",
        summary: "Kỹ thuật nảy vĩ và nhấn sắc nét của nhạc cổ điển.",
        minutes: 15,
        icon: "〰️",
        steps: [
          {
            kind: "text",
            title: "Vĩ nảy tự nhiên",
            body: [
              "Spiccato dùng độ đàn hồi tự nhiên của cán vĩ tại điểm cân bằng (khoảng 1/3 từ gót vĩ), để vĩ tự nảy nhẹ khỏi dây giữa mỗi nốt.",
              "Martelé tạo cú 'cắn dây' dứt khoát trước khi kéo nhanh rồi dừng lại.",
            ],
          },
          { kind: "anim", demo: "spiccato" },
          { kind: "anim", demo: "martele" },
          { kind: "listen", title: "Spiccato trên chủ đề Mozart", seq: "G4:0.5 G4:0.5 B4:0.5 G4:0.5 D5:0.5 B4:0.5 G5:1", bpm: 108, staccato: true },
        ],
        exercise: { type: "rhythm", bpm: 112, beats: 16, title: "Giữ nhịp spiccato 16 phách ở 112 BPM" },
      },
      {
        id: "l7-doublestops",
        title: "Hợp âm hai dây (Double Stops)",
        summary: "Kéo đồng thời hai dây để tạo bè hòa âm dày dặn.",
        minutes: 15,
        icon: "🔀",
        steps: [
          {
            kind: "text",
            title: "Cân bằng lực vĩ trên hai dây",
            body: [
              "Đặt lông vĩ nằm trên mặt phẳng trung gian giữa hai dây cạnh nhau (ví dụ Rê và La). Hạ nhẹ trọng lượng cánh tay phải để cả hai dây cùng rung đều.",
              "Bắt đầu bằng cách giữ một dây buông làm nền (drone) và bấm giai điệu trên dây còn lại.",
            ],
          },
          { kind: "anim", demo: "doublestop" },
          { kind: "listen", title: "Hợp âm Rê – La và quãng 5", seq: "D4:2 A4:2 D4:2 E5:2", bpm: 70 },
        ],
        exercise: { type: "play-along", songId: "musette-d" },
      },
      {
        id: "l7-vivaldi",
        title: "Mùa Xuân – Vivaldi (Trích đoạn)",
        summary: "Hòa tấu Baroque rực rỡ cùng clavecin, viola và cello.",
        minutes: 20,
        icon: "✨",
        steps: [
          { kind: "text", title: "Phong cách Baroque", body: ["Chơi bằng vĩ gọn, sáng ở phần giữa vĩ; nghe rõ tiếng clavecin và cello giữ nhịp."] },
          { kind: "anim", demo: "song:vivaldi-spring" },
          { kind: "song-preview", songId: "vivaldi-spring" },
          { kind: "song-preview", songId: "wohlfahrt-45-4" },
          { kind: "song-preview", songId: "sevcik-op2-1" },
        ],
        exercise: { type: "play-along", songId: "vivaldi-spring" },
      },
    ],
  },
  {
    id: "l8",
    order: 8,
    title: "Trình diễn cổ điển & Hòa tấu bậc thầy",
    tier: "Nâng cao",
    color: "#f59e0b",
    description: "Sắc thái biểu cảm, Bach Concerto hai violin, Beethoven & buổi hòa nhạc tốt nghiệp.",
    lessons: [
      {
        id: "l8-dynamics",
        title: "Sắc thái & Biểu cảm (p, f, crescendo)",
        summary: "Điều khiển tốc độ vĩ, lực tì và điểm tiếp xúc.",
        minutes: 15,
        icon: "🌊",
        steps: [
          {
            kind: "text",
            title: "Ba yếu tố tạo âm sắc",
            body: [
              "Âm lượng và màu sắc tiếng violin phụ thuộc vào 3 biến số: tốc độ kéo vĩ, trọng lượng cánh tay (tì nhẹ hay sâu) và điểm tiếp xúc (gần ngựa đàn = sáng mạnh; gần bàn phím = êm dịu).",
              "Muốn crescendo (mạnh dần): tăng dần tốc độ vĩ và đưa điểm tiếp xúc nhích về phía ngựa đàn.",
            ],
          },
          { kind: "anim", demo: "dynamics" },
          { kind: "listen", title: "Giai điệu hát dài (Meditation)", seq: "F#5:2 A4:1 D5:1 F#5:1.5 E5:0.5 D5:2", bpm: 60, vibrato: true },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Muốn âm thanh sáng, vang và mạnh (forte), nên đặt vĩ ở đâu?", options: ["Trên bàn phím (sul tasto)", "Gần ngựa đàn hơn", "Sát cuộn đàn", "Giữa bàn phím"], answer: 1 },
            { q: "Kéo vĩ gần bàn phím (sul tasto) tạo ra âm sắc như thế nào?", options: ["Rất gắt", "Êm dịu, mờ ảo, ít họa âm cao", "Nảy mạnh", "Không ra tiếng"], answer: 1 },
            { q: "Để chơi crescendo (to dần) mượt mà, bạn nên…", options: ["Tăng dần tốc độ vĩ và lực cánh tay", "Đập vĩ xuống dây", "Ngừng vibrato", "Dùng ít lông vĩ hơn"], answer: 0 },
          ],
        },
      },
      {
        id: "l8-bach",
        title: "Bach – Concerto hai Violin (Rê thứ)",
        summary: "Kiệt tác đối vị Baroque ở giọng Rê thứ.",
        minutes: 20,
        icon: "🏛️",
        steps: [
          { kind: "text", title: "Lưu ý dấu hóa Rê thứ", body: ["Giọng Rê thứ có Si giáng (ngón 1 thấp trên dây La, ngón 2 thấp trên dây Sol). Giữ nhịp móc đơn thật đều."] },
          { kind: "anim", demo: "song:bach-double" },
          { kind: "song-preview", songId: "bach-double" },
        ],
        exercise: { type: "play-along", songId: "bach-double" },
      },
      {
        id: "l8-mozart",
        title: "Mozart – Eine kleine Nachtmusik",
        summary: "Hòa tấu serenade cổ điển với 4 bè dây & piano.",
        minutes: 20,
        icon: "👑",
        steps: [
          { kind: "anim", demo: "song:eine-kleine" },
          { kind: "song-preview", songId: "eine-kleine" },
        ],
        exercise: { type: "play-along", songId: "eine-kleine" },
      },
      {
        id: "l8-tremolo-trill",
        title: "Tremolo, Láy rền & Bồi âm",
        summary: "Kỹ thuật biểu diễn nâng cao: rung vĩ, láy ngón và bồi âm sáo.",
        minutes: 18,
        icon: "✨",
        steps: [
          {
            kind: "text",
            title: "Kỹ thuật tạo màu sắc dàn nhạc",
            body: [
              "Tremolo: cổ tay phải rung vĩ cực nhanh ở 1/3 ngọn vĩ tạo độ lung linh kịch tính.",
              "Trill (Láy rền): ngón tay trái gõ nhanh, đều và thả lỏng giữa hai nốt liền kề.",
              "Bồi âm (Harmonics): chạm hờ đầu ngón ở điểm chia 1/2 dây (không bấm xuống bàn phím) cho tiếng trong suốt như sáo.",
            ],
          },
          { kind: "anim", demo: "tremolo" },
          { kind: "anim", demo: "trill" },
          { kind: "anim", demo: "harmonic" },
          { kind: "listen", title: "Tremolo (Rung vĩ)", seq: "E5:3 F#5:3", bpm: 72, tremolo: true },
          { kind: "listen", title: "Trill (Láy rền)", seq: "A4:3 B4:3", bpm: 72, trill: true },
          { kind: "listen", title: "Bồi âm (Harmonics)", seq: "A5:2 E6:2", bpm: 64, harmonic: true },
        ],
        exercise: {
          type: "quiz",
          questions: [
            { q: "Khi chơi Tremolo, bộ phận nào của tay phải chuyển động chính?", options: ["Cả vai", "Cổ tay phải mềm mại ở 1/3 ngọn vĩ", "Khuỷu tay khóa cứng", "Ngón cái"], answer: 1 },
            { q: "Để phát ra bồi âm (Harmonics) trong suốt, ngón tay trái cần…", options: ["Ấn thật mạnh sát bàn phím", "Chạm hờ lên dây tại điểm nút, không bấm xuống", "Kéo dây lệch sang bên", "Rung thật mạnh"], answer: 1 },
            { q: "Nghe: đây là kỹ thuật gì?", options: ["Tremolo (rung vĩ)", "Pizzicato (gẩy dây)"], answer: 0, audio: "TREMOLO:E5:3" },
          ],
        },
      },
      {
        id: "l8-recital",
        title: "Buổi hòa nhạc tốt nghiệp",
        summary: "Thu âm tác phẩm biểu diễn hoàn chỉnh cùng dàn nhạc.",
        minutes: 25,
        icon: "🎉",
        steps: [
          {
            kind: "text",
            title: "Sẵn sàng lên sân khấu",
            body: [
              "Bạn đã đi từ những nốt dây buông đầu tiên tới các kiệt tác của Vivaldi, Bach, Mozart và Beethoven.",
              "Hãy chọn một bản nhạc bạn yêu thích nhất (hoặc Ave Maria / Meditation / Czárdás), ghi âm lại cùng phần đệm để lưu dấu mốc tốt nghiệp!",
            ],
          },
          { kind: "anim", demo: "song:ave-maria" },
          { kind: "song-preview", songId: "kayser-20-1" },
          { kind: "song-preview", songId: "kreutzer-2" },
        ],
        exercise: { type: "record", prompt: "Ghi âm bản nhạc biểu diễn tốt nghiệp của bạn cùng phần đệm.", songId: "ave-maria" },
      },
    ],
  },
];

export const ALL_LESSONS = LEVELS.flatMap((l) => l.lessons.map((ls) => ({ ...ls, levelId: l.id })));
export const lessonById = (id: string) => ALL_LESSONS.find((l) => l.id === id);
export const levelById = (id: string) => LEVELS.find((l) => l.id === id);
export const levelOfLesson = (id: string) => LEVELS.find((l) => l.lessons.some((x) => x.id === id));

export const RANKS = [
  { xp: 0, title: "Tập sự" },
  { xp: 200, title: "Học trò" },
  { xp: 600, title: "Nghệ sĩ đường phố" },
  { xp: 1200, title: "Nhạc công" },
  { xp: 2000, title: "Nghệ sĩ hòa tấu" },
  { xp: 3200, title: "Hòa nhạc sĩ" },
  { xp: 5000, title: "Bậc thầy Violin" },
];
export function rankFor(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  return { index: i, title: cur.title, from: cur.xp, to: next?.xp ?? cur.xp, next: next?.title ?? null };
}

export const BADGES = [
  { id: "first-lesson", icon: "🎻", title: "Nốt nhạc đầu tiên", desc: "Hoàn thành bài học đầu tiên" },
  { id: "tuner", icon: "🎚️", title: "Đôi tai vàng", desc: "Lên dây đàn bằng tuner" },
  { id: "recorder", icon: "🎙️", title: "Phòng thu tại gia", desc: "Lưu bản ghi âm đầu tiên" },
  { id: "ensemble", icon: "🎹", title: "Thành viên ban nhạc", desc: "Hoàn thành bài hòa tấu đầu tiên" },
  { id: "perfect", icon: "💯", title: "Tuyệt đối", desc: "Đạt 100% một bài kiểm tra" },
  { id: "streak-3", icon: "🔥", title: "Lửa nhỏ", desc: "Luyện tập 3 ngày liên tiếp" },
  { id: "streak-7", icon: "🔥", title: "Bền bỉ", desc: "Luyện tập 7 ngày liên tiếp" },
  { id: "streak-30", icon: "☄️", title: "Kỷ luật thép", desc: "Luyện tập 30 ngày liên tiếp" },
  { id: "minutes-60", icon: "⏳", title: "Giờ vàng", desc: "Tổng 60 phút luyện tập" },
  { id: "minutes-600", icon: "🏅", title: "Mười giờ", desc: "Tổng 600 phút luyện tập" },
  { id: "schedule", icon: "📅", title: "Có kế hoạch", desc: "Tạo lịch tập hằng tuần" },
  ...LEVELS.map((l) => ({ id: `level-${l.id}`, icon: ["🥉", "🥈", "🥇", "🏆", "🎖️", "👑", "💎", "🌟"][l.order - 1] ?? "🏆", title: `Tốt nghiệp: ${l.title}`, desc: `Vượt qua bài kiểm tra cấp ${l.order}` })),
];
