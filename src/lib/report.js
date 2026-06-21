// PDF Verification Report üreticisi.
// Bağımlılıklar tarayıcıda CDN (esm.sh) üzerinden dinamik yüklenir; npm kurulumu gerekmez.
import { brandLogoPngDataUrl } from './logo.js';

let libsPromise;

function loadLibs() {
  if (!libsPromise) {
    libsPromise = Promise.all([
      import('https://esm.sh/jspdf@2.5.1'),
      import('https://esm.sh/qrcode@1.5.3')
    ]).then(([jspdfMod, qrMod]) => ({
      jsPDF: jspdfMod.jsPDF || jspdfMod.default?.jsPDF || jspdfMod.default,
      QRCode: qrMod.default || qrMod
    }));
  }
  return libsPromise;
}

const COLORS = {
  ink: [17, 24, 38],
  muted: [90, 105, 125],
  green: [12, 154, 110],
  amber: [200, 127, 18],
  danger: [210, 60, 55],
  line: [222, 230, 238],
  accent: [10, 130, 170]
};

function riskColor(value, isTrust = false) {
  const v = Number(value) || 0;
  if (isTrust) return v >= 70 ? COLORS.green : v >= 40 ? COLORS.amber : COLORS.danger;
  return v <= 10 ? COLORS.green : v <= 30 ? COLORS.amber : COLORS.danger;
}

