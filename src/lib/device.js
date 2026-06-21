// Cihaz parmak izi: tarayıcı/donanım sinyallerini toplar ve kararlı bir hash üretir.
// Amaç multi-account riski ve device trust skoru içindir; kişisel veri saklanmaz,
// yalnızca anonim sinyallerden türetilen bir özet kullanılır.

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    );
  } catch {
    return false;
  }
}

function headlessHint() {
  const ua = navigator.userAgent || '';
  if (/HeadlessChrome/i.test(ua)) return true;
  if (navigator.webdriver) return true;
  if ((navigator.languages || []).length === 0) return true;
  if ((navigator.plugins || []).length === 0 && /Chrome/i.test(ua)) return true;
  return false;
}

export function collectDeviceFingerprint() {
  const nav = navigator;
  const scr = window.screen || {};
  const webgl = hasWebGL();
  const languages = (nav.languages || []).length;
  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  })();
  const screenStr = `${scr.width || 0}x${scr.height || 0}x${scr.colorDepth || 0}`;
  const hardwareConcurrency = Number(nav.hardwareConcurrency || 0);
  const deviceMemory = Number(nav.deviceMemory || 0);
  const touch = (nav.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;

  const signalString = [
    nav.userAgent || '',
    nav.platform || '',
    nav.language || '',
    (nav.languages || []).join(','),
    timezone,
    screenStr,
    hardwareConcurrency,
    deviceMemory,
    webgl ? 'gl1' : 'gl0',
    touch ? 't1' : 't0'
  ].join('|');

  return {
    ua: Boolean(nav.userAgent),
    languages,
    timezone,
    screen: screenStr,
    hardwareConcurrency,
    deviceMemory,
    webgl,
    touch,
    cookieEnabled: Boolean(nav.cookieEnabled),
    headlessHint: headlessHint(),
    hash: `D-${fnv1a(signalString)}`
  };
}
