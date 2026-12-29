import { stopReminders } from "../lib/reminders";
import { setToken } from "../lib/session-token";

export async function signOutEverywhere() {
  await stopReminders().catch(() => undefined);
  setToken(null);
}
