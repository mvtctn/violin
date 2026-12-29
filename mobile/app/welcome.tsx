import { useEffect } from "react";
import { WelcomeWizard } from "@/components/WelcomeWizard";
import { useApp } from "~/lib/app-state";
import { getToken } from "~/lib/session-token";
import { Screen, Waiting } from "~/ui/Screen";

/** Tài khoản vừa qua phần làm quen, để không bị đưa lại đây trong lúc hồ sơ mới chưa kịp tải về. */
export const welcomed = { token: null as string | null };

export default function Welcome() {
  const { data, error, reload } = useApp();
  useEffect(() => {
    const done = () => void (welcomed.token = getToken());
    window.addEventListener("violit:saved", done);
    return () => window.removeEventListener("violit:saved", done);
  }, []);
  return <Screen name="welcome">{data ? <WelcomeWizard initialName={data.profile.display_name || data.accountName || ""} initialRole="student" initialAvatar={data.profile.avatar_data} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
