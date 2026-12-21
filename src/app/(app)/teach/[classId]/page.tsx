import { requireUser } from "@/lib/auth";
import { TeachClassClient } from "@/components/teach/TeachClassClient";

export const dynamic = "force-dynamic";

export default async function TeachClassPage({ params }: { params: Promise<{ classId: string }> }) {
  await requireUser();
  const { classId } = await params;
  return <TeachClassClient classId={classId} />;
}
