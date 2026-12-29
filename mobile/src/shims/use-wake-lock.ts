import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useId } from "react";
export function useWakeLock(on: boolean) {
  const tag = useId();
  useEffect(() => {
    if (!on) return;
    void activateKeepAwakeAsync(tag).catch(() => undefined);
    return () => void deactivateKeepAwake(tag).catch(() => undefined);
  }, [on, tag]);
}
