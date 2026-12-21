import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { COLORS, TAGLINES } from "@/lib/brand";
import { ViolitLockup, ViolitMark, ViolitWordmark } from "@/components/art/ViolitLogo";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";

export const metadata = {
  title: "Brand Guidelines · Violit",
  robots: { index: false, follow: false },
};

const SVG_FILES = [
  "violit-app-icon.svg",
  "violit-app-icon-maskable.svg",
  "violit-favicon.svg",
  "violit-mark.svg",
  "violit-mark-onlight.svg",
  "violit-mark-mono-night.svg",
  "violit-mark-mono-cream.svg",
  "violit-wordmark-light.svg",
  "violit-wordmark-dark.svg",
  "violit-lockup-header.svg",
  "violit-lockup-horizontal.svg",
  "violit-lockup-horizontal-onlight.svg",
  "violit-lockup-stacked.svg",
  "violit-lockup-stacked-onlight.svg",
];

const SWATCHES = [
  { name: "Bronze Gold", vi: "Đồng vàng", hex: COLORS.gold, role: "Logo, primary buttons, accents" },
  { name: "Deep Bronze", vi: "Đồng đậm", hex: COLORS.goldDeep, role: "Gold on light backgrounds" },
  { name: "Pale Gold", vi: "Vàng sáng", hex: COLORS.goldLight, role: "Hover, dark-bg highlights" },
  { name: "Night", vi: "Tím đêm", hex: COLORS.night, role: "Primary surface" },
  { name: "Deep Night", vi: "Tím đêm sâu", hex: COLORS.nightDeep, role: "Outer canvas & footer" },
  { name: "Plum", vi: "Tím mận", hex: COLORS.plum, role: "Elevated cards" },
  { name: "Cream", vi: "Kem", hex: COLORS.cream, role: "Text on dark / light bg" },
  { name: "Velvet Rose", vi: "Hồng nhung", hex: COLORS.rose, role: "Badges & secondary accent" },
  { name: "Teal", vi: "Xanh ngọc", hex: COLORS.teal, role: "In-tune & success states" },
];

export default async function BrandPage() {
  const brandMd = await readFile(join(process.cwd(), "design/brand/BRAND.md"), "utf8").catch(() => "");

  return (
    <div className="flex min-h-screen flex-col bg-[#171020] text-[#F6EDDF]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-12 sm:px-8">
        <header className="space-y-3 border-b border-white/10 pb-8">
          <div className="text-xs font-semibold tracking-[0.2em] text-[#CFA55B] uppercase">VIOLIN ACADEMY · BRAND SYSTEM</div>
          <h1 className="font-display text-4xl font-bold sm:text-5xl">Violit Brand Guidelines</h1>
          <p className="max-w-2xl text-base text-[#F6EDDF]/80">
            {TAGLINES.vi} / {TAGLINES.en}
          </p>
        </header>

        {/* Logo showcase */}
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold">Logo & Lockups</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col items-center justify-center gap-6 rounded-3xl border border-white/10 bg-[#0D0912] p-10">
              <ViolitLockup variant="stacked" className="h-44 w-auto" />
              <ViolitLockup variant="horizontal" className="h-14 w-auto" />
              <div className="flex items-center gap-6">
                <ViolitMark tone="dark" className="h-14 w-14" />
                <ViolitMark tone="mono-cream" className="h-12 w-12" />
                <ViolitWordmark className="h-7 w-auto" />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-6 rounded-3xl border border-[#171020]/15 bg-[#F6EDDF] p-10 text-[#171020]">
              <ViolitLockup variant="stacked" onLight className="h-44 w-auto" />
              <ViolitLockup variant="horizontal" onLight className="h-14 w-auto" />
              <div className="flex items-center gap-6">
                <ViolitMark tone="light" className="h-14 w-14" />
                <ViolitMark tone="mono-night" className="h-12 w-12" />
                <ViolitWordmark onLight className="h-7 w-auto" />
              </div>
            </div>
          </div>
        </section>

        {/* Flat color palette */}
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold">Flat Color Palette</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {SWATCHES.map((sw) => (
              <div key={sw.hex} className="overflow-hidden rounded-2xl border border-white/10 bg-[#2A1B37]">
                <div className="h-20" style={{ backgroundColor: sw.hex }} />
                <div className="p-3 text-xs">
                  <div className="font-semibold text-[#F6EDDF]">{sw.name}</div>
                  <div className="text-[11px] text-muted">{sw.vi}</div>
                  <div className="mt-1 font-mono text-[11px] text-[#EED9A4]">{sw.hex}</div>
                  <div className="mt-1 text-[10px] text-muted">{sw.role}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Download all SVG assets */}
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold">Download SVG Assets</h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {SVG_FILES.map((file) => (
              <a
                key={file}
                href={`/brand/${file}`}
                download={file}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#2A1B37] px-4 py-3 text-xs transition hover:border-[#CFA55B]"
              >
                <span className="truncate font-mono text-[#F6EDDF]">{file}</span>
                <span className="shrink-0 font-semibold text-[#CFA55B]">↓ SVG</span>
              </a>
            ))}
          </div>
        </section>

        {/* Raw BRAND.md rules reference */}
        {brandMd && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold">BRAND.md</h2>
            <pre className="thin-scroll max-h-[520px] overflow-auto rounded-3xl border border-white/10 bg-[#0D0912] p-6 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#F6EDDF]/85">
              {brandMd}
            </pre>
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
