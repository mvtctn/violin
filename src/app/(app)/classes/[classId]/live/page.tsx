import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getClassAccess } from "@/lib/class-auth";
import { ClassLiveRoom } from "@/components/ClassLiveRoom";

export const dynamic = "force-dynamic";

export default async function ClassLivePage({ params }: { params: Promise<{ classId: string }> }) {
  const [{ classId }, user] = await Promise.all([params, requireUser()]);
  const access = await getClassAccess(classId, user.id);
  if (!access) notFound();

  return <ClassLiveRoom classId={classId} currentUserId={user.id} />;
}
