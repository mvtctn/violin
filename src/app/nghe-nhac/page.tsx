import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getLang, getT, urlLang } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { SITE_NAME, alternates, langPath } from "@/lib/seo";
import { songListenTitle, songPageDescription } from "@/lib/song-seo";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { EnsembleLibrary } from "@/app/(app)/ensemble/library";

export const dynamic = "force-dynamic";

const LEVELS = ["Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"] as const;

type Props = { searchParams: Promise<{ song?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [sp, lang, inUrl] = await Promise.all([searchParams, getLang(), urlLang()]);
  const songs = await getSongListFromDb(lang);
  const en = lang === "en";
  const locale = en ? "en_US" : "vi_VN";

  // Link của một bài: xem trước đúng bài đó khi chia sẻ, còn tìm kiếm dồn về trang bản nhạc riêng của bài
  const song = typeof sp.song === "string" ? songs.find((s) => s.id === sp.song) : undefined;
  if (song) {
    const title = songListenTitle(song.title, en);
    const description = songPageDescription(song, en);
    const images = [{ url: `/ban-nhac/${song.id}/opengraph-image`, width: 1200, height: 630, alt: song.title }];
    return {
      title,
      description,
      alternates: alternates(`/ban-nhac/${song.id}`, inUrl),
      openGraph: { type: "website", siteName: SITE_NAME, locale, url: `/nghe-nhac?song=${song.id}`, title, description, images },
      twitter: { card: "summary_large_image", title, description, images },
    };
  }

  const title = en ? `Listen to ${songs.length} Violin Pieces Free` : `Nghe ${songs.length} Bản Nhạc Violin Miễn Phí`;
  const description = en
      ? `Listen to all ${songs.length} violin pieces with piano, viola, and cello. Follow the sheet music and fingerboard as they play. No account needed.`
      : `Nghe trọn ${songs.length} bản nhạc violin cùng piano, viola và cello. Xem khuông nhạc và cần đàn chạy theo bài. Không cần đăng nhập.`;
  const images = [{ url: "/opengraph-image", width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: alternates("/nghe-nhac", inUrl),
    openGraph: { type: "website", siteName: SITE_NAME, locale, url: langPath("/nghe-nhac", inUrl), title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** Kho nhạc cho khách: nghe toàn bộ không cần tài khoản. Người đã đăng nhập dùng Phòng hòa tấu đầy đủ. */
export default async function ListenPage({ searchParams }: Props) {
  const [sp, { lang, t }, user] = await Promise.all([searchParams, getT(), getCurrentUser().catch(() => null)]);
  if (user) {
    const target = typeof sp.song === "string" ? `/ensemble?song=${encodeURIComponent(sp.song)}` : "/ensemble";
    // Người mới phải khai hồ sơ trước: giữ lại bài đang nghe để quay về đúng chỗ
    const p = await ensureProfile(user.id, user.email, user.name).catch(() => null);
    redirect(p && !p.onboarded ? `/welcome?next=${encodeURIComponent(target)}` : target);
  }
  const en = lang === "en";
  const songs = await getSongListFromDb(lang);
  const initial = (typeof sp.song === "string" ? await getSongByIdFromDb(sp.song, lang) : null) ?? (songs[0] && (await getSongByIdFromDb(songs[0].id, lang)));
  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-2.5 sm:px-4 xl:px-5">
        {/* Màn hình rộng: vừa một khung nhìn. Nhỏ hơn: để trang cuộn, danh sách nằm dưới trình phát */}
        <div className="flex flex-col py-3 xl:h-[calc(100dvh-60px)] xl:min-h-[600px]">
          <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
            <h1 className="font-display truncate text-xl font-bold sm:text-2xl">
              {en ? "Listen to the" : "Nghe"} <span className="text-gradient">{en ? "library" : "kho nhạc"}</span>
            </h1>
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {en ? `${songs.length} pieces, no account needed` : `${songs.length} bài, không cần đăng nhập`}
            </span>
          </div>
          <div className="min-h-0 flex-1">
            {initial && <EnsembleLibrary songs={songs} initial={initial} guest />}
          </div>
        </div>

        <section className="mx-auto max-w-3xl space-y-3 px-1.5 pt-10 text-center">
          <h2 className="font-display text-2xl font-bold">{en ? "Want to play along?" : "Muốn chơi cùng?"}</h2>
          <p className="text-muted">
            {en
              ? "Sign in free to score your pitch with the microphone, mute the guide violin, transpose, download MusicXML, and keep your progress."
              : "Đăng nhập miễn phí để chấm cao độ bằng micro, tắt violin mẫu, đổi giọng, tải MusicXML và lưu tiến độ."}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link href={`/login?next=${encodeURIComponent("/nghe-nhac")}`} className="btn btn-gold text-sm">
              {en ? "Sign in free" : "Đăng nhập miễn phí"}
            </Link>
            <Link href="/ban-nhac" className="btn btn-ghost text-sm">
              {en ? "Browse sheet music" : "Xem bản nhạc từng bài"}
            </Link>
          </div>
        </section>

        {/* Danh sách trong trình phát là nút bấm; công cụ tìm kiếm cần liên kết thật tới trang từng bài */}
        <section className="space-y-6 px-1.5 pt-12">
          <h2 className="font-display text-2xl font-bold">{en ? "Sheet music for every piece" : "Sheet và cảm âm từng bài"}</h2>
          {LEVELS.map((level) => (
            <div key={level}>
              <h3 className="font-display border-b border-white/10 pb-2 text-lg font-bold text-gold">{t(`tier.${level}`)}</h3>
              <ul className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {songs
                  .filter((s) => s.difficulty === level)
                  .map((s) => (
                    <li key={s.id}>
                      <Link href={`/ban-nhac/${s.id}`} prefetch={false} className="flex min-h-10 items-center text-sm text-cream/85 hover:text-gold">
                        {s.title}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
