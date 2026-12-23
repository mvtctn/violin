import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** Cho phép công cụ tìm kiếm và trợ lý AI đọc trang công khai; chặn khu vực cá nhân và API.
 * Không chặn /ensemble: khách được chuyển sang /nghe-nhac, chặn thì link chia sẻ không dồn được về trang bản nhạc. */
export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/", "/dashboard", "/learn", "/test", "/practice", "/schedule", "/awards", "/profile", "/tuner"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"], allow: ["/", "/llms.txt", "/llms-full.txt"], disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
