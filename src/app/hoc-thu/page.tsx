import Link from "next/link";
import type { Metadata } from "next";
import { levelsFor } from "@/content/localize";
import { getT } from "@/i18n/server";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { LessonPlayer } from "@/components/LessonPlayer";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  const en = lang === "en";
  return {
    title: en
      ? "Try Lesson 1 Free – Violin Anatomy & Posture (No Sign-Up)"
      : "Học thử Bài 1 miễn phí – Làm quen đàn Violin (Không cần đăng nhập)",
    description: en
      ? "Try Lesson 1 of Violit free without signing in: violin parts, posture, audio demos, and an interactive quiz."
      : "Học thử Bài 1 giáo trình violin miễn phí không cần đăng nhập: cấu tạo cây đàn, tư thế cầm đàn, nghe mẫu âm thanh và làm bài tập tương tác.",
    alternates: alternates("/hoc-thu"),
  };
}

export default async function TrialLessonPage() {
  const { lang, t } = await getT();
  const en = lang === "en";
  const levels = levelsFor(lang);
  const level = levels[0];
  const lesson = level.lessons[0];

  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm">
          <span>
            {en
              ? "Free Trial Mode · No account required to try Lesson 1."
              : "Chế độ học thử miễn phí · Không cần đăng nhập."}
          </span>
          <Link href="/login" className="font-semibold text-gold hover:underline">
            {en ? "Sign in to save progress →" : "Đăng nhập để lưu tiến độ →"}
          </Link>
        </div>

        <LessonPlayer
          lesson={lesson}
          levelTitle={t("l.levelTag", { n: level.order, t: level.title })}
          levelColor={level.color}
          nextHref="/login"
          nextLabel={en ? "Unlock Lesson 2" : "Mở khóa Bài 2"}
          alreadyDone={false}
          guestMode
        />
      </main>
      <PublicFooter />
    </>
  );
}
