import { useEffect, useRef, useState } from 'react';
import useFuturesStore from '../store/futuresStore';

// Futures last price for one symbol: last candle close, else mark; never the CoinGecko spot price. null until the store is on that symbol.
export const selectLastPrice = (futuresSymbol) => (s) => (
  s.symbol !== futuresSymbol ? null : s.candles.length ? s.candles[s.candles.length - 1].close : s.mark?.markPrice ?? null
);

// Leading + trailing throttle: at most one update per `ms`. null passes straight through, so a symbol switch never shows the old price.
export const useThrottled = (value, ms) => {
  const [out, setOut] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    const wait = last.current + ms - Date.now();
    if (value == null || wait <= 0) { last.current = Date.now(); setOut(value); return undefined; }
    const id = setTimeout(() => { last.current = Date.now(); setOut(value); }, wait);
    return () => clearTimeout(id);
  }, [value, ms]);
  return out;
};

// The price for display-only uses (form estimates, P/L on chart lines): re-renders the caller at most once per `ms`, not per tick.
export default function useLastPrice(futuresSymbol, ms = 1000) {
  return useThrottled(useFuturesStore(selectLastPrice(futuresSymbol)), ms);
}
