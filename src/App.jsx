import React from 'react';
import { Activity, BookOpen, Building2, LayoutDashboard, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import AdminPanel from './components/AdminPanel.jsx';
import VerificationScreen from './components/VerificationScreen.jsx';
import LandingPage from './components/LandingPage.jsx';
import EnterprisePage from './components/EnterprisePage.jsx';
import DeveloperPortal from './components/DeveloperPortal.jsx';
import OrganizationDashboard from './components/OrganizationDashboard.jsx';
import StatusPage from './components/StatusPage.jsx';
import WhiteLabelPage from './components/WhiteLabelPage.jsx';
import { applyWhiteLabel, getWhiteLabel } from './lib/whitelabel.js';

const ROUTES = {
  '': 'home',
  '#home': 'home',
  '#verify': 'verify',
  '#enterprise': 'enterprise',
  '#developers': 'developers',
  '#dashboard': 'dashboard',
  '#admin': 'dashboard',
  '#organization': 'organization',
  '#status': 'status',
  '#whitelabel': 'whitelabel'
};

const NAV = [
  { key: 'home', label: 'Ana Sayfa', hash: '#home', icon: Sparkles },
  { key: 'verify', label: 'Doğrulama', hash: '#verify', icon: Activity },
  { key: 'enterprise', label: 'Enterprise', hash: '#enterprise', icon: Building2 },
  { key: 'developers', label: 'Developers', hash: '#developers', icon: BookOpen },
  { key: 'dashboard', label: 'Dashboard', hash: '#dashboard', icon: LayoutDashboard }
];

export default function App() {
  const [view, navigate] = useHashRoute();
  const [theme, toggleTheme] = useTheme();
  const wl = React.useMemo(() => getWhiteLabel(), []);

  React.useEffect(() => {
    applyWhiteLabel();
  }, []);

  return (
    <div className="app-shell">
      <div className="bg-aurora" aria-hidden="true" />
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" type="button" onClick={() => navigate('#home')} aria-label="TrueHuman ana sayfa">
            <div className="brand-mark" aria-hidden="true">
              <ShieldCheck size={22} strokeWidth={2.2} />
            </div>
            <strong>{wl.brand || 'TrueHuman'}</strong>
            <span className="brand-divider" aria-hidden="true" />
            <span className="brand-product">Proof of Humanity for the AI Era</span>
          </button>

          <nav className="topnav" aria-label="Ana görünüm">
            {NAV.map(({ key, label, hash, icon: Icon }) => (
              <button
                key={key}
                className={view === key ? 'nav-button active' : 'nav-button'}
                onClick={() => navigate(hash)}
                type="button"
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>

          <div className="topbar-right">
            <button className="ghost-cta" type="button" onClick={() => navigate('#verify')}>
              Start Verification
            </button>
            <button
              className="theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aydınlık moda geç' : 'Koyu moda geç'}
              title={theme === 'dark' ? 'Aydınlık mod' : 'Koyu mod'}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {view === 'home' ? <LandingPage onNavigate={navigate} /> : null}
        {view === 'verify' ? <VerificationScreen /> : null}
        {view === 'enterprise' ? <EnterprisePage onNavigate={navigate} /> : null}
        {view === 'developers' ? <DeveloperPortal /> : null}
        {view === 'dashboard' ? <AdminPanel /> : null}
        {view === 'organization' ? <OrganizationDashboard /> : null}
        {view === 'status' ? <StatusPage /> : null}
        {view === 'whitelabel' ? <WhiteLabelPage /> : null}
      </main>

      <footer className="app-footer">
        <span><ShieldCheck size={16} /> {wl.brand || 'TrueHuman'} · Proof of Humanity for the AI Era</span>
        <nav className="footer-nav" aria-label="Diğer sayfalar">
          <button type="button" onClick={() => navigate('#organization')}>Organization</button>
          <button type="button" onClick={() => navigate('#status')}>Status</button>
          <button type="button" onClick={() => navigate('#whitelabel')}>White Label</button>
          <button type="button" onClick={() => navigate('#developers')}>Developers</button>
        </nav>
        <span className="footer-disclaimer">Research preview · On-device, heuristic risk scoring · No biometric storage</span>
      </footer>
    </div>
  );
}

function useHashRoute() {
  const resolve = () => ROUTES[window.location.hash] ?? 'home';
  const [view, setView] = React.useState(resolve);

  React.useEffect(() => {
    const onHashChange = () => {
      setView(resolve());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = React.useCallback((hash) => {
    if (window.location.hash === hash) {
      setView(ROUTES[hash] ?? 'home');
    } else {
      window.location.hash = hash;
    }
  }, []);

  return [view, navigate];
}

function useTheme() {
  const [theme, setTheme] = React.useState(() => {
    try {
      return localStorage.getItem('th-theme') || 'dark';
    } catch {
      return 'dark';
    }
  });

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('th-theme', theme);
    } catch {
      /* localStorage yoksa sessiz geç */
    }
  }, [theme]);

  const toggle = React.useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return [theme, toggle];
}
