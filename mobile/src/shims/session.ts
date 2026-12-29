import { AudioManager } from "react-native-audio-api";

/** Chế độ âm thanh của máy và quyền micro. */
let recording = 0;

function apply() {
  AudioManager.setSystemOptions(
    recording
      ? { ios: { category: "playAndRecord", mode: "measurement", options: ["defaultToSpeaker", "allowBluetoothA2DP"] } }
      : { ios: { category: "playback", mode: "default" } },
  );
}
let ready = false;
export function playbackSession() {
  if (ready) return;
  ready = true;
  apply();
}
export function micOpened() {
  recording++;
  apply();
}
export function micClosed() {
  recording = Math.max(0, recording - 1);
  apply();
}

export async function askMic(): Promise<boolean> {
  return (await AudioManager.requestRecordingPermissions()) === "Granted";
}

/* ---------- Giao diện giống trình duyệt cho mã dùng chung ---------- */
export { openMedia, openMic, pickRecordMime, recordLag } from "./media";
