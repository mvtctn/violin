/** Màn hình chờ khi mở ứng dụng trên iPhone/iPad: iOS chỉ nhận ảnh đúng khít từng cỡ máy, thiếu thì chớp màn hình trắng. */
type Screen = [width: number, height: number, dpr: number];

const IPHONES: Screen[] = [
  [375, 667, 2], // SE
  [414, 896, 2], // XR, 11
  [375, 812, 3], // X, XS, 11 Pro, 12–13 mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [390, 844, 3], // 12, 13, 14
  [393, 852, 3], // 15, 16
  [402, 874, 3], // 16 Pro, 17
  [420, 912, 3], // Air
  [428, 926, 3], // 12–13 Pro Max, 14 Plus
  [430, 932, 3], // 15 Plus, 15 Pro Max
  [440, 956, 3], // 16–17 Pro Max
];
const IPADS: Screen[] = [
  [744, 1133, 2],
  [768, 1024, 2],
  [810, 1080, 2],
  [820, 1180, 2],
  [834, 1112, 2],
  [834, 1194, 2],
  [834, 1210, 2],
  [1024, 1366, 2],
  [1032, 1376, 2],
];

const image = ([w, h, dpr]: Screen, landscape: boolean) => ({
  size: landscape ? `${h * dpr}x${w * dpr}` : `${w * dpr}x${h * dpr}`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: ${landscape ? "landscape" : "portrait"})`,
});

export const SPLASH = [...IPHONES.map((s) => image(s, false)), ...IPADS.flatMap((s) => [image(s, false), image(s, true)])];
