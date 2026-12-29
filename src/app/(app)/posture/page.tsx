import { getT } from "@/i18n/server";
import { PostureView } from "@/components/pages/PostureView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.posture") };
}

export default async function PosturePage() {
  const { t } = await getT();
  return <PostureView t={t} />;
}
