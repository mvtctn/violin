"use client";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/art/Icons";
import { install, isIOS, useInstallWay } from "@/lib/pwa";

const noChange = () => () => {};

/** Hai nút rộng bằng nhau; nút của máy đang dùng đứng trước và nổi hơn. */
export function AppDownloadButtons({ apk, en }: { apk: string; en: boolean }) {
  const ios = useSyncExternalStore(noChange, () => isIOS(), () => false);
  const way = useInstallWay();
  const android = (
    <a key="android" href={apk} download className={`btn min-h-12 ${ios ? "btn-ghost" : "btn-gold"}`}>
      <Icon name="download" className="h-5 w-5 shrink-0" />
      {en ? "Download for Android" : "Tải cho Android"}
    </a>
  );
  const iphone = (
    <a
      key="iphone"
      href="#iphone"
      onClick={(e) => {
        if (way !== "ios") return;
        e.preventDefault();
        void install(); // mở bảng từng bước ngay trên thanh công cụ của Safari
      }}
      className={`btn min-h-12 ${ios ? "btn-gold" : "btn-ghost"}`}
    >
      {en ? "Install on iPhone, iPad" : "Cài trên iPhone, iPad"}
    </a>
  );
  return (
    <>
      <div className="btn-row flex flex-wrap gap-3">{ios ? [iphone, android] : [android, iphone]}</div>
      {way === "prompt" && (
        <button type="button" onClick={() => void install()} className="mt-2 min-h-11 text-left text-sm text-gold underline underline-offset-4">
          {en ? "Or install from this browser, no file needed" : "Hoặc cài thẳng từ trình duyệt này, không cần tải tệp"}
        </button>
      )}
    </>
  );
}
