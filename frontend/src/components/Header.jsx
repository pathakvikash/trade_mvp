import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useMarketStore from '../store/marketStore';
import useUserStore from '../store/userStore';
import { fmtPct, fmtMarketPrice } from './ui/fmt';
import ConnectionChip from './ui/ConnectionChip';
import { Icon, ICONS } from './shell/nav';
import Avatar from './ui/Avatar';
import Logo from './ui/Logo';
const CommandPalette = lazy(() => import('./shell/CommandPalette')); // loaded on first open

const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);

// Nested pages get a back button in the top bar (phones only, the sidebar covers desktop): where it goes when there is no history.
const parentOf = (path) => (/^\/news\/[^/]+/.test(path) ? '/news' : /^\/settings\/[^/]+/.test(path) ? '/settings' : null);

const Header = ({ onMenu }) => {
  const navigate = useNavigate();
  const parent = parentOf(useLocation().pathname);
  const marketData = useMarketStore((s) => s.marketData);
  const user = useUserStore((s) => s.user);
  const setLogout = useUserStore((s) => s.setLogout);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const logout = () => {
    setMenuOpen(false);
    setLogout();
    navigate('/login');
  };

  return (
    <header className="relative z-30 flex box-content h-11 shrink-0 items-center gap-1.5 border-b border-slate-800/80 bg-[#070b14] px-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] sm:gap-3">
      {/* Always rendered below lg and never allowed to shrink: nothing in the row (price strip, search, chips) can squeeze it out. */}
      <button type="button" onClick={onMenu} className="focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-slate-100 lg:hidden" aria-label="Open menu">
        <Icon d={ICONS.menu} className="h-5 w-5" />
      </button>
      {parent && (
        <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(parent))} className="focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-slate-100 lg:hidden" aria-label="Back">
          <Icon d={ICONS.chevronLeft} className="h-5 w-5" />
        </button>
      )}

      <Link to="/" aria-label="Paperline home" className="focus-ring hidden shrink-0 rounded-md min-[400px]:block lg:hidden"><Logo size={22} decorative /></Link>

      <div role="group" className="hide-scrollbar flex min-w-0 flex-1 items-center gap-4 overflow-x-auto text-xs" aria-label="Live prices">
        {marketData.slice(0, 8).map((c) => {
          const up = (c.price_change_percentage_24h ?? 0) >= 0;
          return (
            <Link key={c.id} to={`/trade?symbol=${c.symbol.toUpperCase()}`} className="focus-ring flex shrink-0 items-baseline gap-1.5 rounded tabular-nums max-sm:min-h-9 max-sm:items-center">
              <span className="font-medium text-slate-300">{c.symbol.toUpperCase()}</span>
              <span className="text-slate-400">{fmtMarketPrice(c.current_price)}</span>
              <span className={up ? 'text-emerald-400' : 'text-rose-400'}>{fmtPct(c.price_change_percentage_24h)}</span>
            </Link>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2 text-xs sm:h-7 sm:w-52 sm:justify-start text-slate-500 hover:border-slate-700 hover:text-slate-300"
        aria-label="Search tokens and pages"
        aria-haspopup="dialog"
      >
        <Icon d={ICONS.search} className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="ml-auto hidden rounded border border-slate-700 px-1 text-[10px] sm:inline">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>

      <ConnectionChip />

      {user ? (
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full sm:h-auto sm:w-auto"
            aria-label="User menu"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <Avatar avatar={user.profile?.avatar} name={user.name || user.username} size="sm" />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 top-9 z-50 w-44 rounded-xl border border-slate-800 bg-slate-950 p-1 shadow-xl shadow-black/50">
              <div className="flex items-center gap-2 px-2.5 py-1.5">
                <Avatar avatar={user.profile?.avatar} name={user.name || user.username} size="xs" />
                <p className="truncate text-xs text-slate-400">{user.name || 'Signed in'}</p>
              </div>
              <button type="button" role="menuitem" onClick={logout} className="focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-200 hover:bg-slate-900">
                <Icon d={ICONS.logout} /> Logout
              </button>
            </div>
          )}
        </div>
      ) : (
        <Link to="/login" className="focus-ring rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-900">Sign in</Link>
      )}

      {paletteOpen && <Suspense fallback={null}><CommandPalette onClose={() => setPaletteOpen(false)} /></Suspense>}
    </header>
  );
};

export default Header;
