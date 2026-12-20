/** Thương hiệu & biểu tượng ứng dụng Violit (đồng bộ với src/app/icon.svg) – dùng cho Favicon, PWA icon và OpenGraph. */
export const BRAND_NAME = "Violit";

export const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="vbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2b1b38"/>
      <stop offset=".55" stop-color="#171020"/>
      <stop offset="1" stop-color="#0b0810"/>
    </linearGradient>
    <linearGradient id="vgold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffe6a3"/>
      <stop offset=".48" stop-color="#e2b45b"/>
      <stop offset="1" stop-color="#c55d8a"/>
    </linearGradient>
    <radialGradient id="vglow" cx="50%" cy="44%" r="48%">
      <stop offset="0" stop-color="#e2b45b" stop-opacity=".35"/>
      <stop offset=".6" stop-color="#c55d8a" stop-opacity=".12"/>
      <stop offset="1" stop-color="#0f0b12" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#vbg)"/>
  <rect x="8" y="8" width="496" height="496" rx="110" fill="none" stroke="url(#vgold)" stroke-opacity=".24" stroke-width="3"/>
  <circle cx="256" cy="236" r="196" fill="url(#vglow)"/>
  <!-- 4 dây đàn thanh mảnh ở nền -->
  <g stroke="#f6eddf" stroke-opacity=".18" stroke-width="2.2">
    <line x1="232" y1="88" x2="244" y2="410"/>
    <line x1="248" y1="84" x2="252" y2="414"/>
    <line x1="264" y1="84" x2="260" y2="414"/>
    <line x1="280" y1="88" x2="268" y2="410"/>
  </g>
  <!-- Chữ V cách điệu từ hai nét vĩ & thân đàn -->
  <path d="M126 138 L242 384 C248 396 264 396 270 384 L386 138" fill="none" stroke="url(#vgold)" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Ngọn lửa / tia sáng âm nhạc (Lit) & lỗ chữ F cách điệu ở tâm -->
  <path d="M256 122 C270 158 294 176 294 206 C294 228 277 244 256 244 C235 244 218 228 218 206 C218 176 242 158 256 122 Z" fill="url(#vgold)"/>
  <circle cx="256" cy="204" r="11" fill="#171020"/>
  <!-- Cánh vĩ lướt chéo tạo điểm nhấn động -->
  <line x1="112" y1="312" x2="404" y2="152" stroke="#ffe6a3" stroke-width="8" stroke-linecap="round" stroke-opacity=".85"/>
</svg>`;
