import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default [
  { ignores: [".next/**", "android/**", ".claude/**", "out/**", "public/**", "cache/**", "design/**", "qa/**", "mobile/**", "next-env.d.ts"] },
  ...nextVitals,
  ...nextTs,
  {
    // Dự án không dùng React Compiler. Các luật này báo hàng loạt mẫu đang chạy đúng (đồng bộ state từ API trình duyệt,
    // ref của bộ phát âm thanh); bật lại khi chuyển sang React Compiler.
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
      "react-hooks/refs": "off",
      "react-hooks/static-components": "off",
      "react-hooks/immutability": "off",
    },
  },
];
