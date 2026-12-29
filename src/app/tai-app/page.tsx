import Link from "next/link";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { getLang, urlLang } from "@/i18n/server";
import { AppDownloadButtons } from "@/components/AppDownloadButtons";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { ViolitMark } from "@/components/art/ViolitLogo";
import { ANDROID_APK, ANDROID_MIN, ANDROID_VERSION } from "@/lib/android-app";
import { SITE_URL, alternates, langPath } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Get the Violit App for Android and iPhone" : "Tải ứng dụng Violit cho Android và iPhone",
    description: en
      ? "Download the Violit violin app (APK) for Android, or add it to your iPhone or iPad home screen. Step-by-step install guide."
      : "Tải ứng dụng học violin Violit (APK) cho Android, hoặc thêm vào màn hình chính iPhone, iPad. Có hướng dẫn cài từng bước.",
    alternates: alternates("/tai-app", await urlLang()),
  };
}

type Step = [title: string, text: string];

const ANDROID_VI: Step[] = [
  ["Tải tệp APK", "Bấm “Tải cho Android”. Nếu Chrome hỏi về tệp có thể gây hại, chọn Vẫn tải xuống. Chrome hỏi vậy với mọi tệp APK."],
  ["Mở tệp vừa tải", "Bấm vào thông báo tải xong, hoặc mở ứng dụng Tệp → Tải xuống → violit."],
  ["Cho phép cài", "Lần đầu máy sẽ chặn. Bấm Cài đặt, bật “Cho phép từ nguồn này”, rồi quay lại."],
  ["Bấm Cài đặt", "Mở Violit và bấm đăng nhập: trình duyệt hiện ra, đăng nhập như trên web rồi bấm Tiếp tục. Sau đó bạn nên tắt lại quyền ở bước 3."],
];
const ANDROID_EN: Step[] = [
  ["Download the APK", "Tap “Download for Android”. If Chrome warns that the file might be harmful, choose Download anyway. Chrome shows this for every APK file."],
  ["Open the file", "Tap the download notification, or open Files → Downloads → violit."],
  ["Allow the install", "Your phone blocks it the first time. Tap Settings, turn on “Allow from this source”, then go back."],
  ["Tap Install", "Open Violit and tap Sign in: your browser opens, sign in as you do on the web, then tap Continue. Afterwards, it's best to turn off the permission from step 3."],
];
const IPHONE_VI: Step[] = [
  ["Mở trang này bằng Safari", "Trình duyệt bên trong Facebook, Zalo… không cài được."],
  ["Bấm nút Chia sẻ", "Đó là ô vuông có mũi tên hướng lên. Không thấy thì bấm nút ⋯ trước."],
  ["Chọn Thêm vào MH chính", "Kéo danh sách xuống nếu chưa thấy, rồi bấm Thêm."],
  ["Mở Violit từ biểu tượng mới", "Đăng nhập lại một lần là dùng được."],
];
const IPHONE_EN: Step[] = [
  ["Open this page in Safari", "The browsers inside Facebook, Zalo and similar apps can't install it."],
  ["Tap Share", "It's the square with an arrow pointing up. If you don't see it, tap ⋯ first."],
  ["Choose Add to Home Screen", "Scroll down the list if needed, then tap Add."],
  ["Open Violit from its new icon", "Sign in once more and you're ready."],
];
const HELP_VI: [string, string][] = [
  ["Bấm tải mà không có gì xảy ra", "Nếu bạn mở trang từ Zalo hoặc Facebook, hãy bấm nút ⋯ rồi chọn mở bằng Chrome, sau đó tải lại."],
  ["Máy Samsung báo bị Auto Blocker (Tự động chặn) chặn", "Bạn không cần tắt tính năng bảo vệ này. Mở trang bằng Chrome, bấm ⋮ → Thêm vào màn hình chính. Cách này dùng được như ứng dụng."],
  ["Ứng dụng không nghe được tiếng đàn", "Mở Cài đặt của máy → Ứng dụng → Violit → Quyền, rồi cho phép Micro."],
  ["Cập nhật thế nào?", "Khi số phiên bản trên trang này mới hơn bản đang cài, tải tệp APK mới và cài đè lên. Tài khoản và tiến độ vẫn giữ nguyên."],
];
const HELP_EN: [string, string][] = [
  ["Nothing happens when I tap Download", "If you opened this page inside Zalo or Facebook, tap ⋯, choose to open it in Chrome, and download again."],
  ["My Samsung says Auto Blocker stopped it", "You don't need to turn that protection off. Open this page in Chrome and tap ⋮ → Add to Home screen. It works like the app."],
  ["The app can't hear my violin", "Open your phone's Settings → Apps → Violit → Permissions and allow the microphone."],
  ["How do I update?", "When the version on this page is newer than the one you have, download the new APK and install it over the old one. Your account and progress are kept."],
];

