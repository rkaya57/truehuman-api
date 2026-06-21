import { AlertTriangle, Ban, Bot, CheckCircle2, Gauge, RefreshCw, ShieldAlert, Users } from 'lucide-react';
import React from 'react';
import { getOrgStats } from '../lib/api.js';

export default function OrganizationDashboard() {
  const [stats, setStats] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await getOrgStats());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const cards = [
    { icon: CheckCircle2, label: 'Verified Users', value: stats?.verified_users, tone: 'success' },
    { icon: Bot, label: 'Bot Attempts', value: stats?.bot_attempts, tone: 'danger' },
    { icon: Ban, label: 'Blocked Users', value: stats?.blocked_users, tone: 'danger' },
    { icon: Gauge, label: 'Average Trust Score', value: stats?.average_trust_score, tone: 'accent' },
    { icon: ShieldAlert, label: 'Deepfake Alerts', value: stats?.deepfake_alerts, tone: 'danger' },
    { icon: AlertTriangle, label: 'Replay Alerts', value: stats?.replay_alerts, tone: 'danger' }
  ];

  return (
    <div className="admin-view">
      <section className="admin-header">
        <div>
          <span className="intro-eyebrow"><Users size={14} /> Organization Dashboard</span>
          <h1>Bugün</h1>
          <p>Kurumunuzun günlük doğrulama ve tehdit özeti.</p>
        </div>
        <button className="icon-button" type="button" onClick={load} disabled={loading} title="Yenile">
          <RefreshCw className={loading ? 'spin' : ''} size={18} />
        </button>
      </section>

      {error ? <div className="alert" role="alert">{error}</div> : null}

      <section className="metrics-band">
        {cards.map(({ icon: Icon, label, value, tone }) => (
          <article className={`metric ${tone}`} key={label}>
            <div>
              <span>{label}</span>
              <strong>{value ?? '--'}</strong>
            </div>
            <Icon size={22} strokeWidth={1.9} />
          </article>
        ))}
      </section>

      <section className="charts-panel">
        <div className="charts-head"><span>Son 14 gün — doğrulama & bot trafiği</span></div>
        <OrgTrend trend={stats?.trend || []} />
      </section>
    </div>
  );
}

function OrgTrend({ trend }) {
  const W = 680;
  const H = 180;
  const pad = { l: 16, r: 16, t: 14, b: 24 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const max = Math.max(1, ...trend.map((d) => d.count));
  const bw = trend.length ? (innerW / trend.length) * 0.6 : 0;
  const x = (i) => pad.l + (i + 0.5) * (innerW / Math.max(trend.length, 1));
  const y = (v) => pad.t + innerH - (v / max) * innerH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" preserveAspectRatio="xMidYMid meet">
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <line key={g} x1={pad.l} x2={W - pad.r} y1={pad.t + innerH * (1 - g)} y2={pad.t + innerH * (1 - g)} className="trend-grid-line" />
      ))}
      {trend.map((d, i) => (
        <g key={i}>
          <rect x={x(i) - bw / 2} y={y(d.count)} width={bw} height={pad.t + innerH - y(d.count)} rx="3" className="trend-bar" />
          {d.bots ? (
            <rect x={x(i) - bw / 2} y={y(d.bots)} width={bw} height={pad.t + innerH - y(d.bots)} rx="3" className="trend-bar-bots" />
          ) : null}
          {i % 2 === 0 ? <text x={x(i)} y={H - 7} className="trend-x" textAnchor="middle">{d.day.slice(5)}</text> : null}
        </g>
      ))}
    </svg>
  );
}
