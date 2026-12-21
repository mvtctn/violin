import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { levelById } from "@/content/curriculum";
import { getT } from "@/i18n/server";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";
import { ShareCardButton } from "@/components/ShareCardButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  return {
    title: `Xác minh chứng chỉ ${code.toUpperCase()} · Violit`,
    openGraph: {
      title: `Chứng chỉ Violin Violit (${code.toUpperCase()})`,
      description: "Xác minh chứng chỉ hoàn thành cấp độ violin trực tuyến trên Violit.",
    },
  };
}

export default async function VerifyCertPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { t } = await getT();
  const [row] = await sql()<{ code: string; level_id: string; issued_at: string; holder: string }[]>`
    SELECT
      c.code,
      c.level_id,
      to_char(c.issued_at, 'YYYY-MM-DD') AS issued_at,
      CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
           ELSE 'Violinist #' || substr(p.user_id, 1, 4) END AS holder
    FROM certificates c
    JOIN profiles p ON p.user_id = c.user_id
    WHERE upper(c.code) = ${code.toUpperCase()}`;

  if (!row) notFound();
  const lvl = levelById(row.level_id);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto flex flex-1 max-w-xl items-center justify-center px-5 py-16">
        <div className="card w-full space-y-4 border-gold/40 p-8 text-center">
          <div className="text-xs font-semibold uppercase tracking-widest text-teal">{t("cert.verified")}</div>
          <h1 className="font-display text-3xl font-bold text-gold">{row.holder}</h1>
          <p className="text-cream/85">{lvl ? `${t("cert.level")} ${lvl.order}: ${lvl.title}` : row.level_id}</p>
          <p className="text-xs text-muted">{t("cert.issued")}: {row.issued_at} · {row.code}</p>
          <div className="pt-2">
            <ShareCardButton
              title={lvl ? `Chứng chỉ Violit Cấp ${lvl.order}: ${lvl.title}` : `Chứng chỉ Violit ${row.code}`}
              sharePath={`/verify/${row.code}`}
              imageUrl={`/api/og/share?type=cert&code=${encodeURIComponent(row.code)}`}
              downloadName={`violit-cert-${row.code}.png`}
              labelVi="Chia sẻ chứng chỉ"
              labelEn="Share certificate"
            />
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
