import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { getSongDates } from "@/lib/songs-db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const songs = await getSongDates().catch(() => []);
  const newestSong = songs.length ? new Date(Math.max(...songs.map((s) => s.createdAt.getTime()))) : undefined;
  // Chỉ ghi ngày cập nhật khi biết chắc: ngày lúc nào cũng là "hôm nay" khiến Google bỏ qua cả cột này
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/ban-nhac`, lastModified: newestSong, changeFrequency: "weekly", priority: 0.95 },
    { url: `${SITE_URL}/nghe-nhac`, lastModified: newestSong, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/giao-trinh`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/hoc-thu`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/len-day-violin`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/metronome`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/am-giai-violin`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/login`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const songRoutes: MetadataRoute.Sitemap = songs.map((s) => ({
    url: `${SITE_URL}/ban-nhac/${s.id}`,
    lastModified: s.createdAt,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...songRoutes];
}
