import React, { useMemo } from 'react';
import useLastPrice, { useQuotes } from '../../lib/useLastPrice';
import usePersistedState, { oneOf } from '../../lib/usePersistedState';
import Panel from '../ui/Panel';
import SegTabs from '../ui/SegTabs';
import TradeForm from './TradeForm';
import FuturesForm, { PaperBadge } from './FuturesForm';

const MODES = [{ id: 'spot', label: 'Spot' }, { id: 'futures', label: 'Futures' }];
const LEGACY_KEY = 'order-mode'; // pre-persisted-state key; still honoured until the user picks a mode
const legacy = () => {
  try { return localStorage.getItem(LEGACY_KEY) === 'futures' ? 'futures' : 'spot'; } catch { return 'spot'; }
};

// One Order panel with a Spot | Futures switch (choice remembered). Spot = TradeForm (props passed through);
// Futures = FuturesForm. The parent keys this by symbol so switching symbols resets both forms.
// The live futures price is read here (throttled to 1/s) and merged into coin.price, so the page does not re-render per tick.
// The page passes coin = { symbol } only; a coin.price still wins when nothing is live (tests).
const OrderCard = ({ spot: spotIn, futures: futuresIn, className = '', initialSide }) => {
  const live = useLastPrice(`${spotIn.coin.symbol}USDT`);
  const price = live ?? spotIn.coin.price ?? null;
  const { mark, bid, ask } = useQuotes(`${spotIn.coin.symbol}USDT`);
  const quotes = useMemo(() => ({ mark, bid, ask }), [mark, bid, ask]);
  const spot = useMemo(() => ({ ...spotIn, coin: { ...spotIn.coin, price } }), [spotIn, price]);
  const futures = useMemo(() => ({ ...futuresIn, coin: { ...futuresIn.coin, price } }), [futuresIn, price]);
  const [mode, pick] = usePersistedState('trade.mode', legacy(), { validate: oneOf('spot', 'futures') });
  const header = <SegTabs tabs={MODES} active={mode} onChange={pick} label="Market type" className="mb-3 -ml-2 max-sm:[&_button]:min-h-[44px] max-sm:[&_button]:px-3" />;
  if (mode === 'spot') return <TradeForm {...spot} quotes={quotes} className={className} header={header} initialSide={initialSide} />;
  return (
    <Panel title="Order" className={`h-fit ${className}`} right={<PaperBadge />}>
      {header}
      <FuturesForm {...futures} quotes={quotes} initialSide={initialSide} />
    </Panel>
  );
};

export default React.memo(OrderCard);