function Steps({ items }: { items: Step[] }) {
  return (
    <ol className="mt-5 space-y-5">
      {items.map(([title, text], i) => (
        <li key={title} className="flex gap-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold text-sm font-bold text-ink">{i + 1}</span>
          <div className="min-w-0 pt-0.5">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-0.5 text-sm leading-relaxed text-cream/80">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default async function AppPage() {
  const lang = await getLang();
  const en = lang === "en";
  const qr = await QRCode.toString(`${SITE_URL}${langPath("/tai-app", lang)}`, { type: "svg", margin: 2 });

  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <section className="flex items-center justify-between gap-10">
          <div className="min-w-0 flex-1">
            <ViolitMark className="h-16 w-16" />
            <h1 className="mt-4 text-3xl sm:text-5xl">{en ? "Get the Violit app" : "Tải ứng dụng Violit"}</h1>
            <p className="mt-3 max-w-xl leading-relaxed text-cream/80 sm:text-lg">
              {en ? "Open it from your home screen, full screen, with the same account and progress as the web." : "Mở từ màn hình chính, chạy toàn màn hình, dùng chung tài khoản và tiến độ với bản web."}
            </p>
            <div className="mt-6 max-w-lg">
              <AppDownloadButtons apk={ANDROID_APK} en={en} />
            </div>
            <p className="mt-3 text-sm text-muted">
              {en ? `Android ${ANDROID_MIN} or later · version ${ANDROID_VERSION} · free` : `Android ${ANDROID_MIN} trở lên · phiên bản ${ANDROID_VERSION} · miễn phí`}
            </p>
          </div>
          <figure className="hidden shrink-0 text-center lg:block">
            <div className="h-44 w-44 overflow-hidden rounded-2xl bg-white [&>svg]:h-full [&>svg]:w-full" aria-hidden dangerouslySetInnerHTML={{ __html: qr }} />
            <figcaption className="mt-3 text-sm text-muted">{en ? "Scan with your phone" : "Quét bằng điện thoại"}</figcaption>
          </figure>
        </section>

        <div className="mt-10 grid gap-4 md:grid-cols-2 md:gap-6">
          <section id="android" className="card p-5 sm:p-7">
            <h2 className="text-xl">{en ? "Install on Android" : "Cài trên Android"}</h2>
            <Steps items={en ? ANDROID_EN : ANDROID_VI} />
          </section>
          <section id="iphone" className="card p-5 sm:p-7">
            <h2 className="text-xl">{en ? "Install on iPhone, iPad" : "Cài trên iPhone, iPad"}</h2>
            <Steps items={en ? IPHONE_EN : IPHONE_VI} />
          </section>
        </div>

        <section className="mt-10">
          <h2 className="text-xl">{en ? "If something goes wrong" : "Khi gặp trục trặc"}</h2>
          <div className="mt-4 space-y-3">
            {(en ? HELP_EN : HELP_VI).map(([q, a]) => (
              <details key={q} className="card group px-5 py-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold group-open:text-gold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden className="text-lg text-gold transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pb-3 text-sm leading-relaxed text-cream/80">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">
            {en ? "Don't want to install anything? " : "Không muốn cài? "}
            <Link href="/hoc-thu" className="inline-flex min-h-11 items-center text-gold underline underline-offset-4">
              {en ? "Try it in the browser" : "Học thử ngay trên trình duyệt"}
            </Link>
          </p>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
