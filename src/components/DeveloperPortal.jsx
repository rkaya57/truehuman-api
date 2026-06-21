import { BookOpen, Check, Copy, KeyRound, Play, Send, Terminal, Webhook } from 'lucide-react';
import React from 'react';
import { createApiKey, listApiKeys, runPlayground, saveWebhook, testWebhook } from '../lib/api.js';

const ENDPOINTS = [
  { method: 'POST', path: '/api/session/start', desc: 'Yeni doğrulama oturumu başlatır ve görev setini döndürür.' },
  { method: 'POST', path: '/api/session/complete', desc: 'Tarayıcı analiz sinyallerini gönderir, Human Score + risk üretir.' },
  { method: 'GET', path: '/api/session/verify/:id', desc: 'Verification ID ile doğrulama sonucunu sorgular.' },
  { method: 'GET', path: '/api/admin/stats', desc: 'Toplu istatistikler ve trend verisi.' }
];

const PLAYGROUND = [
  { id: 'start', method: 'POST', path: '/api/session/start', needsId: false },
  { id: 'stats', method: 'GET', path: '/api/admin/stats', needsId: false },
  { id: 'verify', method: 'GET', path: '/api/session/verify/:id', needsId: true }
];

const WEBHOOK_EVENTS = ['verification.completed', 'verification.failed', 'verification.review_required', 'verification.high_risk'];

const SNIPPETS = {
  JavaScript: `import fetch from "node-fetch";

const API = "https://api.truehuman.io";
const KEY = process.env.TRUEHUMAN_API_KEY;

const res = await fetch(\`\${API}/api/session/verify/\${verificationId}\`, {
  headers: { Authorization: \`Bearer \${KEY}\` }
});
const data = await res.json();

console.log(data.verified, data.human_score, data.trust_level);`,
  Python: `import os, requests

API = "https://api.truehuman.io"
KEY = os.environ["TRUEHUMAN_API_KEY"]

res = requests.get(
    f"{API}/api/session/verify/{verification_id}",
    headers={"Authorization": f"Bearer {KEY}"},
)
data = res.json()

print(data["verified"], data["human_score"], data["trust_level"])`,
  cURL: `curl -X GET \\
  "https://api.truehuman.io/api/session/verify/TH-VB97-MQ4K" \\
  -H "Authorization: Bearer $TRUEHUMAN_API_KEY"`
};

