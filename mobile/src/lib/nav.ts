import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SITE } from "../config";

/** Đường dẫn có màn hình trong ứng dụng; còn lại (tài liệu, lớp học…) mở bằng trình duyệt. */
const HERE = /^\/(dashboard|learn|practice|ensemble|tuner|sheet|intonation|posture|hero|arrange|remote-ensemble|challenges|leaderboard|schedule|awards|profile|test|welcome|metronome|login|more)(?=[/?#]|$)/;
export const inApp = (href: string) => href === "/" || HERE.test(href) || href.startsWith("?") || href.startsWith("#");

export function go(href: string, how: "push" | "replace" = "push") {
  const url = href.startsWith(SITE) ? href.slice(SITE.length) || "/" : href;
  if (url.startsWith("#")) return;
  if (inApp(url)) router[how](url as Href);
  else void WebBrowser.openBrowserAsync(url[0] === "/" ? SITE + url : url).catch(() => undefined);
}
