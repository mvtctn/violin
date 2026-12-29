import type { Lang } from "@/i18n/dict";
import { allLessonsFor, levelsFor } from "@/content/localize";

export const SITE_NAME = "Violit";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_ORIGIN || "https://violin.vigebit.app").replace(/\/$/, "");

const DESC = {
  vi: "Học violin online miễn phí: kéo đàn trước micro và biết ngay nốt cao hay thấp, học 8 cấp độ bài ngắn, tập cùng tiếng đệm và vào lớp với giáo viên.",
  en: "Learn violin online free: play into your microphone and see if each note is high or low, follow 8 levels of short lessons, play along, and join a class.",
};
export const SITE_DESC = DESC.vi;
export const siteDesc = (lang: Lang) => DESC[lang];

export const TAGLINE = { vi: "Học Violin từ con số 0", en: "Learn Violin from Scratch" };
export const OG_TITLE = { vi: "Học Violin online miễn phí · Song ngữ Việt – Anh", en: "Learn Violin Online Free · Bilingual" };

const FAQ_VI = [
  { q: "Người mới bắt đầu hoặc người lớn tuổi học violin trên Violit được không?", a: "Hoàn toàn được. Lộ trình 8 cấp độ bắt đầu từ cấu tạo đàn, tư thế, cầm vĩ và lên dây; mỗi bài ngắn 8–20 phút giúp bạn tiến bộ vững chắc." },
  { q: "Phân tích bản ghi âm và Giáo viên AI hoạt động thế nào về quyền riêng tư?", a: "Việc đo cao độ, nhịp, độ rung và âm sắc chạy ngay trên trình duyệt của bạn. File âm thanh chỉ được tải lên khi bạn bấm Lưu bản ghi, nộp bài cho lớp hoặc thu âm trong Hòa tấu từ xa, và bạn xóa được bản ghi đã lưu bất cứ lúc nào. Trong phòng Live, âm thanh được truyền trực tiếp tới người cùng phòng. Giáo viên AI (sắp ra mắt) chỉ nhận số liệu tóm tắt khi bạn đồng ý, không nhận file âm thanh, email hay tên của bạn." },
  { q: "Camera huấn luyện tư thế có tải video lên máy chủ không?", a: "Không. Hình ảnh camera được xử lý hoàn toàn trên trình duyệt của bạn. Video không bao giờ được ghi lại hay gửi đi đâu." },
  { q: "Làm sao lên dây violin chuẩn và luyện cao độ?", a: "Bốn dây violin là G3, D4, A4 (440 Hz) và E5. Mở công cụ lên dây của Violit, kéo từng dây và chỉnh tới khi kim nằm giữa. Sau đó luyện cao độ bằng cách kéo cùng một âm nền kéo dài." },
  { q: "Có ứng dụng Violit cho điện thoại không?", a: "Có. Android tải tệp APK ở trang Tải ứng dụng (/tai-app); iPhone và iPad thêm Violit vào màn hình chính từ Safari. Tuner, máy đếm nhịp và âm giai vẫn mở được khi mất mạng." },
  { q: "Chứng chỉ hoàn thành PDF có xác minh được không?", a: "Có. Khi vượt qua bài kiểm tra mỗi cấp, bạn tải được chứng chỉ PDF A4 tiếng Việt/Anh có đủ dấu và mã QR dẫn tới trang xác minh trực tuyến /verify/[mã]." },
  { q: "Ứng dụng hiện có tính phí không?", a: "Không. Toàn bộ tính năng dành cho người học hiện đang mở MIỄN PHÍ 100%. Riêng quyền Giáo viên cần gửi hồ sơ để quản trị viên xét duyệt trước khi mở lớp." },
];
const FAQ_EN = [
  { q: "Can complete beginners or adults start learning violin with Violit?", a: "Yes. Our 8-level curriculum starts from violin parts, posture, bow hold, and tuning with focused 8–20 minute lessons." },
  { q: "How does recording analysis and AI Teacher feedback protect privacy?", a: "Pitch, rhythm, vibrato, and tone are measured in your browser. Audio is uploaded only when you save a recording, submit it to a class, or record in Remote Ensemble, and you can delete saved recordings at any time. In Live rooms, audio is streamed to the other people in the room. AI Teacher (coming soon) receives only summary metrics, with your consent, and never your audio, email, or name." },
  { q: "Does the Posture Coach upload my camera video?", a: "No. Camera images are processed entirely in your browser. Video never leaves your device." },
  { q: "How do I tune accurately and train intonation?", a: "The four strings are G3, D4, A4 (440 Hz), and E5. Open the Violit tuner, play each string, and adjust until the needle is centred. Then practise your intonation over a sustained cello note." },
  { q: "Is there a Violit app for phones?", a: "Yes. On Android, download the APK from the Get the app page (/tai-app). On iPhone and iPad, add Violit to your home screen from Safari. The tuner, metronome and scales still open offline." },
  { q: "How do QR PDF certificates work?", a: "After passing any level exam, you can download a bilingual A4 PDF certificate with full Vietnamese diacritics and a QR code linking to /verify/[code]." },
  { q: "Is Violit free?", a: "Yes — every learner feature is completely free right now with no payment gating. Teacher access still goes through admin review before creating classes." },
];
export const FAQ = FAQ_VI;
export const faqFor = (lang: Lang) => (lang === "en" ? FAQ_EN : FAQ_VI);

