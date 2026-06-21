// TrueHuman logo — vektörel (SVG) eşdeğer.
// Kullanıcı kendi PNG'sini public/truehuman-logo.png olarak koyarsa arayüz onu tercih eder;
// yoksa bu SVG fallback kullanılır. PDF için SVG, PNG data URL'e rasterize edilir.

export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs>
    <linearGradient id="thg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2ff0c8"/>
      <stop offset="55%" stop-color="#38e8ff"/>
      <stop offset="100%" stop-color="#6c8cff"/>
    </linearGradient>
    <clipPath id="rightHalf"><rect x="60" y="20" width="40" height="70"/></clipPath>
  </defs>
  <path d="M60 7 L102 22 L102 58 C102 84 84 100 60 110 C36 100 18 84 18 58 L18 22 Z"
        fill="none" stroke="url(#thg)" stroke-width="4" stroke-linejoin="round"/>
  <g stroke="url(#thg)" stroke-width="2.4" fill="none" stroke-linecap="round">
    <path d="M40 34 L34 34 L34 40"/>
    <path d="M80 34 L86 34 L86 40"/>
    <path d="M40 70 L34 70 L34 64"/>
    <path d="M80 70 L86 70 L86 64"/>
  </g>
  <g>
    <path d="M60 30 C49 30 42 38 42 48 C42 55 46 60 50 63 L50 72 C44 74 40 78 40 84 L60 84 Z"
          fill="none" stroke="url(#thg)" stroke-width="2.2"/>
    <path d="M60 30 C71 30 78 38 78 48 C78 55 74 60 70 63 L70 72 C76 74 80 78 80 84 L60 84 Z"
          fill="url(#thg)" clip-path="url(#rightHalf)"/>
    <g fill="#38e8ff">
      <circle cx="49" cy="42" r="2"/><circle cx="55" cy="38" r="2"/>
      <circle cx="47" cy="52" r="2"/><circle cx="54" cy="50" r="2"/>
      <circle cx="51" cy="60" r="2"/>
    </g>
    <g stroke="#38e8ff" stroke-width="1.1" opacity="0.8">
      <line x1="49" y1="42" x2="55" y2="38"/><line x1="49" y1="42" x2="47" y2="52"/>
      <line x1="47" y1="52" x2="54" y2="50"/><line x1="55" y1="38" x2="54" y2="50"/>
      <line x1="54" y1="50" x2="51" y2="60"/><line x1="47" y1="52" x2="51" y2="60"/>
    </g>
  </g>
  <g>
    <circle cx="86" cy="84" r="13" fill="none" stroke="url(#thg)" stroke-width="3"/>
    <path d="M80 84 L84.5 88.5 L92.5 79.5" fill="none" stroke="url(#thg)" stroke-width="3"
          stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

export function logoSvgDataUrl() {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`;
}

// SVG'yi PDF için PNG data URL'e dönüştürür.
export function logoPngDataUrl(size = 180) {
  return new Promise((resolve, reject) => {
    try {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = reject;
      img.src = logoSvgDataUrl();
    } catch (err) {
      reject(err);
    }
  });
}

// Kullanıcının kendi PNG'si varsa onu, yoksa SVG fallback'i PNG olarak döndürür.
export async function brandLogoPngDataUrl(size = 180) {
  try {
    const res = await fetch('/truehuman-logo.png', { cache: 'force-cache' });
    if (res.ok) {
      const blob = await res.blob();
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  } catch {
    /* PNG yoksa SVG fallback */
  }
  return logoPngDataUrl(size);
}
