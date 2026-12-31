import { useState } from "react";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedViolitLockup } from "@/components/art/ThemedLogo";
import { LangToggle, useLang, useT } from "@/lib/i18n-client";
import { ThemeToggle } from "@/lib/theme-client";
import { startLogin } from "~/lib/login";

export default function Login() {
  const lang = useLang();
  const t = useT();
  const en = lang === "en";
  const { top, bottom } = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const login = async () => {
    setBusy(true);
    setFailed(false);
    const r = await startLogin(lang).catch(() => "failed" as const);
    setBusy(false);
    setFailed(r === "failed");
  };
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, paddingTop: top + 16, paddingBottom: bottom + 24, maxWidth: 480, width: "100%", alignSelf: "center" }}>
      <div className="flex justify-between gap-2">
        <ThemeToggle />
        <LangToggle />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center py-8">
        <div className="flex justify-center">
          <ThemedViolitLockup variant="stacked" className="h-40 w-auto" />
        </div>
        <p className="mt-6 max-w-xs text-center text-sm text-muted">{en ? "Learn violin step by step and play along with an ensemble." : "Học violin từng bước và hòa tấu cùng dàn nhạc của riêng bạn."}</p>
        <button type="button" className="btn btn-gold mt-8 min-h-12 w-64" disabled={busy} onClick={() => void login()}>
          {busy ? t("c.loading") : en ? "Sign in" : "Đăng nhập"}
        </button>
        <p className="mt-3 max-w-xs text-center text-xs text-muted">{en ? "With Google, Apple or email. New here? The same button creates your account." : "Bằng Google, Apple hoặc email. Chưa có tài khoản cũng bấm nút này."}</p>
        <p className="mt-3 max-w-xs text-center text-xs text-muted">{en ? "By signing in you agree to our terms and privacy policy." : "Khi đăng nhập, bạn đồng ý với điều khoản và chính sách của Violit."}</p>
        <div className="flex justify-center gap-5 text-xs text-muted">
          <a href="/dieu-khoan" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline">{t("pf.terms")}</a>
          <a href="/quyen-rieng-tu" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline">{t("pf.policy")}</a>
        </div>
        {failed && (
          <p role="alert" className="mt-3 text-center text-sm text-rose">
            {en ? "Could not sign in. Please try again." : "Chưa đăng nhập được. Hãy thử lại."}
          </p>
        )}
      </div>
    </ScrollView>
  );
}