/** Địa chỉ chính thức của một trang theo ngôn ngữ: tiếng Anh (mặc định) không có tham số, tiếng Việt là `?lang=vi`. */
export const langPath = (path: string, lang: Lang) => (lang === "vi" ? `${path}?lang=vi` : path);

/**
 * Canonical và hreflang. `lang` là ngôn ngữ ghi trên địa chỉ (`urlLang()`), không phải ngôn ngữ trong cookie.
 * Mỗi bản dịch phải tự nhận mình là canonical, nếu không Google bỏ qua hreflang và không lập chỉ mục bản tiếng Việt.
 */
export function alternates(path: string, lang: Lang) {
  return { canonical: langPath(path, lang), languages: { en: path, vi: langPath(path, "vi"), "x-default": path } };
}

export function orgJsonLd(lang: Lang = "vi") {
  return { "@context": "https://schema.org", "@type": "EducationalOrganization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icons/512`, description: DESC[lang], inLanguage: ["vi", "en"] };
}

export function websiteJsonLd(lang: Lang = "vi") {
  return { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: SITE_URL, inLanguage: ["vi", "en"], description: DESC[lang] };
}

export function softwareAppJsonLd(lang: Lang = "vi") {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: SITE_URL,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web, iOS, Android, Windows, macOS",
    inLanguage: ["vi", "en"],
    description: DESC[lang],
    offers: { "@type": "Offer", price: 0, priceCurrency: "VND" },
  };
}

export function courseJsonLd(lang: Lang = "vi") {
  const minutes = allLessonsFor(lang).reduce((s, l) => s + l.minutes, 0);
  const en = lang === "en";
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: en ? "Violin for complete beginners – 8-level bilingual course" : "Học Violin từ con số 0 – lộ trình 8 cấp độ song ngữ",
    description: DESC[lang],
    url: `${SITE_URL}/giao-trinh`,
    inLanguage: lang,
    availableLanguage: ["vi", "en"],
    educationalLevel: "Beginner to Advanced",
    isAccessibleForFree: true,
    provider: { "@type": "Organization", name: SITE_NAME, sameAs: SITE_URL },
    offers: { "@type": "Offer", price: 0, priceCurrency: "VND", category: "Free" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: `PT${minutes}M` },
    syllabusSections: levelsFor(lang).map((l) => ({ "@type": "Syllabus", name: `${en ? "Level" : "Cấp"} ${l.order}: ${l.title}`, description: l.description })),
  };
}

export function faqJsonLd(lang: Lang = "vi") {
  return { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang, mainEntity: faqFor(lang).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
