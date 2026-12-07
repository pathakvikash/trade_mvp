import { tradePath, viewPath } from './tradeLink';

test('normalises BTC / BTCUSDT / btcusdt', () => {
  ['BTC', 'BTCUSDT', 'btcusdt', ' btc-usdt '].forEach((s) => expect(tradePath(s)).toBe('/trade?symbol=BTC'));
  expect(tradePath('BTC', { alerts: true })).toBe('/trade?symbol=BTC&alerts=1');
  expect(tradePath('', {})).toBeNull();
  expect(tradePath('a b')).toBeNull();
  expect(tradePath('DOGE', { known: ['BTC'] })).toBeNull();
});

test('view-only instruments map to their chart page', () => {
  expect(tradePath({ symbol: 'RELIANCE', category: 'stock' })).toBe('/stocks?symbol=RELIANCE');
  expect(tradePath({ symbol: 'GOLD', category: 'commodity' })).toBe('/derivatives?instrument=GOLD&category=commodity');
  expect(viewPath('NIFTY50', 'index')).toBe('/derivatives?instrument=NIFTY50&category=index');
});
