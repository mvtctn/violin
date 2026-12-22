import { getSongByIdFromDb } from "@/lib/songs-db";
import { renderShareOgImage } from "@/lib/og-card";
import { barsLabel } from "@/lib/song-length";

export const alt = "Bản nhạc violin trên Violit";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function SongOg({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const song = await getSongByIdFromDb(slug).catch(() => null);
  if (!song) {
    return renderShareOgImage({
      badge: "SHEET VIOLIN",
      title: "Kho bản nhạc Violin miễn phí",
      subtitle: "Xem sheet, nghe mẫu và tập cùng ban nhạc",
      footer: "violin.vigebit.app/ban-nhac",
    });
  }
  return renderShareOgImage({
    badge: song.excerpt ? "SHEET VIOLIN · TRÍCH ĐOẠN" : "SHEET VIOLIN",
    title: song.title.slice(0, 70),
    subtitle: `${song.composer} · ${song.difficulty} · ${song.bpm} BPM · ${barsLabel(song, false)}`,
    footer: "Xem sheet, nghe mẫu và tập miễn phí",
  });
}
