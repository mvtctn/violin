import type { Lang } from "@/i18n/dict";
import { allLessonsFor, levelsFor } from "@/content/localize";

export const SITE_NAME = "Violit";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_ORIGIN || "https://violin.vigebit.app").replace(/\/$/, "");

const DESC = {
  vi: "Học violin online miễn phí song ngữ Việt – Anh: giáo trình 8 cấp độ, hòa tấu mẫu thật, tuner AudioWorklet YIN, drone cao độ, bản nhạc tương tác, lớp học, chứng chỉ QR và phân tích bản ghi cục bộ.",
  en: "Free bilingual online violin learning: 8-level curriculum, real-sample ensemble play-along, AudioWorklet YIN tuner, intonation drone, interactive sheet music, classes, QR certificates, and local recording analysis.",
};
export const SITE_DESC = DESC.vi;
export const siteDesc = (lang: Lang) => DESC[lang];

export const TAGLINE = { vi: "Học Violin từ con số 0", en: "Learn Violin from Scratch" };
export const OG_TITLE = { vi: "Học Violin online miễn phí · Song ngữ Việt – Anh", en: "Learn Violin Online Free · Bilingual" };

const FAQ_VI = [
  { q: "Người mới bắt đầu hoặc người lớn tuổi học violin trên Violit được không?", a: "Hoàn toàn được. Lộ trình 8 cấp độ bắt đầu từ cấu tạo đàn, tư thế, cầm vĩ và lên dây; mỗi bài ngắn 8–20 phút giúp bạn tiến bộ vững chắc." },
  { q: "Phân tích bản ghi âm và Giáo viên AI hoạt động thế nào về quyền riêng tư?", a: "Toàn bộ việc tách nốt, đo cao độ YIN, vibrato và âm sắc chạy trực tiếp trên trình duyệt của bạn. File âm thanh chỉ được tải lên khi bạn bấm Lưu bản ghi, nộp bài cho lớp hoặc thu âm trong Hòa tấu từ xa, và bạn xóa được bản ghi đã lưu bất cứ lúc nào. Trong phòng Live, âm thanh được truyền trực tiếp tới người cùng phòng. Giáo viên AI (sắp ra mắt) chỉ nhận số liệu tóm tắt khi bạn đồng ý, không nhận file âm thanh, email hay tên của bạn." },
  { q: "Camera huấn luyện tư thế có tải video lên máy chủ không?", a: "Không. Hình ảnh camera và mô hình MediaPipe Pose/Hand chạy 100% cục bộ trên trình duyệt của bạn. Video không bao giờ được ghi lại hay gửi đi đâu." },
  { q: "Làm sao lên dây violin chuẩn và luyện cao độ?", a: "Bốn dây violin là G3, D4, A4 (440 Hz) và E5. Violit tích hợp Tuner dùng thuật toán YIN (AudioWorklet) và phòng Drone luyện quãng thuần (Just Intonation) kèm đo phách." },
  { q: "Có dùng được ngoại tuyến (PWA) trên điện thoại không?", a: "Có. Violit là PWA: cài đặt lên màn hình chính từ Chrome/Safari để mở nhanh và dùng ngoại tuyến các trang, mẫu âm thanh đã được lưu cache." },
  { q: "Chứng chỉ hoàn thành PDF có xác minh được không?", a: "Có. Khi vượt qua bài kiểm tra mỗi cấp, bạn tải được chứng chỉ PDF A4 tiếng Việt/Anh có đủ dấu và mã QR dẫn tới trang xác minh trực tuyến /verify/[mã]." },
  { q: "Ứng dụng hiện có tính phí không?", a: "Không. Toàn bộ tính năng dành cho người học hiện đang mở MIỄN PHÍ 100%. Riêng quyền Giáo viên cần gửi hồ sơ để quản trị viên xét duyệt trước khi mở lớp." },
];
const FAQ_EN = [
  { q: "Can complete beginners or adults start learning violin with Violit?", a: "Yes. Our 8-level curriculum starts from violin parts, posture, bow hold, and tuning with focused 8–20 minute lessons." },
  { q: "How does recording analysis and AI Teacher feedback protect privacy?", a: "Note segmentation, YIN pitch tracking, vibrato, and tone metrics run locally in your browser. Audio is uploaded only when you save a recording, submit it to a class, or record in Remote Ensemble, and you can delete saved recordings at any time. In Live rooms, audio is streamed to the other people in the room. AI Teacher (coming soon) receives only summary metrics, with your consent, and never your audio, email, or name." },
  { q: "Does the Posture Coach upload my camera video?", a: "No. Front camera frames and self-hosted MediaPipe Pose/Hand models run 100% locally in your browser. Video never leaves your device." },
  { q: "How do I tune accurately and train intonation?", a: "Tune A4 (440 Hz), D4, G3, and E5 with the built-in AudioWorklet YIN tuner, then practice scales over our continuous cello drone in Just or Equal temperament." },
  { q: "Can I install Violit and use it offline (PWA)?", a: "Yes. Add Violit to your home screen in Chrome or Safari. Cached pages, audio samples, and MediaPipe assets stay available offline." },
  { q: "How do QR PDF certificates work?", a: "After passing any level exam, you can download a bilingual A4 PDF certificate with full Vietnamese diacritics and a QR code linking to /verify/[code]." },
  { q: "Is Violit free?", a: "Yes — every learner feature is completely free right now with no payment gating. Teacher access still goes through admin review before creating classes." },
];
export const FAQ = FAQ_VI;
export const faqFor = (lang: Lang) => (lang === "en" ? FAQ_EN : FAQ_VI);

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
