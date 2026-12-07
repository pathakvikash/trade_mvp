// One place that turns a token/instrument mention into a link. Trading uses the base ('BTC'); data sources send 'BTCUSDT'.
// Trade is futures-only (no spot/futures param), so the only param is ?symbol=BASE.
const BASE_RE = /^[A-Z0-9]{2,20}$/;

export const toBase = (s) => String(s ?? '').trim().toUpperCase().replace(/[-/]?USDT$/, '');

// tradePath('btcusdt') -> '/trade?symbol=BTC'; tradePath('BTC', { alerts: true }) adds &alerts=1.
// View-only rows ({ category: 'stock'|'index'|'commodity'|'currency' }, from /instruments/quotes) go to their chart page.
// Returns null when there is nothing sensible to open. `known` (optional array of bases) withholds bases not in a loaded list.
export function tradePath(input, { alerts = false, known } = {}) {
  const cat = typeof input === 'object' && input ? input.category || input.cat : null;
  const raw = typeof input === 'object' && input ? input.symbol : input;
  if (cat && cat !== 'crypto') return viewPath(raw, cat);
  const b = toBase(raw);
  if (!BASE_RE.test(b)) return null;
  if (Array.isArray(known) && known.length && !known.map(toBase).includes(b)) return null;
  return `/trade?symbol=${b}${alerts ? '&alerts=1' : ''}`;
}

export function viewPath(symbol, cat) {
  const s = encodeURIComponent(String(symbol ?? '').trim().toUpperCase());
  if (!s) return null;
  return cat === 'stock' ? `/stocks?symbol=${s}` : `/derivatives?instrument=${s}&category=${cat}`;
}

export const isTradable = (input, opts) => !!tradePath(input, opts) && tradePath(input, opts).startsWith('/trade');
