import { BeVietnamPro_400Regular, BeVietnamPro_500Medium, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { NotoMusic_400Regular } from "@expo-google-fonts/noto-music";
import { PlayfairDisplay_600SemiBold } from "@expo-google-fonts/playfair-display/600SemiBold";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { BadgeToast } from "@/components/BadgeToast";
import { PracticeTimerProvider } from "@/components/practice/PracticeTimerContext";
import { useLang } from "@/lib/i18n-client";
import { PortalHost } from "~/dom/portal";
import { useLight } from "~/dom/theme";
import { setInsets } from "~/dom/tw";
import { useApp } from "~/lib/app-state";
import { refreshAll } from "~/lib/data";
import { go } from "~/lib/nav";
import { syncReminders } from "~/lib/reminders";
import { watchUpdates } from "~/lib/updates";

void SplashScreen.preventAutoHideAsync();

function Shell() {
  const { top, bottom } = useSafeAreaInsets();
  setInsets(top, bottom);
  const light = useLight();
  const lang = useLang();
  const { data, signedIn } = useApp();
  const bg = light ? "#FAF6EE" : "#171020";
  useEffect(refreshAll, [lang]);
  // Đăng nhập hay đăng xuất xong thì màn hình đang mở bị gỡ. Phải tự chuyển trang, vì trên iOS trình duyệt không mở violit://auth nên không ai chuyển giúp.
  const was = useRef(signedIn);
  useEffect(() => {
    if (was.current === signedIn) return;
    was.current = signedIn;
    router.replace(signedIn ? "/dashboard" : "/login");
  }, [signedIn]);
  const en = useRef(lang === "en");
  useEffect(() => {
    en.current = lang === "en";
  }, [lang]);
  useEffect(() => watchUpdates(() => en.current), []);
  // Lịch tập đổi ở máy nào thì lời nhắc trên điện thoại này cũng đổi theo
  const schedule = JSON.stringify(data?.schedule ?? null);
  useEffect(() => {
    if (schedule !== "null") void syncReminders(JSON.parse(schedule), lang === "en").catch(() => undefined);
  }, [schedule, lang]);
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const href = r.notification.request.content.data?.href;
      if (typeof href === "string") go(href);
    });
    return () => sub.remove();
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style={light ? "dark" : "light"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: bg }, animation: "slide_from_right" }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome" />
          <Stack.Screen name="learn/[lessonId]" />
          <Stack.Screen name="test/[levelId]" />
          <Stack.Screen name="ensemble/[song]" />
          <Stack.Screen name="practice/techniques" />
          <Stack.Screen name="remote-ensemble/index" />
          <Stack.Screen name="remote-ensemble/[projectId]" />
          {["tuner", "sheet", "intonation", "posture", "hero", "arrange", "challenges", "leaderboard", "schedule", "awards", "profile", "metronome"].map((n) => (
            <Stack.Screen key={n} name={n} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ animation: "fade" }} />
        </Stack.Protected>
        <Stack.Screen name="auth" options={{ animation: "none" }} />
      </Stack>
      <BadgeToast />
      <PortalHost />
    </View>
  );
}

export default function Root() {
  const [ready, failed] = useFonts({ BeVietnamPro_400Regular, BeVietnamPro_500Medium, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold, PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold, NotoMusic_400Regular });
  useEffect(() => {
    if (ready || failed) void SplashScreen.hideAsync();
  }, [ready, failed]);
  if (!ready && !failed) return null;
  return (
    <SafeAreaProvider>
      <PracticeTimerProvider>
        <Shell />
      </PracticeTimerProvider>
    </SafeAreaProvider>
  );
}
