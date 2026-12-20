import { RemoteEnsembleDetail } from "@/components/RemoteEnsembleDetail";

export default async function RemoteProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <RemoteEnsembleDetail projectId={projectId} />;
}
