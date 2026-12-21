import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { GuardianClient } from "@/components/GuardianClient";

export const metadata = {
  title: "Parent Portal · Violit",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function GuardianPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="flex min-h-screen flex-col bg-[#171020]">
      <PublicHeader />
      <main className="mx-auto w-full flex-1 px-4 py-12">
        <GuardianClient token={token} />
      </main>
      <PublicFooter />
    </div>
  );
}
