"use client";
import { useRouter } from "next/navigation";
import { signOutEverywhere } from "@/lib/vibeauth-client";
import { useT } from "@/lib/i18n-client";
import { ThemedViolitLockup } from "@/components/art/ThemedLogo";

export function StatusPage({ title, text, retry = false }: { title: string; text: string; retry?: boolean }) {
  const t = useT();
  const router = useRouter();
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div className="max-w-md">
        <ThemedViolitLockup variant="stacked" className="mx-auto h-28 w-auto" />
        <h1 className="mt-6 font-display text-3xl font-bold">{title}</h1>
        <p className="mt-3 text-muted">{text}</p>
        <div className="btn-row mt-6 flex flex-wrap justify-center gap-3">
          {retry && (
            <button type="button" className="btn btn-gold" onClick={() => window.location.assign("/dashboard")}>
              {t("c.retry")}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              await signOutEverywhere();
              router.replace("/login?logged_out=1");
            }}
          >
            {t("nav.logout")}
          </button>
        </div>
      </div>
    </main>
  );
}
