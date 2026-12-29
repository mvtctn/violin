import { ProfileForm } from "@/app/(app)/profile/form";
import { useT } from "@/lib/i18n-client";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Profile() {
  const t = useT();
  const { data, st, error, reload } = useApp();
  return (
    <Screen name="profile" keep>
      {data && st ? (
        <ProfileForm profile={data.profile} email={data.email} lessonsDone={st.completed.size} badgesCount={st.badges.size} certsCount={data.certsCount} history={data.hist} teacherProfile={null} studentClasses={[]} activeOwnedClasses={0} />
      ) : (
        <Waiting error={error} retry={reload} />
      )}
    </Screen>
  );
}