export default function DeveloperPortal() {
  const [apiKey, setApiKey] = React.useState('');
  const [keys, setKeys] = React.useState([]);
  const [lang, setLang] = React.useState('JavaScript');
  const [copied, setCopied] = React.useState('');

  const [pg, setPg] = React.useState('start');
  const [pgId, setPgId] = React.useState('');
  const [pgResponse, setPgResponse] = React.useState('');
  const [pgLoading, setPgLoading] = React.useState(false);

  const [hookUrl, setHookUrl] = React.useState('');
  const [hookEvent, setHookEvent] = React.useState(WEBHOOK_EVENTS[0]);
  const [hookResult, setHookResult] = React.useState('');
  const [hookLoading, setHookLoading] = React.useState(false);

  React.useEffect(() => {
    listApiKeys().then((d) => setKeys(d.keys || [])).catch(() => {});
  }, []);

  async function generateKey() {
    try {
      const created = await createApiKey('dashboard');
      setApiKey(created.key);
      const d = await listApiKeys();
      setKeys(d.keys || []);
    } catch {
      setApiKey('');
    }
  }

  async function copy(text, tag) {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(tag);
      window.setTimeout(() => setCopied(''), 1500);
    } catch {
      /* yoksay */
    }
  }

  async function runRequest() {
    const ep = PLAYGROUND.find((e) => e.id === pg);
    if (!ep) return;
    const path = ep.needsId ? ep.path.replace(':id', encodeURIComponent(pgId || 'TH-XXXX-XXXX')) : ep.path;
    setPgLoading(true);
    setPgResponse('');
    try {
      const data = await runPlayground(ep.method, path);
      setPgResponse(JSON.stringify(data, null, 2));
    } catch (err) {
      setPgResponse(JSON.stringify({ error: String(err?.message || err) }, null, 2));
    } finally {
      setPgLoading(false);
    }
  }

  async function sendWebhookTest() {
    setHookLoading(true);
    setHookResult('');
    try {
      const data = await testWebhook(hookUrl, hookEvent);
      setHookResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setHookResult(JSON.stringify({ error: String(err?.message || err) }, null, 2));
    } finally {
      setHookLoading(false);
    }
  }

  async function registerWebhook() {
    try {
      await saveWebhook({ url: hookUrl, events: [hookEvent] });
      setHookResult(JSON.stringify({ saved: true, url: hookUrl, events: [hookEvent] }, null, 2));
    } catch (err) {
      setHookResult(JSON.stringify({ error: String(err?.message || err) }, null, 2));
    }
  }

  const currentEp = PLAYGROUND.find((e) => e.id === pg);

  return (
    <div className="page developer">
      <section className="page-hero">
        <span className="intro-eyebrow"><BookOpen size={14} /> Developer Portal</span>
        <h1>API & SDK Dokümantasyonu</h1>
        <p>API anahtarı oluşturun, uç noktaları test edin ve birkaç satırla entegre edin.</p>
      </section>

      <section className="dev-grid">
        <div className="dev-card api-key-card">
          <div className="dev-card-head"><KeyRound size={17} /> API Key</div>
          <p className="dev-card-sub">Test anahtarı üretin. Anahtar yalnızca bir kez gösterilir.</p>
          <div className="api-key-row">
            <input readOnly value={apiKey} placeholder="th_live_••••••••••••••••" className="api-key-input" />
            {apiKey ? (
              <button className="vid-copy" type="button" onClick={() => copy(apiKey, 'key')}>
                {copied === 'key' ? <Check size={15} /> : <Copy size={15} />}
                {copied === 'key' ? 'Kopyalandı' : 'Kopyala'}
              </button>
            ) : null}
          </div>
          <button className="primary" type="button" onClick={generateKey}>
            <KeyRound size={17} /> API Key Oluştur
          </button>
          {keys.length ? (
            <div className="key-list">
              {keys.map((k) => (
                <div className="key-row" key={k.id}>
                  <code>{k.key_prefix}…</code>
                  <span>{k.label}</span>
                  <small>{k.usage_count} istek</small>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="dev-card endpoints-card">
          <div className="dev-card-head"><Terminal size={17} /> Endpoints</div>
          <div className="endpoint-list">
            {ENDPOINTS.map((e) => (
              <div className="endpoint-row" key={e.path}>
                <span className={`method ${e.method.toLowerCase()}`}>{e.method}</span>
                <code>{e.path}</code>
                <small>{e.desc}</small>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Play size={14} /> API Playground</span>
          <h2>Canlı uç nokta testi</h2>
        </div>
        <div className="playground">
          <div className="playground-controls">
            <select value={pg} onChange={(e) => setPg(e.target.value)} className="pg-select">
              {PLAYGROUND.map((e) => (
                <option key={e.id} value={e.id}>{e.method} {e.path}</option>
              ))}
            </select>
            {currentEp?.needsId ? (
              <input
                className="pg-id"
                placeholder="TH-XXXX-XXXX"
                value={pgId}
                onChange={(e) => setPgId(e.target.value.toUpperCase())}
              />
            ) : null}
            <button className="primary" type="button" onClick={runRequest} disabled={pgLoading}>
              <Send size={16} /> {pgLoading ? 'Gönderiliyor…' : 'Send Request'}
            </button>
          </div>
          <pre className="code-block pg-response">{pgResponse || '// Response burada görünecek'}</pre>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Webhook size={14} /> Webhooks</span>
          <h2>Olay bildirimleri</h2>
        </div>
        <div className="dev-card">
          <div className="webhook-form">
            <input
              className="api-key-input"
              placeholder="https://your-app.com/webhooks/truehuman"
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
            />
            <select value={hookEvent} onChange={(e) => setHookEvent(e.target.value)} className="pg-select">
              {WEBHOOK_EVENTS.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
            </select>
            <button className="secondary" type="button" onClick={registerWebhook} disabled={!hookUrl}>Kaydet</button>
            <button className="primary" type="button" onClick={sendWebhookTest} disabled={!hookUrl || hookLoading}>
              <Send size={16} /> {hookLoading ? 'Test ediliyor…' : 'Test Et'}
            </button>
          </div>
          {hookResult ? <pre className="code-block">{hookResult}</pre> : null}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="intro-eyebrow"><Terminal size={14} /> SDK Examples</span>
          <h2>Hızlı başlangıç</h2>
        </div>
        <div className="code-card">
          <div className="code-card-head code-tabs">
            <div className="tabs">
              {Object.keys(SNIPPETS).map((k) => (
                <button key={k} type="button" className={lang === k ? 'tab active' : 'tab'} onClick={() => setLang(k)}>
                  {k}
                </button>
              ))}
            </div>
            <button className="vid-copy" type="button" onClick={() => copy(SNIPPETS[lang], 'code')}>
              {copied === 'code' ? <Check size={15} /> : <Copy size={15} />}
              {copied === 'code' ? 'Kopyalandı' : 'Kopyala'}
            </button>
          </div>
          <pre className="code-block"><code>{SNIPPETS[lang]}</code></pre>
        </div>
      </section>
    </div>
  );
}
