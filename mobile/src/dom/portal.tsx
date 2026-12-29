import { createContext, Fragment, useContext, useEffect, useId, useSyncExternalStore, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from "react-native";

/** Màn hình đang được nhìn thấy hay không: thanh nổi và hộp thoại của màn hình bị che phải ẩn theo. */
export const Focused = createContext(true);

/** Đang ở trong hộp thoại: thanh cố định bên trong thì nằm luôn trong hộp thoại đó. */
const InDialog = createContext(false);

/** Lớp nổi trên cùng cho thanh cố định (`position: fixed`). */
let items: { id: string; node: ReactNode }[] = [];
const subs = new Set<() => void>();
function put(id: string, node: ReactNode | null) {
  const at = items.findIndex((x) => x.id === id);
  if (node === null) items = items.filter((x) => x.id !== id);
  else items = at < 0 ? [...items, { id, node }] : items.map((x) => (x.id === id ? { id, node } : x));
  subs.forEach((f) => f());
}
export function Portal({ children }: { children: ReactNode }) {
  const id = useId();
  const inside = useContext(InDialog);
  const on = useContext(Focused) && !inside;
  useEffect(() => put(id, on ? children : null), [id, children, on]);
  useEffect(() => () => put(id, null), [id]);
  return inside ? children : null;
}
export function PortalHost() {
  const list = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => items, () => items);
  if (!list.length) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {list.map((x) => (
        <Fragment key={x.id}>{x.node}</Fragment>
      ))}
    </View>
  );
}

/** Hộp thoại phủ kín màn hình; nút Quay lại của Android gọi `onBack`. */
export function Dialog({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  const on = useContext(Focused);
  return (
    <Modal visible={on} transparent statusBarTranslucent navigationBarTranslucent supportedOrientations={["portrait", "portrait-upside-down", "landscape"]} animationType="fade" onRequestClose={onBack}>
      <InDialog.Provider value={true}>
        {/* Android tự co cửa sổ khi bàn phím hiện, iOS thì không */}
        <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === "ios"} style={{ flex: 1 }}>
          {children}
        </KeyboardAvoidingView>
      </InDialog.Provider>
    </Modal>
  );
}
