import { useLocalSearchParams } from "expo-router";
import { RemoteEnsembleDetail } from "@/components/RemoteEnsembleDetail";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";

export default function RemoteProject() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return (
    <Screen name="remote">
      <RemoteEnsembleDetail projectId={projectId} />
    </Screen>
  );
}
