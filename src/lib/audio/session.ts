"use client";
/** Micro và chế độ âm thanh của iPhone/iPad, dùng chung cho mọi màn hình có thu hoặc phát tiếng. */

type AudioSessionLike = { type: "auto" | "playback" | "play-and-record" };
const session = () => (typeof navigator === "undefined" ? undefined : (navigator as Navigator & { audioSession?: AudioSessionLike }).audioSession);

function setSession(type: AudioSessionLike["type"]) {
  const s = session();
  if (!s || s.type === type) return;
  try {
    s.type = type;
  } catch {
    /* Safari cũ: giữ mặc định */
  }
}

const open = new Set<MediaStream>();
const recording = () => {
  for (const s of open) if (!s.getAudioTracks().some((t) => t.readyState === "live")) open.delete(s);
  return open.size > 0;
};

/**
 * Gọi trước khi phát nhạc. Mặc định iOS coi Web Audio là tiếng phụ nên gạt nút im lặng là mất tiếng;
 * "playback" cho nhạc vẫn ra loa. Đang mở micro thì để iOS tự chọn, vì "playback" sẽ ngắt micro.
 */
export function playbackSession() {
  setSession(recording() ? "auto" : "playback");
}

/** Mở micro (và camera nếu cần). Mọi nơi thu tiếng phải đi qua đây để không bị chế độ phát nhạc chặn. */
export async function openMedia(constraints: MediaStreamConstraints): Promise<MediaStream> {
  if (constraints.audio) setSession("auto");
  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  if (stream.getAudioTracks().length) {
    open.add(stream);
    setSession("auto"); // trong lúc chờ cấp quyền có thể đã có nhạc chuyển sang chế độ phát
  }
  return stream;
}

/** Thu tiếng đàn: tắt hết bộ lọc giọng nói vì chúng bóp méo và làm đứt tiếng violin. */
export const openMic = () => openMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });

/** Giây từ lúc gọi `start()` tới mẫu đầu tiên trong tệp ghi. Trình duyệt ghi ngay nên bằng 0; ứng dụng điện thoại có bản riêng. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const recordLag = (_r: MediaRecorder): number => 0;

/** Safari thu MP4 trước: bản thu WebM của iPhone không mở được trên iPhone/iPad đời cũ hơn. */
export function pickRecordMime(ua = typeof navigator === "undefined" ? "" : navigator.userAgent): string {
  if (typeof MediaRecorder === "undefined") return "";
  const webm = ["audio/webm;codecs=opus", "audio/webm"];
  const safari = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua);
  const order = safari ? ["audio/mp4", ...webm] : [...webm, "audio/mp4"];
  return [...order, "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}
