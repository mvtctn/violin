import { useLang } from "@/lib/i18n-client";

/** Tên chuẩn của từng màn hình: dùng chung cho thanh đầu trang, tiêu đề trong trang và mục Thêm. Giữ dưới 16 chữ để luôn nằm trên một dòng. */
const TITLES = {
  dashboard: ["Tổng quan", "Dashboard"],
  learn: ["Lộ trình", "Learn"],
  practice: ["Luyện tập", "Practice"],
  ensemble: ["Hòa tấu", "Ensemble"],
  more: ["Thêm", "More"],
  tuner: ["Lên dây", "Tuner"],
  metronome: ["Máy đếm nhịp", "Metronome"],
  sheet: ["Bản nhạc", "Sheet music"],
  techniques: ["Kỹ thuật", "Techniques"],
  intonation: ["Cao độ", "Intonation"],
  posture: ["Tư thế", "Posture"],
  hero: ["Violin Hero", "Violin Hero"],
  arrange: ["Phối nhạc", "Arrange"],
  remote: ["Hòa tấu từ xa", "Remote ensemble"],
  challenges: ["Thử thách", "Challenges"],
  leaderboard: ["Vinh danh", "Leaderboard"],
  schedule: ["Lịch tập", "Schedule"],
  awards: ["Giải thưởng", "Awards"],
  profile: ["Hồ sơ", "Profile"],
  test: ["Kiểm tra", "Test"],
  welcome: ["Bắt đầu", "Get started"],
} as const;
export type ScreenName = keyof typeof TITLES;

export function useTitle() {
  const i = useLang() === "en" ? 1 : 0;
  return (name: ScreenName): string => TITLES[name][i];
}

/** Tên bài học bỏ phần chú thích trong ngoặc để vừa một dòng. */
export const shortTitle = (s: string) => s.replace(/\s*\([^)]*\)/g, "");
