"use client";
import { isIOS, isStandalone } from "./pwa";

/**
 * Lưu tệp về máy. Ứng dụng đã cài trên iPhone/iPad không có trình tải xuống: bấm liên kết tải là màn hình
 * chuyển sang tệp và không còn nút quay lại, nên ở đó dùng bảng Chia sẻ (có mục "Lưu vào Tệp").
 */
export async function saveFile(blob: Blob, name: string): Promise<void> {
  if (isIOS() && isStandalone()) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // người dùng đóng bảng Chia sẻ
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
