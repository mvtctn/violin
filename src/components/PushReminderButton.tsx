"use client";
import { useEffect, useState } from "react";
import { useLang, useT } from "@/lib/i18n-client";
import { api } from "@/lib/client";
import { Icon } from "@/components/art/Icons";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(sub: PushSubscription, publicKey: string): boolean {
  const cur = sub.options.applicationServerKey;
  if (!cur) return true; // trình duyệt không cho biết thì coi như còn dùng được
  const a = new Uint8Array(cur);
  const b = urlBase64ToUint8Array(publicKey);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function PushReminderButton() {
  const t = useT();
  const lang = useLang();
  const [state, setState] = useState<"loading" | "disabled" | "off" | "on" | "unsupported">("loading");
  const [msg, setMsg] = useState<string | null>(null);
  const [pubKey, setPubKey] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      return;
    }
    fetch("/api/push/subscribe")
      .then((r) => r.json())
      .then(async (d: { enabled?: boolean; publicKey?: string | null; subscribed?: boolean }) => {
        if (!d.enabled || !d.publicKey) {
          setState("disabled");
          return;
        }
        setPubKey(d.publicKey);
        // Khóa máy chủ đã đổi thì đăng ký cũ không nhận được gì nữa: mời bật lại
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setState(d.subscribed && !(sub && !sameKey(sub, d.publicKey)) ? "on" : "off");
      })
      .catch(() => setState("disabled"));
  }, []);

  async function enable() {
    if (!pubKey) return;
    setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMsg(t("push.denied"));
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription();
      if (old && !sameKey(old, pubKey)) await old.unsubscribe();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(pubKey),
      });
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) throw new Error("bad sub");
      await api("/api/push/subscribe", "POST", {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        lang,
      });
      setState("on");
      setMsg(t("push.enabledMsg"));
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  async function disable() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();
      await api("/api/push/subscribe", "DELETE", { endpoint });
      setState("off");
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  return (
    <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="flex items-start gap-3">
        <Icon name="bell" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <div>
          <div className="font-medium">{t("push.title")}</div>
          <p className="text-xs text-muted">
            {state === "disabled"
              ? t("feature.disabled")
              : state === "unsupported"
                ? t("push.iosTip")
                : t("push.desc")}
          </p>
          {msg && <p className="mt-1 text-xs text-teal">{msg}</p>}
        </div>
      </div>
      {state === "on" ? (
        <button className="btn btn-ghost !py-2 text-sm" onClick={disable}>
          {t("push.disable")}
        </button>
      ) : state === "off" ? (
        <button className="btn btn-gold !py-2 text-sm" onClick={enable}>
          {t("push.enable")}
        </button>
      ) : null}
    </div>
  );
}
