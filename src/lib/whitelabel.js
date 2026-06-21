// White Label ayarları: marka adı, ana renk, alan adı ve "Powered by" görünürlüğü.
// localStorage'da saklanır ve CSS değişkenlerine uygulanır.

const KEY = 'th-whitelabel';

export const DEFAULT_WL = {
  brand: 'TrueHuman',
  color: '#38e8ff',
  domain: '',
  poweredBy: true,
  logo: ''
};

export function getWhiteLabel() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_WL, ...JSON.parse(raw) } : { ...DEFAULT_WL };
  } catch {
    return { ...DEFAULT_WL };
  }
}

export function saveWhiteLabel(settings) {
  const merged = { ...DEFAULT_WL, ...settings };
  try {
    localStorage.setItem(KEY, JSON.stringify(merged));
  } catch {
    /* yoksay */
  }
  applyWhiteLabel(merged);
  return merged;
}

function shade(hex, pct) {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const num = parseInt(h, 16);
  let r = (num >> 16) + Math.round(255 * pct);
  let g = ((num >> 8) & 0xff) + Math.round(255 * pct);
  let b = (num & 0xff) + Math.round(255 * pct);
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function applyWhiteLabel(settings) {
  const s = settings || getWhiteLabel();
  const root = document.documentElement;
  if (s.color && s.color !== DEFAULT_WL.color) {
    root.style.setProperty('--accent', s.color);
    root.style.setProperty('--accent-3', shade(s.color, -0.1));
    root.style.setProperty('--accent-grad', `linear-gradient(135deg, ${shade(s.color, 0.08)}, ${s.color} 60%, ${shade(s.color, -0.18)})`);
    root.style.setProperty('--accent-soft', `${s.color}24`);
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-3');
    root.style.removeProperty('--accent-grad');
    root.style.removeProperty('--accent-soft');
  }
}
