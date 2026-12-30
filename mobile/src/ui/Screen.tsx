import { router, useIsFocused } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HeaderTimerPill } from "@/components/practice/HeaderTimerPill";
import { NoticeBar } from "@/components/NoticeBar";
import { useLang } from "@/lib/i18n-client";
import { Focused } from "../dom/portal";
import { useLight } from "../dom/theme";
import { palette } from "../dom/tw";
import { useApp } from "../lib/app-state";
import { refreshAll } from "../lib/data";
import { TitleCtx } from "./title-ctx";
import { useTitle, type ScreenName } from "./titles";

type Props = {
  children: ReactNode;
  /** Tên chuẩn của màn hình, xem titles.ts. */
  name: ScreenName;
  /** Tên riêng thay cho tên chuẩn (tên bài học). */
  title?: string;
  /** Nội dung tự lo phần cuộn và cao đúng bằng màn hình (Phòng hòa tấu). */
  fill?: boolean | "edge";
  /** Giữ nguyên khi sang màn hình khác. Trang phát nhạc hoặc nghe micro thì không giữ, để rời trang là dừng. */
  keep?: boolean;
  /** Màn hình ở thanh dưới: tên lớn nằm trong trang, không có thanh đầu trang. */
  tab?: boolean;
  /** Chừa chỗ cho thanh nổi ở đáy. */
  bottom?: number;
};

const TABS: ScreenName[] = ["dashboard", "learn", "practice", "ensemble", "more"];

export function Screen({ children, name, title: own, tab = TABS.includes(name), fill, keep, bottom = 32 }: Props) {
  const { height, width } = useWindowDimensions();
  const nameOf = useTitle();
  const title = own ?? nameOf(name);
  const focused = useIsFocused();
  const [alive, setAlive] = useState(true);
  useEffect(() => {
    if (keep || focused) return setAlive(true);
    const id = setTimeout(() => setAlive(false), 350); // chờ hiệu ứng chuyển trang xong
    return () => clearTimeout(id);
  }, [focused, keep]);
  const light = useLight();
  const c = palette(light);
  const { top, bottom: safe, left, right } = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pulling, setPulling] = useState(false);
  useEffect(() => {
    if (!focused) return;
    const up = () => scroll.current?.scrollTo({ y: 0, animated: true });
    window.addEventListener("violit:scrolltop", up);
    return () => window.removeEventListener("violit:scrolltop", up);
  }, [focused]);
  const { data } = useApp();
  const edge = width < 360 ? 16 : 24;
  const pad = { paddingLeft: edge + left, paddingRight: edge + right };
  const ios = Platform.OS === "ios";
  const timer = focused && (
    <div className="flex items-center">
      <HeaderTimerPill />
    </div>
  );
  const body = <TitleCtx.Provider value={title}>{alive ? children : null}</TitleCtx.Provider>;
  return (
    <Focused.Provider value={focused}>
      <View style={{ flex: 1, paddingTop: top }}>
        {!tab ? (
          <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 4, ...pad, paddingLeft: edge - 12 + left }}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/dashboard"))} accessibilityRole="button" accessibilityLabel="←" style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Path d={ios ? "M15 5l-7 7 7 7" : "M20 12H5M11 6l-6 6 6 6"} stroke={c.cream} strokeWidth={1.75} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
            <BarTitle center={ios}>{title}</BarTitle>
            {timer}
            {ios && <View style={{ width: 36 }} />}
          </View>
        ) : fill ? (
          <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", ...pad, paddingLeft: 16 + left, paddingRight: 16 + right }}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={{ flex: 1, color: c.cream, fontSize: 24, lineHeight: 32, fontFamily: "PlayfairDisplay_600SemiBold" }}>
              {title}
            </Text>
            {timer}
          </View>
        ) : null}
        {fill && fill !== "edge" && height < 560 ? (
          // Máy xoay ngang thì không đủ chỗ cho cả khuông nhạc lẫn nút phát: cho cuộn
          <ScrollView contentContainerStyle={{ height: 600, paddingTop: 8, paddingBottom: 4, paddingLeft: 10 + left, paddingRight: 10 + right }}>{body}</ScrollView>
        ) : fill ? (
          <View style={fill === "edge" ? { flex: 1, paddingLeft: left, paddingRight: right } : { flex: 1, paddingTop: 8, paddingBottom: 4, paddingLeft: 10 + left, paddingRight: 10 + right }}>{body}</View>
        ) : (
          <ScrollView
            ref={scroll}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ ...pad, paddingTop: tab ? 12 : 8, paddingBottom: bottom + (tab ? 0 : safe), maxWidth: 1100, width: "100%", alignSelf: "center" }}
            refreshControl={
              keep ? (
                <RefreshControl
                  refreshing={pulling}
                  tintColor={c.gold}
                  colors={[c.gold]}
                  onRefresh={() => {
                    setPulling(true);
                    refreshAll();
                    setTimeout(() => setPulling(false), 900);
                  }}
                />
              ) : undefined
            }
          >
            {tab && data && data.notices.length > 0 && (
              <View style={{ marginHorizontal: -edge, marginBottom: 16 }}>
                <NoticeBar items={data.notices} />
              </View>
            )}
            {tab && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 }}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={{ flex: 1, color: c.cream, fontSize: 34, lineHeight: 42, fontFamily: "PlayfairDisplay_700Bold" }}>
                  {title}
                </Text>
                {timer}
              </View>
            )}
            {body}
          </ScrollView>
        )}
      </View>
    </Focused.Provider>
  );
}

function BarTitle({ children, center }: { children: string; center: boolean }) {
  const c = palette(useLight());
  return (
    <Text numberOfLines={1} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={{ flex: 1, textAlign: center ? "center" : "left", color: c.cream, fontSize: 18, lineHeight: 26, fontFamily: "BeVietnamPro_600SemiBold" }}>
      {children}
    </Text>
  );
}

const WHY: Record<string, [string, string]> = {
  offline: ["Chưa có mạng. Hãy kiểm tra kết nối rồi thử lại.", "No connection. Check your network and try again."],
  suspended: ["Tài khoản đang bị khóa. Hãy liên hệ người quản lý Violit.", "This account is suspended. Please contact Violit."],
  maintenance: ["Violit đang bảo trì. Hãy quay lại sau ít phút.", "Violit is under maintenance. Please come back in a few minutes."],
  signups_closed: ["Violit đang tạm ngừng nhận tài khoản mới.", "Violit is not accepting new accounts right now."],
  feature_disabled: ["Tính năng này đang tạm tắt.", "This feature is currently turned off."],
};
/** Chỗ chờ dữ liệu: đang tải, hoặc lý do chưa tải được kèm nút thử lại. */
export function Waiting({ error, retry }: { error?: string | null; retry?: () => void }) {
  const en = useLang() === "en";
  const light = useLight();
  if (!error) return <ActivityIndicator size="large" color={palette(light).gold} style={{ marginTop: 80 }} />;
  return (
    <div className="card mt-6 p-6 text-center">
      <p className="text-muted">{(WHY[error] ?? ["Chưa tải được dữ liệu.", "Could not load the data."])[en ? 1 : 0]}</p>
      {retry && (
        <button type="button" className="btn btn-gold mt-4" onClick={retry}>
          {en ? "Try again" : "Thử lại"}
        </button>
      )}
    </div>
  );
}