export async function downloadVerificationReport(result, timeline = []) {
  const { jsPDF, QRCode } = await loadLibs();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const M = 18;
  const risk = result.risk || {};

  // Başlık şeridi
  doc.setFillColor(8, 13, 24);
  doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('TrueHuman', M, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(150, 200, 220);
  doc.text('Human Verification Report', M, 24);

  const verified = result.verified;
  const statusText = verified ? 'VERIFIED HUMAN' : (result.bot_risk === 'high' ? 'HIGH BOT RISK' : 'REVIEW REQUIRED');
  const statusColor = verified ? COLORS.green : (result.bot_risk === 'high' ? COLORS.danger : COLORS.amber);
  doc.setFillColor(...statusColor);
  doc.roundedRect(W - M - 52, 9, 52, 16, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(statusText, W - M - 26, 19, { align: 'center' });

  // Verification ID
  let y = 50;
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('VERIFICATION ID', M, y);
  doc.setTextColor(...COLORS.accent);
  doc.setFont('courier', 'bold');
  doc.setFontSize(22);
  doc.text(String(result.verification_id || '—'), M, y + 9);

  // Human Score büyük
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('HUMAN SCORE', W - M - 40, y, { align: 'left' });
  doc.setTextColor(...riskColor(100 - (result.human_score || 0)));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.text(`${result.human_score ?? 0}`, W - M, y + 11, { align: 'right' });

  y += 22;
  doc.setDrawColor(...COLORS.line);
  doc.line(M, y, W - M, y);

  // Sertifika şeridi
  y += 8;
  const level = (result.trust_level || result.certificate?.trust_level || 'FAIR').toUpperCase();
  const validUntil = result.certificate?.valid_until ? new Date(result.certificate.valid_until) : null;
  const fmtDate = (d) => d ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(d) : '—';
  doc.setFillColor(245, 249, 252);
  doc.setDrawColor(...statusColor);
  doc.roundedRect(M, y, W - M * 2, 24, 3, 3, 'FD');
  // Logo (kullanıcı PNG'si varsa o, yoksa SVG fallback)
  let logoData = '';
  try {
    logoData = await brandLogoPngDataUrl(180);
  } catch {
    logoData = '';
  }
  const textX = logoData ? M + 26 : M + 5;
  if (logoData) {
    try { doc.addImage(logoData, 'PNG', M + 4, y + 3, 18, 18); } catch { /* yoksay */ }
  }
  doc.setTextColor(...COLORS.accent);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('TRUEHUMAN CERTIFIED', textX, y + 9);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Trust Level: ${level}`, textX, y + 17);
  doc.text(`Valid Until: ${fmtDate(validUntil)}`, textX + 52, y + 17);
  doc.text(`Status: ${result.certificate?.status || (result.verified ? 'Verified Human' : 'Review Required')}`, textX + 104, y + 17);
  y += 32;

  // Alan tablosu
  const rows = [
    ['Confidence', `${result.confidence ?? '—'}%`, riskColor(100 - (result.confidence || 0))],
    ['Bot Risk', String(result.bot_risk || '—').toUpperCase(), verified ? COLORS.green : COLORS.danger],
    ['Liveness', result.liveness ? 'PASSED' : 'FAILED', result.liveness ? COLORS.green : COLORS.danger],
    ['Hand Detection', result.hand_check === 'passed' ? 'PASSED' : 'FAILED', result.hand_check === 'passed' ? COLORS.green : COLORS.danger],
    ['Eye Tracking Accuracy', `${result.eye_tracking_accuracy ?? '—'}%`, COLORS.ink],
    ['Deepfake Risk', `${risk.deepfake_risk ?? '—'}%`, riskColor(risk.deepfake_risk)],
    ['Replay Attack Risk', `${risk.replay_attack_risk ?? '—'}%`, riskColor(risk.replay_attack_risk)],
    ['Synthetic Face Probability', `${risk.synthetic_face_probability ?? '—'}%`, riskColor(risk.synthetic_face_probability)],
    ['Multi-Account Risk', `${result.multi_account_risk ?? risk.multi_account_risk ?? '—'}%`, riskColor(result.multi_account_risk ?? risk.multi_account_risk)],
    ['Device Trust', `${result.device_trust ?? risk.device_trust ?? '—'}%`, riskColor(result.device_trust ?? risk.device_trust, true)]
  ];

  doc.setFontSize(11);
  rows.forEach((row, i) => {
    const ry = y + i * 11;
    if (i % 2 === 0) {
      doc.setFillColor(246, 249, 252);
      doc.rect(M, ry - 5.5, W - M * 2, 11, 'F');
    }
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text(row[0], M + 3, ry + 1.5);
    doc.setTextColor(...row[2]);
    doc.setFont('helvetica', 'bold');
    doc.text(String(row[1]), W - M - 3, ry + 1.5, { align: 'right' });
  });

  y += rows.length * 11 + 8;

  // QR kod
  const verifyUrl = `${location.origin}${location.pathname}#verify?id=${encodeURIComponent(result.verification_id || '')}`;
  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 220 });
  } catch {
    qrDataUrl = '';
  }
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', M, y, 30, 30);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Scan to verify this result', M + 34, y + 12);
    doc.setFontSize(7.5);
    doc.text(verifyUrl, M + 34, y + 18, { maxWidth: W - M - (M + 34) });
  }

  // Footer
  const ts = result.timestamp ? new Date(result.timestamp).toLocaleString() : new Date().toLocaleString();
  doc.setDrawColor(...COLORS.line);
  doc.line(M, 280, W - M, 280);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Generated: ${ts}`, M, 286);
  doc.text('Privacy-first · No biometric storage · Zero image retention', W - M, 286, { align: 'right' });

  // Audit trail (varsa) ayrı sayfada
  if (timeline && timeline.length) {
    doc.addPage();
    doc.setFillColor(8, 13, 24);
    doc.rect(0, 0, W, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Verification Timeline — Audit Trail', M, 15);

    let ty = 40;
    doc.setFontSize(10);
    timeline.forEach((e) => {
      const time = (() => {
        try {
          return new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(e.t));
        } catch {
          return '';
        }
      })();
      doc.setTextColor(...COLORS.accent);
      doc.setFont('courier', 'normal');
      doc.text(time, M, ty);
      doc.setTextColor(...COLORS.ink);
      doc.setFont('helvetica', 'normal');
      doc.text(String(e.label || ''), M + 28, ty);
      doc.setDrawColor(...COLORS.line);
      doc.line(M, ty + 3, W - M, ty + 3);
      ty += 11;
    });

    doc.setTextColor(...COLORS.muted);
    doc.setFontSize(8.5);
    doc.text(`Verification ID: ${result.verification_id || '—'}`, M, 286);
  }

  doc.save(`TrueHuman-${result.verification_id || 'report'}.pdf`);
}
