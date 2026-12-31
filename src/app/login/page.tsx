import Link from "next/link";
import { redirect } from "next/navigation";
import { getAppleConfig } from "@/lib/apple-auth";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { alternates } from "@/lib/seo";
import { getT, urlLang } from "@/i18n/server";
import { LangToggle } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { ViolinSvg } from "@/components/ViolinArt";
import { ThemedViolitLockup } from "@/components/art/ThemedLogo";
import { LoginForm } from "./login-form";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("lg.signIn"), alternates: alternates("/login", await urlLang()) };
}
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ logged_out?: string; next?: string | string[]; apple?: string | string[] }> }) {
  const [sp, { t, lang }] = await Promise.all([searchParams, getT()]);
  const next = safeNext(sp.next);
  if (!sp.logged_out && (await getCurrentUser().catch(() => null))) redirect(next ?? "/dashboard");
  const apple = !!(await getAppleConfig().catch(() => null));
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_40%,rgba(226,180,91,.25),transparent_60%)]" />
        <ViolinSvg className="animate-float absolute top-1/2 left-1/2 h-[80vh] -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-12 left-12 max-w-sm">
          <p className="font-display text-3xl italic text-cream/90">{t("lg.quote")}</p>
        </div>
      </section>
      <section className="flex flex-col items-center p-6">
          <div className="flex w-full max-w-sm items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-2 text-muted hover:text-cream">
              {t("lg.home")}
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggle compact />
              <LangToggle compact />
            </div>
          </div>
          <div className="flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          <div className="mb-5 flex justify-center">
            <ThemedViolitLockup variant="stacked" className="h-32 w-auto" />
          </div>
          <h1 className="sr-only">{t("lg.welcome")} Violit</h1>
          <p className="mx-auto mb-6 max-w-xs text-center text-sm text-balance text-muted">{t("lg.desc")}</p>
          <LoginForm next={next} apple={apple} problem={sp.apple === "failed" ? "lg.appleErr" : sp.apple === "closed" ? "lg.signupsClosed" : null} />
          <p className="mt-5 text-center text-xs text-balance text-muted">
            {lang === "en" ? "By signing in you agree to the " : "Khi đăng nhập, bạn đồng ý với "}
            <Link href="/dieu-khoan" className="underline underline-offset-4 hover:text-cream">{t("pf.terms")}</Link>
            {lang === "en" ? " and " : " và "}
            <Link href="/quyen-rieng-tu" className="underline underline-offset-4 hover:text-cream">{t("pf.policy")}</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
