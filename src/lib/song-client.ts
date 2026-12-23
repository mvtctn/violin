"use client";
import { useCallback, useRef, useState } from "react";
import type { Song } from "@/content/songs";
import { useLang } from "@/lib/i18n-client";

const loaded = new Map<string, Promise<Song>>();

/** Tải một bài kèm ô nhịp, mỗi bài chỉ tải một lần trong phiên. */
export function fetchSong(id: string, lang: string): Promise<Song> {
  const key = `${lang}:${id}`;
  let p = loaded.get(key);
  if (!p) {
    p = fetch(`/api/songs/${encodeURIComponent(id)}?lang=${lang}`).then((r) => {
      if (!r.ok) throw new Error("song_unavailable");
      return r.json() as Promise<Song>;
    });
    p.catch(() => loaded.delete(key));
    loaded.set(key, p);
  }
  return p;
}

/**
 * Bài đang mở. `open` tải bài khác rồi mới đổi; bấm nhiều bài liên tiếp thì chỉ bài bấm sau cùng được mở.
 * Trả về bài đã mở, hoặc null khi không tải được hay đã có lượt bấm mới hơn.
 */
export function useOpenSong(initial: Song) {
  const lang = useLang();
  const [song, setSong] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  const open = useCallback(
    async (id: string): Promise<Song | null> => {
      const my = ++turn.current;
      setLoading(true);
      setFailed(false);
      const next = await fetchSong(id, lang).catch(() => null);
      if (my !== turn.current) return null;
      setLoading(false);
      if (next) setSong(next);
      else setFailed(true);
      return next;
    },
    [lang],
  );
  return { song, loading, failed, open };
}
