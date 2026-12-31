"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Song, SongInfo } from "@/content/songs";
import type { Mix } from "@/lib/audio/engine";
import { useLang, useT } from "@/lib/i18n-client";
import { fetchSong, useOpenSong } from "@/lib/song-client";
import { songListenTitle } from "@/lib/song-seo";
import { EnsemblePlayer, type LoopMode } from "@/components/audio/EnsemblePlayer";
import { DEFAULT_MIX, formatTime, songDurationAt } from "@/components/audio/usePlayAlong";
import { Icon } from "@/components/art/Icons";
import { SignInDialog, type LockedFeature } from "@/components/SignInDialog";

const TIERS = ["all", "Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"] as const;
type TierKey = (typeof TIERS)[number];

const TIER_DOT: Record<Song["difficulty"], string> = {
  "Cơ bản": "bg-amber",
  "Sơ cấp": "bg-teal",
  "Trung cấp": "bg-sky-400",
  "Nâng cao": "bg-purple-400",
};

function EqBars({ playing }: { playing: boolean }) {
  return (
    <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden>
      <span className={`eq-bar h-full w-[3px] rounded-full bg-gold ${playing ? "is-playing" : ""}`} style={{ animationDelay: "0s" }} />
      <span className={`eq-bar h-full w-[3px] rounded-full bg-gold ${playing ? "is-playing" : ""}`} style={{ animationDelay: "0.2s" }} />
      <span className={`eq-bar h-full w-[3px] rounded-full bg-gold ${playing ? "is-playing" : ""}`} style={{ animationDelay: "0.4s" }} />
    </span>
  );
}

/**
 * `initial`: bài mở sẵn, kèm nốt nhạc. Các bài khác trong `songs` chỉ tải nốt khi được chọn.
 * `guest`: khách chưa đăng nhập chỉ nghe; chức năng luyện tập mở lời mời đăng nhập.
 */
