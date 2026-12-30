import { LearnScreen } from "~/native/Learn";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Learn() {
  const { st, error, reload } = useApp();
  return <Screen name="learn" keep>{st ? <LearnScreen st={st} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
