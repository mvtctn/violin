import { PublicFooter, PublicHeader } from "@/components/PublicShell";

/** Nơi nhận câu hỏi và yêu cầu về dữ liệu. App Store và Google Play đều đòi phải có. */
export const CONTACT_EMAIL = "info@vigebit.com";

export type LegalSection = [title: string, items: (string | [label: string, text: string])[]];

/** Khung chung của trang quyền riêng tư, điều khoản và xóa tài khoản. */
export async function LegalPage({ title, note, sections, contact }: { title: string; note: string; sections: LegalSection[]; contact: [title: string, text: string] }) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm text-muted">{note}</p>
        {sections.map(([heading, items]) => (
          <section key={heading} className="mt-9">
            <h2 className="text-xl">{heading}</h2>
            <ul className="mt-3 space-y-3 leading-relaxed text-cream/85">
              {items.map((it) =>
                typeof it === "string" ? (
                  <li key={it}>{it}</li>
                ) : (
                  <li key={it[0]}>
                    <strong className="text-cream">{it[0]}.</strong> {it[1]}
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
        <section className="mt-9">
          <h2 className="text-xl">{contact[0]}</h2>
          <p className="mt-3 leading-relaxed text-cream/85">
            {contact[1]}{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex min-h-11 items-center text-gold underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
