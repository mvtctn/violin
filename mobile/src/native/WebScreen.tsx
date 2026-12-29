import { useContext, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { WebView } from "react-native-webview";
import { SITE } from "../config";
import { getToken } from "../lib/session-token";
import { TitleCtx } from "../ui/title-ctx";
import { getLang } from "../shims/i18n-client";
import { isLight } from "../dom/theme";
import { palette } from "../dom/tw";

/** Vài phần cần WebRTC hoặc bộ nhận dạng tư thế của trình duyệt: mở trang web ngay trong ứng dụng, đã đăng nhập sẵn. */
export function WebScreen({ path }: { path: string }) {
  const title = useContext(TitleCtx);
  const [busy, setBusy] = useState(true);
  // Giữ đúng nền sáng/tối đang chọn và ẩn thanh điều hướng của trang web, vì ứng dụng đã có thanh riêng
  const setup = `try{localStorage.setItem("violit_theme","${isLight() ? "light" : "dark"}")}catch(e){}
(function(){var s=document.createElement("style");s.textContent="body header.sticky,body nav.fixed,body aside.fixed{display:none!important}[data-app-hide]{display:none!important}main h1{font-size:24px!important;line-height:32px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";(document.head||document.documentElement).appendChild(s)})();true;`;
  // Tiêu đề trong trang khớp với tên trên thanh đầu trang của ứng dụng
  const rename = `${setup}setTimeout(function(){var h=document.querySelector("main h1");if(h)h.textContent=${JSON.stringify(title)}},300);true;`;
  const token = getToken();
  return (
    <View style={{ flex: 1, minHeight: 620, backgroundColor: isLight() ? "#FAF6EE" : "#171020" }}>
      <WebView
        source={{ uri: `${SITE}/api/auth/app-web?next=${encodeURIComponent(path)}&lang=${getLang()}`, headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
        injectedJavaScriptBeforeContentLoaded={setup}
        injectedJavaScript={title ? rename : setup}
        incognito
        style={{ flex: 1, backgroundColor: "transparent" }}
        originWhitelist={[SITE]}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        nestedScrollEnabled
        onLoadEnd={() => setBusy(false)}
      />
      {busy && <ActivityIndicator color={palette(isLight()).gold} style={{ position: "absolute", top: 80, alignSelf: "center" }} />}
    </View>
  );
}
