import "server-only";
import type { Lang } from "@/i18n/dict";
import { TESTS_EN } from "./tests.en";

/** Bài kiểm tra cuối mỗi cấp. Đáp án chỉ nằm ở server; client nhận câu hỏi đã bỏ đáp án. Đạt khi ≥ 80%. */
export type TestQ = { q: string; options: string[]; answer: number; audio?: string; note?: string };
export const PASS_RATIO = 0.8;

export const TESTS: Record<string, TestQ[]> = {
  l1: [
    { q: "Thứ tự 4 dây violin từ trầm đến bổng là?", options: ["Mi – La – Rê – Sol", "Sol – Rê – La – Mi", "Đô – Sol – Rê – La", "Sol – Đô – Mi – La"], answer: 1 },
    { q: "Dây nào nên lên đầu tiên?", options: ["Sol", "Rê", "La", "Mi"], answer: 2 },
    { q: "Tần số chuẩn của dây La là?", options: ["220 Hz", "432 Hz", "440 Hz", "880 Hz"], answer: 2 },
    { q: "Nghe và chọn dây buông vừa phát:", options: ["Sol", "Rê", "La", "Mi"], answer: 0, audio: "G3:3" },
    { q: "Nghe và chọn dây buông vừa phát:", options: ["Sol", "Rê", "La", "Mi"], answer: 2, audio: "A4:3" },
    { q: "Bộ phận nào khuếch đại âm thanh?", options: ["Cần đàn", "Hộp cộng hưởng (thân đàn)", "Cằm tì", "Đuôi đàn"], answer: 1 },
    { q: "Khi cầm vĩ, ngón út nên…", options: ["Duỗi thẳng", "Cong, đầu ngón đứng trên cán vĩ", "Kẹp dưới cán vĩ", "Không chạm vĩ"], answer: 1 },
    { q: "Vít tinh chỉnh dùng để…", options: ["Thay dây", "Chỉnh cao độ lệch ít", "Căng lông vĩ", "Gắn cằm tì"], answer: 1 },
  ],
  l2: [
    { q: "Ký hiệu ⊓ nghĩa là?", options: ["Đẩy vĩ lên", "Kéo vĩ xuống", "Bấm ngón 1", "Lặng"], answer: 1 },
    { q: "Ký hiệu V nghĩa là?", options: ["Vibrato", "Đẩy vĩ lên", "Kéo vĩ xuống", "Nhấn mạnh"], answer: 1 },
    { q: "Trong nhịp 4/4, nốt trắng dài mấy phách?", options: ["1", "2", "3", "4"], answer: 1 },
    { q: "Nốt móc đơn dài bao nhiêu phách?", options: ["½", "1", "2", "¼"], answer: 0 },
    { q: "Muốn chơi dây Sol, khuỷu tay phải nên…", options: ["Thấp nhất", "Cao nhất", "Giữ nguyên", "Áp sát người"], answer: 1 },
    { q: "Điểm tiếp xúc vĩ đúng nằm ở đâu?", options: ["Trên bàn phím", "Giữa ngựa đàn và cuối bàn phím", "Sát cuộn đàn", "Trên đuôi đàn"], answer: 1 },
    { q: "Nghe: đoạn nhạc chuyển từ dây nào sang dây nào?", options: ["Rê → La", "La → Mi", "Sol → Rê", "Mi → La"], answer: 0, audio: "D4:2 A4:2" },
    { q: "60 BPM nghĩa là?", options: ["60 ô nhịp/phút", "60 phách/phút", "60 nốt/giây", "60 giây/phách"], answer: 1 },
  ],
  l3: [
    { q: "Ngón 1 trên dây La là nốt?", options: ["Si", "Đô thăng", "Rê", "Sol"], answer: 0 },
    { q: "Ngón 3 trên dây Rê là nốt?", options: ["Fa thăng", "Sol", "La", "Mi"], answer: 1 },
    { q: "Ngón 2 (cao) và ngón 3 cách nhau?", options: ["1 cung", "Nửa cung", "1 cung rưỡi", "2 cung"], answer: 1 },
    { q: "Gam Rê trưởng có những dấu thăng nào?", options: ["Fa#", "Fa#, Đô#", "Fa#, Đô#, Sol#", "Không có"], answer: 1 },
    { q: "Nghe: đây là đoạn gì?", options: ["Gam đi lên", "Gam đi xuống", "Một nốt lặp lại", "Hợp âm"], answer: 0, audio: "D4:0.5 E4:0.5 F#4:0.5 G4:0.5 A4:0.5 B4:0.5 C#5:0.5 D5:1" },
    { q: "Các khe của khuông khóa Sol (từ dưới lên) là?", options: ["Mi Sol Si Rê", "Fa La Đô Mi", "Đô Mi Sol Si", "Sol Si Rê Fa"], answer: 1 },
    { q: "Nghe 2 nốt: nốt thứ hai cao hơn hay thấp hơn?", options: ["Cao hơn", "Thấp hơn", "Bằng nhau"], answer: 0, audio: "A4:1.5 C#5:1.5" },
    { q: "Bấm đúng là bấm bằng…", options: ["Mặt phẳng ngón", "Đầu ngón, ngón cong", "Móng tay", "Đốt giữa"], answer: 1 },
  ],
  l4: [
    { q: "Nốt đen chấm dôi dài bao nhiêu phách?", options: ["1", "1½", "2", "3"], answer: 1 },
    { q: "'Khúc ca Niềm vui' là của nhà soạn nhạc nào?", options: ["Mozart", "Bach", "Beethoven", "Vivaldi"], answer: 2 },
    { q: "Nghe giai điệu: đây là bài nào?", options: ["Lấp lánh ngôi sao nhỏ", "Khúc ca Niềm vui", "Chú cừu nhỏ của Mary", "Canon"], answer: 0, audio: "A4 A4 E5 E5 F#5 F#5 E5:2" },
    { q: "Nghe giai điệu: đây là bài nào?", options: ["Lấp lánh ngôi sao nhỏ", "Khúc ca Niềm vui", "Chú cừu nhỏ của Mary", "Minuet"], answer: 1, audio: "F#4 F#4 G4 A4 A4 G4 F#4 E4" },
    { q: "Vì sao nên ghi âm khi tập?", options: ["Để đăng mạng", "Để nghe rõ lỗi cao độ, nhịp mà lúc chơi khó nhận ra", "Để đàn to hơn", "Không cần thiết"], answer: 1 },
    { q: "Khi chơi cùng phần đệm, điều quan trọng nhất là?", options: ["Chơi thật nhanh", "Giữ đúng nhịp với ban nhạc", "Chơi to nhất", "Bỏ qua nốt khó"], answer: 1 },
    { q: "Hai nốt trắng bằng mấy nốt đen?", options: ["2", "4", "1", "8"], answer: 1 },
    { q: "'Chú cừu nhỏ của Mary' chủ yếu dùng dây nào?", options: ["Sol", "Rê", "La", "Mi"], answer: 2 },
  ],
  l5: [
    { q: "Ngón 3 trên dây Mi (thế 1, gam La trưởng) là nốt?", options: ["Sol", "Sol thăng", "La", "Fa thăng"], answer: 1 },
    { q: "Gam La trưởng có mấy dấu thăng?", options: ["1", "2", "3", "4"], answer: 2 },
    { q: "Legato nghĩa là?", options: ["Nảy tiếng", "Liền tiếng", "Nhấn mạnh", "Gẩy dây"], answer: 1 },
    { q: "Nghe: đoạn này chơi kiểu gì?", options: ["Legato", "Staccato"], answer: 1, audio: "STACCATO:A4 A4 A4 A4" },
    { q: "Nghe: đoạn này chơi kiểu gì?", options: ["Legato", "Staccato"], answer: 0, audio: "A4 B4 C#5 D5" },
    { q: "Khi chơi dây Mi nên…", options: ["Tì vĩ thật mạnh", "Hạ khuỷu tay, giảm lực tì một chút", "Nâng khuỷu tay cao nhất", "Kéo sát cuộn đàn"], answer: 1 },
    { q: "Nghe 2 nốt: chúng cách nhau quãng mấy?", options: ["Quãng 2", "Quãng 3", "Quãng 5", "Quãng 8"], answer: 2, audio: "D4:1.5 A4:1.5" },
    { q: "Dấu luyến trên nhiều nốt cho biết?", options: ["Chơi trên cùng một hướng vĩ", "Mỗi nốt đổi vĩ", "Bỏ qua nốt", "Chơi to"], answer: 0 },
  ],
  l6: [
    { q: "Ngón 2 thấp trên dây La là nốt?", options: ["Đô bình (C)", "Đô thăng", "Si", "Rê"], answer: 0 },
    { q: "Gam Sol trưởng có dấu hóa nào?", options: ["Fa#", "Đô#", "Si giáng", "Không có"], answer: 0 },
    { q: "Vibrato dao động khoảng bao nhiêu lần mỗi giây?", options: ["1–2", "5–6", "15–20", "50"], answer: 1 },
    { q: "Nghe: nốt nào có vibrato?", options: ["Nốt thứ nhất", "Nốt thứ hai"], answer: 1, audio: "VIBRATO2:C#5:2 C#5:2" },
    { q: "Minuet thường ở nhịp?", options: ["2/4", "3/4", "4/4", "6/8"], answer: 1 },
    { q: "Trong Canon của Pachelbel, cello đóng vai trò gì?", options: ["Hát giai điệu chính", "Giữ vòng bass lặp lại", "Im lặng", "Gõ nhịp"], answer: 1 },
    { q: "Nghe: đây là hợp âm trưởng hay thứ?", options: ["Trưởng", "Thứ"], answer: 1, audio: "CHORD:Bm" },
    { q: "Nghe: đây là hợp âm trưởng hay thứ?", options: ["Trưởng", "Thứ"], answer: 0, audio: "CHORD:D" },
    { q: "Khi hòa tấu, bạn nên nghe nhạc cụ nào để giữ nhịp tốt nhất?", options: ["Cello (bass)", "Chỉ nghe chính mình", "Không cần nghe", "Tiếng vỗ tay"], answer: 0 },
  ],
  l7: [
    { q: "Ở thế bấm thứ 3, ngón 1 trên dây La là nốt?", options: ["Si", "Đô thăng", "Rê (D5)", "Mi"], answer: 2 },
    { q: "Ở thế bấm thứ 3, ngón 1 trên dây Mi là nốt?", options: ["Fa thăng", "Sol thăng", "La (A5)", "Si"], answer: 2 },
    { q: "Kỹ thuật Spiccato là gì?", options: ["Kéo liền tiếng", "Vĩ nảy nhẹ khỏi dây giữa các nốt", "Gẩy dây bằng ngón tay", "Kéo hai dây cùng lúc"], answer: 1 },
    { q: "Nghe: đoạn này chơi theo kiểu nào?", options: ["Pizzicato (gẩy dây)", "Legato (kéo liền)"], answer: 0, audio: "PIZZ:D4 A4 F#5 D5" },
    { q: "Khi kéo hợp âm hai dây (Double Stops), vĩ phải nằm ở đâu?", options: ["Chỉ chạm dây trên", "Nằm trên mặt phẳng trung gian chạm đều cả hai dây", "Sát cuộn đàn", "Đập mạnh xuống ngựa đàn"], answer: 1 },
    { q: "Bản 'Mùa Xuân (La Primavera)' nằm trong tổ khúc nào của Vivaldi?", options: ["Bốn mùa (The Four Seasons)", "Brandenburg", "Kinh cầu siêu", "Hồ Thiên Nga"], answer: 0 },
  ],
  l8: [
    { q: "Để tạo âm thanh sáng, vang và mạnh (forte), vị trí vĩ nên…", options: ["Trên bàn phím", "Gần ngựa đàn hơn", "Sát cuộn đàn", "Nhấc khỏi dây"], answer: 1 },
    { q: "Kéo vĩ sát bàn phím (sul tasto) cho âm sắc thế nào?", options: ["Êm dịu, mềm mại", "Rất chói gắt", "Nảy mạnh", "Mất cao độ"], answer: 0 },
    { q: "Concerto hai Violin của J. S. Bach (BWV 1043) viết ở giọng nào?", options: ["Đô trưởng", "Rê thứ", "Mi trưởng", "Sol trưởng"], answer: 1 },
    { q: "Trong giọng Rê thứ, nốt Si cần bấm thế nào?", options: ["Si bình", "Si giáng (ngón 1 thấp trên dây La)", "Si thăng", "Dây buông"], answer: 1 },
    { q: "Nghe: đây là hợp âm trưởng hay thứ?", options: ["Trưởng", "Thứ"], answer: 1, audio: "CHORD:Dm" },
    { q: "Trong hòa tấu Baroque (Bach, Vivaldi), nhạc cụ phím thường dùng là?", options: ["Synthesizer", "Clavecin (Harpsichord)", "Accordion", "Trống jazz"], answer: 1 },
  ],
};

export function publicTest(levelId: string, lang: Lang = "vi") {
  const qs = TESTS[levelId];
  if (!qs) return null;
  const en = lang === "en" ? TESTS_EN[levelId] : undefined;
  return qs.map(({ q, options, audio }, i) => ({
    q: en?.[i]?.q ?? q,
    options: en?.[i]?.options ?? options,
    audio: audio ?? null,
  }));
}
