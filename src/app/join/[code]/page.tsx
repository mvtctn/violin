import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { JoinClassClient } from "@/components/JoinClassClient";

export const dynamic = "force-dynamic";

export default async function JoinCodePage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, user, { t }] = await Promise.all([params, getCurrentUser(), getT()]);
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
