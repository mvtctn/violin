import { requireUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { listArrangements, type SavedArrangement } from "@/lib/arrange/store";
import { ArrangeStudio } from "@/components/arrange/ArrangeStudio";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.arrange") };
}

export default async function ArrangePage() {
  const user = await requireUser();
  const { lang } = await getT();
  let saved: SavedArrangement[] = [];
  try {
    saved = await listArrangements(user.id);
  } catch (e) {
    // Vẫn thu và phối được khi chưa đọc được danh sách đã lưu
    console.error("[arrange] đọc danh sách lỗi:", e instanceof Error ? e.message : e);
  }
  const en = lang === "en";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{en ? "Record to arrangement" : "Ghi âm thành bản phối"}</h1>
        <p className="mt-2 max-w-2xl text-muted">
          {en
            ? "Hum, sing or play a melody. The app writes it down and arranges it for violin, viola, piano and cello."
            : "Ngân nga, hát hoặc kéo một giai điệu. Ứng dụng chép lại thành nốt rồi phối cho violin, viola, piano và cello."}
        </p>
      </div>
      <ArrangeStudio initialSaved={saved} />
    </div>
  );
}
