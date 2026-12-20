import { LEVELS } from "@/content/curriculum";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

/** Toàn văn giáo trình dạng Markdown cho trợ lý AI đọc và trích dẫn. */
export function GET() {
  const parts: string[] = [`# Giáo trình Violin Academy (${SITE_URL})`, ""];
  parts.push(
    "## Kiến thức nền",
    "- Bốn dây violin: Sol G3 (196 Hz), Rê D4 (293,7 Hz), La A4 (440 Hz), Mi E5 (659,3 Hz); cách nhau quãng 5 đúng.",
    "- Thế bấm thứ nhất: ngón 1 cách dây buông 1 cung, ngón 2 cao cách ngón 1 một cung, ngón 3 sát ngón 2 (nửa cung).",
    "- Ký hiệu vĩ: ⊓ kéo xuống (gót → mũi), V đẩy lên (mũi → gót).",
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
