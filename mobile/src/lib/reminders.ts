import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export type Slot = { weekday: number; time: string; minutes: number; focus: string };
const KEY = "violit_reminders";
export const remindersOn = () => localStorage.getItem(KEY) === "1";

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

/** Đặt lại toàn bộ lời nhắc theo lịch tập, mỗi buổi báo trước 10 phút. Máy tự báo, không cần mạng. */
export async function syncReminders(slots: Slot[], en: boolean) {
  if (!remindersOn()) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const s of slots) {
    const [h, m] = s.time.split(":").map(Number);
    const at = (((s.weekday * 1440 + h * 60 + m - 10) % 10080) + 10080) % 10080;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: en ? "Practice in 10 minutes" : "10 phút nữa tới giờ tập",
        body: [`${s.time} · ${s.minutes} ${en ? "minutes" : "phút"}`, s.focus].filter(Boolean).join(" · "),
        data: { href: "/practice" },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: Math.floor(at / 1440) + 1, hour: Math.floor((at % 1440) / 60), minute: at % 60, channelId: "practice" },
    });
  }
}

export async function startReminders(slots: Slot[], en: boolean): Promise<boolean> {
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("practice", { name: en ? "Practice reminders" : "Nhắc lịch tập", importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  localStorage.setItem(KEY, "1");
  await syncReminders(slots, en);
  return true;
}
export async function stopReminders() {
  localStorage.removeItem(KEY);
  await Notifications.cancelAllScheduledNotificationsAsync();
}
