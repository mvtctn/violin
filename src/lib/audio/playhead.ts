/**
 * Vị trí con trỏ, tính theo phách. Nó đổi ở mỗi khung hình nên không để trong state của React (vẽ lại cả
 * trình phát 60 lần/giây là điện thoại đơ): nơi nào vẽ con trỏ thì tự đăng ký và sửa thẳng phần tử của mình.
 */
export type Playhead = { get: () => number; set: (beat: number) => void; subscribe: (fn: () => void) => () => void };

export function createPlayhead(): Playhead {
  let beat = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => beat,
    set(next) {
      if (next === beat) return;
      beat = next;
      for (const f of listeners) f();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}
