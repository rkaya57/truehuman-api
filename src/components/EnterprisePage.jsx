import {
  ArrowRight,
  Boxes,
  Building2,
  Coins,
  Gamepad2,
  ShieldCheck,
  Store,
  Users,
  ClipboardList
} from 'lucide-react';

const SECTORS = [
  { icon: Coins, title: 'Web3 Projects', text: 'Airdrop ve token dağıtımlarında sybil/bot filtreleme, cüzdan başına gerçek insan doğrulaması.' },
  { icon: Gamepad2, title: 'Gaming Platforms', text: 'Çoklu hesap ve bot farm tespiti; adil eşleşme ve ödül sistemleri için human scoring.' },
  { icon: Store, title: 'Marketplaces', text: 'Sahte hesap ve dolandırıcılık önleme, satıcı/alıcı ön doğrulaması.' },
  { icon: ClipboardList, title: 'Survey Companies', text: 'Anket katılımcılarında bot ve tekrar gönderim filtreleme, veri kalitesi.' },
  { icon: Users, title: 'Community Platforms', text: 'Topluluk üyeliği doğrulama, spam ve sahte etkileşim azaltma.' }
];

const API_EXAMPLE = `// 1) Oturum başlat
const s = await fetch("https://api.truehuman.io/api/session/start", {
  method: "POST",
  headers: { "Authorization": "Bearer YOUR_API_KEY" }
}).then(r => r.json());

// 2) Tarayıcıda doğrulama tamamlandıktan sonra sonucu al
const result = await fetch("https://api.truehuman.io/api/session/verify/" + verificationId, {
  headers: { "Authorization": "Bearer YOUR_API_KEY" }
}).then(r => r.json());

if (result.verified && result.bot_risk === "low") {
  grantAccess(user);
}`;

export default function EnterprisePage({ onNavigate }) {
  return (
    <div className="page enterprise">
      <section className="page-hero">
        <span className="intro-eyebrow"><Building2 size={14} /> Enterprise Solutions</span>
        <h1>Ölçeklenebilir insan doğrulama altyapısı</h1>
        <p>
          Web3, oyun, pazar yeri ve topluluk platformları için bot, deepfake ve çoklu hesap
          riskini tek API ile yönetin. Gizlilik öncelikli, cihaz üzerinde analiz.
        </p>
        <div className="hero-cta">
          <button className="primary" type="button" onClick={() => onNavigate('#developers')}>
            API'yi İncele <ArrowRight size={17} />
          </button>
          <button className="secondary" type="button" onClick={() => onNavigate('#verify')}>
            Canlı Demo
          </button>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Boxes size={14} /> Use Cases</span>
          <h2>Sektör çözümleri</h2>
        </div>
        <div className="feature-grid">
          {SECTORS.map(({ icon: Icon, title, text }) => (
            <article className="feature-card" key={title}>
              <div className="feature-icon"><Icon size={20} /></div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><ShieldCheck size={14} /> Integration</span>
          <h2>Birkaç satırla entegrasyon</h2>
        </div>
        <div className="code-card">
          <div className="code-card-head"><span>JavaScript</span></div>
          <pre className="code-block"><code>{API_EXAMPLE}</code></pre>
        </div>
      </section>

      <section className="stat-band">
        <div className="stat-band-item"><strong>&lt; 15s</strong><span>Ortalama doğrulama süresi</span></div>
        <div className="stat-band-item"><strong>0</strong><span>Sunucuda saklanan görüntü</span></div>
        <div className="stat-band-item"><strong>6+</strong><span>Risk sinyali tek yanıtta</span></div>
        <div className="stat-band-item"><strong>100%</strong><span>On-device analiz</span></div>
      </section>
    </div>
  );
}
