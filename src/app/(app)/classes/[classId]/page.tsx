import { ClassDetailClient } from "@/components/ClassDetailClient";

export default async function ClassDetailPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  return <ClassDetailClient classId={classId} />;
}
