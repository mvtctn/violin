/** Bản nhạc trong kho → MusicXML đủ 4 bè, dùng chung bộ xuất với phòng phối khí. */
import type { PartNote, Song } from "@/content/songs";
import { arrangementToMusicXML, violinNotes } from "@/lib/arrange/export";
import { detectKey } from "@/lib/arrange/harmony";
import { buildTimeline } from "@/lib/audio/engine";

export function songToMusicXML(song: Song): string {
  return arrangementToMusicXML(song.parts ? song : { ...song, parts: writtenParts(song) }, detectKey(violinNotes(song)));
}

/** Bè đệm mà bộ phát tự dựng từ hợp âm, viết lại tròn nửa phách để đọc được trên khuông. */
function writtenParts(song: Song): NonNullable<Song["parts"]> {
  const tl = buildTimeline(song, 60, 0); // 60 BPM: một giây bằng một phách
  const write = (part: { t: number; dur: number; midi: number }[], piano = false): PartNote[] =>
    part.map((n) => ({ s: Math.round(n.t * 2) / 2, d: Math.max(0.5, Math.round(n.dur * 2) / 2), m: n.midi, v: 80, ...(piano ? { h: n.midi < 60 ? ("L" as const) : ("R" as const) } : {}) }));
  return { viola: write(tl.viola), piano: write(tl.piano, true), cello: write(tl.cello) };
}
