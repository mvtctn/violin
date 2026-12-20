import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Violit – Học Violin & Hòa tấu",
    short_name: "Violit",
    description: "Violit: học violin online, tuner, hòa tấu 4 bè SoundFont, Violin Hero, phòng tập kỹ thuật và bảng vinh danh.",
    lang: "vi",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0f0b12",
    theme_color: "#0f0b12",
    categories: ["education", "music"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Tuner lên dây", url: "/tuner" },
      { name: "Hòa tấu", url: "/ensemble" },
      { name: "Luyện tập", url: "/practice" },
    ],
  };
}
