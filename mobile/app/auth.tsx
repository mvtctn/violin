import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { finishLogin } from "~/lib/login";
import { Waiting } from "~/ui/Screen";

/** Trình duyệt đăng nhập xong trả về đây qua liên kết violit://auth. */
export default function Auth() {
  const { code, state } = useLocalSearchParams<{ code?: string; state?: string }>();
  useEffect(() => {
    void finishLogin(code ?? null, state ?? null).finally(() => router.replace("/"));
  }, [code, state]);
  return <Waiting />;
}
