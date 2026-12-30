import { Redirect, router, Tabs } from "expo-router";
import { Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/art/Icons";
import { useLight } from "~/dom/theme";
import { palette, TAB_BAR } from "~/dom/tw";
import { useApp } from "~/lib/app-state";
import { getToken } from "~/lib/session-token";
import { useTitle } from "~/ui/titles";
import { welcomed } from "../welcome";

const TABS = [
  { name: "dashboard", icon: "home" },
  { name: "learn", icon: "map" },
  { name: "practice", icon: "mic" },
  { name: "ensemble", icon: "piano" },
  { name: "more", icon: "more" },
] as const;

export default function TabsLayout() {
  const light = useLight();
  const { data } = useApp();
  const bg = light ? "#FAF6EE" : "#171020";
  if (data && !data.profile.onboarded && welcomed.token !== getToken()) return <Redirect href="/welcome" />;
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: bg } }} tabBar={({ state }) => <Bar current={state.routes[state.index].name} go={(n) => router.navigate(`/${n}` as "/dashboard")} />}>
      {TABS.map((x) => (
        <Tabs.Screen key={x.name} name={x.name} />
      ))}
    </Tabs>
  );
}

function Bar({ current, go }: { current: string; go: (name: string) => void }) {
  const { bottom, left, right } = useSafeAreaInsets();
  const light = useLight();
  const c = palette(light);
  const title = useTitle();
  const ios = Platform.OS === "ios";
  return (
    <View style={{ flexDirection: "row", paddingBottom: bottom, paddingLeft: left, paddingRight: right, backgroundColor: light ? "#F1E9DC" : "#0D0912" }}>
      {TABS.map((x) => {
        const on = current === x.name;
        const label = title(x.name);
        return (
          <Pressable key={x.name} onPress={() => go(x.name)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} android_ripple={{ color: "#CFA55B22", borderless: true }} style={({ pressed }) => ({ flex: 1, height: TAB_BAR, alignItems: "center", justifyContent: "center", gap: ios ? 3 : 4, opacity: ios && pressed ? 0.7 : 1 })}>
            {ios && on && <View style={{ position: "absolute", top: 0, width: 32, height: 3, backgroundColor: c.gold }} />}
            <View key={on ? 1 : 0} style={{ width: 60, height: ios ? 26 : 32, borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: on && !ios ? (light ? "#FFFFFF" : "#2A1B37") : "transparent" }}>
              <div className={on ? "text-gold" : "text-muted"}>
                <Icon name={x.icon} className="h-6 w-6" strokeWidth={1.75} />
              </div>
            </View>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: 11, lineHeight: 14, color: on ? c.gold : c.muted, fontFamily: "BeVietnamPro_500Medium" }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
