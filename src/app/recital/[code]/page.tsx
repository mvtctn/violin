import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { BoundedTtlCache, cached } from "@/lib/cache";
import { getCurrentUser } from "@/lib/auth";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { RecitalPlayer } from "@/components/RecitalPlayer";
import { ShareCardButton } from "@/components/ShareCardButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  return {
    title: "Buổi biểu diễn ảo / Virtual Recital",
    robots: { index: false, follow: false },
    openGraph: {
      title: `Virtual Recital · Violit (${code.toUpperCase()})`,
      description: "Nghe bản thu biểu diễn violin trên Violit.",
    },
  };
}

type RecitalRow = { title: string; share_code: string; is_public: boolean; user_id: string; holder: string; created_at: string };
const gRec = globalThis as unknown as { __violinRecitalCache?: BoundedTtlCache<RecitalRow | null> };
function recitalCache() {
  if (!gRec.__violinRecitalCache) gRec.__violinRecitalCache = new BoundedTtlCache<RecitalRow | null>(2000, 30_000);
  return gRec.__violinRecitalCache;
}

export default async function RecitalPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const normCode = code.toUpperCase();
  const [user, row] = await Promise.all([
    getCurrentUser().catch(() => null),
    cached(recitalCache(), normCode, async () => {
      const [r] = await sql()<RecitalRow[]>`
        SELECT
          rc.title, rc.share_code, rc.is_public, rc.user_id,
          to_char(rc.created_at, 'YYYY-MM-DD') AS created_at,
          CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(rc.user_id, 1, 4))
               ELSE 'Violinist #' || substr(rc.user_id, 1, 4) END AS holder
        FROM recitals rc
        JOIN profiles p ON p.user_id = rc.user_id
        WHERE upper(rc.share_code) = ${normCode}`;
      return r ?? null;
    }),
  ]);

  if (!row || (!row.is_public && row.user_id !== user?.id)) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto flex flex-1 max-w-2xl items-center justify-center px-5 py-16">
        <div className="card w-full space-y-6 border-gold/40 bg-gradient-to-b from-gold/10 via-transparent to-transparent p-8 text-center">
          <div className="text-xs font-semibold uppercase tracking-widest text-gold">Virtual Recital · Buổi biểu diễn ảo</div>
          <h1 className="font-display text-4xl font-bold">{row.title}</h1>
          <p className="text-sm text-muted">
            {row.holder} · {row.created_at}
          </p>
          <RecitalPlayer audioUrl={`/api/recitals/${row.share_code}/audio`} />
          {row.is_public && (
            <div className="pt-2">
              <ShareCardButton
                title={row.title}
                sharePath={`/recital/${row.share_code}`}
                imageUrl={`/api/og/share?type=recital&code=${encodeURIComponent(row.share_code)}`}
                downloadName={`violit-recital-${row.share_code}.png`}
                labelVi="Chia sẻ buổi biểu diễn"
                labelEn="Share recital"
              />
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
