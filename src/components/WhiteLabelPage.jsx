import { Check, Palette, RotateCcw, ShieldCheck } from 'lucide-react';
import React from 'react';
import { DEFAULT_WL, getWhiteLabel, saveWhiteLabel } from '../lib/whitelabel.js';

export default function WhiteLabelPage() {
  const [wl, setWl] = React.useState(getWhiteLabel());
  const [saved, setSaved] = React.useState(false);

  function update(patch) {
    setWl((prev) => ({ ...prev, ...patch }));
    setSaved(false);
  }

  function save() {
    saveWhiteLabel(wl);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  function reset() {
    setWl({ ...DEFAULT_WL });
    saveWhiteLabel({ ...DEFAULT_WL });
  }

  return (
    <div className="page whitelabel">
      <section className="page-hero">
        <span className="intro-eyebrow"><Palette size={14} /> White Label</span>
        <h1>Markanıza göre özelleştirin</h1>
        <p>Logo, renk ve alan adınızı uygulayın. Enterprise planlarda "Powered by" gizlenebilir.</p>
      </section>

      <section className="wl-grid">
        <div className="dev-card wl-form">
          <label className="wl-field">
            <span>Marka Adı</span>
            <input value={wl.brand} onChange={(e) => update({ brand: e.target.value })} className="api-key-input" />
          </label>
          <label className="wl-field">
            <span>Logo URL (opsiyonel)</span>
            <input value={wl.logo} onChange={(e) => update({ logo: e.target.value })} placeholder="https://…/logo.svg" className="api-key-input" />
          </label>
          <label className="wl-field">
            <span>Ana Renk</span>
            <div className="wl-color">
              <input type="color" value={wl.color} onChange={(e) => update({ color: e.target.value })} />
              <code>{wl.color}</code>
            </div>
          </label>
          <label className="wl-field">
            <span>Özel Alan Adı</span>
            <input value={wl.domain} onChange={(e) => update({ domain: e.target.value })} placeholder="verify.yourbrand.com" className="api-key-input" />
          </label>
          <label className="wl-toggle">
            <input type="checkbox" checked={wl.poweredBy} onChange={(e) => update({ poweredBy: e.target.checked })} />
            <span>"Powered by TrueHuman" göster</span>
          </label>
          <div className="wl-actions">
            <button className="primary" type="button" onClick={save}>
              {saved ? <Check size={16} /> : <Palette size={16} />} {saved ? 'Uygulandı' : 'Kaydet & Uygula'}
            </button>
            <button className="secondary" type="button" onClick={reset}><RotateCcw size={15} /> Sıfırla</button>
          </div>
        </div>

        <div className="dev-card wl-preview">
          <span className="wl-preview-label">Önizleme</span>
          <div className="wl-preview-app" style={{ '--wl': wl.color }}>
            <div className="wl-preview-bar">
              <span className="wl-preview-brand">
                {wl.logo ? <img src={wl.logo} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <span className="wl-preview-mark" style={{ background: wl.color }}><ShieldCheck size={14} /></span>}
                <strong>{wl.brand || 'Brand'}</strong>
              </span>
              <span className="wl-preview-domain">{wl.domain || 'verify.yourbrand.com'}</span>
            </div>
            <div className="wl-preview-body">
              <div className="wl-preview-badge" style={{ background: wl.color }}>VERIFIED HUMAN</div>
              <div className="wl-preview-score" style={{ color: wl.color }}>94</div>
              <button className="wl-preview-btn" style={{ background: wl.color }} type="button">Start Verification</button>
            </div>
            {wl.poweredBy ? <div className="wl-preview-foot">Powered by TrueHuman</div> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
