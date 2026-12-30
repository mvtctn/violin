import { PageTitle } from "@/components/PageTitle";
import type { TFn } from "@/i18n/dict";
import { PostureCoach } from "@/components/PostureCoach";

export function PostureView({ t }: { t: TFn }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("po.page1")} <span className="text-gradient">{t("po.page2")}</span>
        </PageTitle>
        <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">{t("po.intro")}</p>
      </div>
      <PostureCoach />
    </div>
  );
}
