import { useState } from "react";
import { Linking } from "react-native";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { useApp } from "../lib/app-state";
import { remindersOn, startReminders, stopReminders } from "../lib/reminders";

/** Lời nhắc do chính điện thoại báo theo lịch tập, nên không cần mạng. */
export function PushReminderButton() {
  const t = useT();
  const en = useLang() === "en";
  const { data } = useApp();
  const [on, setOn] = useState(remindersOn);
  const [denied, setDenied] = useState(false);
  return (
    <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="flex w-full items-start gap-3">
        <Icon name="bell" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{en ? "Practice schedule reminders" : "Nhắc lịch tập trên điện thoại"}</div>
          <p className="text-xs text-muted">{t("push.desc")}</p>
          {denied && <p className="mt-1 text-xs text-rose">{en ? "Notifications are blocked. Turn them on in your phone's settings." : "Điện thoại đang chặn thông báo. Hãy bật lại trong Cài đặt."}</p>}
        </div>
      </div>
      {on ? (
        <button type="button" className="btn btn-ghost w-full !py-2 text-sm" onClick={() => void stopReminders().then(() => setOn(false))}>
          {t("push.disable")}
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-gold w-full !py-2 text-sm"
          onClick={() => (denied ? void Linking.openSettings() : void startReminders(data?.schedule ?? [], en).then((ok) => (setOn(ok), setDenied(!ok))))}
        >
          {denied ? (en ? "Open settings" : "Mở Cài đặt") : t("push.enable")}
        </button>
      )}
    </div>
  );
}
