import { PageTitle } from "@/components/PageTitle";
import type { SavedArrangement } from "@/lib/arrange/store";
import { ArrangeStudio } from "@/components/arrange/ArrangeStudio";

export function ArrangeView({ saved, en }: { saved: SavedArrangement[]; en: boolean }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle className="font-display text-3xl font-bold sm:text-4xl">{en ? "Record to arrangement" : "Ghi âm thành bản phối"}</PageTitle>
        <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">
          {en
            ? "Hum, sing or play a melody. The app writes it down and arranges it for violin, viola, piano and cello."
            : "Ngân nga, hát hoặc kéo một giai điệu. Ứng dụng chép lại thành nốt rồi phối cho violin, viola, piano và cello."}
        </p>
      </div>
      <ArrangeStudio initialSaved={saved} />
    </div>
  );
}
