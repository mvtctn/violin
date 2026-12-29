import { createContext, useContext, useSyncExternalStore } from "react";

/** Bên trong sân khấu luôn tối (`data-dark-stage`), dù người dùng chọn nền sáng. */
export const DarkStage = createContext(false);

/** Giao diện sáng/tối do người dùng chọn. */
let light = localStorage.getItem("violit_theme") === "light";
const subs = new Set<() => void>();
export const isLight = () => light;
export function setLight(v: boolean) {
  light = v;
  localStorage.setItem("violit_theme", v ? "light" : "dark");
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
export function useLight() {
  const stage = useContext(DarkStage);
  const on = useSyncExternalStore(subscribe, isLight, isLight);
  return on && !stage;
}
