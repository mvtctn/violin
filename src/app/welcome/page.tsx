import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { WelcomeWizard } from "@/components/WelcomeWizard";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  return (
    <main className="px-3.5 sm:px-6">
    <Suspense fallback={<div className="card mx-auto h-96 max-w-2xl animate-pulse" />}>
      <WelcomeWizard
        initialName={p.display_name || user.name || ""}
        initialRole={p.role}
        initialAvatar={p.avatar_data}
      />
    </Suspense>
    </main>
  );
}
