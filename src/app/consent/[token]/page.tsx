import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { ConsentClient } from "@/components/ConsentClient";

export const metadata = {
  title: "Parent Consent · Violit",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ConsentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="flex min-h-screen flex-col bg-[#171020]">
      <PublicHeader />
      <main className="mx-auto w-full flex-1 px-4 py-12">
        <ConsentClient token={token} />
      </main>
      <PublicFooter />
    </div>
  );
}
