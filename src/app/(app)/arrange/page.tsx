import { requireUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { listArrangements, type SavedArrangement } from "@/lib/arrange/store";
import { ArrangeView } from "@/components/pages/ArrangeView";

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
  return <ArrangeView saved={saved} en={lang === "en"} />;
}
