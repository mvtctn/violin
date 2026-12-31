import type { MetadataRoute } from "next";
import { SITE_URL, langPath } from "@/lib/seo";
import { getSongDates } from "@/lib/songs-db";

export const dynamic = "force-dynamic";

/** Mỗi trang có một dòng cho từng ngôn ngữ, và mỗi dòng liệt kê đủ các bản dịch như Google yêu cầu. */
function bothLanguages(path: string, rest: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">): MetadataRoute.Sitemap {
  const en = `${SITE_URL}${path}`;
  const vi = `${SITE_URL}${langPath(path, "vi")}`;
  const alternates = { languages: { vi, en, "x-default": en } };
  return [
    { url: en, ...rest, alternates },
    { url: vi, ...rest, alternates },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const songs = await getSongDates().catch(() => []);
  const newestSong = songs.length ? new Date(Math.max(...songs.map((s) => s.createdAt.getTime()))) : undefined;
  // Chỉ ghi ngày cập nhật khi biết chắc: ngày lúc nào cũng là "hôm nay" khiến Google bỏ qua cả cột này
  const staticRoutes: MetadataRoute.Sitemap = [
    ...bothLanguages("/", { changeFrequency: "weekly", priority: 1 }),
    ...bothLanguages("/ban-nhac", { lastModified: newestSong, changeFrequency: "weekly", priority: 0.95 }),
    ...bothLanguages("/nghe-nhac", { lastModified: newestSong, changeFrequency: "weekly", priority: 0.9 }),
    ...bothLanguages("/giao-trinh", { changeFrequency: "monthly", priority: 0.9 }),
    ...bothLanguages("/hoc-thu", { changeFrequency: "monthly", priority: 0.9 }),
    ...bothLanguages("/len-day-violin", { changeFrequency: "monthly", priority: 0.9 }),
    ...bothLanguages("/metronome", { changeFrequency: "monthly", priority: 0.9 }),
    ...bothLanguages("/am-giai-violin", { changeFrequency: "monthly", priority: 0.9 }),
    ...bothLanguages("/tai-app", { changeFrequency: "monthly", priority: 0.7 }),
    ...bothLanguages("/quyen-rieng-tu", { changeFrequency: "yearly", priority: 0.3 }),
    ...bothLanguages("/dieu-khoan", { changeFrequency: "yearly", priority: 0.3 }),
    ...bothLanguages("/xoa-tai-khoan", { changeFrequency: "yearly", priority: 0.3 }),
    ...bothLanguages("/login", { changeFrequency: "yearly", priority: 0.3 }),
  ];

  const songRoutes: MetadataRoute.Sitemap = songs.flatMap((s) =>
    bothLanguages(`/ban-nhac/${s.id}`, {
      lastModified: s.createdAt,
      changeFrequency: "monthly",
      priority: 0.8,
    }),
  );

  return [...staticRoutes, ...songRoutes];
}
