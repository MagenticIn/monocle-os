import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './lib/api';
import { AppContext, type Registry } from './lib/app-context';
import { TourProvider, useTourCommands } from './components/tour/TourEngine';
import { TourOverlay, TourLauncher } from './components/tour/TourOverlay';
import { Dashboards } from './pages/Dashboards';
import { DashboardView } from './pages/DashboardView';
import { Studio } from './pages/Studio';
import { DataExplorer } from './pages/DataExplorer';
import { Activity } from './pages/Activity';

export function App() {
  const [registry, setRegistry] = useState<Registry | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    api.registry().then(setRegistry).catch((e) => setFailed(e.message));
  }, []);

  if (failed) {
    return (
      <div className="boot">
        <h1>The API is not answering</h1>
        <p className="secondary">{failed}</p>
        <p className="secondary">Start it from <code>dashboard-builder/</code> with <code>bun run dev:server</code>, then reload.</p>
      </div>
    );
  }
  if (!registry) return <div className="boot"><p className="muted">Loading…</p></div>;

  return (
    <TourProvider>
      <Shell registry={registry} />
      <TourOverlay />
    </TourProvider>
  );
}

function Shell({ registry }: { registry: Registry }) {
  const navigate = useNavigate();
  const [role, setRoleState] = useState(() => localStorage.getItem('role') ?? 'credit');
  const [tutorials, setTutorials] = useState<any[]>([]);
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: string }[]>([]);

  useEffect(() => { api.tutorials().then((r) => setTutorials(r.tutorials)).catch(() => {}); }, []);

  const setRole = useCallback((r: string) => {
    setRoleState(r);
    localStorage.setItem('role', r);
  }, []);

  const toast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const value = useMemo(() => ({ role, setRole, registry, toast }), [role, setRole, registry, toast]);

  return (
    <AppContext.Provider value={value}>
      <AppCommands />
      <div className="shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">Dashboard Builder</span>
            <span className="brand-sub">Monocle OS</span>
          </div>

          <nav className="nav">
            <NavLink to="/dashboards" className={({ isActive }) => isActive ? 'on' : ''} data-tour="nav-dashboards">Dashboards</NavLink>
            <NavLink to="/studio" className={({ isActive }) => isActive ? 'on' : ''} data-tour="nav-studio">Studio</NavLink>
            <NavLink to="/data" className={({ isActive }) => isActive ? 'on' : ''} data-tour="nav-data">Data</NavLink>
            <NavLink to="/activity" className={({ isActive }) => isActive ? 'on' : ''} data-tour="nav-activity">Activity</NavLink>
          </nav>

          <div className="topbar-right">
            <div className="field" data-tour="role-select">
              <label htmlFor="role">Looking as</label>
              <select id="role" className="control" value={role} onChange={(e) => setRole(e.target.value)}>
                {registry.roles.map((r) => <option key={r.key} value={r.key}>{r.label} — {r.blurb}</option>)}
              </select>
            </div>
            <TourLauncher tutorials={tutorials} />
          </div>
        </header>

        <main className="main">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboards" replace />} />
            <Route path="/dashboards" element={<Dashboards />} />
            <Route path="/dashboards/:key" element={<DashboardView />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/studio/:key" element={<Studio />} />
            <Route path="/data" element={<DataExplorer />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="*" element={<div className="page"><div className="empty">No such page.</div></div>} />
          </Routes>
        </main>
      </div>

      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.message}</div>)}
      </div>
    </AppContext.Provider>
  );
}

/** App-level tour commands — the ones that are not a page's to own. */
function AppCommands() {
  const navigate = useNavigate();
  useTourCommands({
    'app.navigate': ({ to }: { to: string }) => { navigate(to); },
    'app.resetTour': async () => { await api.resetTour(); navigate('/dashboards'); },
  });
  return null;
}
