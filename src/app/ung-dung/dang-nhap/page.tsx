import Link from "next/link";
import { redirect } from "next/navigation";
import { ThemedViolitLockup } from "@/components/art/ThemedLogo";
import { getT } from "@/i18n/server";
import { isChallenge, isState } from "@/lib/app-code";
import { displayName, getCurrentUser } from "@/lib/auth";
import { ConfirmApp } from "./confirm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Violit", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ challenge?: string | string[]; state?: string | string[] }> };

/** Trang mà ứng dụng điện thoại mở trong trình duyệt để đăng nhập. */
export default async function AppLoginPage({ searchParams }: Props) {
  const [{ challenge, state }, { lang }] = await Promise.all([searchParams, getT()]);
  const en = lang === "en";
  const valid = isChallenge(challenge) && isState(state);
  const user = valid ? await getCurrentUser() : null;
  const back = valid ? encodeURIComponent(`/ung-dung/dang-nhap?challenge=${challenge}&state=${state}`) : "";
  if (valid && !user) redirect(`/login?next=${back}`);
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="card w-full max-w-sm p-6 text-center">
        <ThemedViolitLockup variant="stacked" className="mx-auto h-28 w-auto" />
        {valid && user ? (
          <>
            <h1 className="mt-4 font-display text-xl font-bold text-balance">{en ? "Sign in to the Violit app" : "Đăng nhập vào ứng dụng Violit"}</h1>
            <p className="mt-2 text-sm text-muted">{en ? "The app on this phone will use this account:" : "Ứng dụng trên điện thoại này sẽ dùng tài khoản:"}</p>
            <p className="mt-3 rounded-xl bg-white/5 px-4 py-3">
              <span className="block font-semibold break-words">{displayName(user)}</span>
              {user.email && <span className="block text-sm break-words text-muted">{user.email}</span>}
            </p>
            <ConfirmApp challenge={challenge} state={state} en={en} />
            <Link href={`/login?logged_out=1&next=${back}`} className="btn btn-ghost mt-2.5 min-h-12 w-full">
              {en ? "Use another account" : "Dùng tài khoản khác"}
            </Link>
          </>
        ) : (
          <p className="mt-4 text-muted">{en ? "This link is not valid. Go back to the app and sign in again." : "Liên kết không hợp lệ. Hãy quay lại ứng dụng và bấm đăng nhập lần nữa."}</p>
        )}
      </div>
    </main>
  );
}
