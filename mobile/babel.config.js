module.exports = (api) => {
  api.cache(true);
  // Thẻ HTML trong mã của Violit được dựng bằng thành phần native (src/dom); metro.config.js trả thư viện ngoài về React gốc.
  return { presets: [["babel-preset-expo", { jsxImportSource: "@violit/dom" }]] };
};
