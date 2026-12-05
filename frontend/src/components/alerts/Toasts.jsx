import React, { useRef } from 'react';
import { Icon, ICONS } from '../shell/nav';
import useAlertStore from '../../store/alertStore';
import { describeAlert } from './alertLogic';

// Tap anywhere on a toast, or swipe it sideways, to dismiss (the X stays for keyboards). The store auto-dismisses after 8 s.
const Toast = ({ t, dismiss }) => {
  const start = useRef(null);
  const onTouchStart = (e) => { start.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (start.current != null && Math.abs(e.changedTouches[0].clientX - start.current) > 50) dismiss(t.id);
    start.current = null;
  };
  return (
    <div
      data-testid="toast"
      onClick={() => dismiss(t.id)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="pointer-events-auto flex items-start gap-2 rounded-xl border border-amber-400/40 bg-slate-950 p-3 shadow-lg"
    >
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-[11px] font-medium uppercase tracking-wider text-amber-400">Alert triggered</p>
        <p className="mt-0.5 text-slate-200">{describeAlert(t)}</p>
        <p className="text-xs tabular-nums text-slate-400">Now {Number(t.observed).toLocaleString('en-US', { maximumFractionDigits: 6 })}</p>
        {t.note && <p className="mt-0.5 truncate text-xs text-slate-400">{t.note}</p>}
      </div>
      <button type="button" onClick={(e) => { e.stopPropagation(); dismiss(t.id); }} aria-label="Dismiss alert" title="Dismiss" className="focus-ring -m-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-slate-100">
        <Icon d={ICONS.close} />
      </button>
    </div>
  );
};

// Phones: top of the screen under the bar, so the bottom action bar and the chart's price scale stay clear. sm+: bottom right as before.
const Toasts = () => {
  const toasts = useAlertStore((s) => s.toasts);
  const dismiss = useAlertStore((s) => s.dismissToast);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-[calc(3rem+env(safe-area-inset-top))] z-[60] flex flex-col gap-2 sm:inset-x-auto sm:bottom-3 sm:right-3 sm:top-auto sm:w-[22rem]">
      {toasts.map((t) => <Toast key={t.id} t={t} dismiss={dismiss} />)}
    </div>
  );
};

export default Toasts;
