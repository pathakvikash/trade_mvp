import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import useMarketStore from '../store/marketStore';
import useOverview from '../lib/useOverview';
import { disconnectMarketSocket } from '../lib/socket';

// Content-only pages (none of them reads the market socket) get the ticker from a REST snapshot instead of an open websocket.
// Every other page (Trade, Market, Dashboard, Derivatives, Liquidation, Portfolio, Bots, Settings, 404...) keeps the socket live.
const SNAPSHOT_PAGES = /^(\/|\/(news|docs|stocks)(\/.*)?)$/;
const AUTH_PAGES = /^\/(login|register|sso)(\/|$)/;
export const LINGER_MS = 60000; // keep the socket this long after leaving a live page, so going back does not reconnect
const SNAPSHOT_MS = 45000;

// Binance futures overview rows -> the CoinGecko-shaped rows the ticker, header and palette read from marketStore.
export const toMarketRows = (rows) => rows.slice(0, 20).map((r) => {
  const base = String(r.symbol).replace(/USDT$/, '').toLowerCase();
  return { id: base, symbol: base, name: base.toUpperCase(), current_price: r.lastPrice, price_change_percentage_24h: r.priceChangePercent };
});

export default function MarketSocket() {
  const { pathname } = useLocation();
  const auth = AUTH_PAGES.test(pathname);
  const live = !auth && !SNAPSHOT_PAGES.test(pathname);
  const held = useRef(null); // cleanup of the open market subscription
  const timer = useRef(null);
  const [holding, setHolding] = useState(false); // socket (or its linger window) still feeds marketStore: no snapshot polling

  useEffect(() => {
    if (live) {
      clearTimeout(timer.current);
      if (!held.current) held.current = useMarketStore.getState().initSocket();
      setHolding(true);
    } else if (held.current) {
      timer.current = setTimeout(() => {
        held.current();
        held.current = null;
        disconnectMarketSocket();
        setHolding(false);
      }, LINGER_MS);
    }
  }, [live]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (held.current) { held.current(); disconnectMarketSocket(); held.current = null; }
  }, []);

  const { data } = useOverview(SNAPSHOT_MS, !auth && !live && !holding);
  useEffect(() => {
    if (!auth && !live && !holding && Array.isArray(data) && data.length) useMarketStore.getState().setMarketData(toMarketRows(data));
  }, [auth, live, holding, data]);
  return null;
}
