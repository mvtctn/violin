import type { Measure, Song } from "@/content/songs";
import { fingeringFor, noteToMidi, parseSeq } from "@/lib/music";

/** Phần đuôi " · Violit" do layout tự thêm vào tiêu đề. */
const SUFFIX = " · Violit".length;
/** Google thường cắt tiêu đề quanh 60 ký tự. */
const MAX_TITLE = 60;

/** Tiêu đề trang bản nhạc: chọn mẫu đầy đủ nhất mà vẫn không bị cắt trên trang tìm kiếm. */
export function songPageTitle(title: string, altTitle: string | null, en: boolean): string {
  const long = en ? "Violin Sheet Music & Audio" : "Sheet Violin & Nghe Mẫu";
  const short = en ? "Violin Sheet Music" : "Sheet Violin";
  const both = altTitle && altTitle !== title ? `${title} (${altTitle})` : null;
  const options = [both && `${both} – ${long}`, both && `${both} – ${short}`, `${title} – ${long}`, `${title} – ${short}`];
  return options.find((o): o is string => !!o && o.length + SUFFIX <= MAX_TITLE) ?? `${title} – ${short}`;
}

/** Tiêu đề khi chia sẻ link nghe một bài trong kho nhạc. */
export function songListenTitle(title: string, en: boolean): string {
  const o = en ? `Listen to ${title} – Violin, Piano & Cello` : `Nghe ${title} – Violin, Piano & Cello`;
  return o.length + SUFFIX <= MAX_TITLE ? o : en ? `Listen to ${title} – Violin` : `Nghe ${title} – Violin`;
}

/** Google thường cắt mô tả quanh 160 ký tự. */
const MAX_DESC = 160;

/** Mô tả trang bản nhạc: phần chung trước, câu riêng của từng bài sau để 200 trang không trùng nhau. */
export function songPageDescription(s: Pick<Song, "title" | "composer" | "excerpt" | "description">, en: boolean): string {
  const by = `${s.title} (${s.composer})${s.excerpt ? (en ? ", excerpt" : ", trích đoạn") : ""}`;
  const text = en
    ? `${by}: free violin sheet music with note names, fingerings, and audio. ${s.description}`
    : `${by}: sheet violin miễn phí có cảm âm, ngón bấm và nghe mẫu. ${s.description}`;
  if (text.length <= MAX_DESC) return text;
  return `${text.slice(0, MAX_DESC - 1).replace(/[\s,.;:–-]+\S*$/, "")}…`;
}

/** Nguồn dân gian, bài tập: không có tên người để khai là nhạc sĩ. */
const NO_COMPOSER = /^(Dân ca|Bài tập|Ca Huế|Cổ nhạc|Tài tử|Âm hưởng|Thánh ca|Traditional|Violit|Classical Pedagogical)/;

export const isTraditional = (composer: string) => NO_COMPOSER.test(composer);

/**
 * Tên nhạc sĩ cho dữ liệu có cấu trúc, bỏ số tác phẩm và năm: "L. v. Beethoven – Op. 92" → ["L. v. Beethoven"].
 * `composer` là tên tiếng Việt gốc trong cơ sở dữ liệu. Tác giả chưa chắc chắn ("attr.") thì không khai.
 */
export function composerNames(composer: string): string[] {
  if (isTraditional(composer) || /\(attr\.\)/.test(composer)) return [];
  return composer
    .replace(/ – .*$/, "")
    .replace(/\s*\([^)]*\)/g, "")
    .split(" / ")
    .map((n) => n.trim())
    .filter(Boolean);
}

/** Thông tin tính từ chính các nốt của bài: âm vực, dây dùng tới, thế tay, độ dài một lượt. */
export function songFacts(measures: Measure[], beatsPerBar: number, bpm: number) {
  const notes = measures.flatMap((m) => parseSeq(m.n)).flatMap((e) => (e.note ? [e.note] : []));
  if (!notes.length) return null;
  const sorted = [...notes].sort((a, b) => noteToMidi(a) - noteToMidi(b));
  const fingerings = notes.map(fingeringFor);
  return {
    low: sorted[0],
    high: sorted[sorted.length - 1],
    strings: [0, 1, 2, 3].filter((i) => fingerings.some((f) => f?.string === i)),
    firstPosition: fingerings.every((f) => f?.position === 1),
    seconds: Math.round((measures.length * beatsPerBar * 60) / bpm),
  };
}

/**
 * Bài liên quan: ưu tiên cùng nhạc sĩ hoặc cùng vùng dân ca, rồi tới các bài kế tiếp cùng trình độ.
 * Đi vòng từ vị trí của bài hiện tại nên bài nào trong kho cũng được trang khác trỏ tới.
 */
export function relatedSongs<T extends Pick<Song, "id" | "composer" | "difficulty">>(songs: T[], id: string, count = 6): T[] {
  const at = songs.findIndex((s) => s.id === id);
  if (at < 0) return [];
  const cur = songs[at];
  const source = (s: T) => composerNames(s.composer)[0] ?? s.composer;
  const others = [...songs.slice(at + 1), ...songs.slice(0, at)];
  const sameSource = others.filter((s) => source(s) === source(cur)).slice(0, Math.floor(count / 2));
  const sameLevel = others.filter((s) => s.difficulty === cur.difficulty && !sameSource.includes(s));
  return [...sameSource, ...sameLevel].slice(0, count);
}
