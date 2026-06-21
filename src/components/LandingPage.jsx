import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Building2,
  Calculator,
  Cpu,
  Eye,
  Fingerprint,
  Gauge,
  Hand,
  LineChart,
  Lock,
  PlayCircle,
  ScanFace,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap
} from 'lucide-react';
import React from 'react';

export default function LandingPage({ onNavigate }) {
  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <span className="intro-eyebrow"><Sparkles size={14} /> Proof of Humanity for the AI Era</span>
          <h1 className="hero-title">
            Stop Bots.<br />
            <span className="hero-accent">Verify Humans.</span>
          </h1>
          <p className="hero-tagline">Proof of Humanity for the AI Era</p>
          <p className="hero-sub">
            AI destekli liveness doğrulama, deepfake tespiti ve human scoring.
            Tek bir akışta gerçek insanları saniyeler içinde doğrulayın — kamera verisi cihazdan asla çıkmaz.
          </p>
          <div className="hero-cta">
            <button className="primary" type="button" onClick={() => onNavigate('#verify')}>
              <PlayCircle size={19} /> Start Verification
            </button>
            <button className="secondary" type="button" onClick={() => onNavigate('#enterprise')}>
              Book Demo <ArrowRight size={17} />
            </button>
          </div>
          <div className="hero-badges">
            <span><ShieldCheck size={15} /> Deepfake Detection</span>
            <span><Lock size={15} /> Privacy First</span>
            <span><Cpu size={15} /> Local Processing</span>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-card glass-float">
            <div className="hero-card-head">
              <ScanFace size={18} />
              <span>Live Verification</span>
              <i className="dot-live" />
            </div>
            <div className="hero-score">
              <div className="hero-ring">
                <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" className="gauge-track" /><circle cx="60" cy="60" r="50" className="gauge-progress" stroke="url(#hgrad)" strokeDasharray="295 314" transform="rotate(-90 60 60)" /><defs><linearGradient id="hgrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#22e3a5" /><stop offset="100%" stopColor="#38e8ff" /></linearGradient></defs></svg>
                <div className="hero-ring-center"><strong>94</strong><span>Human Score</span></div>
              </div>
              <div className="hero-card-rows">
                <span><i className="ok" /> Hand Detection</span>
                <span><i className="ok" /> Eye Tracking</span>
                <span><i className="ok" /> Liveness</span>
                <span className="hero-secure"><ShieldCheck size={13} /> SECURE</span>
              </div>
            </div>
          </div>
          <div className="hero-glow" />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Gauge size={14} /> How It Works</span>
          <h2>Dört adımda insan doğrulama</h2>
        </div>
        <div className="step-grid">
          <StepCard n="1" icon={Hand} title="Hand Verification" text="Rastgele el jesti (OK, V, yumruk) ile gerçek zamanlı el landmark analizi." />
          <StepCard n="2" icon={Eye} title="Eye Tracking" text="Mavi noktayı gözle takip; bakış yönü, doğruluk ve tepki süresi ölçülür." />
          <StepCard n="3" icon={BrainCircuit} title="AI Analysis" text="Deepfake, replay ve sentetik yüz riskleri cihaz üzerinde hesaplanır." />
          <StepCard n="4" icon={Gauge} title="Human Score" text="Tüm sinyaller tek, açıklanabilir bir skora ve Verification ID'ye dönüşür." />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Zap size={14} /> Features</span>
          <h2>Üretime hazır doğrulama altyapısı</h2>
        </div>
        <div className="feature-grid">
          <FeatureCard icon={ScanFace} title="Deepfake Detection" text="Mikro hareket, derinlik ve varyans sinyallerinden deepfake olasılığı." />
          <FeatureCard icon={Fingerprint} title="Replay Attack Detection" text="Yinelenen kare, ekran tekdüzeliği ve moire belirtileriyle tekrar saldırısı tespiti." />
          <FeatureCard icon={Lock} title="Privacy First" text="Kamera görüntüsü tarayıcıdan çıkmaz; sıfır görüntü saklama, GDPR dostu." />
          <FeatureCard icon={Cpu} title="Local Processing" text="Tüm görüntü analizi MediaPipe ile cihaz üzerinde (on-device) çalışır." />
          <FeatureCard icon={Gauge} title="Human Scoring API" text="0–100 Human Score, confidence ve risk skorlarını JSON API ile entegre edin." />
          <FeatureCard icon={ShieldCheck} title="Bot & Multi-Account" text="Bot riski, device trust ve çoklu hesap riski tek yanıtta." />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Sparkles size={14} /> Built For</span>
          <h2>Üç hedef kitle, tek platform</h2>
        </div>
        <div className="audience-grid">
          <AudienceCard
            icon={BookOpen}
            title="Developers"
            text="REST API, webhooks ve JS/Python/cURL SDK ile dakikalar içinde entegrasyon."
            cta="View Docs"
            onClick={() => onNavigate('#developers')}
          />
          <AudienceCard
            icon={Building2}
            title="Enterprises"
            text="Web3, oyun ve pazar yerleri için ölçeklenebilir bot & deepfake koruması."
            cta="Book Demo"
            onClick={() => onNavigate('#enterprise')}
            featured
          />
          <AudienceCard
            icon={TrendingUp}
            title="Investors"
            text="AI ajan patlamasıyla büyüyen kimlik doğrulama pazarında konumlanma."
            cta="Market Opportunity"
            onClick={() => document.getElementById('investors')?.scrollIntoView({ behavior: 'smooth' })}
          />
        </div>
      </section>

      <RoiCalculator />

      <section className="section" id="investors">
        <div className="section-head">
          <span className="intro-eyebrow"><LineChart size={14} /> Investor Mode</span>
          <h2>Market Opportunity</h2>
        </div>
        <div className="market-grid">
          <MarketCard value="$18.6B" label="Identity Verification Market (2025)" sub="~16% CAGR" />
          <MarketCard value="$12.4B" label="Fraud Prevention Market" sub="Bot & sentetik kimlik odaklı" />
          <MarketCard value="↑ 10x" label="AI Agent Growth" sub="Otomasyon kaynaklı bot trafiği artışı" />
          <MarketCard value="$40B+" label="Toplam Adreslenebilir Pazar (TAM)" sub="Kimlik + fraud + proof-of-humanity" />
        </div>
        <p className="market-note">
          Yapay zekâ ajanlarının yaygınlaşmasıyla "gerçek insan" doğrulaması, internet altyapısının
          temel katmanı haline geliyor. TrueHuman bu katmanı gizlilik öncelikli ve geliştirici dostu sunar.
        </p>
      </section>

      <section className="cta-band">
        <div>
          <h2>Bu bir CAPTCHA değil.</h2>
          <p>Dünyanın yapay zekâ çağındaki insan doğrulama altyapısı.</p>
        </div>
        <div className="hero-cta">
          <button className="primary" type="button" onClick={() => onNavigate('#verify')}>
            <PlayCircle size={19} /> Hemen Dene
          </button>
          <button className="secondary" type="button" onClick={() => onNavigate('#developers')}>
            API Dokümantasyonu <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </div>
  );
}

