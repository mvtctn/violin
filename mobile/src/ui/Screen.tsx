import { router, useIsFocused } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeaderTimerPill } from "@/components/practice/HeaderTimerPill";
import { usePracticeTimer } from "@/components/practice/PracticeTimerContext";
import { ThemedViolitMark } from "@/components/art/ThemedLogo";
import { Icon } from "@/components/art/Icons";
import { NoticeBar } from "@/components/NoticeBar";
import { vnToday } from "@/lib/unlock";
import { useLang } from "@/lib/i18n-client";
import { AvatarImage } from "../native/AvatarPicker";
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
  /** Màn hình ở thanh dưới: hiện logo và tài khoản thay cho nút quay lại. */
  tab?: boolean;
  /** Chừa chỗ cho thanh nổi ở đáy. */
  bottom?: number;
};

const TABS: ScreenName[] = ["dashboard", "learn", "practice", "ensemble", "more"];

export function Screen({ children, name, title: own, tab = TABS.includes(name), fill, keep, bottom = 32 }: Props) {
  const { height } = useWindowDimensions();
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
  const pad = { paddingLeft: 14 + left, paddingRight: 14 + right };
  const body = <TitleCtx.Provider value={title}>{alive ? children : null}</TitleCtx.Provider>;
  return (
    <Focused.Provider value={focused}>
      <View style={{ flex: 1, paddingTop: top }}>
        <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: tab ? 8 : 2, borderBottomWidth: 1, borderColor: light ? "#0000001a" : "#ffffff1a", ...pad, paddingLeft: (tab ? 14 : 4) + left }}>
          {!tab ? (
            <>
              <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/dashboard"))} accessibilityRole="button" accessibilityLabel="←" hitSlop={6} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                <Svg width={24} height={24} viewBox="0 0 24 24">
                  <Path d="M15 5l-7 7 7 7" stroke={c.cream} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </Pressable>
              <BarTitle>{title}</BarTitle>
              {focused && (
                <div className="flex items-center">
                  <HeaderTimerPill />
                </div>
              )}
            </>
          ) : (
            <Account title={title} />
          )}
        </View>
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
            contentContainerStyle={{ ...pad, paddingTop: 16, paddingBottom: bottom + (tab ? 0 : safe), maxWidth: 1100, width: "100%", alignSelf: "center" }}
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
              <View style={{ marginHorizontal: -14, marginBottom: 14 }}>
                <NoticeBar items={data.notices} />
              </View>
            )}
            {body}
          </ScrollView>
        )}
      </View>
    </Focused.Provider>
  );
}

function BarTitle({ children }: { children: string }) {
  const c = palette(useLight());
  return (
    <Text numberOfLines={1} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={{ flex: 1, color: c.cream, fontSize: 18, lineHeight: 24, fontFamily: "BeVietnamPro_600SemiBold" }}>
      {children}
    </Text>
  );
}

function Account({ title }: { title: string }) {
  const { data } = useApp();
  const en = useLang() === "en";
  const p = data?.profile;
  const last = p?.last_practice_date;
  const alive = last && (Date.parse(vnToday()) - Date.parse(last)) / 86400000 <= 1;
  const name = data?.name ?? "";
  // Đồng hồ tập đang chạy mà màn hình hẹp hay chữ to thì nhường chỗ cho tiêu đề
  const { width, fontScale } = useWindowDimensions();
  const { running, secs } = usePracticeTimer();
  const path = usePathname();
  const tight = width / fontScale < ((running || secs > 0) && path !== "/practice" ? 460 : 330);
  return (
    <div className="flex flex-1 items-center justify-between gap-2">
      <ThemedViolitMark className="-mr-1 h-7 w-7" />
      <BarTitle>{title}</BarTitle>
      <div className="flex min-w-0 items-center gap-1.5 text-xs">
        <HeaderTimerPill />
        {p && !tight && (
          <Link href="/awards" className="inline-flex min-h-9 items-center gap-2.5 rounded-full border border-white/10 bg-white/5 px-3 font-semibold">
            <span className="inline-flex items-center gap-1 text-gold">
              <Icon name="star" className="h-3.5 w-3.5" /> {p.xp}
            </span>
            <span className="inline-flex items-center gap-1 text-amber">
              <Icon name="flame" className="h-3.5 w-3.5" /> {alive ? p.streak : 0}
            </span>
          </Link>
        )}
        <Link href="/profile" aria-label={en ? "Profile" : "Hồ sơ"} className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-gold/35 bg-gold/10">
          {p?.avatar_data ? <AvatarImage value={p.avatar_data} /> : <span className="text-sm font-bold text-gold">{name.slice(0, 1).toUpperCase() || "♪"}</span>}
        </Link>
      </div>
    </div>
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
