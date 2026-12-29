import { useEffect, useState, type ReactNode } from "react";
import type { Song, SongInfo } from "@/content/songs";
import { useLang } from "@/lib/i18n-client";
import { fetchSong } from "@/lib/song-client";
import { useData } from "../lib/data";
import { Waiting } from "./Screen";

/** Nạp danh sách bài và bài mở sẵn rồi mới dựng trang. */
export function WithSongs({ pick, children }: { pick: string | number; children: (songs: SongInfo[], initial: Song) => ReactNode }) {
  const lang = useLang();
  const { data: songs, error, reload } = useData<SongInfo[]>(`/api/app/songs?lang=${lang}`);
  const id = !songs ? null : typeof pick === "string" ? (songs.some((s) => s.id === pick) ? pick : songs[0]?.id) : (songs[pick] ?? songs[0])?.id;
  const [got, setGot] = useState<{ key: string; song: Song | null } | null>(null);
  const key = `${lang}:${id}`;
  useEffect(() => {
    if (!id || got?.key === key) return;
    let on = true;
    fetchSong(id, lang).then(
      (song) => on && setGot({ key, song }),
      () => on && setGot({ key, song: null }),
    );
    return () => void (on = false);
  }, [id, key, lang, got?.key]);
  if (!songs) return <Waiting error={error} retry={reload} />;
  if (got?.key !== key) return <Waiting />;
  if (!got.song) return <Waiting error="offline" retry={() => setGot(null)} />;
  return <>{children(songs, got.song)}</>;
}
