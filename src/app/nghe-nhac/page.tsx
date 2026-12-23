import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getLang } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { alternates } from "@/lib/seo";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { EnsembleLibrary } from "@/app/(app)/ensemble/library";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [lang, songs] = await Promise.all([getLang(), getSongListFromDb()]);
  const en = lang === "en";
  return {
    title: en ? `Listen to ${songs.length} Violin Pieces Free` : `Nghe ${songs.length} Bản Nhạc Violin Miễn Phí`,
    description: en
      ? `Listen to all ${songs.length} violin pieces with piano, viola, and cello. Follow the sheet music and fingerboard as they play. No account needed.`
      : `Nghe trọn ${songs.length} bản nhạc violin cùng piano, viola và cello. Xem khuông nhạc và cần đàn chạy theo bài. Không cần đăng nhập.`,
    alternates: alternates("/nghe-nhac"),
  };
}

/** Kho nhạc cho khách: nghe toàn bộ không cần tài khoản. Người đã đăng nhập dùng Phòng hòa tấu đầy đủ. */
export default async function ListenPage({ searchParams }: { searchParams: Promise<{ song?: string | string[] }> }) {
  const [sp, lang, user] = await Promise.all([searchParams, getLang(), getCurrentUser().catch(() => null)]);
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
      </main>
      <PublicFooter />
    </>
  );
}
