const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const root = path.resolve(__dirname, "..");
const web = path.join(root, "src");
const shim = (f) => path.join(__dirname, "src/shims", f);

/** Mã dùng chung với web nằm ở ../src. Các tệp dưới đây đụng tới trình duyệt nên có bản riêng cho ứng dụng. */
const REPLACED = {
  "lib/audio/session.ts": shim("session.ts"),
  "lib/audio/pitch.ts": shim("pitch.ts"),
  "lib/i18n-client.tsx": shim("i18n-client.tsx"),
  "lib/theme-client.tsx": shim("theme-client.tsx"),
  "lib/use-wake-lock.ts": shim("use-wake-lock.ts"),
  "lib/save-file.ts": shim("save-file.ts"),
  "lib/audio/take-store.ts": shim("take-store.ts"),
  "lib/pwa.ts": shim("pwa.ts"),
  "lib/vibeauth-client.ts": shim("vibeauth-client.ts"),
  "lib/analytics-client.ts": shim("analytics-client.ts"),
  "components/staff/Staff.tsx": path.join(__dirname, "src/native/Staff.tsx"),
  "components/audio/Gauge.tsx": path.join(__dirname, "src/native/Gauge.tsx"),
  "components/PageTitle.tsx": path.join(__dirname, "src/native/PageTitle.tsx"),
  "components/AvatarPicker.tsx": path.join(__dirname, "src/native/AvatarPicker.tsx"),
  "components/PushReminderButton.tsx": path.join(__dirname, "src/native/PushReminderButton.tsx"),
  "components/PostureCoach.tsx": path.join(__dirname, "src/native/PostureCoach.tsx"),
  "components/remote-ensemble/LiveRoomTab.tsx": path.join(__dirname, "src/native/LiveRoomTab.tsx"),
};
const replaced = new Map(Object.entries(REPLACED).map(([k, v]) => [path.join(web, k), v]));
const MODULES = {
  "three/examples/jsm/libs/fflate.module.js": "fflate",
  "next/link": shim("next/link.tsx"),
  "next/navigation": shim("next/navigation.ts"),
  "next/dynamic": shim("next/dynamic.tsx"),
  "@violit/dom/jsx-runtime": path.join(__dirname, "src/dom/jsx-runtime.ts"),
  "@violit/dom/jsx-dev-runtime": path.join(__dirname, "src/dom/jsx-dev-runtime.ts"),
};

const config = getDefaultConfig(__dirname);
config.watchFolders = [web, path.join(root, "public/samples")];
config.resolver.assetExts.push("gz", "m4a");
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules")];
config.resolver.resolveRequest = (context, name, platform) => {
  let target = MODULES[name] ?? name;
  if (name.startsWith("@violit/dom/") && context.originModulePath.includes("node_modules")) target = name.replace("@violit/dom", "react");
  // Chỉ mã web dùng createPortal; thư viện khác cần react-dom thật
  if (name === "react-dom" && context.originModulePath.startsWith(web)) target = shim("react-dom.ts");
  if (target.startsWith("@/")) target = path.join(web, target.slice(2));
  else if (target.startsWith("~/")) target = path.join(__dirname, "src", target.slice(2));
  const shared = context.originModulePath.startsWith(web);
  // Gói npm luôn lấy của ứng dụng: ../node_modules có React khác phiên bản
  const from = shared && !target.startsWith(".") && !path.isAbsolute(target) ? { ...context, originModulePath: path.join(__dirname, "package.json") } : context;
  const res = context.resolveRequest(from, target, platform);
  const own = res.type === "sourceFile" && replaced.get(res.filePath);
  return own ? { type: "sourceFile", filePath: own } : res;
};
module.exports = config;
