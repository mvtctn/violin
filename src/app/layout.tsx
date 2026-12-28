import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import "./globals.css";
import { OG_TITLE, SITE_NAME, SITE_URL, TAGLINE, alternates, siteDesc } from "@/lib/seo";
import { googleVerificationFrom } from "@/lib/site-verification";
import { PwaRegister } from "@/components/PwaRegister";
import { AnalyticsGate } from "@/components/analytics/AnalyticsGate";
import { getLang, urlLang } from "@/i18n/server";
import { LangProvider } from "@/lib/i18n-client";
import { SPLASH } from "@/lib/splash";
import { ThemeProvider, type Theme } from "@/lib/theme-client";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const desc = siteDesc(lang);
  // iPad tự xưng là Macintosh. Máy khác không dùng tới gần 30 thẻ này thì đừng gửi
  const apple = /iPhone|iPad|Macintosh/.test((await headers()).get("user-agent") ?? "");
  const google = googleVerificationFrom(process.env.GOOGLE_SITE_VERIFICATION);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${SITE_NAME} – ${TAGLINE[lang]}`, template: `%s · ${SITE_NAME}` },
    description: desc,
    applicationName: SITE_NAME,
    keywords:
      lang === "en"
        ? ["learn violin", "learn violin online", "violin for beginners", "violin tuner", "how to tune a violin", "free violin lessons", "violin play along piano cello", "violin practice app"]
        : ["học violin", "học violin online", "violin cho người mới bắt đầu", "tuner violin", "lên dây violin", "học vĩ cầm", "violin miễn phí", "hòa tấu violin piano cello"],
    authors: [{ name: SITE_NAME }],
    alternates: alternates("/", await urlLang()),
    openGraph: { type: "website", locale: lang === "en" ? "en_US" : "vi_VN", alternateLocale: lang === "en" ? ["vi_VN"] : ["en_US"], siteName: SITE_NAME, url: SITE_URL, title: `${SITE_NAME} – ${OG_TITLE[lang]}`, description: desc },
    twitter: { card: "summary_large_image", title: `${SITE_NAME} – ${OG_TITLE[lang]}`, description: desc },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    verification: google.length ? { google } : undefined,
    appleWebApp: { capable: true, title: "Violit", statusBarStyle: "black-translucent", startupImage: apple ? SPLASH.map((s) => ({ url: `/splash/${s.size}`, media: s.media })) : undefined },
    // Next chỉ còn sinh thẻ mobile-web-app-capable; iOS cũ và ảnh màn hình chờ vẫn cần thẻ của Apple
    other: { "apple-mobile-web-app-capable": "yes" },
    formatDetection: { telephone: false },
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icons/32", sizes: "32x32", type: "image/png" },
        { url: "/icons/192", sizes: "192x192", type: "image/png" },
      ],
      apple: [{ url: "/icons/180", sizes: "180x180", type: "image/png" }],
    },
  };
}

const savedTheme = async (): Promise<Theme> => ((await cookies()).get("violit_theme")?.value === "light" ? "light" : "dark");

export async function generateViewport(): Promise<Viewport> {
  return {
    themeColor: (await savedTheme()) === "light" ? "#FAF6EE" : "#171020",
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, initialTheme] = await Promise.all([getLang(), savedTheme()]);
  return (
    <html lang={lang} data-scroll-behavior="smooth" data-theme={initialTheme} className={initialTheme} suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider initialTheme={initialTheme}>
          <LangProvider lang={lang}>
            {children}
            <PwaRegister />
            <AnalyticsGate />
          </LangProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
