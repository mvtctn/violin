import { Redirect, router, Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/art/Icons";
import { useLight } from "~/dom/theme";
import { palette } from "~/dom/tw";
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
  return (
    <View style={{ flexDirection: "row", paddingBottom: bottom, paddingLeft: left, paddingRight: right, borderTopWidth: 1, borderColor: light ? "#0000001a" : "#ffffff1a", backgroundColor: light ? "#FFFDF8" : "#120C1A" }}>
      {TABS.map((x) => {
        const on = current === x.name;
        const label = title(x.name);
        return (
          <Pressable key={x.name} onPress={() => go(x.name)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} android_ripple={{ color: "#CFA55B22", borderless: true }} style={{ flex: 1, height: 56, alignItems: "center", justifyContent: "center", gap: 3 }}>
            <div className={on ? "text-gold" : "text-muted"}>
              <Icon name={x.icon} className="h-5 w-5" />
            </div>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: 11, color: on ? c.gold : c.muted, fontFamily: on ? "BeVietnamPro_600SemiBold" : "BeVietnamPro_400Regular" }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
