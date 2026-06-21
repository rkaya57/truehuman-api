import { Activity, CheckCircle2, Database, Server, Webhook } from 'lucide-react';

const SERVICES = [
  { icon: Server, name: 'API', status: 'Operational', uptime: '99.98%' },
  { icon: Activity, name: 'Verification Service', status: 'Operational', uptime: '99.97%' },
  { icon: Database, name: 'Database', status: 'Operational', uptime: '99.99%' },
  { icon: Webhook, name: 'Webhook Delivery', status: 'Operational', uptime: '99.95%' }
];

// 90 günlük uptime barları (deterministik, demo amaçlı: çok az kısmi kesinti).
function buildDays() {
  const days = [];
  for (let i = 89; i >= 0; i -= 1) {
    const state = i === 41 || i === 12 ? 'partial' : 'up';
    days.push(state);
  }
  return days;
}

export default function StatusPage() {
  const days = buildDays();
  return (
    <div className="page status-page">
      <section className="page-hero">
        <span className="intro-eyebrow"><Activity size={14} /> System Status</span>
        <h1>All Systems Operational</h1>
        <p>Son 90 günde %99.98 uptime. Tüm servisler çalışıyor.</p>
      </section>

      <section className="status-banner">
        <CheckCircle2 size={20} />
        <strong>99.98% Uptime</strong>
        <span>Last 90 days</span>
      </section>

      <section className="status-services">
        {SERVICES.map(({ icon: Icon, name, status, uptime }) => (
          <article className="status-service" key={name}>
            <div className="status-service-head">
              <span className="status-service-name"><Icon size={17} /> {name}</span>
              <span className="status-pill"><i /> {status}</span>
            </div>
            <div className="uptime-bars" aria-hidden="true">
              {days.map((s, i) => <i key={i} className={`uptime-bar ${s}`} />)}
            </div>
            <div className="uptime-foot">
              <span>90 gün önce</span>
              <span>{uptime} uptime</span>
              <span>Bugün</span>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
