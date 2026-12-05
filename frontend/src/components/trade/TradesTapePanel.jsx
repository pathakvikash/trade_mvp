import React from 'react';
import Panel from '../ui/Panel';
import { fmtMarketPrice, fmtQty } from '../ui/fmt';
import Skeleton from '../ui/Skeleton';
import useFuturesStore from '../../store/futuresStore';

const time = (ts) => new Date(ts).toLocaleTimeString([], { hour12: false });

// Rows are keyed by trade content (+ an occurrence count for identical prints) so a batch added at the front does not re-key every row.
const withKeys = (trades) => {
  const seen = new Map();
  return trades.map((t) => {
    const k = `${t.ts}|${t.price}|${t.qty}|${t.side}`;
    const n = seen.get(k) || 0;
    seen.set(k, n + 1);
    return { t, key: n ? `${k}#${n}` : k };
  });
};

const Row = React.memo(({ t }) => (
  <div className="grid grid-cols-3 px-3 py-px text-xs tabular-nums">
    <span className={t.side === 'buy' ? 'text-emerald-400' : 'text-rose-400'}>
      <span aria-hidden="true">{t.side === 'buy' ? '▲' : '▼'} </span><span className="sr-only">{t.side === 'buy' ? 'buy' : 'sell'} </span>{fmtMarketPrice(t.price)}
    </span>
    <span className="text-right text-slate-300">{fmtQty(t.qty)}</span>
    <span className="text-right text-slate-500">{time(t.ts)}</span>
  </div>
));

// Reads its own slice of the futures store (see OrderBookPanel); ready = the store is on this page's symbol.
const TradesTapePanel = ({ ready = true, className = '' }) => {
  const trades = useFuturesStore((s) => s.trades);
  const loading = useFuturesStore((s) => ready && !s.error && s.trades.length === 0);
  return (
  <Panel title="Trades" className={className} bodyClassName="relative min-h-[220px] xl:min-h-0 p-0">
    {trades.length === 0 ? (
      loading ? (
        <div className="space-y-1.5 px-3 pt-2" aria-busy="true" aria-label="Loading trades">
          {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-3 w-full" />)}
        </div>
      ) : <p className="px-3 pt-2 text-xs text-slate-500">Waiting for trades…</p>
    ) : (
      <div className="absolute inset-0 overflow-y-auto pb-1.5">
        <div className="sticky top-0 grid grid-cols-3 bg-slate-950 px-3 pb-1 pt-2 text-[10px] uppercase tracking-wider text-slate-500">
          <span>Price</span>
          <span className="text-right">Size</span>
          <span className="text-right">Time</span>
        </div>
        {withKeys(trades).map(({ t, key }) => <Row key={key} t={t} />)}
      </div>
    )}
  </Panel>
  );
};

export default React.memo(TradesTapePanel);
