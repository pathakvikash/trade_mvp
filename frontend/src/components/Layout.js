import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import Toasts from './alerts/Toasts';
import TickerBar from './shell/TickerBar';
import OrreryStrip from './shell/OrreryStrip';
import useApplyPreferences from '../lib/useApplyPreferences';
import useMainAnchorScroll from '../lib/useMainAnchorScroll';
import useFocusTrap from '../lib/useFocusTrap';
import useMediaQuery from '../lib/useMediaQuery';
import usePersistedState from '../lib/usePersistedState';
import useUserStore from '../store/userStore';
import useAlertStore from '../store/alertStore';
import useAgentStore from '../store/agentStore';
import useStrategyStore from '../store/strategyStore';
const AgentDock = lazy(() => import('./ai/AgentDock')); // out of the initial chunk; open state lives in agentStore, so mounting late loses nothing

const Layout = () => {
  const [collapsed, setCollapsed] = usePersistedState('sidebar.collapsed', false, { validate: (v) => typeof v === 'boolean' });
  const [mobileOpen, setMobileOpen] = useState(false);
  const token = useUserStore((s) => s.token);
  const mainRef = useRef(null);
  const drawerRef = useRef(null);
  const { pathname } = useLocation();
  useMainAnchorScroll(mainRef, pathname);
  const desktop = useMediaQuery('(min-width: 1024px)');
  useApplyPreferences(useUserStore((s) => s.user?.preferences));

  // One authenticated alerts socket while logged in; cleanup disconnects on logout.
  useEffect(() => (token ? useAlertStore.getState().connect(token) : undefined), [token]);

  // sign-out must not leave the previous user's AI conversation or strategy overlay for the next login
  useEffect(() => {
    if (!token) { useAgentStore.getState().signOut(); useStrategyStore.getState().clear(); }
  }, [token]);

  // The drawer never outlives a navigation or a resize up to the desktop rail.
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => { if (desktop) setMobileOpen(false); }, [desktop]);
  useFocusTrap(mobileOpen && !desktop, drawerRef);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  return (
    <div className="relative flex h-screen h-dvh overflow-clip bg-[#070b14] text-slate-200">
      {mobileOpen && <div className="fixed inset-0 z-40 touch-none bg-black/70 lg:hidden" data-testid="drawer-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />}
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        asideRef={drawerRef}
        onClose={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <OrreryStrip />
        <Header onMenu={() => setMobileOpen(true)} />
        <TickerBar />
        {/* overflow-hidden while the drawer is open = the page behind cannot scroll */}
        <main ref={mainRef} className={`relative min-h-0 flex-1 p-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${mobileOpen ? 'overflow-hidden lg:overflow-y-auto' : 'overflow-y-auto'}`}>
          <div className="mx-auto w-full max-w-[1920px] xl:h-full">
            <Outlet />
          </div>
        </main>
      </div>
      {token && <Toasts />}
      {token && <Suspense fallback={null}><AgentDock /></Suspense>}
    </div>
  );
};

export default Layout;
