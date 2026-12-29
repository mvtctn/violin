import * as SecureStore from "expo-secure-store";

/**
 * Kho khóa của hệ điều hành. iOS từ chối khi ứng dụng chưa ký hoặc máy chưa mở khóa lần nào sau khi khởi động;
 * lúc đó giữ tạm trong bộ nhớ, vì để lỗi thoát ra lúc nạp mã là ứng dụng đứng mãi ở màn hình chờ.
 */
const memory = new Map<string, string>();

export function readSecret(key: string): string | null {
  try {
    return SecureStore.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

export function writeSecret(key: string, value: string) {
  try {
    SecureStore.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

export async function dropSecret(key: string) {
  memory.delete(key);
  await SecureStore.deleteItemAsync(key).catch(() => undefined);
}
