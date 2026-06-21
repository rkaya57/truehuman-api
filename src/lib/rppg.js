// rPPG (remote photoplethysmography) — kameradan temassız nabız tahmini.
// Yüz cildindeki çok küçük renk (yeşil kanal) değişimlerinden kalp atışını çıkarır.
// Tamamen cihaz içinde çalışır, ekstra bağımlılık yoktur. Gerçek insanlarda nabız
// sinyali çıkar; ekran tekrarı / deepfake'te genelde çıkmaz.
//
// Üretim-güvenli: tek başına geç/kal kapısı DEĞİLDİR. Kalite düşükse yok sayılır,
// yüksek kaliteyle nabız bulunursa güveni artırır.

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

export function createRppgTracker() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 144;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const samples = []; // { t: seconds, v: green mean }
  let firstT = 0;

  function roiGreen(data, W, H, nx0, ny0, nx1, ny1) {
    const x0 = Math.max(0, Math.floor(nx0 * W));
    const y0 = Math.max(0, Math.floor(ny0 * H));
    const x1 = Math.min(W, Math.ceil(nx1 * W));
    const y1 = Math.min(H, Math.ceil(ny1 * H));
    if (x1 <= x0 || y1 <= y0) return null;
    let sum = 0;
    let n = 0;
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = (y * W + x) * 4;
        sum += data[i + 1]; // yeşil kanal
        n += 1;
      }
    }
    return n ? sum / n : null;
  }

  return {
    sample(video, faceLandmarks, nowMs) {
      if (!video?.videoWidth || !faceLandmarks?.length) return;
      const lm = faceLandmarks;
      const top = lm[10];      // alın üstü
      const brow = lm[9];      // kaşlar arası
      const lForehead = lm[67];
      const rForehead = lm[297];
      const lCheek = lm[50];
      const rCheek = lm[280];
      if (!top || !brow || !lForehead || !rForehead) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const W = canvas.width;
      const H = canvas.height;

      // Alın şeridi (en kararlı rPPG bölgesi)
      const fx0 = Math.min(lForehead.x, rForehead.x);
      const fx1 = Math.max(lForehead.x, rForehead.x);
      const fy0 = top.y;
      const fy1 = top.y + (brow.y - top.y) * 0.55;
      const greens = [];
      const forehead = roiGreen(data, W, H, fx0 + (fx1 - fx0) * 0.2, fy0, fx1 - (fx1 - fx0) * 0.2, fy1);
      if (forehead != null) greens.push(forehead);

      // Yanaklar (yedek bölgeler)
      if (lCheek) {
        const g = roiGreen(data, W, H, lCheek.x - 0.04, lCheek.y - 0.03, lCheek.x + 0.04, lCheek.y + 0.03);
        if (g != null) greens.push(g);
      }
      if (rCheek) {
        const g = roiGreen(data, W, H, rCheek.x - 0.04, rCheek.y - 0.03, rCheek.x + 0.04, rCheek.y + 0.03);
        if (g != null) greens.push(g);
      }
      if (!greens.length) return;

      const t = nowMs / 1000;
      if (!firstT) firstT = t;
      samples.push({ t: t - firstT, v: mean(greens) });
    },

    finalize() {
      const n = samples.length;
      const duration = n ? samples[n - 1].t - samples[0].t : 0;

      // Kalite kapısı: yeterli örnek + süre yoksa "ölçülemedi" → cezalandırma.
      if (n < 90 || duration < 5) {
        return { pulse_detected: false, bpm: 0, confidence: 0, quality: clamp(n / 150) * 0.5, samples: n, duration: round(duration) };
      }

      // Düzgün ızgaraya yeniden örnekle (FFT/DFT için eşit aralık gerekir).
      const fs = (n - 1) / duration; // örnekleme hızı (Hz)
      const N = n;
      const grid = new Array(N);
      const step = duration / (N - 1);
      let si = 0;
      for (let i = 0; i < N; i += 1) {
        const tt = i * step;
        while (si < n - 2 && samples[si + 1].t < tt) si += 1;
        const a = samples[si];
        const b = samples[Math.min(si + 1, n - 1)];
        const span = b.t - a.t || 1;
        const frac = clamp((tt - a.t) / span);
        grid[i] = a.v + (b.v - a.v) * frac;
      }

      // Detrend: hareketli ortalama çıkar (yavaş ışık/hareket sürüklenmesini at).
      const win = Math.max(3, Math.round(fs * 0.8));
      const detr = new Array(N);
      for (let i = 0; i < N; i += 1) {
        let s = 0;
        let c = 0;
        for (let j = Math.max(0, i - win); j <= Math.min(N - 1, i + win); j += 1) { s += grid[j]; c += 1; }
        detr[i] = grid[i] - s / c;
      }

      // Hann pencere
      const w = detr.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1))));
      const sigVar = variance(w);
      if (sigVar < 1e-4) {
        return { pulse_detected: false, bpm: 0, confidence: 0, quality: 0.2, samples: n, duration: round(duration) };
      }

      // Banttaki frekanslar için DFT (Goertzel benzeri): 0.7–4 Hz = 42–240 bpm.
      const fMin = 0.7;
      const fMax = 4.0;
      const fStep = 0.04;
      let peakF = 0;
      let peakP = 0;
      const powers = [];
      for (let f = fMin; f <= fMax; f += fStep) {
        let re = 0;
        let im = 0;
        for (let i = 0; i < N; i += 1) {
          const ang = (2 * Math.PI * f * i) / fs;
          re += w[i] * Math.cos(ang);
          im += w[i] * Math.sin(ang);
        }
        const p = re * re + im * im;
        powers.push(p);
        if (p > peakP) { peakP = p; peakF = f; }
      }

      const bandMean = mean(powers) + 1e-9;
      const snr = peakP / bandMean; // tepe ne kadar baskın?
      const bpm = Math.round(peakF * 60);

      // Güven: SNR + makul bpm + yeterli süre.
      let confidence = clamp((snr - 2.2) / 6);
      if (bpm < 45 || bpm > 180) confidence *= 0.3;
      if (duration < 8) confidence *= 0.7;

      const quality = clamp(0.3 + Math.min(duration, 12) / 24 + Math.min(snr, 6) / 12);
      const pulseDetected = confidence >= 0.35 && bpm >= 45 && bpm <= 180;

      return {
        pulse_detected: pulseDetected,
        bpm: pulseDetected ? bpm : 0,
        confidence: round(confidence),
        quality: round(quality),
        snr: round(snr),
        samples: n,
        duration: round(duration)
      };
    }
  };
}

function variance(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  return mean(values.map((v) => (v - m) ** 2));
}

function round(v) {
  return Math.round(v * 1000) / 1000;
}
