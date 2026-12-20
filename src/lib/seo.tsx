import type { Lang } from "@/i18n/dict";
import { allLessonsFor, levelsFor } from "@/content/localize";

export const SITE_NAME = "Violin Academy";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_ORIGIN || "https://violin-4ce741.vigebit.app").replace(/\/$/, "");

const DESC = {
  vi: "Học violin online miễn phí cho người mới bắt đầu: 6 cấp độ từ cơ bản đến nâng cao, bài tập chấm điểm bằng micro, tuner lên dây, hòa tấu cùng piano & cello, ghi âm, lịch tập và giải thưởng.",
  en: "Learn violin online for free as a complete beginner: 6 levels from basics to advanced, microphone-scored exercises, a violin tuner, play-along with piano & cello, recording, practice schedules and awards.",
};
export const SITE_DESC = DESC.vi;
export const siteDesc = (lang: Lang) => DESC[lang];

export const TAGLINE = { vi: "Học Violin cho người mới", en: "Learn violin from scratch" };
export const OG_TITLE = { vi: "Học Violin online miễn phí", en: "Learn violin online for free" };

const FAQ_VI = [
  { q: "Người lớn tuổi mới bắt đầu học violin có được không?", a: "Hoàn toàn được. Giáo trình Violin Academy bắt đầu từ cách cầm đàn, cầm vĩ và lên dây; mỗi bài chỉ 8–20 phút. Tập đều 15 phút mỗi ngày, sau khoảng 2–3 tháng bạn có thể chơi các bài đơn giản như Lấp lánh ngôi sao nhỏ hay Khúc ca Niềm vui." },
  { q: "Học violin online có cần giáo viên không?", a: "Ứng dụng giúp bạn tự học nền tảng: cao độ được chấm bằng micro, nhịp được chấm bằng máy đếm nhịp, và bạn có thể ghi âm để tự nghe lại. Nên có giáo viên kiểm tra tư thế định kỳ để tránh thói quen sai." },
  { q: "Làm sao lên dây violin chuẩn?", a: "Bốn dây violin là Sol (G3), Rê (D4), La (A4 = 440 Hz) và Mi (E5). Hãy lên dây La trước, rồi Rê, Sol, Mi. Dùng vít tinh chỉnh khi lệch ít, trục lên dây khi lệch nhiều. Tuner miễn phí của Violin Academy nhận cao độ từ micro và hiện độ lệch theo cent." },
  { q: "Ứng dụng có tính phí không?", a: "Violin Academy miễn phí. Bạn chỉ cần đăng ký bằng Google hoặc email để lưu tiến độ, bản ghi âm, lịch tập và huy hiệu riêng của mình." },
  { q: "Chế độ hòa tấu hoạt động thế nào?", a: "Mỗi bài có phần đệm piano và cello được tạo tự động theo hợp âm. Bạn chỉnh được tốc độ, bật/tắt từng nhạc cụ, tắt violin mẫu để tự chơi giai điệu, và bật micro để được chấm điểm cao độ từng nốt." },
  { q: "Có cài được lên điện thoại không?", a: "Có. Violin Academy là ứng dụng web tiến bộ (PWA): mở trên Chrome/Safari và chọn “Thêm vào màn hình chính” để dùng như ứng dụng." },
];
const FAQ_EN = [
  { q: "Can adults start learning the violin?", a: "Absolutely. The Violin Academy course starts with how to hold the violin and the bow and how to tune; each lesson takes only 8–20 minutes. Practise 15 minutes a day and within 2–3 months you can play simple tunes like Twinkle, Twinkle, Little Star or Ode to Joy." },
  { q: "Do I need a teacher to learn violin online?", a: "The app helps you learn the fundamentals on your own: pitch is scored with your microphone, rhythm with a metronome, and you can record yourself to listen back. Having a teacher check your posture now and then is still recommended to avoid bad habits." },
  { q: "How do I tune a violin correctly?", a: "The four violin strings are G (G3), D (D4), A (A4 = 440 Hz) and E (E5). Tune A first, then D, G and E. Use the fine tuners for small adjustments and the pegs for large ones. Violin Academy's free tuner listens through your microphone and shows how many cents you are off." },
  { q: "Is the app free?", a: "Violin Academy is free. Just sign up with Google or email to keep your own progress, recordings, practice schedule and badges." },
  { q: "How does the ensemble mode work?", a: "Every piece has piano and cello accompaniment generated from its chords. You can change the tempo, switch each instrument on or off, mute the guide violin to play the melody yourself, and turn on the microphone to have every note's pitch scored." },
  { q: "Can I install it on my phone?", a: "Yes. Violin Academy is a progressive web app (PWA): open it in Chrome or Safari and choose “Add to Home Screen” to use it like an app." },
];
export const FAQ = FAQ_VI;
export const faqFor = (lang: Lang) => (lang === "en" ? FAQ_EN : FAQ_VI);

/** Thẻ hreflang: cùng URL, `?lang=` chọn ngôn ngữ (proxy ghi nhớ vào cookie). */
export function alternates(path: string) {
  const u = path === "/" ? "/" : path;
  return { canonical: u, languages: { vi: `${u}?lang=vi`, en: `${u}?lang=en`, "x-default": u } };
}

export function orgJsonLd(lang: Lang = "vi") {
  return { "@context": "https://schema.org", "@type": "EducationalOrganization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icons/512`, description: DESC[lang], inLanguage: ["vi", "en"] };
}

export function websiteJsonLd(lang: Lang = "vi") {
  return { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: SITE_URL, inLanguage: ["vi", "en"], description: DESC[lang] };
}

export function courseJsonLd(lang: Lang = "vi") {
  const minutes = allLessonsFor(lang).reduce((s, l) => s + l.minutes, 0);
  const en = lang === "en";
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: en ? "Violin for complete beginners – from basics to ensemble" : "Học Violin cho người mới bắt đầu – từ cơ bản đến hòa tấu",
    description: DESC[lang],
    url: `${SITE_URL}/giao-trinh`,
    inLanguage: lang,
    availableLanguage: ["vi", "en"],
    educationalLevel: "Beginner to Intermediate",
    isAccessibleForFree: true,
    provider: { "@type": "Organization", name: SITE_NAME, sameAs: SITE_URL },
    offers: { "@type": "Offer", price: 0, priceCurrency: "VND", category: "Free" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: `PT${minutes}M` },
    teaches: en
      ? ["Holding the violin and the bow", "Tuning the violin", "Bowing and string crossings", "First position", "Reading treble clef", "D, A and G major scales", "Vibrato", "Playing with piano and cello"]
      : ["Cầm đàn và cầm vĩ violin", "Lên dây violin", "Kéo vĩ và chuyển dây", "Thế bấm thứ nhất", "Đọc nốt nhạc khóa Sol", "Gam Rê, La, Sol trưởng", "Vibrato", "Hòa tấu với piano và cello"],
    syllabusSections: levelsFor(lang).map((l) => ({ "@type": "Syllabus", name: `${en ? "Level" : "Cấp"} ${l.order}: ${l.title}`, description: l.description })),
  };
}

export function faqJsonLd(lang: Lang = "vi") {
  return { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang, mainEntity: faqFor(lang).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
