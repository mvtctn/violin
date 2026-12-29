import type { SongInfo } from "@/content/songs";
import { RemoteEnsembleView } from "@/components/pages/RemoteEnsembleView";
import { useLang, useT } from "@/lib/i18n-client";
import { useData } from "~/lib/data";
import { Screen, Waiting } from "~/ui/Screen";

export default function RemoteEnsemble() {
  const t = useT();
  const { data, error, reload } = useData<SongInfo[]>(`/api/app/songs?lang=${useLang()}`);
  return <Screen name="remote">{data ? <RemoteEnsembleView songs={data} t={t} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
