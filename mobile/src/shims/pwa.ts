import { Platform } from "react-native";
export type InstallWay = "prompt" | "ios" | "installed" | "none";
/** Mã web hỏi hai điều này để chọn cách lưu tệp bằng bảng Chia sẻ, đúng cách của ứng dụng native. */
export const isIOS = () => true;
export const isStandalone = () => true;
export const isApple = Platform.OS === "ios";
export const useInstallWay = (): InstallWay => "installed";
export const useInstallGuide = () => false;
export const closeInstallGuide = () => {};
export const install = async () => {};
export const inAppBrowser = () => false;
