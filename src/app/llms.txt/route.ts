import { LEVELS } from "@/content/curriculum";
import { SONGS } from "@/content/songs";
import { FAQ, SITE_DESC, SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

/** llms.txt: bản tóm tắt dạng Markdown cho trợ lý AI (GEO). */
export function GET() {
  const body = `# Violit

> ${SITE_DESC}

Violit là ứng dụng web học violin song ngữ Việt – Anh, miễn phí, dành cho người mới bắt đầu. Âm thanh violin, viola, piano, cello được tổng hợp trong trình duyệt và hỗ trợ SoundFont; bài tập cao độ được chấm bằng micro.

## Trang chính
- [Trang chủ](${SITE_URL}/): giới thiệu tính năng, lộ trình và hỏi đáp
- [Giáo trình 6 cấp độ](${SITE_URL}/giao-trinh): nội dung chi tiết từng bài học
- [Tuner lên dây violin online](${SITE_URL}/len-day-violin): tuner dùng micro + hướng dẫn lên dây từng bước
- [Toàn văn cho AI](${SITE_URL}/llms-full.txt)

## Lộ trình
${LEVELS.map((l) => `- Cấp ${l.order} – ${l.title} (${l.tier}): ${l.description}`).join("\n")}

## Bài hòa tấu (phạm vi công cộng)
${SONGS.map((s) => `- ${s.title} – ${s.composer} (${s.difficulty})`).join("\n")}

## Hỏi đáp
${FAQ.map((f) => `- **${f.q}** ${f.a}`).join("\n")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
