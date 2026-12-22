import { getCurrentUser } from "@/lib/auth";
import { isApprovedTeacher } from "@/lib/class-auth";
import { getT } from "@/i18n/server";
import { ClassesClient } from "@/components/ClassesClient";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.classes") };
}

export default async function ClassesPage() {
  const [user, { t }] = await Promise.all([getCurrentUser().catch(() => null), getT()]);
  const canTeach = user ? await isApprovedTeacher(user.id).catch(() => false) : false;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("cl.page1")} <span className="text-gradient">{t("cl.page2")}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("cl.intro")}</p>
      </div>
      <ClassesClient canTeach={canTeach} />
    </div>
  );
}