function AudienceCard({ icon: Icon, title, text, cta, onClick, featured }) {
  return (
    <article className={`audience-card ${featured ? 'featured' : ''}`}>
      <div className="audience-icon"><Icon size={22} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
      <button type="button" className="audience-cta" onClick={onClick}>
        {cta} <ArrowRight size={15} />
      </button>
    </article>
  );
}

function MarketCard({ value, label, sub }) {
  return (
    <article className="market-card">
      <strong>{value}</strong>
      <span>{label}</span>
      <small>{sub}</small>
    </article>
  );
}

function RoiCalculator() {
  const [users, setUsers] = React.useState(50000);
  const [botRate, setBotRate] = React.useState(18);
  const [cost, setCost] = React.useState(12);

  const fraudAccounts = Math.round((users * botRate) / 100);
  const monthlyLoss = fraudAccounts * cost;
  const monthlySavings = Math.round(monthlyLoss * 0.85);
  const annualSavings = monthlySavings * 12;
  const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

  return (
    <section className="section">
      <div className="section-head">
        <span className="intro-eyebrow"><Calculator size={14} /> ROI Calculator</span>
        <h2>Tahmini fraud tasarrufunuz</h2>
      </div>
      <div className="roi-card">
        <div className="roi-inputs">
          <RoiInput label="Monthly Users" value={users} min={1000} max={1000000} step={1000} onChange={setUsers} format={(v) => v.toLocaleString('en-US')} />
          <RoiInput label="Estimated Bot Rate (%)" value={botRate} min={1} max={60} step={1} onChange={setBotRate} format={(v) => `${v}%`} />
          <RoiInput label="Cost Per Fraud Account ($)" value={cost} min={1} max={200} step={1} onChange={setCost} format={(v) => `$${v}`} />
        </div>
        <div className="roi-output">
          <div className="roi-row"><span>Estimated Fraud Loss</span><b>{money(monthlyLoss)}/mo</b></div>
          <div className="roi-row highlight"><span>Estimated Savings</span><b>{money(monthlySavings)}/mo</b></div>
          <div className="roi-row total"><span>Annual Savings</span><b>{money(annualSavings)}</b></div>
          <p className="roi-note">~%85 bot/fraud engelleme varsayımıyla tahmini değerlerdir.</p>
        </div>
      </div>
    </section>
  );
}

function RoiInput({ label, value, min, max, step, onChange, format }) {
  return (
    <label className="roi-input">
      <span>{label}</span>
      <strong>{format(value)}</strong>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function StepCard({ n, icon: Icon, title, text }) {
  return (
    <article className="step-card">
      <div className="step-card-top">
        <span className="step-num">{n}</span>
        <Icon size={22} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}

function FeatureCard({ icon: Icon, title, text }) {
  return (
    <article className="feature-card">
      <div className="feature-icon"><Icon size={20} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}
