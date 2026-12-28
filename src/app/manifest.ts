import type { MetadataRoute } from "next";
import { COLORS } from "@/lib/brand";

const icons = [{ src: "/icons/96", sizes: "96x96", type: "image/png" }];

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
    display_override: ["standalone", "minimal-ui"],
    // Bấm biểu tượng hay thông báo thì dùng lại cửa sổ đang mở, không mở thêm cửa sổ thứ hai
    launch_handler: { client_mode: "navigate-existing" },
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
      { name: "Tuner lên dây", url: "/tuner", icons },
      { name: "Hòa tấu", url: "/ensemble", icons },
      { name: "Luyện tập", url: "/practice", icons },
    ],
  };
}
