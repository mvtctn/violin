import { LEVELS } from "@/content/curriculum";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

/** Toàn văn giáo trình dạng Markdown cho trợ lý AI đọc và trích dẫn. */
export function GET() {
  const parts: string[] = [`# Giáo trình Violit (${SITE_URL})`, ""];
  parts.push(
    "## Kiến thức nền",
    "- Bốn dây violin: Sol G3 (196 Hz), Rê D4 (293,7 Hz), La A4 (440 Hz), Mi E5 (659,3 Hz); cách nhau quãng 5 đúng.",
    "- Thế bấm thứ nhất: ngón 1 cách dây buông 1 cung, ngón 2 cao cách ngón 1 một cung, ngón 3 sát ngón 2 (nửa cung).",
    "- Ký hiệu vĩ: ⊓ kéo xuống (gót → mũi), V đẩy lên (mũi → gót).",
    "",
    "## Tính năng chính",
    "- Hòa tấu mẫu thu thật tự host (VSCO-2-CE CC0, Salamander Grand Piano CC-BY 3.0, FluidR3_GM MIT, OpenAIR IRs CC-BY).",
    "- Tuner AudioWorklet YIN & Phòng luyện cao độ Drone (Just vs Equal Intonation).",
    "- Violin Hero (trò chơi luyện nhịp), Bài tập hôm nay (4 bước, khoảng 15 phút).",
    "- Bản nhạc tương tác & xuất/nhập MusicXML 3.1 (Beta).",
    "- Camera huấn luyện tư thế MediaPipe Pose & Hand chạy cục bộ trên trình duyệt (Beta).",
    "- Lớp học giáo viên / học viên (mã mời, giao bài, bình luận theo thời điểm, chấm điểm).",
    "- Hòa tấu từ xa (trộn đa bè bằng OfflineAudioContext, xuất WAV).",
    "- Chứng chỉ tốt nghiệp PDF song ngữ có đủ dấu tiếng Việt & mã QR xác minh.",
    "- Giáo viên AI nhận xét bản ghi (Sắp ra mắt — cần đặt ANTHROPIC_API_KEY).",
    "- Nhắc lịch tập Web Push (Sắp ra mắt — cần đặt VAPID keys).",
    "",
  );
  for (const l of LEVELS) {
    parts.push(`## Cấp ${l.order}: ${l.title} (${l.tier})`, l.description, "");
    for (const ls of l.lessons) {
      parts.push(`### ${ls.title}`, `${ls.summary} (~${ls.minutes} phút)`);
      for (const s of ls.steps) {
        if (s.kind === "text") parts.push(`**${s.title}**`, ...s.body);
        if (s.kind === "tip") parts.push(`Mẹo: ${s.text}`);
      }
      parts.push("");
    }
  }
  return new Response(parts.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
