"use client";
import { isIOS, isStandalone } from "@/lib/pwa";
import { saveFile } from "@/lib/save-file";

/** Liên kết tải tệp. Trong ứng dụng đã cài trên iPhone/iPad thì mở bảng Chia sẻ thay vì rời khỏi màn hình đang dùng. */
export function SaveLink({ href, name, onClick, children, ...rest }: Omit<React.ComponentProps<"a">, "download"> & { href: string; name: string }) {
  return (
    <a
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (!isIOS() || !isStandalone()) return;
        e.preventDefault();
        fetch(href)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("download_failed"))))
          .then((b) => saveFile(b, name))
          .catch(() => window.open(href, "_blank"));
      }}
    >
      {children}
    </a>
  );
}
