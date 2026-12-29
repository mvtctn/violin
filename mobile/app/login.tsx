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
      <div className="flex justify-end gap-2">
        <ThemeToggle />
        <LangToggle />
      </div>
      <div className="flex flex-1 flex-col justify-center py-10">
        <div className="flex justify-center">
          <ThemedViolitLockup variant="stacked" className="h-44 w-auto" />
        </div>
        <p className="mt-8 text-center text-cream/85">{en ? "Learn violin step by step, practise with a tuner and play along with an ensemble." : "Học violin từng bước, tập cùng máy lên dây và hòa tấu với cả nhóm nhạc."}</p>
        <button type="button" className="btn btn-gold mt-8 w-full" disabled={busy} onClick={() => void login()}>
          {busy ? t("c.loading") : en ? "Sign in or create an account" : "Đăng nhập hoặc tạo tài khoản"}
        </button>
        <p className="mt-3 text-center text-sm text-muted">{en ? "Your browser opens so you can use Google or your email." : "Trình duyệt sẽ mở ra để bạn dùng Google hoặc email."}</p>
        {failed && (
          <p role="alert" className="mt-3 text-center text-sm text-rose">
            {en ? "Could not sign in. Please try again." : "Chưa đăng nhập được. Hãy thử lại."}
          </p>
        )}
      </div>
    </ScrollView>
  );
}
