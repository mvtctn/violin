import { notFound, redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { ensureProfile } from "@/lib/progress";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { JoinClassClient } from "@/components/JoinClassClient";

export const dynamic = "force-dynamic";

export default async function JoinCodePage({ params }: { params: Promise<{ code: string }> }) {
  if (!CLASSES_OPEN) notFound();
  const [{ code }, user, { t }] = await Promise.all([params, getCurrentUser(), getT()]);
  // Người mới khai hồ sơ trước (có bước đồng ý của phụ huynh), xong thì quay lại đúng lời mời này
  if (user) {
    const profile = await ensureProfile(user.id, user.email, user.name).catch(() => null);
    if (profile && !profile.onboarded) redirect(`/welcome?next=${encodeURIComponent(`/join/${encodeURIComponent(code)}`)}`);
  }
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
        <JoinClassClient code={code.toUpperCase()} signedIn={!!user} title={t("jn.title")} />
      </main>
      <PublicFooter />
    </div>
  );
}
