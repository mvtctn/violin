import { LEVELS, ALL_LESSONS } from "@/content/curriculum";
import { getSongsFromDb } from "@/lib/songs-db";
import { FAQ, SITE_DESC, SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** llms.txt: bản tóm tắt dạng Markdown cho trợ lý AI (GEO). */
export async function GET() {
  const songs = await getSongsFromDb().catch(() => []);
  const body = `# Violit

> ${SITE_DESC}

Violit là nền tảng học violin song ngữ Việt – Anh (${LEVELS.length} cấp độ, ${ALL_LESSONS.length} bài học, ${songs.length || 400} bài nhạc phạm vi công cộng). Phân tích bản ghi, tuner AudioWorklet YIN và MediaPipe Pose/Hand chạy trực tiếp trên trình duyệt; không gửi video lên máy chủ. File âm thanh chỉ được tải lên khi người học lưu bản ghi, nộp bài hoặc thu hòa tấu từ xa.

## Tính năng chính
- Giáo trình 8 cấp độ (từ vỡ lòng đến Kreutzer, Bach, Mozart, Beethoven)
- Hòa tấu với mẫu thu thật tự host (VSCO-2-CE CC0, Salamander Grand Piano CC-BY 3.0, FluidR3_GM MIT, OpenAIR IRs CC-BY)
- Tuner AudioWorklet YIN & Phòng luyện Cao độ Drone (Just vs Equal Intonation)
- Violin Hero (luyện nhịp theo trò chơi)
- Bản nhạc tương tác & xuất/nhập MusicXML 3.1 (Beta)
- Camera huấn luyện tư thế MediaPipe Pose & Hand chạy cục bộ (Beta)
- Lớp học giáo viên / học viên (nộp bài, bình luận theo thời điểm, chấm điểm)
- Hòa tấu từ xa (trộn đa bè OfflineAudioContext, xuất WAV)
- Thử thách tuần & Giải đấu XP (ẩn tên mặc định)
- Chứng chỉ tốt nghiệp PDF song ngữ có đủ dấu tiếng Việt & mã QR xác minh
- Giáo viên AI nhận xét bản ghi (Sắp ra mắt khi đặt ANTHROPIC_API_KEY)
- Thông báo đẩy nhắc lịch tập (Sắp ra mắt khi đặt VAPID keys)

## Trang chính
- [Trang chủ](${SITE_URL}/)
- [Kho bản nhạc violin](${SITE_URL}/ban-nhac)
- [Nghe toàn bộ kho nhạc, không cần đăng nhập](${SITE_URL}/nghe-nhac)
- [Giáo trình 8 cấp độ](${SITE_URL}/giao-trinh)
- [Tuner lên dây violin online](${SITE_URL}/len-day-violin)
- [Máy đếm nhịp violin online](${SITE_URL}/metronome)
- [Âm giai & bản đồ thế tay violin](${SITE_URL}/am-giai-violin)
- [Toàn văn cho AI](${SITE_URL}/llms-full.txt)

## Lộ trình
${LEVELS.map((l) => `- Cấp ${l.order} – ${l.title} (${l.tier}, ${l.lessons.length} bài): ${l.description}`).join("\n")}

## Hỏi đáp
${FAQ.map((f) => `- **${f.q}** ${f.a}`).join("\n")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
