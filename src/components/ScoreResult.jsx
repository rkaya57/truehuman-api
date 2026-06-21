import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Download,
  Eye,
  Fingerprint,
  Hand,
  History,
  Loader2,
  MinusCircle,
  ScanFace,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Zap
} from 'lucide-react';
import React from 'react';
import { getTrustHistory } from '../lib/api.js';
import { collectDeviceFingerprint } from '../lib/device.js';
import { logoSvgDataUrl } from '../lib/logo.js';
import { downloadVerificationReport } from '../lib/report.js';

const USE_CASES = [
  'Airdrops',
  'Web3 Gaming',
  'Bounty Platforms',
  'Surveys',
  'Community Verification',
  'KYC Pre-Screening'
];

export default function ScoreResult({ result, timeline = [] }) {
  const [copied, setCopied] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState(false);
  const [pdfState, setPdfState] = React.useState('idle');
  const [history, setHistory] = React.useState(null);
  const score = useCountUp(result?.human_score ?? 0, 1500, Boolean(result));
  const confidence = useCountUp(result?.confidence ?? 0, 1500, Boolean(result));
  const eyeAcc = useCountUp(result?.eye_tracking_accuracy ?? 0, 1500, Boolean(result));

  React.useEffect(() => {
    if (!result) return;
    let cancelled = false;
    getTrustHistory(collectDeviceFingerprint())
      .then((data) => { if (!cancelled) setHistory(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [result?.verification_id]);

  if (!result) return null;

  const verified = result.verified;
  const risk = result.risk || {};
  const secure = risk.secure;
  const status = verified ? 'verified' : result.bot_risk === 'high' ? 'bot' : 'review';
  const deviceTrust = result.device_trust ?? risk.device_trust;
  const multiAccount = result.multi_account_risk ?? risk.multi_account_risk;

  async function copy(text, setter) {
    try {
      await navigator.clipboard?.writeText(text);
      setter(true);
      window.setTimeout(() => setter(false), 1600);
    } catch {
      /* clipboard erişimi yoksa sessiz geç */
    }
  }

  async function downloadPdf() {
    setPdfState('loading');
    try {
      await downloadVerificationReport(result, timeline);
      setPdfState('idle');
    } catch (err) {
      console.error(err);
      setPdfState('error');
      window.setTimeout(() => setPdfState('idle'), 2500);
    }
  }

  return (
    <section className={`result-panel ${verified ? 'verified' : 'rejected'}`} aria-live="polite">
      <VerificationBadge status={status} />

      <TrustCertificate result={result} />

      <div className="score-hero">
        <SemiGauge score={score} />
        <div className="score-hero-meta">
          <span className="score-hero-label">Human Score</span>
          <div className="score-hero-value">
            <strong>{score}</strong><span>/ 100</span>
          </div>
          <div className={`bot-risk-pill ${result.bot_risk}`}>
            Bot Risk: <strong>{String(result.bot_risk || '').toUpperCase()}</strong>
          </div>
        </div>
      </div>

      <div className="verification-id">
        <div>
          <span><Fingerprint size={13} /> Verification ID</span>
          <strong className="vid-code">{result.verification_id}</strong>
        </div>
        <button type="button" className="vid-copy" onClick={() => copy(result.verification_id, setCopiedId)}>
          {copiedId ? <Check size={15} /> : <Copy size={15} />}
          {copiedId ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>

      <div className="result-checks">
        <ResultCheck passed={result.hand_check === 'passed'} icon={Hand} label="Hand Detection" />
        <ResultCheck passed={result.eye_check === 'passed'} icon={Eye} label="Eye Tracking" />
        <ResultCheck passed={result.liveness} icon={ScanFace} label="Liveness" />
      </div>

      <div className="stat-duo">
        <StatCell label="Confidence" value={confidence} />
        <StatCell label="Eye Tracking Accuracy" value={eyeAcc} />
      </div>

      <div className="risk-analysis">
        <div className="risk-analysis-head">
          <span><Sparkles size={15} /> AI Risk Analysis</span>
          {secure ? <span className="risk-secure"><ShieldCheck size={13} /> SECURE</span> : null}
        </div>
        <div className="risk-grid">
          <RiskCell label="Deepfake Risk" value={risk.deepfake_risk} />
          <RiskCell label="Replay Attack" value={risk.replay_attack_risk} />
          <RiskCell label="Synthetic Face" value={risk.synthetic_face_probability} />
          <RiskCell label="Multi-Account Risk" value={multiAccount} icon={UsersRound} />
          <RiskCell label="Device Trust" value={deviceTrust} icon={Cpu} trust />
        </div>
      </div>

      <FraudSignals signals={result.fraud_signals} />

      <div className="use-cases">
        <span className="use-cases-head"><Zap size={14} /> READY FOR</span>
        <div className="use-case-grid">
          {USE_CASES.map((u) => (
            <span className="use-case-chip" key={u}><CheckCircle2 size={14} /> {u}</span>
          ))}
        </div>
      </div>

      <TrustHistory history={history} />

      {timeline?.length ? <AuditTrail timeline={timeline} /> : null}

      <div className="result-actions">
        <button className="primary report-btn" type="button" onClick={downloadPdf} disabled={pdfState === 'loading'}>
          {pdfState === 'loading' ? <Loader2 className="spin" size={17} /> : <Download size={17} />}
          {pdfState === 'loading' ? 'Hazırlanıyor…' : pdfState === 'error' ? 'Tekrar dene' : 'Download Verification Report'}
        </button>
      </div>

      <details className="json-block">
        <summary>API yanıtını görüntüle (JSON)</summary>
        <div className="json-title">
          <span>JSON response</span>
          <button type="button" onClick={() => copy(JSON.stringify(result, null, 2), setCopied)}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </button>
        </div>
        <pre className="json-pre" dangerouslySetInnerHTML={{ __html: highlightJson(result) }} />
      </details>
    </section>
  );
}

function TrustCertificate({ result }) {
  const cert = result.certificate || {};
  const level = (result.trust_level || cert.trust_level || 'FAIR').toUpperCase();
  const validUntil = cert.valid_until ? new Date(cert.valid_until) : null;
  const fmt = (d) => d ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(d) : '—';
  return (
    <div className={`certificate level-${level.toLowerCase()}`}>
      <div className="cert-watermark" aria-hidden="true"><Award size={120} /></div>
      <div className="cert-head">
        <img
          className="cert-logo"
          src="/truehuman-logo.png"
          alt="TrueHuman"
          onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = logoSvgDataUrl(); }}
        />
        <span>TRUEHUMAN CERTIFIED</span>
      </div>
      <div className="cert-body">
        <div className="cert-level">
          <span>Trust Level</span>
          <strong>{level}</strong>
        </div>
        <div className="cert-rows">
          <div><span>Verification ID</span><b className="vid-code">{result.verification_id}</b></div>
          <div><span>Valid Until</span><b>{fmt(validUntil)}</b></div>
          <div><span>Status</span><b>{cert.status || (result.verified ? 'Verified Human' : 'Review Required')}</b></div>
        </div>
      </div>
    </div>
  );
}

function FraudSignals({ signals }) {
  if (!signals?.length) return null;
  const icon = (status) =>
    status === 'pass' ? <CheckCircle2 size={15} /> : status === 'warn' ? <AlertTriangle size={15} /> : <MinusCircle size={15} />;
  return (
    <div className="fraud-panel">
      <div className="fraud-head"><ShieldCheck size={15} /> Fraud Signals</div>
      <div className="fraud-list">
        {signals.map((s) => (
          <div className={`fraud-row ${s.status}`} key={s.id} title={s.description}>
            <span className="fraud-icon">{icon(s.status)}</span>
            <span className="fraud-label">{s.label}</span>
            <span className="fraud-status">{s.status === 'pass' ? 'OK' : s.status === 'warn' ? 'WARN' : 'CLEAR'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TrustHistory({ history }) {
  if (!history || !history.total) return null;
  return (
    <div className="trust-history">
      <div className="trust-history-head"><History size={15} /> Trust History <span>Last 30 Days</span></div>
      <div className="trust-history-grid">
        <HistStat label="Successful Verifications" value={history.successful_verifications} />
        <HistStat label="Average Human Score" value={history.average_human_score} />
        <HistStat label="Average Trust Level" value={history.average_trust_level} />
        <HistStat label="Suspicious Events" value={history.suspicious_events} warn={history.suspicious_events > 0} />
      </div>
    </div>
  );
}

function HistStat({ label, value, warn }) {
  return (
    <div className={`hist-stat ${warn ? 'warn' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AuditTrail({ timeline }) {
  const fmt = (t) => {
    try {
      return new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(t));
    } catch {
      return '';
    }
  };
  return (
    <details className="audit-block">
      <summary><Clock size={14} /> Verification Timeline (Audit Trail)</summary>
      <ol className="audit-list">
        {timeline.map((e, i) => (
          <li key={i}>
            <span className="audit-time">{fmt(e.t)}</span>
            <span className="audit-dot" aria-hidden="true" />
            <span className="audit-label">{e.label}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function VerificationBadge({ status }) {
  const map = {
    verified: { cls: 'verified', icon: ShieldCheck, label: 'VERIFIED HUMAN', sub: 'Gerçek insan doğrulandı' },
    bot: { cls: 'bot', icon: AlertTriangle, label: 'HIGH BOT RISK', sub: 'Yüksek bot riski tespit edildi' },
    review: { cls: 'review', icon: Zap, label: 'REVIEW REQUIRED', sub: 'Manuel inceleme önerilir' }
  };
  const { cls, icon: Icon, label, sub } = map[status] || map.review;
  return (
    <div className={`verify-badge ${cls}`}>
      <div className="verify-badge-icon"><Icon size={26} /></div>
      <div className="verify-badge-text">
        <strong>{label}</strong>
        <span>{sub}</span>
      </div>
    </div>
  );
}

function SemiGauge({ score }) {
  const cx = 110;
  const cy = 112;
  const r = 88;
  const v = Math.max(0, Math.min(100, score));
  const toXY = (val) => {
    const deg = 180 - (val / 100) * 180;
    const rad = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
  };
  const arc = (from, to, color, width) => {
    const [x1, y1] = toXY(from);
    const [x2, y2] = toXY(to);
    const large = to - from > 50 ? 1 : 0;
    return (
      <path
        d={`M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
      />
    );
  };
  const [nx, ny] = toXY(v);
  const needleColor = v < 40 ? '#ff6b6b' : v < 70 ? '#f5b342' : '#22e3a5';

  return (
    <div className="semi-gauge">
      <svg viewBox="0 0 220 132" width="220" height="132">
        {arc(0, 100, 'rgba(255,255,255,0.10)', 13)}
        {arc(0, 40, '#ff6b6b', 9)}
        {arc(40, 70, '#f5b342', 9)}
        {arc(70, 100, '#22e3a5', 9)}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={needleColor} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="6" fill={needleColor} />
        <text x="22" y="128" className="gauge-tick">0</text>
        <text x="108" y="20" className="gauge-tick" textAnchor="middle">50</text>
        <text x="198" y="128" className="gauge-tick" textAnchor="end">100</text>
      </svg>
      <div className="semi-gauge-value" style={{ color: needleColor }}>{v}</div>
    </div>
  );
}

function StatCell({ label, value }) {
  return (
    <div className="stat-cell">
      <span>{label}</span>
      <strong>{value}%</strong>
      <div className="mini-bar"><i style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function ResultCheck({ passed, icon: Icon, label }) {
  return (
    <div className={`result-check ${passed ? 'ok' : 'bad'}`}>
      <span className="rc-icon"><Icon size={16} /></span>
      <span className="rc-label">{label}</span>
      <span className="rc-state">
        {passed ? <CheckCircle2 size={16} /> : <AlertTriangle size={15} />}
        {passed ? 'Passed' : 'Failed'}
      </span>
    </div>
  );
}

function RiskCell({ label, value, icon: Icon, trust = false }) {
  const v = Number(value ?? 0);
  const tone = trust
    ? (v >= 70 ? 'low' : v >= 40 ? 'mid' : 'high')
    : (v <= 10 ? 'low' : v <= 30 ? 'mid' : 'high');
  return (
    <div className={`risk-cell ${tone}`}>
      <span>{Icon ? <Icon size={12} /> : null} {label}</span>
      <strong>{v}%</strong>
      <div className="risk-track"><i style={{ width: `${Math.min(100, v)}%` }} /></div>
    </div>
  );
}

function highlightJson(obj) {
  const json = JSON.stringify(obj, null, 2);
  const esc = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = 'tok-num';
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? 'tok-key' : 'tok-str';
      } else if (/true|false/.test(match)) {
        cls = 'tok-bool';
      } else if (/null/.test(match)) {
        cls = 'tok-null';
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

function useCountUp(target, duration, active) {
  const [value, setValue] = React.useState(0);

  React.useEffect(() => {
    if (!active) {
      setValue(0);
      return undefined;
    }
    let raf = 0;
    let start = 0;
    const to = Number(target) || 0;
    const ease = (t) => 1 - Math.pow(1 - t, 3);

    const tick = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(to * ease(t)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, active]);

  return value;
}
