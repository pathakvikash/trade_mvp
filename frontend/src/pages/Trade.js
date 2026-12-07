import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import usePersistedState, { oneOf } from '../lib/usePersistedState';
import useUserStore from '../store/userStore';
import useMarketStore from '../store/marketStore';
import usePolling from '../lib/usePolling';
import useOverview from '../lib/useOverview';
import usePortfolio from '../lib/usePortfolio';
import useFutures from '../lib/useFutures';
import { API, authed, errText } from '../lib/api';
import { fmtPrice } from '../components/ui/fmt';
import { FUT, coin as baseOf } from '../components/liquidation/shared';
import useFuturesStore from '../store/futuresStore';
import useAlertStore from '../store/alertStore';
import useStrategyStore from '../store/strategyStore';
import strategyTimeframe from '../lib/strategyTimeframe';
import AgentLauncher from '../components/ai/AgentLauncher';
import SegTabs from '../components/ui/SegTabs';
import BottomSheet from '../components/ui/BottomSheet';
import { useIsPhone } from '../lib/useMediaQuery';
import { buildSymbols } from '../components/trade/SymbolCombobox';
import SymbolHeader from '../components/trade/SymbolHeader';
import LiveChartPanel from '../components/trade/LiveChartPanel';
import OrderBookPanel from '../components/trade/OrderBookPanel';
import TradesTapePanel from '../components/trade/TradesTapePanel';
import OrderCard from '../components/trade/OrderCard';
import { pushPrice } from '../lib/orderPrefill';
import BottomStrip from '../components/trade/BottomStrip';
import MarketStatsPanel from '../components/trade/MarketStatsPanel';
import SymbolLiquidations from '../components/trade/SymbolLiquidations';

const TFS = ['1m', '5m', '15m', '1h', '4h', '1d'];
const SYMBOL_RE = /^[A-Z0-9]{2,20}$/;
// Phones (below md) get one panel at a time under the chart; the order form lives in a bottom sheet opened from the action bar.
const PHONE_TABS = [
  { id: 'book', label: 'Book' }, { id: 'trades', label: 'Trades' }, { id: 'positions', label: 'Positions' },
  { id: 'orders', label: 'Orders' }, { id: 'history', label: 'History' }, { id: 'copilot', label: 'AI Copilot' },
];
const STRIP_TABS = ['positions', 'orders', 'history', 'copilot']; // served by BottomStrip, which stays mounted so a billed AI brief survives tab switches
const MOBILE_TABS = [{ id: 'order', label: 'Order' }, { id: 'book', label: 'Book' }, { id: 'trades', label: 'Trades' }];

