import { useState } from "react";
import { Linking } from "react-native";
import { ThemedViolitMark } from "@/components/art/ThemedLogo";
import { useLang } from "@/lib/i18n-client";
import { appVersion, contentDate, updateNow, type UpdateResult } from "../lib/updates";

/** Điểm mới của bản đang chạy. Sửa cùng lúc với mỗi lần phát hành. */
const NEWS = [
  ["Giao diện gọn hơn, nút bấm và chữ cân đối trên mọi màn hình", "Cleaner screens with balanced buttons and text"],
  ["Bè đàn có rung ngón, luyến và các kỹ thuật vĩ", "Vibrato, slurs and bow techniques in the ensemble"],
  ["Ứng dụng tự tải nội dung mới, hoặc bấm nút bên dưới để cập nhật ngay", "New content arrives by itself, or update now with the button below"],
];

type State = "idle" | "checking" | "downloading" | "failed" | UpdateResult;

/** Giới thiệu phiên bản và nút cập nhật ở màn hình Thêm. */
export function AboutApp() {
  const en = useLang() === "en";
  const [st, setSt] = useState<State>("idle");
  const busy = st === "checking" || st === "downloading";
  const apk = typeof st === "object" && st.kind === "apk" ? st : null;
  const date = contentDate();
  const run = async () => {
    if (apk) return void Linking.openURL(apk.url).catch(() => setSt("failed"));
    setSt("checking");
    setSt(await updateNow(() => setSt("downloading")).catch(() => "failed" as const));
  };
  const note = apk
    ? en ? `Version ${apk.version} is ready. Download it, then open the file to install.` : `Đã có bản ${apk.version}. Tải về rồi mở tệp để cài đè lên bản cũ.`
    : st === "failed"
      ? en ? "Could not check for updates. Check your connection and try again." : "Chưa kiểm tra được. Hãy xem lại mạng rồi thử lại."
      : typeof st === "object"
        ? en ? "You have the latest version." : "Bạn đang dùng bản mới nhất."
        : null;
  return (
    <section className="card p-4">
      <div className="flex items-center gap-3">
        <ThemedViolitMark className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Violit {appVersion}</div>
          {date && (
            <div className="text-xs text-muted">
              {en ? "Updated" : "Cập nhật"} {date.toLocaleDateString(en ? "en-US" : "vi-VN")}
            </div>
          )}
        </div>
      </div>
      <h3 className="mt-4 text-sm font-semibold">{en ? "What's new" : "Có gì mới"}</h3>
      <ul className="mt-1.5 space-y-1 text-sm text-muted">
        {NEWS.map((n) => (
          <li key={n[1]} className="flex gap-2">
            <span>•</span>
            <span className="min-w-0 flex-1">{n[en ? 1 : 0]}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex">
        <button type="button" disabled={busy} className="btn btn-gold" onClick={() => void run()}>
          {st === "checking" ? (en ? "Checking…" : "Đang kiểm tra…") : st === "downloading" ? (en ? "Downloading…" : "Đang tải…") : apk ? (en ? `Download ${apk.version}` : `Tải bản ${apk.version}`) : en ? "Check for updates" : "Kiểm tra cập nhật"}
        </button>
      </div>
      {note && (
        <p role="alert" className={`mt-2.5 text-sm ${st === "failed" ? "text-rose" : "text-teal"}`}>
          {note}
        </p>
      )}
    </section>
  );
}
