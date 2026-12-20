/** Biểu tượng ứng dụng (đồng bộ với src/app/icon.svg) – nhúng trong mã để chạy được ở bản build standalone. */
export const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a1d33"/>
      <stop offset="1" stop-color="#0f0b12"/>
    </linearGradient>
    <radialGradient id="w" cx="45%" cy="40%" r="70%">
      <stop offset="0" stop-color="#f0a050"/>
      <stop offset=".5" stop-color="#b2531f"/>
      <stop offset="1" stop-color="#4a1a08"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="190" fill="#e2b45b" opacity=".12"/>
  <g transform="rotate(-30 256 256)">
    <path d="M256,150 C300,150 336,162 338,200 C340,228 322,246 308,252 C298,262 298,282 308,292 C330,302 348,330 344,366 C338,412 300,430 256,430 C212,430 174,412 168,366 C164,330 182,302 204,292 C214,282 214,262 204,252 C190,246 172,228 174,200 C176,162 212,150 256,150 Z" fill="url(#w)" stroke="#2b0f05" stroke-width="5"/>
    <rect x="246" y="60" width="20" height="200" rx="6" fill="#120d0a"/>
    <circle cx="256" cy="52" r="18" fill="#8a4018"/>
    <rect x="230" y="340" width="52" height="10" rx="3" fill="#e8cf9e"/>
    <g stroke="#f1e8d6" stroke-width="2">
      <line x1="250" y1="70" x2="241" y2="345"/><line x1="254" y1="70" x2="251" y2="345"/><line x1="258" y1="70" x2="261" y2="345"/><line x1="262" y1="70" x2="271" y2="345"/>
    </g>
  </g>
  <line x1="120" y1="400" x2="420" y2="140" stroke="#e2b45b" stroke-width="9" stroke-linecap="round"/>
</svg>
`;
