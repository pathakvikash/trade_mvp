import React, { useEffect, useState } from 'react';
import usePersistedState, { oneOf } from '../../lib/usePersistedState';
import useUserStore from '../../store/userStore';
import Panel from '../ui/Panel';
import { fmtPrice, fmtQty } from '../ui/fmt';
import Skeleton from '../ui/Skeleton';
import Spinner from '../ui/Spinner';
import SegTabs from '../ui/SegTabs';
import SymbolCombobox from './SymbolCombobox';
import { AmountControl, PriceField } from './OrderControls';
import { spotBuyQty, spotQuote, spotSellQty } from '../../lib/orderMath';
import { usePrefill } from '../../lib/orderPrefill';

const ORDER_TYPES = [{ id: 'market', label: 'Market' }, { id: 'limit', label: 'Limit' }];

const MIN_NOTIONAL = 5; // USD, same as the server (DOMAIN.md)

// Local form state; the parent keys this by coin so switching symbols resets it.
// Market: the server fills at its own mark price, so no client price is sent. Limit: the user's limit price is sent and
// the order waits (funds reserved) until the mark crosses it.
const TradeForm = ({ coin, symbols = [], overview = [], onSymbol, onSubmit, message, isSubmitting, balance, balanceLoading, holdings, quotes, className = '', header = null, initialSide = 'buy', spec }) => {
  const [side, setSide] = useState(initialSide === 'sell' ? 'sell' : 'buy');
  // The Settings default applies until the user picks a type here; that pick is persisted and wins from then on.
  const defType = useUserStore((st) => (st.user?.preferences?.defaultOrderType === 'limit' ? 'limit' : 'market'));
  const [orderType, setOrderType] = usePersistedState('trade.spot.orderType', defType, { validate: oneOf('market', 'limit') });
  const [amount, setAmount] = useState('');
  const [limitPrice, setLimitPrice] = useState('');

  const [flash, setFlash] = useState(false);
  const isLimit = orderType === 'limit';
  const limitBad = isLimit && !(Number(limitPrice) > 0);
  const buy = side === 'buy';
  const sym = coin?.symbol || '';
  const ref = Number(isLimit ? limitPrice : coin?.price) || 0;
  const amountN = Number(amount) > 0 ? Number(amount) : 0;
  const held = holdings && !balanceLoading ? holdings.find((h) => h.symbol === sym)?.amount ?? 0 : null;
  const q = ref > 0 && amountN > 0 ? spotQuote(side, amountN, ref) : null;
  const total = q ? q.total / 100 : 0;
  // Market buys fill at the server's mark, not the last price shown: keep 0.5% headroom so Max is still accepted.
  const sizingPx = isLimit ? ref : ref * 1.005;
  const maxQty = buy ? spotBuyQty(balance, sizingPx, 100, spec) : spotSellQty(held, ref, 100, spec);
  const qtyForPct = (p) => (buy ? spotBuyQty(balance, sizingPx, p, spec) : spotSellQty(held, ref, p, spec));

  // First failing rule wins; shown under the button so a disabled submit is never a mystery.
  let reason = null;
  if (!coin) reason = 'Pick a token.';
  else if (limitBad) reason = 'Limit price must be greater than 0.';
  else if (!(ref > 0)) reason = 'Waiting for a live price.';
  else if (!amountN) reason = 'Enter an amount.';
  else if (amountN * ref < MIN_NOTIONAL) reason = `Minimum order value is $${MIN_NOTIONAL}.`;
  else if (buy && balance != null && total > balance) reason = `Not enough balance: this costs $${fmtPrice(total)} with the fee.`;
  else if (!buy && held != null && amountN > held) reason = `You hold only ${fmtQty(held)} ${sym}.`;

  // A price clicked in the order book fills the limit price and switches to Limit, with a brief highlight.
  usePrefill(sym, (price) => { setOrderType('limit'); setLimitPrice(price); setFlash(true); });
  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(false), 900);
    return () => clearTimeout(t);
  }, [flash]);

  const pickType = (t) => {
    setOrderType(t);
    if (t === 'limit' && !limitPrice && coin?.price != null) setLimitPrice(String(coin.price));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return; // one order at a time, even if Enter is pressed again
    if (reason) return;
    if (await onSubmit({ type: side, amount, orderType, ...(isLimit ? { limitPrice } : {}) })) setAmount('');
  };

  return (
    <Panel
      title="Order"
      className={`h-fit ${className}`}
      right={
        <span className="rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-400">
          Paper trading
        </span>
      }
    >
      {header}
      <form onSubmit={submit} className="space-y-3">
        {onSymbol && <SymbolCombobox symbols={symbols} overview={overview} value={coin?.symbol || ''} onSelect={onSymbol} />}
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-0.5" role="group" aria-label="Side">
          {[['buy', 'Buy', 'bg-emerald-500 text-slate-950'], ['sell', 'Sell', 'bg-rose-500 text-white']].map(([id, label, on]) => (
            <button
              key={id}
              type="button"
              aria-pressed={side === id}
              onClick={() => setSide(id)}
              className={`focus-ring h-7 max-sm:h-11 rounded-md text-xs font-semibold transition-colors ${side === id ? on : 'text-slate-400 hover:text-slate-200'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <SegTabs tabs={ORDER_TYPES} active={orderType} onChange={pickType} label="Order type" className="-ml-2 max-sm:[&_button]:min-h-[44px] max-sm:[&_button]:px-3" />

        <div className="space-y-0.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Available</span>
            {balance == null && balanceLoading ? <Skeleton className="h-3.5 w-20" /> : <span className="font-medium tabular-nums text-slate-100">{balance == null ? '--' : `${fmtPrice(balance)} USDT`}</span>}
          </div>
          {!buy && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Holding</span>
              <span className="font-medium tabular-nums text-slate-100">{held == null ? '--' : `${fmtQty(held)} ${sym}`}</span>
            </div>
          )}
        </div>

        <AmountControl id="order-amount" label={`Amount (${sym || '--'})`} value={amount} onChange={setAmount} maxQty={maxQty} qtyForPct={qtyForPct} />
        <PriceField id={isLimit ? 'order-limit' : 'order-price'} market={!isLimit} value={limitPrice} onChange={setLimitPrice} quotes={{ ...quotes, last: coin?.price }} last={Number(coin?.price)} flash={flash} invalid={limitBad} spec={spec} />

        <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs" aria-label="Order preview">
          <dt className="text-slate-400">Notional</dt>
          <dd className="text-right tabular-nums text-slate-100">{q ? `$${fmtPrice(q.notional / 100)}` : '--'}</dd>
          <dt className="text-slate-400">Fee (0.1%)</dt>
          <dd className="text-right tabular-nums text-slate-100">{q ? `$${fmtPrice(q.fee / 100)}` : '--'}</dd>
          <dt className="font-medium text-slate-300">{buy ? 'Total cost' : 'You receive'}</dt>
          <dd className="text-right font-medium tabular-nums text-slate-100">{q ? `$${fmtPrice(total)}` : '--'}</dd>
        </dl>

        {message.text ? (
          <div role="status" className={`rounded-lg border px-2.5 py-1.5 text-xs ${message.type === 'error' ? 'border-rose-400/30 bg-rose-400/10 text-rose-300' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'}`}>
            {message.text}
          </div>
        ) : null}

        <div className="-mx-3 sticky bottom-0 z-10 border-t border-slate-800 bg-slate-950 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-2">
        <button
          type="submit"
          disabled={isSubmitting || !!reason}
          aria-busy={isSubmitting}
          aria-describedby={reason && !isSubmitting ? 'order-reason' : undefined}
          className={`focus-ring inline-flex h-9 max-sm:h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${buy ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' : 'bg-rose-500 text-white hover:bg-rose-400'}`}
        >
          {isSubmitting && <Spinner size={14} />}
          {isSubmitting ? 'Submitting...' : `${isLimit ? `Place limit ${buy ? 'buy' : 'sell'}` : buy ? 'Buy' : 'Sell'} ${coin?.symbol || ''}`}
        </button>
        {reason && !isSubmitting && <p id="order-reason" className="mt-1 text-center text-[11px] text-slate-400">{reason}</p>}
        </div>
      </form>
    </Panel>
  );
};

export default TradeForm;
