import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Alert, AppState, Linking, Platform } from "react-native";
import { newerApk } from "@/lib/app-version";

const EVERY = 6 * 3600_000;
const ASKED = "update-asked";
let last = 0;

/** Bản cài từ Google Play. Play cấm ứng dụng tự mời cài tệp ngoài cửa hàng, nên bản này không bao giờ nhắc tới APK. */
const FROM_STORE = Updates.channel === "store";

export const appVersion = Constants.expoConfig?.version ?? "";
/** Ngày phát hành của nội dung đang chạy; bản vừa cài chưa cập nhật lần nào cũng có ngày. */
export const contentDate = (): Date | null => Updates.createdAt;

/** Tải sẵn nội dung mới. Lần mở ứng dụng sau mới dùng, để không cắt ngang lúc người học đang chơi. */
async function fetchContent() {
  if (!Updates.isEnabled) return;
  const r = await Updates.checkForUpdateAsync();
  if (r.isAvailable) await Updates.fetchUpdateAsync();
}

/** Bản APK mới hơn bản đang cài, hoặc null. iPhone và bản từ Google Play luôn null. */
async function latestApk() {
  if (Platform.OS !== "android" || FROM_STORE) return null;
  const res = await fetch("/api/app/version");
  if (!res.ok) throw new Error(`version ${res.status}`);
  return newerApk(await res.json(), appVersion);
}

export type UpdateResult = { kind: "latest" } | { kind: "apk"; version: string; url: string };
/** Bấm nút cập nhật: có bản cài mới thì trả về link tải, có nội dung mới thì tải rồi mở lại ứng dụng ngay. */
export async function updateNow(onDownload: () => void): Promise<UpdateResult> {
  const [apk, content] = await Promise.all([latestApk(), Updates.isEnabled ? Updates.checkForUpdateAsync() : null]);
  if (apk) return { kind: "apk", ...apk };
  if (!content?.isAvailable) return { kind: "latest" };
  onDownload();
  await Updates.fetchUpdateAsync();
  await Updates.reloadAsync();
  return { kind: "latest" };
}

/** Android cài ngoài cửa hàng: phần lõi đổi thì phải cài APK mới, nên mời người dùng tải. Mỗi bản chỉ hỏi một lần một ngày. */
async function offerApk(en: boolean) {
  const apk = await latestApk();
  if (!apk) return;
  const key = `${apk.version} ${new Date().toDateString()}`;
  if (localStorage.getItem(ASKED) === key) return;
  localStorage.setItem(ASKED, key);
  Alert.alert(
    en ? "Update available" : "Có bản mới",
    en ? `Violit ${apk.version} is ready. Download it, then open the file to install.` : `Đã có Violit ${apk.version}. Tải về rồi mở tệp để cài đè lên bản cũ.`,
    [
      { text: en ? "Later" : "Để sau", style: "cancel" },
      { text: en ? "Download" : "Tải về", onPress: () => void Linking.openURL(apk.url).catch(() => undefined) },
    ],
  );
}

/** Tìm bản mới lúc mở và mỗi khi quay lại ứng dụng, cách nhau ít nhất 6 giờ. Hỏng cái nào thì thôi cái đó, lần sau tìm lại. */
export function watchUpdates(isEn: () => boolean): () => void {
  const run = () => {
    if (__DEV__ || Date.now() - last < EVERY) return;
    last = Date.now();
    void Promise.allSettled([fetchContent(), offerApk(isEn())]).then((r) => {
      if (r.some((x) => x.status === "rejected")) last = 0;
    });
  };
  run();
  const sub = AppState.addEventListener("change", (s) => {
    if (s === "active") run();
  });
  return () => sub.remove();
}
