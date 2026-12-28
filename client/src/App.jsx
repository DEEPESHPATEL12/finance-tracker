import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { DataProvider, useData } from './data.jsx';
import { DialogProvider, useDialogs } from './forms/dialogs.jsx';
import { Activity } from './pages/Activity.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { Home } from './pages/Home.jsx';
import { Settings } from './pages/Settings.jsx';
import { Wallets } from './pages/Wallets.jsx';
import { Button, Skeleton } from './ui/basics.jsx';
import { Icon } from './ui/Icon.jsx';
import { ToastProvider } from './ui/Toasts.jsx';

// Chart.js is only downloaded when someone opens Analytics.
const Analytics = lazy(() => import('./pages/Analytics.jsx'));

const PAGES = [['/', 'home', 'Home'], ['/analytics', 'chart', 'Analytics'], ['/wallets', 'wallet', 'Wallets'], ['/activity', 'list', 'Activity']];

function Shell() {
  const { user } = useData();
  const open = useDialogs();
  const main = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const name = PAGES.find(([to]) => to === pathname)?.[2] ?? 'Settings';
    document.title = `${name} | Finance Tracker`;
    main.current.scrollTo(0, 0);
    main.current.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <Link className="icon-button" to="/settings" aria-label="Settings" title="Settings"><Icon name="user" /></Link>
        <Link className="icon-button" to="/activity?search" aria-label="Search activity" title="Search activity"><Icon name="search" /></Link>
      </header>
      <nav className="nav" aria-label="Main">
        <p className="brand"><img src="/favicon.svg" alt="" width="30" height="30" />Finance Tracker</p>
        {PAGES.map(([to, icon, label]) => <NavLink key={to} to={to} end><Icon name={icon} /><span>{label}</span></NavLink>)}
        <button type="button" className="nav-add" onClick={() => open('transaction')}><Icon name="plus" size={26} /><span>Add transaction</span></button>
        <NavLink to="/settings" className="nav-user"><Icon name="user" /><span>{user.name}</span></NavLink>
      </nav>
      <main id="main" ref={main} tabIndex={-1}>
        <Suspense fallback={<div className="page"><Skeleton height={420} /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/wallets" element={<Wallets />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}

function Gate() {
  const { user, startError, loadUser } = useData();
  if (startError) {
    return <div className="start-error" role="alert"><h1>Finance Tracker did not start</h1><p>{startError.message}</p><Button variant="primary" onClick={loadUser}>Try again</Button></div>;
  }
  if (user === undefined) return null;
  return user ? <DialogProvider><Shell /></DialogProvider> : <AuthPage />;
}

export const App = () => <DataProvider><ToastProvider><Gate /></ToastProvider></DataProvider>;