export function EnsembleLibrary({ songs, initial, guest = false }: { songs: SongInfo[]; initial: Song; guest?: boolean }) {
  const t = useT();
  const lang = useLang();
  const searchParams = useSearchParams();
  const [scoreOpen, setScoreOpen] = useState(false);
  const base = guest ? "/nghe-nhac" : "/ensemble";
  // Đọc từ địa chỉ chứ không từ props: chuyển bài chỉ đổi địa chỉ, nên props còn giữ bài cũ khi bấm Quay lại
  const pathname = usePathname();
  const urlSong = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : null;
  const urlBars = /^(\d{1,4})-(\d{1,4})$/.exec(searchParams.get("bars") ?? "");

  const [tier, setTier] = useState<TierKey>("all");
  const [q, setQ] = useState("");
  const search = useDeferredValue(q); // gõ phím không phải chờ lọc xong cả kho bài
  const { song, loading, failed, open } = useOpenSong(initial);
  // Bài đang được chọn trong danh sách, đi trước `song` trong lúc chờ tải nốt nhạc
  const [sel, setSel] = useState(initial.id);
  const [loopMode, setLoopMode] = useState<LoopMode>("off");
  const [tempoMap, setTempoMap] = useState<Record<string, number>>({});
  const [savedMix, setSavedMix] = useState<Mix>(DEFAULT_MIX);
  const [autoPlayToken, setAutoPlayToken] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [locked, setLocked] = useState<LockedFeature | null>(null);
  const closeLocked = useCallback(() => setLocked(null), []);

  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sheetTouchStartY = useRef<number | null>(null);

  // Đọc localStorage một lần khi mount (ưu tiên bài ghi trên URL nếu có)
  useEffect(() => {
    try {
      const savedTier = localStorage.getItem("violit-ens-tier") as TierKey | null;
      if (savedTier && TIERS.includes(savedTier)) setTier(savedTier);
      const savedLoop = localStorage.getItem("violit-ens-loop") as LoopMode | null;
      if (savedLoop === "off" || savedLoop === "one" || savedLoop === "all") setLoopMode(savedLoop);
      const savedTempos = localStorage.getItem("violit-ens-tempos");
      if (savedTempos) setTempoMap(JSON.parse(savedTempos));
      // Khách không bật lại được nhạc cụ đã tắt từ lần đăng nhập trước, nên luôn nghe đủ các bè
      const rawMix = guest ? null : localStorage.getItem("violit-ens-mix");
      if (rawMix) setSavedMix({ ...DEFAULT_MIX, ...JSON.parse(rawMix) });
      const wanted = urlSong ?? localStorage.getItem("violit-ens-song");
      if (wanted && wanted !== initial.id && songs.some((s) => s.id === wanted)) {
        setSel(wanted);
        void open(wanted);
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Chuyển bài không tải lại trang nên tiêu đề tab phải tự đổi theo địa chỉ
  const urlTitle = songs.find((s) => s.id === urlSong)?.title;
  useEffect(() => {
    if (urlTitle) document.title = `${guest ? songListenTitle(urlTitle, lang === "en") : `${urlTitle} – ${t("nav.ensemble")}`} · Violit`;
  }, [guest, lang, t, urlTitle]);

  const list = useMemo(() => {
    const query = search.trim().toLowerCase();
    return songs.filter((s) => {
      if (tier !== "all" && s.difficulty !== tier) return false;
      if (!query) return true;
      return (
        s.title.toLowerCase().includes(query) ||
        s.composer.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query)
      );
    });
  }, [songs, tier, search]);

  const activeIdx = list.findIndex((s) => s.id === sel);

  // Tải trước bài kế tiếp để chuyển bài không phải chờ
  const nextId = activeIdx >= 0 ? list[activeIdx + 1]?.id : undefined;
  useEffect(() => {
    if (isPlaying && nextId) fetchSong(nextId, lang).catch(() => undefined);
  }, [isPlaying, nextId, lang]);

  // Tự cuộn RIÊNG bên trong khung danh sách để bài đang phát nằm gần giữa
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const item = container.querySelector<HTMLElement>(`[data-song-id="${sel}"]`);
    if (!item) return;
    const targetTop = item.offsetTop - container.clientHeight / 2 + item.offsetHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  }, [sel, tier, search]);

  const selectSong = useCallback(
    async (id: string, autoPlay = true) => {
      setSel(id);
      setMobileSheetOpen(false);
      if (!(await open(id))) return;
      if (autoPlay) setAutoPlayToken((n) => n + 1);
      try {
        localStorage.setItem("violit-ens-song", id);
      } catch {
        /* ignore */
      }
      // Đang tải mà người dùng đã sang trang khác thì không ghi đè địa chỉ trang đó
      if (hydrated && (window.location.pathname === base || window.location.pathname.startsWith(`${base}/`))) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("bars");
        const query = params.toString();
        // Chỉ đổi địa chỉ, không tải lại dữ liệu cả kho nhạc mỗi lần chuyển bài
        window.history.replaceState(null, "", `${base}/${id}${query ? `?${query}` : ""}`);
      }
    },
    [base, hydrated, open, searchParams],
  );

  const pickPrev = useCallback(() => {
    if (list.length === 0) return;
    const idx = activeIdx >= 0 ? (activeIdx - 1 + list.length) % list.length : 0;
    selectSong(list[idx].id, true);
  }, [activeIdx, list, selectSong]);

  const pickNext = useCallback(() => {
    if (list.length === 0) return;
    const idx = activeIdx >= 0 ? (activeIdx + 1) % list.length : 0;
    selectSong(list[idx].id, true);
  }, [activeIdx, list, selectSong]);

  const cycleLoop = useCallback(() => {
    setLoopMode((cur) => {
      const next: LoopMode = cur === "off" ? "one" : cur === "one" ? "all" : "off";
      try {
        localStorage.setItem("violit-ens-loop", next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const changeTier = (k: TierKey) => {
    setTier(k);
    try {
      localStorage.setItem("violit-ens-tier", k);
    } catch {
      /* ignore */
    }
  };

  const handleTempoChange = useCallback(
    (bpm: number) => {
      setTempoMap((prev) => {
        const next = { ...prev, [song.id]: bpm };
        try {
          localStorage.setItem("violit-ens-tempos", JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [song.id],
  );

  const handleMixChange = useCallback((next: Mix) => {
    setSavedMix(next);
    try {
      localStorage.setItem("violit-ens-mix", JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const focusSearch = useCallback(() => {
    if (window.innerWidth < (guest ? 768 : 1280)) setMobileSheetOpen(true);
    setTimeout(() => searchRef.current?.focus(), 60);
  }, [guest]);

  const handleListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (list.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const idx = activeIdx >= 0 ? Math.min(list.length - 1, activeIdx + 1) : 0;
      selectSong(list[idx].id, false);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const idx = activeIdx >= 0 ? Math.max(0, activeIdx - 1) : 0;
      selectSong(list[idx].id, false);
    } else if (e.key === "Enter") {
      e.preventDefault();
      selectSong(sel, true);
    }
  };

  // Mở danh sách trên điện thoại thì hiện ngay chỗ bài đang chọn
  const sheetListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mobileSheetOpen) sheetListRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [mobileSheetOpen]);

  const rows = useMemo(
    () =>
      list.map((s, idx) => {
        const active = s.id === sel;
        return (
          <button
            key={s.id}
            type="button"
            role="option"
            data-song-id={s.id}
            aria-selected={active}
            aria-current={active ? "true" : undefined}
            onClick={() => selectSong(s.id, true)}
            className={`flex h-12 w-full items-center gap-2.5 px-3 text-left md:max-xl:h-14 md:max-xl:px-4 transition-colors ${
              active ? "bg-gold/14 text-gold" : "text-cream hover:bg-white/[0.05] active:bg-white/10"
            }`}
          >
            <span className="grid w-6 shrink-0 place-items-center font-mono text-[11px] text-muted tabular-nums">
              {active ? <EqBars playing={isPlaying} /> : String(idx + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold md:max-xl:text-sm">{s.title}</span>
              <span className="hidden truncate text-[10px] text-muted md:block md:max-xl:text-xs">{s.composer}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-[11px] text-muted tabular-nums">{formatTime(songDurationAt(s, tempoMap[s.id] ?? s.bpm))}</span>
              <span className={`h-2 w-2 rounded-full ${TIER_DOT[s.difficulty]}`} title={t(`tier.${s.difficulty}`)} />
            </span>
          </button>
        );
      }),
    [list, sel, isPlaying, tempoMap, selectSong, t],
  );

  const renderPlaylistBody = (isMobileSheet = false) => (
    <div className="flex h-full min-h-0 flex-col">
      {/* Sticky Search & Segmented Tier Filter */}
      <div className="shrink-0 space-y-2 border-b border-white/10 bg-white/[0.02] p-2.5">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            ref={isMobileSheet ? undefined : searchRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("e.searchPh")}
            className="input !py-1.5 !pr-3 !pl-8 text-xs md:max-xl:!py-2.5 md:max-xl:text-sm"
            aria-label={t("e.searchPh")}
          />
        </div>
        <div className="thin-scroll flex gap-1 overflow-x-auto pb-0.5">
          {TIERS.map((k) => {
            const count = k === "all" ? songs.length : songs.filter((s) => s.difficulty === k).length;
            const active = tier === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => changeTier(k)}
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition md:max-xl:px-3 md:max-xl:py-1.5 md:max-xl:text-xs ${
                  active
                    ? "border-gold bg-gold text-ink"
                    : "border-white/10 bg-white/[0.04] text-cream/75 hover:bg-white/10"
                }`}
              >
                {k === "all" ? t("e.all") : t(`tier.${k}`)} <span className="opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Song Rows */}
      <div
        ref={isMobileSheet ? sheetListRef : listRef}
        role="listbox"
        tabIndex={0}
        aria-label={t("e.playlist")}
        onKeyDown={handleListKeyDown}
        className="thin-scroll relative min-h-0 flex-1 divide-y divide-white/5 overflow-y-auto overscroll-contain outline-none"
      >
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-muted">
            <p>{t("e.empty")}</p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                changeTier("all");
              }}
              className="btn btn-ghost !px-3 !py-1.5 text-xs"
            >
              {t("e.clearFilter")}
            </button>
          </div>
        ) : (
          rows
        )}
      </div>
    </div>
  );

  return (
    <div
      data-tablet-fit={guest ? undefined : ""}
      className={`grid h-full min-h-0 grid-cols-1 gap-3 xl:grid-cols-[1fr_320px] xl:grid-rows-1 ${
        guest ? "grid-rows-[auto_1fr]" : "grid-rows-[minmax(0,1fr)]"
      }`}
    >
      {/* Cột trái: Trình phát */}
      {/* Khách cuộn được trang nên trình phát giới hạn theo màn hình. Học viên không cuộn được: dưới cỡ máy tính, trình phát
          chiếm hết màn hình và danh sách bài mở bằng nút, giống trên điện thoại */}
      <div className={`min-h-0 min-w-0 max-xl:flex max-xl:flex-col ${guest ? "max-md:h-full md:max-xl:max-h-[calc(100dvh-135px-var(--sat))] short:max-h-none" : "max-xl:h-full"}`}>
        {(loading || failed) && (
          <p role="status" className="card mb-2 px-3 py-1.5 text-center text-xs text-muted">
            {loading ? t("c.loading") : t("c.errGeneric")}
          </p>
        )}
        <EnsemblePlayer
          key={song.id}
          song={song}
          initialPractice={urlBars && !guest && song.id === urlSong && Number(urlBars[1]) >= 1 && Number(urlBars[2]) >= Number(urlBars[1]) && Number(urlBars[2]) <= song.measures.length ? { from: Number(urlBars[1]) - 1, to: Number(urlBars[2]) - 1 } : null}
          loopMode={loopMode}
          onCycleLoop={cycleLoop}
          onPrev={pickPrev}
          onNext={pickNext}
          autoPlayToken={autoPlayToken}
          initialTempo={tempoMap[song.id] ?? song.bpm}
          initialMix={savedMix}
          onTempoChange={handleTempoChange}
          onMixChange={handleMixChange}
          onPlayingStateChange={setIsPlaying}
          onOpenMobileList={() => setMobileSheetOpen(true)}
          onFocusSearch={focusSearch}
          isLastInList={activeIdx < 0 || activeIdx >= list.length - 1}
          onLocked={guest ? setLocked : undefined}
          sheetOpen={scoreOpen}
          onSheetOpen={setScoreOpen}
        />
        {locked && <SignInDialog feature={locked} next={`/nghe-nhac/${song.id}`} onClose={closeLocked} />}
      </div>

      {/* Danh sách bài: cột phải trên máy tính. Trang của khách cuộn được nên máy tính bảng cũng có, nằm dưới trình phát */}
      <aside className={`card hidden overflow-hidden xl:h-auto ${guest ? "min-h-[180px] md:flex md:h-[480px] md:flex-col" : "min-h-0 xl:flex xl:min-h-[180px] xl:flex-col short:h-[85dvh]"}`}>{renderPlaylistBody(false)}</aside>

      {/* Danh sách bài trượt lên từ dưới, cho điện thoại và máy tính bảng */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs xl:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="pb-safe px-safe flex h-[76dvh] w-full flex-col overflow-hidden rounded-t-3xl md:h-[84dvh] md:max-w-2xl border-t border-white/15 bg-[#16101c] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Vuốt xuống để đóng chỉ tính ở phần tay nắm; trong danh sách thì vuốt là để cuộn */}
            <div
              onTouchStart={(e) => {
                sheetTouchStartY.current = e.touches[0].clientY;
              }}
              onTouchEnd={(e) => {
                const start = sheetTouchStartY.current;
                if (start !== null && e.changedTouches[0].clientY - start > 50) setMobileSheetOpen(false);
                sheetTouchStartY.current = null;
              }}
              className="flex shrink-0 touch-none flex-col items-center border-b border-white/10 pt-2 pb-2">
              <span className="mb-1.5 h-1 w-10 rounded-full bg-white/25" />
              <div className="flex w-full items-center justify-between px-4">
                <span className="text-sm font-semibold">{t("e.openList")}</span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label={t("e.close")}
                  className="grid h-8 w-8 place-items-center rounded-full text-muted hover:text-cream"
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1">{renderPlaylistBody(true)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
