import {
  Activity,
  BarChart3,
  Bot,
  CalendarDays,
  CheckCircle2,
  Clock,
  Fingerprint,
  RefreshCw,
  Repeat,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sigma,
  TrendingUp,
  Webcam
} from 'lucide-react';
import React from 'react';
import { getAdminStats, getVerification } from '../lib/api.js';

export default function AdminPanel() {
  const [stats, setStats] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [updatedAt, setUpdatedAt] = React.useState(null);

  const [query, setQuery] = React.useState('');
  const [lookup, setLookup] = React.useState(null);
  const [lookupError, setLookupError] = React.useState('');
  const [lookupLoading, setLookupLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await getAdminStats());
      setUpdatedAt(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function runLookup(event) {
    event.preventDefault();
    const id = query.trim().toUpperCase();
    if (!id) return;
    setLookupLoading(true);
    setLookupError('');
    setLookup(null);
    try {
      setLookup(await getVerification(id));
    } catch (err) {
      setLookupError(err.message || 'Kayıt bulunamadı.');
    } finally {
      setLookupLoading(false);
    }
  }

  const metrics = [
    { icon: BarChart3, label: 'Toplam doğrulama', value: stats?.total_verifications, tone: 'neutral' },
    { icon: CheckCircle2, label: 'Başarılı', value: stats?.successful_verifications, tone: 'success' },
    { icon: ShieldAlert, label: 'Başarısız', value: stats?.failed_verifications, tone: 'danger' },
    { icon: Sigma, label: 'Ort. Human Score', value: stats?.average_human_score, tone: 'accent' },
    { icon: Activity, label: 'Ort. Deepfake Risk', value: fmtPct(stats?.average_deepfake_risk), tone: 'neutral' },
    { icon: Repeat, label: 'Ort. Replay Risk', value: fmtPct(stats?.average_replay_risk), tone: 'neutral' },
    { icon: Bot, label: 'Bot tespit edildi', value: stats?.bots_detected, tone: 'danger' },
    { icon: Clock, label: 'Son 24 saat', value: stats?.verifications_last_24h, tone: 'accent' },
    { icon: CalendarDays, label: 'Son 7 gün', value: stats?.verifications_last_7d, tone: 'accent' }
  ];

  return (
    <div className="admin-view">
      <section className="admin-header">
        <div>
          <span className="intro-eyebrow"><Webcam size={14} /> Verification Dashboard</span>
          <h1>API Dashboard</h1>
          <p>Yalnızca analiz sonuçları ve risk sinyalleri saklanır. Görüntü verisi tutulmaz.</p>
        </div>
        <div className="admin-refresh">
          <span>Son güncelleme: {updatedAt ? formatTime(updatedAt) : '--'}</span>
          <button className="icon-button" type="button" onClick={load} disabled={loading} aria-label="Yenile" title="Yenile">
            <RefreshCw className={loading ? 'spin' : ''} size={18} />
          </button>
        </div>
      </section>

      {error ? <div className="alert" role="alert">{error}</div> : null}

      <section className="metrics-band" aria-label="Doğrulama özeti">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article className={`metric ${metric.tone}`} key={metric.label}>
              <div>
                <span>{metric.label}</span>
                <strong>{metric.value ?? '--'}</strong>
              </div>
              <Icon size={22} strokeWidth={1.9} />
            </article>
          );
        })}
      </section>

      <section className="lookup-panel">
        <div className="lookup-head">
          <span><Fingerprint size={16} /> Verification ID Sorgula</span>
          <small>Tamamlanan bir doğrulamanın sonucunu ID ile getirin.</small>
        </div>
        <form className="lookup-form" onSubmit={runLookup}>
          <div className="lookup-input">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="TH-XXXX-XXXX"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
          <button type="submit" className="primary" disabled={lookupLoading || !query.trim()}>
            {lookupLoading ? <RefreshCw className="spin" size={16} /> : <Search size={16} />}
            Sorgula
          </button>
        </form>

        {lookupError ? <div className="lookup-result error">{lookupError}</div> : null}
        {lookup ? (
          <div className={`lookup-result ${lookup.verified ? 'ok' : 'bad'}`}>
            <div className="lookup-id">
              <strong>{lookup.verification_id}</strong>
              <span className={`status-cell ${lookup.verified ? 'success' : 'danger'}`}>
                <i />{lookup.verified ? 'Doğrulandı' : 'Başarısız'}
              </span>
            </div>
            <div className="lookup-grid">
              <LookupStat label="Human Score" value={lookup.human_score} />
              <LookupStat label="Confidence" value={fmtPct(lookup.confidence)} />
              <LookupStat label="Eye Tracking" value={fmtPct(lookup.eye_tracking_accuracy)} />
              <LookupStat label="Bot Risk" value={String(lookup.bot_risk || '').toUpperCase()} />
              <LookupStat label="Deepfake" value={fmtPct(lookup.risk?.deepfake_risk)} />
              <LookupStat label="Replay" value={fmtPct(lookup.risk?.replay_attack_risk)} />
              <LookupStat label="Synthetic" value={fmtPct(lookup.risk?.synthetic_face_probability)} />
              <LookupStat label="Zaman" value={formatDate(lookup.timestamp)} />
            </div>
          </div>
        ) : null}
      </section>

      <section className="charts-panel">
        <div className="charts-head">
          <span><TrendingUp size={16} /> Son 7 gün trend</span>
        </div>
        <div className="charts-grid">
          <TrendChart
            title="Günlük doğrulama"
            data={(stats?.trend || []).map((d) => ({ label: d.day, value: d.count, sub: d.verified }))}
            type="bar"
          />
          <TrendChart
            title="Ortalama Human Score"
            data={(stats?.trend || []).map((d) => ({ label: d.day, value: d.average_score }))}
            type="line"
            max={100}
          />
        </div>
      </section>

      <section className="records-panel">
        <div className="records-head">
          <div>
            <h2>Son doğrulamalar</h2>
            <span>{loading ? 'Veriler güncelleniyor' : `${stats?.recent?.length || 0} kayıt`}</span>
          </div>
          <span className="privacy-inline"><ShieldCheck size={15} /> Görüntü verisi içermez</span>
        </div>

        <div className="records-table-wrap">
          <table className="records-table">
            <thead>
              <tr>
                <th>Verification ID</th>
                <th className="numeric">Score</th>
                <th className="numeric">Conf.</th>
                <th>Sonuç</th>
                <th>Liveness</th>
                <th>El</th>
                <th>Göz</th>
                <th className="numeric">Deepfake</th>
                <th>Risk</th>
                <th>Zaman</th>
              </tr>
            </thead>
            <tbody>
              {!loading && !stats?.recent?.length ? (
                <tr>
                  <td colSpan="10" className="empty-cell">
                    <ShieldCheck size={25} />
                    <strong>Henüz doğrulama kaydı yok</strong>
                    <span>İlk tamamlanan oturum burada görünecek.</span>
                  </td>
                </tr>
              ) : null}
              {stats?.recent?.map((row) => (
                <tr key={row.session_id}>
                  <td className="mono" title={row.session_id}>{row.verification_id || `${row.session_id.slice(0, 8)}…`}</td>
                  <td className="numeric score-cell">{row.human_score}</td>
                  <td className="numeric">{fmtPct(row.confidence)}</td>
                  <td><StatusCell tone={row.verified ? 'success' : 'danger'}>{row.verified ? 'Doğrulandı' : 'Başarısız'}</StatusCell></td>
                  <td><StatusCell tone={row.liveness ? 'success' : 'danger'}>{row.liveness ? 'Geçti' : 'Kaldı'}</StatusCell></td>
                  <td><StatusCell tone={row.hand_check === 'passed' ? 'success' : 'danger'}>{checkLabel(row.hand_check)}</StatusCell></td>
                  <td><StatusCell tone={row.eye_check === 'passed' ? 'success' : 'danger'}>{checkLabel(row.eye_check)}</StatusCell></td>
                  <td className="numeric">{fmtPct(row.deepfake_risk)}</td>
                  <td><StatusCell tone={riskTone(row.bot_risk)}>{riskLabel(row.bot_risk)}</StatusCell></td>
                  <td className="date-cell">{formatDate(row.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function TrendChart({ title, data, type, max }) {
  const W = 320;
  const H = 130;
  const pad = { l: 10, r: 10, t: 12, b: 22 };
  const points = data || [];
  const maxVal = Math.max(max || 0, ...points.map((p) => p.value || 0), 1);
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const x = (i) => pad.l + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v) => pad.t + innerH - (v / maxVal) * innerH;
  const dayLabel = (s) => (s ? s.slice(5) : '');

  return (
    <div className="trend-chart">
      <span className="trend-title">{title}</span>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" preserveAspectRatio="xMidYMid meet">
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={pad.l} x2={W - pad.r} y1={pad.t + innerH * (1 - g)} y2={pad.t + innerH * (1 - g)} className="trend-grid-line" />
        ))}
        {type === 'bar'
          ? points.map((p, i) => {
              const bw = innerW / points.length * 0.55;
              const bx = pad.l + (i + 0.5) * (innerW / points.length) - bw / 2;
              const by = y(p.value);
              return (
                <g key={i}>
                  <rect x={bx} y={by} width={bw} height={pad.t + innerH - by} rx="3" className="trend-bar" />
                  <text x={bx + bw / 2} y={H - 6} className="trend-x" textAnchor="middle">{dayLabel(p.label)}</text>
                </g>
              );
            })
          : (
            <>
              <polyline
                className="trend-line"
                fill="none"
                points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
              />
              {points.map((p, i) => (
                <g key={i}>
                  <circle cx={x(i)} cy={y(p.value)} r="3" className="trend-dot" />
                  <text x={x(i)} y={H - 6} className="trend-x" textAnchor="middle">{dayLabel(p.label)}</text>
                </g>
              ))}
            </>
          )}
      </svg>
    </div>
  );
}

function LookupStat({ label, value }) {
  return (
    <div className="lookup-stat">
      <span>{label}</span>
      <strong>{value ?? '--'}</strong>
    </div>
  );
}

function StatusCell({ tone, children }) {
  return <span className={`status-cell ${tone}`}><i />{children}</span>;
}

function fmtPct(value) {
  if (value == null) return '--';
  return `${value}%`;
}

function checkLabel(value) {
  return value === 'passed' ? 'Geçti' : 'Kaldı';
}

function riskLabel(value) {
  return { low: 'Düşük', medium: 'Orta', high: 'Yüksek' }[value] || value || '--';
}

function riskTone(value) {
  return { low: 'success', medium: 'warning', high: 'danger' }[value] || 'neutral';
}

function formatDate(value) {
  if (!value) return '--';
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date(value));
}

function formatTime(value) {
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(value);
}
