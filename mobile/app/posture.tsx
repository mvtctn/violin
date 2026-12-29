import { useT } from "@/lib/i18n-client";
import { PostureCoach } from "@/components/PostureCoach";
import { Screen } from "~/ui/Screen";

export default function Posture() {
  return (
    <Screen name="posture" fill="edge">
      <PostureCoach />
    </Screen>
  );
}
