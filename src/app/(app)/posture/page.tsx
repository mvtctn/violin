import { getT } from "@/i18n/server";
import { PostureCoach } from "@/components/PostureCoach";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.posture") };
}

export default async function PosturePage() {
  const { t } = await getT();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("po.page1")} <span className="text-gradient">{t("po.page2")}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("po.intro")}</p>
      </div>
      <PostureCoach />
    </div>
  );
}