// Below xl the page stacks and scrolls. At xl it fills the height under the header: the chart row and the
// Positions/History/AI strip share the left, the book and tape the middle, the order form and stats the right.
const Trade = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = useUserStore((s) => s.token);
  const prefSymbol = useUserStore((s) => s.user?.preferences?.defaultSymbol);
  const defaultTf = useUserStore((s) => s.user?.preferences?.defaultTimeframe) || '1m';
  const marketData = useMarketStore((s) => s.marketData);
  const account = usePortfolio(token);
  const futures = useFutures(token);

  const [message, setMessage] = useState({ type: '', text: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ordersKey, setOrdersKey] = useState(1); // bump to refetch open orders now
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const [mobileTab, setMobileTab] = usePersistedState('trade.mobileTab', 'order', { validate: oneOf('order', 'book', 'trades') });
  // ?alerts=1 forces the alerts view on first load only; afterwards the stored choice applies.
  const [storedView, setView] = usePersistedState('trade.chartView', 'chart', { validate: oneOf('chart', 'alerts') });
  const [forceAlerts, setForceAlerts] = useState(searchParams.get('alerts') === '1');
  const view = forceAlerts ? 'alerts' : storedView;
  const onView = (v) => { setForceAlerts(false); setView(v); };
  const [storedSymbol, setStoredSymbol] = usePersistedState('trade.symbol', null, { validate: (v) => SYMBOL_RE.test(v) });
  const unread = useAlertStore((s) => s.unread);
  const phone = useIsPhone();
  const [phoneTab, setPhoneTab] = usePersistedState('trade.phoneTab', 'positions', { validate: oneOf(...PHONE_TABS.map((t) => t.id)) });
  const [sheetSide, setSheetSide] = useState(null); // 'buy' | 'sell' while the order sheet is open

  const availableCoins = useMemo(
    () =>
      marketData.map((coin) => ({
        symbol: coin.symbol.toUpperCase(),
        name: coin.name,
        price: coin.current_price,
        change: coin.price_change_percentage_24h,
      })),
    [marketData]
  );

  // Every tradable perp (~700) for the picker; the combobox caps what it renders at 50 per filter.
  const allSyms = usePolling(`${FUT}/symbols`, 300000);
  // Bases Binance lists as tradable perps. null while the list is missing: then nothing can be called unknown (the overview
  // is only the top 40, so it cannot say that a coin is absent).
  const knownBases = useMemo(() => {
    const l = Array.isArray(allSyms.data) ? allSyms.data.map((x) => x.base || String(x.symbol).replace(/USDT$/, '')) : [];
    return l.length ? new Set(l) : null;
  }, [allSyms.data]);
  const isKnown = (s) => !knownBases || knownBases.has(s);

  // The futures symbol comes from the URL, else the last pick, else the user's default pair (Settings), else BTC; CoinGecko data is only decoration when it has the coin.
  const urlSymbol = searchParams.get('symbol')?.toUpperCase().replace(/USDT$/, ''); // Orrery links may carry BTCUSDT
  const prefBase = prefSymbol?.replace(/USDT$/, '').toUpperCase();
  // A symbol Binance does not list (typed or linked ?symbol=) shows a notice and falls back to the last valid pick.
  const unknownSymbol = urlSymbol && SYMBOL_RE.test(urlSymbol) && !isKnown(urlSymbol) ? urlSymbol : null;
  const symbol = [urlSymbol, storedSymbol, prefBase].find((s) => s && SYMBOL_RE.test(s) && isKnown(s)) || 'BTC';
  const futuresSymbol = `${symbol}USDT`;
  const cg = useMemo(() => availableCoins.find((c) => c.symbol === symbol), [availableCoins, symbol]);

  const openOrders = usePolling(token ? `${API}/api/orders` : null, 5000, ordersKey, token);
  const ov = useOverview(15000); // one shared poll, also used by other components
  const overview = useMemo(() => (Array.isArray(ov.data) ? ov.data : []), [ov.data]);
  const spec = useMemo(() => {
    const row = Array.isArray(allSyms.data) ? allSyms.data.find((x) => x.symbol === futuresSymbol) : null;
    return row && row.source === 'exchangeInfo' ? { tickSize: row.tickSize, stepSize: row.stepSize, minNotional: row.minNotional } : null; // null = derived from price
  }, [allSyms.data, futuresSymbol]);
  const ovRow = useMemo(() => overview.find((r) => r.symbol === futuresSymbol) || null, [overview, futuresSymbol]);
  // base symbol -> futures last price, for position P&L (overview covers the top-40 perps only)
  const prices = useMemo(() => Object.fromEntries(overview.map((r) => [baseOf(r.symbol), r.lastPrice ?? r.markPrice])), [overview]);
  const symbols = useMemo(() => {
    return buildSymbols(allSyms.data, overview, availableCoins.map((c) => c.symbol), symbol);
  }, [allSyms.data, overview, availableCoins, symbol]);
  // candles / book / mark / trades are read by the components that show them (LiveChartPanel, OrderBookPanel,
  // TradesTapePanel, SymbolHeader, MarketStatsPanel, OrderCard), never here: a socket message must not re-render this page.
  const interval = useFuturesStore((s) => s.interval);
  const futuresError = useFuturesStore((s) => s.error);
  const storeSymbol = useFuturesStore((s) => s.symbol);
  const subscribe = useFuturesStore((s) => s.subscribe);
  const unsubscribe = useFuturesStore((s) => s.unsubscribe);
  const setTimeframe = useFuturesStore((s) => s.setTimeframe);

  useEffect(() => {
    if (futuresSymbol) subscribe(futuresSymbol, defaultTf);
  }, [futuresSymbol, subscribe, defaultTf]);
  useEffect(() => unsubscribe, [unsubscribe]);
  // arriving via a token link (?symbol=) shows the page from the top; <main> is the scroller
  useEffect(() => { if (urlSymbol) document.querySelector('main')?.scrollTo?.(0, 0); }, [urlSymbol]);

  // 'Show on chart' from the dock: move the chart to the strategy's timeframe once, when it is set.
  const active = useStrategyStore((s) => s.active);
  useEffect(() => {
    const tf = strategyTimeframe(active, useStrategyStore.getState().applied, { symbol: futuresSymbol, tfs: TFS, current: useFuturesStore.getState().interval });
    if (tf) setTimeframe(tf);
    if (active && active.kind === 'perp' && active.symbol === futuresSymbol) useStrategyStore.getState().markApplied(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the dock sets a new strategy, not when the user changes symbol
  }, [active, setTimeframe]);

  const ready = storeSymbol === futuresSymbol;
  const reloadSeq = useFuturesStore((s) => s.reloadSeq);
  const klineSource = useFuturesStore((s) => s.klineSource);

  const spotOrders = useMemo(() => (Array.isArray(openOrders.data?.orders) ? openOrders.data.orders : []), [openOrders.data]);

  // Market: the server fills at its own mark price, so only {cryptoSymbol, type, amount} is sent. Limit adds
  // orderType + limitPrice and the server only reserves funds. The user always comes from the token.
  const reloadAccount = account.reload;
  const handleSubmit = useCallback(async ({ type, amount, orderType = 'market', limitPrice }) => {
    setMessage({ type: '', text: '' });
    if (!token) {
      setMessage({ type: 'error', text: 'Please login to trade.' });
      navigate('/login');
      return false;
    }

    setIsSubmitting(true);
    try {
      const limit = orderType === 'limit';
      const body = { cryptoSymbol: symbol, type, amount: Number(amount), ...(limit ? { orderType, limitPrice: Number(limitPrice) } : {}) };
      const { data } = await axios.post(`${API}/api/trades`, body, authed(token));
      if (limit) {
        const o = data.order;
        setMessage({
          type: 'success',
          text: `Limit ${type} placed: ${o.amount} ${o.symbol} @ ${fmtPrice(o.limitPrice)}. Reserved ${type === 'buy' ? `$${fmtPrice(o.reserved)}` : `${o.reserved} ${o.symbol}`}. Balance $${fmtPrice(data.balance)}.`,
        });
        setOrdersKey((k) => k + 1);
      } else {
        const f = data.fill;
        setMessage({
          type: 'success',
          text: `${type === 'buy' ? 'Bought' : 'Sold'} ${f.amount} ${f.symbol} @ ${fmtPrice(f.price)}. Fee $${fmtPrice(f.fee)}. Balance $${fmtPrice(data.balance)}.`,
        });
      }
      reloadAccount();
      return true;
    } catch (error) {
      console.error(error.message); // the axios error object carries the Authorization header
      const status = error.response?.status;
      setMessage({
        type: 'error',
        text: (status === 429 ? 'Too many orders, slow down.' : null) || error.response?.data?.message || 'Unable to place the order at this time.',
      });
    } finally {
      setIsSubmitting(false);
    }
    return false;
  }, [token, symbol, navigate, reloadAccount]);

  const handleCancel = useCallback(async (id) => {
    setCancelError('');
    setCancellingId(id);
    try {
      await axios.delete(`${API}/api/orders/${id}`, authed(token));
    } catch (error) {
      console.error(error.message);
      setCancelError(error.response?.status === 429 ? 'Too many requests, slow down.' : error.response?.data?.message || 'Unable to cancel the order.');
    } finally {
      setCancellingId(null);
      setOrdersKey((k) => k + 1); // also corrects the list after a 409 (already filled)
      reloadAccount();
    }
  }, [token, reloadAccount]);

  // Order-book row click: the form takes the price as a limit price. On a phone the order sheet opens with it
  // (a bid joins as a buy, an ask as a sell; an already open sheet keeps its side).
  const onPickPrice = useCallback((price, side) => {
    pushPrice(symbol, String(price));
    if (phone) setSheetSide((s) => s || (side === 'ask' ? 'sell' : 'buy'));
  }, [symbol, phone]);

  const onSymbol = useCallback((s) => {
    setStoredSymbol(s);
    setSearchParams({ symbol: s, ...(view === 'alerts' ? { alerts: '1' } : {}) }, { replace: true });
  }, [setStoredSymbol, setSearchParams, view]);

  // Stable props for the memoised children. OrderCard adds the live price itself, so coin carries only the symbol.
  const coin = useMemo(() => ({ symbol }), [symbol]);
  const orderProps = useMemo(() => ({
    spot: {
      coin, spec, symbols, overview, onSymbol, balance: account.balance, balanceLoading: account.loading, holdings: account.holdings, onSubmit: handleSubmit, message, isSubmitting,
    },
    futures: { coin, spec, symbols, overview, onSymbol, token, futures, account },
  }), [coin, spec, symbols, overview, onSymbol, account, handleSubmit, message, isSubmitting, token, futures]);
  const stripOrders = useMemo(() => ({
    rows: spotOrders,
    loading: openOrders.loading,
    fetching: !!openOrders.fetching,
    error: cancelError || (openOrders.error ? errText(openOrders.error) : ''),
    cancellingId,
    onCancel: handleCancel,
  }), [spotOrders, openOrders.loading, openOrders.fetching, openOrders.error, cancelError, cancellingId, handleCancel]);
  const strip = (extra) => (
    <BottomStrip symbol={futuresSymbol} account={account} futures={futures} prices={prices} orders={stripOrders} {...extra} />
  );
  const onRetry = useCallback(() => subscribe(futuresSymbol, interval), [subscribe, futuresSymbol, interval]);
  const headerExtra = useMemo(() => <AgentLauncher kind="perp" symbol={futuresSymbol} page="trade" interval={interval} />, [futuresSymbol, interval]);
  // Everything LiveChartPanel needs besides the live candles (it reads those itself).
  const chartProps = {
    symbol, futuresSymbol, view, onView, alertsSymbol: futuresSymbol, liqSymbol: futuresSymbol, unread, interval, onInterval: setTimeframe,
    positions: futures.positions, futuresOrders: futures.orders, spotOrders, accountTrades: account.trades,
    klineSource, reloadSeq, error: futuresError, ready, onRetry,
  };

  const notice = unknownSymbol && (
    <div role="alert" data-testid="unknown-symbol" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
      <span>{unknownSymbol} is not available for paper trading. Showing {symbol} instead.</span>
      <Link to="/market" className="focus-ring font-medium text-cyan-300 hover:underline">Back to Markets</Link>
    </div>
  );

  if (phone) {
    const btn = 'focus-ring min-h-[44px] flex-1 rounded-lg text-sm font-semibold text-slate-950';
    return (
      <div className="flex flex-col gap-2 pb-24">
        {notice}
        <SymbolHeader symbols={symbols} symbol={symbol} overview={overview} change={cg?.change} futuresSymbol={futuresSymbol} onSymbol={onSymbol} />
        <LiveChartPanel mobile className="h-[max(320px,58svh)] max-sm:-mx-3 max-sm:rounded-none max-sm:border-x-0" {...chartProps} />
        <div className="hide-scrollbar -mx-1 overflow-x-auto px-1">
          <SegTabs tabs={PHONE_TABS} active={phoneTab} onChange={setPhoneTab} label="Trading panels" className="[&_button]:min-h-[44px] [&_button]:shrink-0 [&_button]:whitespace-nowrap [&_button]:px-3" />
        </div>
        {phoneTab === 'book' && <OrderBookPanel className="h-[360px]" ready={ready} onPickPrice={onPickPrice} />}
        {phoneTab === 'trades' && <TradesTapePanel className="h-[360px]" ready={ready} />}
        <div className={STRIP_TABS.includes(phoneTab) ? '' : 'hidden'}>{strip({ panelTab: STRIP_TABS.includes(phoneTab) ? phoneTab : 'positions' })}</div>

        <div data-testid="trade-action-bar" className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-slate-800 bg-[#070b14]/95 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
          <AgentLauncher kind="perp" symbol={futuresSymbol} page="trade" interval={interval} label="Ask AI" className="min-h-[44px] px-3 text-sm" />
          <button type="button" onClick={() => setSheetSide('buy')} className={`${btn} bg-emerald-400`}>Buy</button>
          <button type="button" onClick={() => setSheetSide('sell')} className={`${btn} bg-rose-400`}>Sell</button>
        </div>
        <BottomSheet open={!!sheetSide} onClose={() => setSheetSide(null)} title={`Order ${symbol}`}>
          <OrderCard key={`${symbol}-${sheetSide}`} initialSide={sheetSide} {...orderProps} />
        </BottomSheet>
      </div>
    );
  }

  const show = (tab) => (mobileTab === tab ? '' : 'hidden xl:flex');

  return (
    <div className="flex flex-col gap-3 xl:h-full">
      {notice}
      <SymbolHeader
        symbols={symbols}
        symbol={symbol}
        overview={overview}
        change={cg?.change}
        futuresSymbol={futuresSymbol}
        onSymbol={onSymbol}
      />

      <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_280px_300px] xl:grid-rows-[minmax(0,1fr)_minmax(140px,32%)]">
        <LiveChartPanel
          className="h-[420px] xl:col-start-1 xl:row-start-1 xl:h-auto xl:min-h-0"
          headerExtra={headerExtra}
          {...chartProps}
        />

        <SegTabs tabs={MOBILE_TABS} active={mobileTab} onChange={setMobileTab} label="Trading panels" className="xl:hidden" />

        <div className={`${mobileTab === 'order' ? 'hidden xl:flex' : 'flex'} min-h-0 flex-col gap-3 xl:col-start-2 xl:row-span-2 xl:row-start-1`}>
          <OrderBookPanel
            className={`${show('book')} xl:min-h-0 xl:flex-[3_1_0]`}
            ready={ready}
            onPickPrice={onPickPrice}
          />
          <TradesTapePanel className={`${show('trades')} flex-1 xl:min-h-0 xl:flex-[2_1_0]`} ready={ready} />
        </div>

        <div className={`${mobileTab === 'order' ? 'flex' : 'hidden xl:flex'} min-h-0 min-w-0 flex-col gap-3 xl:col-start-3 xl:row-span-2 xl:row-start-1`}>
          <OrderCard
            key={symbol}
            className="xl:max-h-[75%] xl:min-h-[200px] xl:flex-[0_1_auto] xl:overflow-y-auto"
            {...orderProps}
          />
          <MarketStatsPanel className="xl:min-h-0 xl:flex-[0_1_auto] xl:overflow-y-auto" row={ovRow} futuresSymbol={futuresSymbol} />
          <SymbolLiquidations className="min-h-[160px] flex-1 xl:min-h-[110px] xl:[@media(max-height:760px)]:hidden" symbol={futuresSymbol} />
        </div>

        {strip({ className: 'xl:col-start-1 xl:row-start-2' })}
      </div>
    </div>
  );
};

export default Trade;
