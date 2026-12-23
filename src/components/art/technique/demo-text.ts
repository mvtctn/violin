import { noteName, stringLabel } from "@/lib/music";
import { demoOf, type DemoId, type DrillId, type SkillId, type ViewId } from "./demos";
import type { MelodyNote } from "./melody";
import { SCRIPTS, type TechId } from "./motion";

/** Chữ đi kèm hoạt hình: nút bấm, phụ đề, nhãn và ghi chú của từng góc máy, tiếng Việt và tiếng Anh. */
export const TXT = {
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
    hear: "♪ Xem và nghe",
    hush: "■ Tắt tiếng",
    loading: "Đang dựng sân khấu…",
    failed: "Trình duyệt này không hiện được hình 3D. Bạn vẫn có thể đọc các bước và nghe mẫu.",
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
    hear: "♪ Watch and listen",
    hush: "■ Stop sound",
    loading: "Setting the stage…",
    failed: "This browser cannot show 3D. You can still read the steps and play the demo.",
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


type Lang = "vi" | "en";
type SkillText = {
  views?: Partial<Record<ViewId, string>>;
  cues: string[];
  /** Nhãn gắn vào chỗ đang khoanh sáng, theo từng phụ đề; rỗng = không có nhãn */
  points: string[];
  notes: Partial<Record<ViewId, string>>;
};

const SKILLS: Record<Lang, Record<SkillId, SkillText>> = {
  vi: {
    parts: {
      cues: [
        "Cuộn đàn: phần chạm khắc ở đầu đàn",
        "Bốn trục lên dây: vặn để căng hoặc chùng dây",
        "Bàn phím: nơi ngón tay trái bấm dây",
        "Ngựa đàn: đỡ dây và truyền rung động xuống mặt đàn",
        "Lỗ chữ F: cho âm thanh thoát ra ngoài",
        "Vít tinh chỉnh: lên dây từng chút một",
        "Cằm tì: chỗ tựa hàm dưới",
        "Vĩ: tay phải cầm ở khóa vĩ, không chạm vào lông vĩ",
      ],
      points: ["Cuộn đàn", "Trục lên dây", "Bàn phím", "Ngựa đàn", "Lỗ chữ F", "Vít tinh chỉnh", "Cằm tì", "Khóa vĩ"],
      notes: { body: "Máy quay đi lần lượt từ đầu đàn xuống đuôi đàn rồi sang cây vĩ. Kéo hình để xoay, kéo thanh bên dưới để xem lại một bộ phận." },
    },
    posture: {
      views: { left: "Cổ tay trái" },
      cues: [
        "Đứng thẳng, hai vai thả lỏng",
        "Đưa đàn lên, đặt đuôi đàn trên xương đòn trái",
        "Quay đầu sang trái, tựa hàm nhẹ lên cằm tì",
        "Tay trái đỡ cần đàn, cổ tay thẳng, không bóp",
        "Thử buông tay trái: đàn vẫn đứng vững",
        "Hạ đàn, thả lỏng rồi làm lại",
      ],
      points: ["", "Xương đòn trái", "Tựa nhẹ, không kẹp", "Cổ tay thẳng", "Vai và cằm giữ đàn", ""],
      notes: {
        body: "Đầu đàn chếch sang trái khoảng 45° và cao gần ngang vai. Vai không nhún lên để kẹp đàn.",
        left: "Gốc ngón trỏ và ngón cái chỉ đỡ cần đàn. Lắc nhẹ được bàn tay nghĩa là bạn không bóp chặt.",
      },
    },
    bowhold: {
      views: { bow: "Nhìn từ trước", left: "Nhìn từ dưới" },
      cues: [
        "Tay trái đỡ cán vĩ, tay phải thả mềm phía trên",
        "Ngón cái: hơi cong, chạm góc giữa khóa vĩ và cán vĩ",
        "Ngón giữa và áp út: vòng qua cán, đối diện ngón cái",
        "Ngón trỏ: đốt thứ hai tựa lên cán, điều khiển sức nặng",
        "Ngón út: cong, đầu ngón đứng trên cán để giữ thăng bằng",
        "Co rồi duỗi các ngón, mềm như lò xo",
        "Thả ra và đặt lại từ đầu",
      ],
      points: ["", "Ngón cái cong", "Ngón giữa, áp út", "Ngón trỏ", "Ngón út cong", "", ""],
      notes: {
        bow: "Các ngón hơi nghiêng về phía ngọn vĩ, giữa các ngón có khoảng hở nhỏ.",
        left: "Nhìn từ dưới để thấy ngón cái: cong ra ngoài, không duỗi thẳng cứng.",
        body: "Tập cầm vĩ không cần đàn. Để tay trái đỡ bớt sức nặng, vai phải thả lỏng.",
      },
    },
    tuning: {
      views: { left: "Tay vặn trục" },
      cues: ["Kéo dây La buông và lắng nghe", "Nốt đang thấp: vặn trục La lên từng chút", "Vừa vặn vừa ấn trục vào trong cho khỏi tuột", "Đúng La 440 Hz thì dừng, nghe lại lần nữa"],
      points: ["Trục dây La", "Vặn từng chút", "Ấn nhẹ vào trong", "Giữ nguyên"],
      notes: {
        left: "Trục dây La nằm phía trên, bên phải khi nhìn từ trước. Dải bên dưới cho thấy cao độ nhích dần tới vạch La.",
        bow: "Kéo vĩ nhẹ và đều: tì mạnh làm cao độ bị lệch, khó nghe cho đúng.",
        body: "Lệch ít thì dùng vít tinh chỉnh ở đuôi đàn, không cần vặn trục.",
      },
    },
    contact: {
      cues: [
        "Đặt vĩ giữa ngựa đàn và bàn phím, song song với ngựa đàn",
        "Thả sức nặng cánh tay xuống dây qua ngón trỏ",
        "Kéo xuống chậm và đều, từ gót ra mũi vĩ",
        "Đẩy lên về gót, vĩ vẫn đi đúng một đường",
        "Nhấc vĩ, thả lỏng rồi đặt lại",
      ],
      points: ["Điểm tiếp xúc", "Sức nặng qua ngón trỏ", "Cổ tay phải mềm", "Cổ tay phải mềm", ""],
      notes: {
        bow: "Vĩ luôn song song với ngựa đàn. Trượt lên bàn phím thì tiếng mờ, sát ngựa quá thì tiếng rít.",
        left: "Dây buông nên tay trái không bấm, các ngón chờ sẵn phía trên dây.",
        body: "Kéo xuống thì cánh tay mở ra từ khuỷu, đẩy lên thì gập lại. Vai đứng yên.",
      },
    },
    dynamics: {
      cues: ["Nhỏ (p): vĩ chậm, nhẹ, gần bàn phím", "To dần: vĩ nhanh dần và nhích về phía ngựa đàn", "To (f): vĩ nhanh, tì sâu, gần ngựa đàn", "Nhỏ dần: chậm lại, nhẹ tay, lùi về bàn phím"],
      points: ["Vĩ chậm và nhẹ", "Tăng dần", "Nhanh và tì sâu", "Giảm dần"],
      notes: {
        bow: "Nhìn chỗ vĩ chạm dây: càng gần ngựa đàn tiếng càng sáng và to.",
        left: "Ngón bấm giữ nguyên. Độ to nhỏ do tay phải quyết định, tay trái không ấn mạnh thêm.",
        body: "Sức nặng đến từ cả cánh tay thả lỏng, không phải từ việc ấn cổ tay.",
      },
    },
  },
  en: {
    parts: {
      cues: [
        "Scroll: the carved end of the violin",
        "Four pegs: turn them to tighten or loosen a string",
        "Fingerboard: where the left fingers stop the strings",
        "Bridge: holds up the strings and passes on their vibration",
        "F-holes: let the sound out",
        "Fine tuners: small, precise tuning changes",
        "Chinrest: where your jaw rests",
        "Bow: hold it at the frog, and never touch the hair",
      ],
      points: ["Scroll", "Pegs", "Fingerboard", "Bridge", "F-hole", "Fine tuners", "Chinrest", "Frog"],
      notes: { body: "The camera travels from the scroll down to the tailpiece, then to the bow. Drag the picture to turn it, or use the slider below to revisit a part." },
    },
    posture: {
      views: { left: "Left wrist" },
      cues: [
        "Stand tall with both shoulders loose",
        "Bring the violin up and rest it on your left collarbone",
        "Turn your head left and rest your jaw lightly on the chinrest",
        "The left hand supports the neck: straight wrist, no squeezing",
        "Let go with the left hand: the violin stays up",
        "Lower it, relax, and do it again",
      ],
      points: ["", "Left collarbone", "Rest, do not clamp", "Straight wrist", "Shoulder and chin hold it", ""],
      notes: {
        body: "The scroll points about 45° to the left, close to shoulder height. Do not hunch the shoulder to grip the violin.",
        left: "The base of the index finger and the thumb only support the neck. If the hand can rock gently, you are not squeezing.",
      },
    },
    bowhold: {
      views: { bow: "From the front", left: "From below" },
      cues: [
        "The left hand supports the stick, the right hand hangs loose above it",
        "Thumb: slightly bent, in the corner between frog and stick",
        "Middle and ring fingers: over the stick, opposite the thumb",
        "Index finger: second joint rests on the stick and controls the weight",
        "Little finger: curved, its tip standing on the stick for balance",
        "Bend and stretch the fingers, soft as a spring",
        "Let go and set the hand again",
      ],
      points: ["", "Bent thumb", "Middle and ring", "Index finger", "Curved little finger", "", ""],
      notes: {
        bow: "The fingers lean slightly towards the tip, with small gaps between them.",
        left: "From below you can see the thumb: it bends outwards and never locks straight.",
        body: "Practise the bow hold without the violin. Let the left hand carry some of the weight and keep the right shoulder loose.",
      },
    },
    tuning: {
      views: { left: "Hand on the peg" },
      cues: ["Bow the open A string and listen", "It is too low: turn the A peg up a little at a time", "Push the peg inwards as you turn so it does not slip", "Stop at A 440 Hz, then listen once more"],
      points: ["A-string peg", "A little at a time", "Push in gently", "Leave it there"],
      notes: {
        left: "The A peg is the upper one on the right, seen from the front. The strip below shows the pitch creeping up to the A line.",
        bow: "Bow lightly and evenly: pressing hard bends the pitch and makes it harder to judge.",
        body: "For small corrections use the fine tuner on the tailpiece instead of the peg.",
      },
    },
    contact: {
      cues: [
        "Place the bow between bridge and fingerboard, parallel to the bridge",
        "Let the arm's weight sink into the string through the index finger",
        "Down-bow: slow and even, from frog to tip",
        "Up-bow: back to the frog along the same path",
        "Lift, relax and place it again",
      ],
      points: ["Contact point", "Weight through the index", "Supple right wrist", "Supple right wrist", ""],
      notes: {
        bow: "Keep the bow parallel to the bridge. Over the fingerboard the tone turns hazy; too near the bridge it scratches.",
        left: "This is an open string, so the left fingers only wait above it.",
        body: "On a down-bow the arm opens from the elbow, on an up-bow it folds. The shoulder stays still.",
      },
    },
    dynamics: {
      cues: ["Soft (p): slow, light bow near the fingerboard", "Growing: faster bow, moving towards the bridge", "Loud (f): fast, weighted bow near the bridge", "Fading: slower, lighter, back to the fingerboard"],
      points: ["Slow and light", "Growing", "Fast and weighted", "Fading"],
      notes: {
        bow: "Watch where the bow touches the string: the closer to the bridge, the brighter and louder.",
        left: "The fingers stay put. The right hand sets the volume, so do not press harder with the left.",
        body: "The weight comes from the whole relaxed arm, not from pushing with the wrist.",
      },
    },
  },
};

const DRILL_NOTES: Record<Lang, { any: Record<ViewId, string> } & Partial<Record<DrillId, Partial<Record<ViewId, string>>>>> = {
  vi: {
    any: {
      left: "Bấm bằng đầu ngón, ngón cong như chiếc cầu. Khi lên ngón cao, các ngón thấp vẫn giữ trên dây.",
      bow: "Nốt dài kéo vĩ dài, nốt ngắn kéo vĩ ngắn. Vĩ luôn song song với ngựa đàn.",
      body: "Khuỷu tay phải nâng lên khi sang dây trầm và hạ xuống khi sang dây cao. Hai vai thả lỏng.",
    },
    fullbow: { body: "⊓ cánh tay mở ra từ khuỷu, V gập lại. Vai phải đứng yên.", bow: "Dùng gần hết cây vĩ, đi đều từ đầu đến cuối.", left: "Dây buông nên tay trái không bấm, các ngón chờ sẵn phía trên dây." },
    rhythm: { bow: "Nốt trắng dài gấp đôi nốt đen nên vĩ cũng đi dài hơn. Nốt tròn kéo chậm và dài nhất.", left: "Toàn dây buông nên tay trái nghỉ, bạn chỉ cần lo giữ nhịp." },
    crossing: { body: "Dây Sol khuỷu tay cao nhất, dây Mi thấp nhất. Cả cánh tay đổi tầng, cổ tay không giật.", bow: "Vĩ nghiêng theo từng dây, chỉ chạm một dây mỗi lần.", left: "Toàn dây buông nên tay trái nghỉ, bạn chỉ cần lo cánh tay phải." },
    low2: { left: "Lần đầu ngón 2 cao, đứng sát ngón 3 (Đô thăng). Lần sau ngón 2 lùi về sát ngón 1 (Đô bình)." },
    articulation: { bow: "Bốn nốt đầu là legato: chung một hướng vĩ. Sau đó là staccato: mỗi nốt một vĩ ngắn, vĩ dừng trên dây.", left: "Ngón trái giống hệt nhau ở hai lần. Khác biệt nằm hết ở tay phải." },
    position3: { left: "Ngón 1 đứng ở chỗ cũ của ngón 3. Càng lên cao, khoảng cách giữa các ngón càng hẹp.", body: "Cả bàn tay và ngón cái cùng ở cao hơn trên cần đàn, cổ tay vẫn thẳng." },
    martele: { bow: "Vĩ cắn dây, bật đi thật nhanh rồi dừng hẳn. Khoảng lặng giữa hai nốt là lúc lấy sức cho nốt sau.", body: "Lực đến từ ngón trỏ và cẳng tay. Thả lỏng ngay sau mỗi cú bật." },
    doublestop: { bow: "Vĩ nằm trên mặt phẳng giữa dây Rê và dây La, hai dây cùng rung đều.", left: "Ngón bấm dây Rê đứng thật thẳng để không chạm dây La đang buông." },
  },
  en: {
    any: {
      left: "Press with the fingertips, curved like a bridge. Lower fingers stay down while higher ones play.",
      bow: "Long notes get a long bow, short notes a short one. Keep the bow parallel to the bridge.",
      body: "The right elbow rises for lower strings and drops for higher ones. Both shoulders stay loose.",
    },
    fullbow: { body: "⊓ opens the arm from the elbow, V folds it back. The right shoulder stays still.", bow: "Use almost the whole bow at one even speed.", left: "This is an open string, so the left fingers only wait above it." },
    rhythm: { bow: "A half note lasts twice as long as a quarter, so the bow travels further. The whole note is the longest and slowest.", left: "All open strings: the left hand rests while you keep the beat." },
    crossing: { body: "The elbow is highest on G and lowest on E. The whole arm changes level, without jerking the wrist.", bow: "The bow tilts for each string and touches only one at a time.", left: "All open strings: the left hand rests while you mind the right arm." },
    low2: { left: "First finger 2 is high, right next to finger 3 (C sharp). Then it slides back next to finger 1 (C natural)." },
    articulation: { bow: "The first four notes are legato: one bow direction. Then staccato: a short bow each, stopping on the string.", left: "The left hand does exactly the same both times. All the difference is in the right hand." },
    position3: { left: "Finger 1 sits where finger 3 used to be. The higher you go, the closer the fingers get.", body: "Hand and thumb sit higher on the neck together, with the wrist still straight." },
    martele: { bow: "The bow bites, shoots off fast, then stops dead. Use the silence to load the next note.", body: "The power comes from the index finger and forearm. Release right after each stroke." },
    doublestop: { bow: "The bow lies on the plane between D and A so both strings ring evenly.", left: "The finger on D stands upright so it does not brush the open A." },
  },
};

const DOWN = { vi: "⊓ kéo xuống", en: "⊓ down-bow" }, UP = { vi: "V đẩy lên", en: "V up-bow" };
const ELBOW: Record<Lang, string[]> = {
  vi: ["Dây Sol: khuỷu tay cao nhất", "Dây Rê: hạ khuỷu xuống một tầng", "Dây La: khuỷu ngang tầm vừa", "Dây Mi: khuỷu tay thấp nhất"],
  en: ["G string: elbow at its highest", "D string: one level lower", "A string: elbow mid-height", "E string: elbow at its lowest"],
};

function noteCue(id: DemoId, n: MelodyNote, lang: Lang): string {
  const dir = (n.dir === 1 ? DOWN : UP)[lang];
  if (id === "fullbow") return n.dir === 1 ? (lang === "vi" ? "⊓ Kéo xuống: từ gót ra mũi vĩ" : "⊓ Down-bow: from frog to tip") : lang === "vi" ? "V Đẩy lên: từ mũi về gót vĩ" : "V Up-bow: from tip to frog";
  if (id === "crossing") return ELBOW[lang][n.str];
  const str = stringLabel(n.str, lang);
  const place = lang === "vi" ? `dây ${str}` : `${str} string`;
  const finger = n.finger ? (lang === "vi" ? `ngón ${n.finger}` : `finger ${n.finger}`) : lang === "vi" ? "dây buông" : "open";
  const lead = id === "articulation" ? (n.segment ? "Staccato: " : "Legato: ") : "";
  const drone = n.drone === null ? "" : ` + ${stringLabel(n.drone, lang)}`;
  return `${lead}${noteName(n.note, lang)}${drone} · ${place} · ${finger} · ${dir}`;
}

export type DemoText = {
  views: Record<ViewId, string>;
  cues: string[];
  notes: Record<ViewId, string>;
  /** Nhãn trên hình khi đứng ở góc `view`, phụ đề thứ `cue` */
  point: (view: ViewId, cue: number) => string | null;
};

export function demoText(id: DemoId, lang: Lang): DemoText {
  const l = TXT[lang];
  const views = { bow: l.bow, left: l.left, body: l.body };
  if (id in SCRIPTS) {
    const tech = id as TechId;
    const home = demoOf(tech).home;
    return {
      views,
      cues: l.cues[tech],
      notes: { bow: l.bowNote[tech], left: l.leftNote[tech], body: l.bodyNote[tech] },
      point: (v) => (v === "body" ? l.driver[tech] : v === home ? l.point[tech] : null),
    };
  }
  if (id in SKILLS[lang]) {
    const s = SKILLS[lang][id as SkillId];
    return { views: { ...views, ...s.views }, cues: s.cues, notes: { bow: "", left: "", body: "", ...s.notes }, point: (_, k) => s.points[k] || null };
  }
  const m = demoOf(id).melody!;
  const n = DRILL_NOTES[lang];
  return {
    views,
    cues: [lang === "vi" ? "Đặt vĩ lên dây, chuẩn bị" : "Set the bow and get ready", ...m.notes.map((q) => noteCue(id, q, lang))],
    notes: { ...n.any, ...n[id as DrillId] },
    point: (v, k) => {
      const q = m.notes[k - 1];
      if (!q) return null;
      if (v !== "left") return (q.dir === 1 ? DOWN : UP)[lang];
      return q.finger ? (lang === "vi" ? `Ngón ${q.finger}` : `Finger ${q.finger}`) : lang === "vi" ? "Dây buông" : "Open string";
    },
  };
}

/** Tên nốt của một mốc trên dải cao độ. */
export function guideName(semi: number, lang: Lang): string {
  const names = lang === "vi" ? ["La", "La♯", "Si", "Đô", "Đô♯", "Rê", "Rê♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯"] : ["A", "A♯", "B", "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯"];
  const midi = semi + 69;
  return `${names[((semi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}
