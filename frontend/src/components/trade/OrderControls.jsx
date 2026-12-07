import React, { useEffect, useId, useRef, useState } from 'react';
import { fmtMarketPrice } from '../ui/fmt';
import { pctOf, plain, roundTo, tickSize } from '../../lib/orderMath';

// Shared controls for the spot and futures order forms: percent-of-balance amount, and price with quick-fill chips.
// 44px touch targets on phones / coarse pointers, 32px on desktop.
const TARGET = 'h-8 max-sm:h-11 [@media(pointer:coarse)]:h-11';
export const inputCls = `focus-ring ${TARGET} w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-sm tabular-nums text-slate-100 placeholder:text-slate-600 disabled:text-slate-500`;
const chipCls = `focus-ring ${TARGET} flex-1 rounded-md border border-slate-800 bg-slate-950 px-1 text-[11px] tabular-nums text-slate-400 hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-50`;
const PCTS = [25, 50, 75, 100];

// Amount input + percent chips + slider. maxQty = the largest amount the balance allows; qtyForPct(p) = amount for p%.
// The slider shows the % that produced the current text; once the user types (or the max changes) it is recomputed.
export const AmountControl = ({ id, label, value, onChange, qtyForPct, maxQty, disabled, inputRef, invalid }) => {
  const [fill, setFill] = useState(null);
  const pct = fill && fill.amt === value && fill.max === maxQty ? fill.pct : pctOf(Number(value), maxQty);
  const off = disabled || !(maxQty > 0);
  const apply = (p) => {
    const q = p > 0 ? qtyForPct(p) : 0;
    const amt = q > 0 ? plain(q) : '';
    setFill({ pct: p, amt, max: maxQty });
    onChange(amt);
  };
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[11px] text-slate-400">{label}</label>
      <input id={id} ref={inputRef} className={inputCls} type="number" min="0" step="any" placeholder="0.0000" value={value} aria-invalid={invalid || undefined} onChange={(e) => onChange(e.target.value)} />
      <div className="mt-1.5 flex items-center gap-1" role="group" aria-label="Amount as share of available balance">
        {PCTS.map((p) => (
          <button key={p} type="button" disabled={off} aria-pressed={pct === p} onClick={() => apply(p)} className={`${chipCls} ${pct === p ? 'border-cyan-400/50 text-cyan-300' : ''}`}>
            {p === 100 ? 'Max' : `${p}%`}
          </button>
        ))}
      </div>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="range" min="0" max="100" step="1" value={pct} disabled={off}
          aria-label="Amount percent of available balance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct}%`}
          onChange={(e) => apply(Number(e.target.value))}
          className={`focus-ring ${TARGET} min-w-0 flex-1 cursor-pointer accent-cyan-400 disabled:cursor-not-allowed disabled:opacity-50`}
        />
        <output aria-live="off" className="w-10 shrink-0 text-right text-xs tabular-nums text-slate-200">{pct}%</output>
      </div>
    </div>
  );
};

// Limit price: input with -/+ tick steppers (press and hold repeats), Last/Mark/Bid/Ask chips and an "x% from last" hint.
// market: read-only "Market price ~X" instead (the server fills at its own price; nothing is sent).
export const PriceField = ({ id, label = 'Limit price (USD)', value, onChange, quotes = {}, last, market = false, flash = false, invalid = false, spec }) => {
  const hintId = useId();
  const latest = useRef(value);
  latest.current = value;
  const timers = useRef({ to: null, iv: null });
  const stop = () => { clearTimeout(timers.current.to); clearInterval(timers.current.iv); };
  useEffect(() => stop, []);

  if (market) {
    return (
      <div>
        <span className="mb-1 block text-[11px] text-slate-400">Price</span>
        <p id={id} className={`flex ${TARGET} items-center rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 text-sm tabular-nums text-slate-300`}>
          {last > 0 ? `Market price ~ ${fmtMarketPrice(last)}` : 'Waiting for a live price'}
        </p>
      </div>
    );
  }

  const ref = quotes.last ?? last;
  const tick = tickSize(Number(value) > 0 ? Number(value) : ref, spec);
  const step = (dir) => {
    const cur = Number(latest.current) > 0 ? Number(latest.current) : ref || 0;
    const n = Math.max(tick, roundTo(cur + dir * tick, tick));
    latest.current = plain(n);
    onChange(latest.current);
  };
  const hold = (dir) => (e) => {
    e.preventDefault();
    stop();
    step(dir);
    timers.current.to = setTimeout(() => { timers.current.iv = setInterval(() => step(dir), 70); }, 400);
  };
  const key = (dir) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step(dir); } };
  const v = Number(value);
  const from = v > 0 && ref > 0 ? ((v - ref) / ref) * 100 : null;
  const stepBtn = `focus-ring ${TARGET} w-9 shrink-0 select-none rounded-lg border border-slate-800 bg-slate-950 text-base text-slate-300 hover:text-slate-100 max-sm:w-11`;
  const chips = [['Last', ref], ['Mark', quotes.mark], ['Bid', quotes.bid], ['Ask', quotes.ask]];
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[11px] text-slate-400">{label}</label>
      <div className="flex items-center gap-1">
        <button type="button" aria-label={`Decrease price by ${plain(tick)}`} className={stepBtn} onPointerDown={hold(-1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={key(-1)}>-</button>
        <input
          id={id} type="number" min="0" step="any" placeholder="0.00" value={value} aria-invalid={invalid || undefined} aria-describedby={hintId}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} text-center transition-shadow ${flash ? 'ring-2 ring-cyan-400' : ''}`}
        />
        <button type="button" aria-label={`Increase price by ${plain(tick)}`} className={stepBtn} onPointerDown={hold(1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={key(1)}>+</button>
      </div>
      <div className="mt-1.5 flex items-center gap-1" role="group" aria-label="Quick-fill price">
        {chips.map(([name, p]) => (
          <button key={name} type="button" disabled={!(p > 0)} onClick={() => onChange(plain(p))} className={chipCls} title={p > 0 ? `${name} ${fmtMarketPrice(p)}` : `${name} price not available`}>{name}</button>
        ))}
      </div>
      <p id={hintId} className="mt-1 min-h-[1rem] text-[11px] tabular-nums text-slate-400">
        {from == null ? '' : `${Number(from.toFixed(2)) > 0 ? '+' : ''}${Number(from.toFixed(2)).toFixed(2)}% from last`}
      </p>
    </div>
  );
};
