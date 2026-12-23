import type { Metadata } from "next";
import { levelsFor } from "@/content/localize";
import { getT, urlLang } from "@/i18n/server";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { LessonPlayer } from "@/components/LessonPlayer";
import { OpenStringTrial } from "@/components/OpenStringTrial";
import { alternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  const en = lang === "en";
  return {
    title: en
      ? "Try Violin Online Free – Play Your A String (No Sign-Up)"
      : "Học thử Violin online miễn phí – Kéo thử dây La",
    description: en
      ? "Turn on your microphone, play the open A string, and see right away if it is high or low. Then try Lesson 1 free, no account needed."
      : "Bật micro, kéo dây La và biết ngay nốt cao hay thấp. Sau đó học thử Bài 1 về cấu tạo cây đàn, miễn phí và không cần đăng nhập.",
    alternates: alternates("/hoc-thu", await urlLang()),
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
        <OpenStringTrial />

        <section id="bai-1" className="mt-12 scroll-mt-24">
          <p className="mb-6 text-muted">
            {en
              ? "Next, try Lesson 1. If you sign up afterwards, your result is kept."
              : "Tiếp theo, học thử Bài 1. Nếu đăng ký sau đó, kết quả của bạn vẫn được giữ."}
          </p>
          <LessonPlayer
            lesson={lesson}
            levelTitle={t("l.levelTag", { n: level.order, t: level.title })}
            levelColor={level.color}
            nextHref="/login"
            nextLabel={en ? "Unlock Lesson 2" : "Mở khóa Bài 2"}
            alreadyDone={false}
            guestMode
          />
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
