import fs from 'node:fs';
import path from 'node:path';

const DEMO_IMAGES = {
  'demo-backpack.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F6F5F0"/>
      <stop offset="100%" stop-color="#ECEAE2"/>
    </linearGradient>
    <linearGradient id="pack" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#27272A"/>
      <stop offset="100%" stop-color="#141416"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <ellipse cx="320" cy="404" rx="135" ry="18" fill="#00000018"/>
  <path d="M275 112 C275 76, 365 76, 365 112" fill="none" stroke="#1F1F22" stroke-width="18" stroke-linecap="round"/>
  <rect x="195" y="108" width="250" height="292" rx="46" fill="url(#pack)"/>
  <rect x="215" y="218" width="210" height="145" rx="22" fill="#1E1E21" stroke="#333338" stroke-width="2"/>
  <line x1="230" y1="248" x2="410" y2="248" stroke="#3F3F46" stroke-width="4" stroke-linecap="round"/>
  <rect x="305" y="242" width="30" height="12" rx="4" fill="#9CA3AF"/>
  <circle cx="386" cy="166" r="14" fill="#1D4ED8" stroke="#FAF9F6" stroke-width="2.5"/>
  <path d="M386 157 L389 164 L396 164 L390 168 L392 175 L386 171 L380 175 L382 168 L376 164 L383 164 Z" fill="#FAF9F6"/>
  <rect x="442" y="264" width="18" height="72" rx="8" fill="#2B2B30"/>
  <text x="32" y="450" font-family="system-ui, sans-serif" font-size="13" fill="#6B6A65" letter-spacing="1.5">DEMO PHOTOGRAPH · CHARCOAL CANVAS BACKPACK</text>
</svg>`,

  'demo-bottle.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7F6F2"/>
      <stop offset="100%" stop-color="#E9E7DF"/>
    </linearGradient>
    <linearGradient id="cobalt" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#1E3A8A"/>
      <stop offset="35%" stop-color="#2563EB"/>
      <stop offset="75%" stop-color="#1D4ED8"/>
      <stop offset="100%" stop-color="#172554"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <ellipse cx="320" cy="408" rx="76" ry="14" fill="#00000018"/>
  <path d="M292 86 C292 64, 348 64, 348 86" fill="none" stroke="#18181B" stroke-width="9" stroke-linecap="round"/>
  <rect x="282" y="84" width="76" height="32" rx="6" fill="#18181B"/>
  <rect x="288" y="116" width="64" height="14" fill="#D4D4D8"/>
  <path d="M262 150 C262 132, 288 128, 320 128 C352 128, 378 132, 378 150 L378 392 C378 402, 370 408, 358 408 L282 408 C270 408, 262 402, 262 392 Z" fill="url(#cobalt)"/>
  <rect x="276" y="232" width="52" height="52" rx="10" transform="rotate(-7 302 258)" fill="#FAF9F6" opacity="0.94"/>
  <path d="M289 258 L302 243 L315 258 L302 273 Z" fill="#1D4ED8"/>
  <path d="M352 342 L364 358" stroke="#93C5FD" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>
  <text x="32" y="450" font-family="system-ui, sans-serif" font-size="13" fill="#6B6A65" letter-spacing="1.5">DEMO PHOTOGRAPH · COBALT INSULATED BOTTLE</text>
</svg>`,

  'demo-wallet.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7F6F1"/>
      <stop offset="100%" stop-color="#EAE7DE"/>
    </linearGradient>
    <linearGradient id="leather" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#784421"/>
      <stop offset="100%" stop-color="#4A2812"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <ellipse cx="320" cy="368" rx="165" ry="18" fill="#0000001A"/>
  <rect x="165" y="148" width="310" height="205" rx="22" fill="url(#leather)"/>
  <rect x="178" y="161" width="284" height="179" rx="15" fill="none" stroke="#C08457" stroke-width="2" stroke-dasharray="6 6" opacity="0.65"/>
  <rect x="206" y="132" width="128" height="36" rx="6" fill="#1D4ED8"/>
  <rect x="348" y="136" width="94" height="30" rx="5" fill="#E4E4E7"/>
  <rect x="385" y="218" width="90" height="64" rx="10" fill="#5D3216" stroke="#8C532A" stroke-width="2"/>
  <circle cx="410" cy="250" r="8" fill="#D4AF37"/>
  <text x="32" y="450" font-family="system-ui, sans-serif" font-size="13" fill="#6B6A65" letter-spacing="1.5">DEMO PHOTOGRAPH · COGNAC BIFOLD LEATHER WALLET</text>
</svg>`,

  'demo-earbuds.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F6F5F1"/>
      <stop offset="100%" stop-color="#ECEAE2"/>
    </linearGradient>
    <linearGradient id="case" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E4E4E7"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <ellipse cx="320" cy="362" rx="115" ry="16" fill="#00000016"/>
  <rect x="210" y="145" width="220" height="200" rx="56" fill="url(#case)" stroke="#D4D4D8" stroke-width="2"/>
  <line x1="212" y1="215" x2="428" y2="215" stroke="#D4D4D8" stroke-width="2.5"/>
  <circle cx="320" cy="248" r="5" fill="#10B981"/>
  <rect x="200" y="140" width="240" height="210" rx="60" fill="none" stroke="#1D4ED8" stroke-width="7" opacity="0.88"/>
  <circle cx="445" cy="176" r="14" fill="none" stroke="#71717A" stroke-width="4"/>
  <text x="32" y="450" font-family="system-ui, sans-serif" font-size="13" fill="#6B6A65" letter-spacing="1.5">DEMO PHOTOGRAPH · WIRELESS EARBUDS IN SILICONE CASE</text>
</svg>`,

  'demo-notebook.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7F6F1"/>
      <stop offset="100%" stop-color="#EAE8E0"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <ellipse cx="320" cy="396" rx="140" ry="16" fill="#00000018"/>
  <rect x="205" y="96" width="230" height="290" rx="12" fill="#1E293B"/>
  <rect x="218" y="96" width="12" height="290" fill="#0F172A"/>
  <rect x="394" y="96" width="14" height="290" fill="#1D4ED8"/>
  <rect x="255" y="150" width="110" height="58" rx="4" fill="#FAF9F6"/>
  <line x1="268" y1="170" x2="352" y2="170" stroke="#94A3B8" stroke-width="3"/>
  <line x1="268" y1="186" x2="334" y2="186" stroke="#CBD5E1" stroke-width="3"/>
  <path d="M292 386 L292 414 L302 406 L312 414 L312 386 Z" fill="#1D4ED8"/>
  <text x="32" y="450" font-family="system-ui, sans-serif" font-size="13" fill="#6B6A65" letter-spacing="1.5">DEMO PHOTOGRAPH · HARDCOVER FIELD NOTEBOOK</text>
</svg>`,

  'demo-idcard.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F6F5F0"/>
      <stop offset="100%" stop-color="#E9E7DE"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <ellipse cx="320" cy="356" rx="170" ry="16" fill="#00000015"/>
  <rect x="155" y="138" width="330" height="205" rx="16" fill="#FFFFFF" stroke="#D4D4D0" stroke-width="2"/>
  <rect x="155" y="138" width="330" height="48" rx="16" fill="#1D4ED8"/>
  <rect x="155" y="168" width="330" height="18" fill="#1D4ED8"/>
  <text x="178" y="168" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#FFFFFF" letter-spacing="1.5">CAMPUS STUDENT ID</text>
  <rect x="180" y="206" width="76" height="96" rx="8" fill="#E5E7EB"/>
  <circle cx="218" cy="240" r="18" fill="#9CA3AF"/>
  <path d="M192 292 C192 272, 244 272, 244 292" fill="#9CA3AF"/>
  <rect x="278" y="216" width="160" height="14" rx="4" fill="#27272A"/>
  <rect x="278" y="242" width="118" height="10" rx="3" fill="#9CA3AF"/>
  <rect x="278" y="264" width="140" height="10" rx="3" fill="#D4D4D8"/>
  <rect x="278" y="292" width="84" height="16" rx="4" fill="#DBEAFE"/>
  <text x="32" y="450" font-family="system-ui, sans-serif" font-size="13" fill="#6B6A65" letter-spacing="1.5">DEMO PHOTOGRAPH · UNIVERSITY CAMPUS ID CARD</text>
</svg>`,
};

export function ensureDemoAssets(uploadDir) {
  fs.mkdirSync(uploadDir, { recursive: true });
  for (const [filename, svgContent] of Object.entries(DEMO_IMAGES)) {
    const filePath = path.join(uploadDir, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, svgContent, 'utf8');
    }
  }
}
