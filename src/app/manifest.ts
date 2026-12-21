import type { MetadataRoute } from "next";
import { COLORS } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Violit – Học Violin & Hòa tấu",
    short_name: "Violit",
    description: "Violit: Thắp sáng tiếng đàn của bạn. Học violin online song ngữ VI/EN, tuner, hòa tấu mẫu thật, lớp học và chứng chỉ.",
    lang: "vi",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: COLORS.night,
    theme_color: COLORS.night,
    categories: ["education", "music"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/192?maskable=1", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Tuner lên dây", url: "/tuner" },
      { name: "Hòa tấu", url: "/ensemble" },
      { name: "Luyện tập", url: "/practice" },
    ],
  };
}
