import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';

let mockUrl = 'FAKECOIN';
jest.mock('react-router-dom', () => ({
  __esModule: true,
  Link: ({ to, children, ...r }) => require('react').createElement('a', { href: to, ...r }, children),
  useSearchParams: () => [new URLSearchParams(`symbol=${mockUrl}`), () => {}],
  useNavigate: () => () => {},
}), { virtual: true });
jest.mock('axios', () => ({ __esModule: true, default: {} }));
let mockSyms = [
  { symbol: 'BTCUSDT', base: 'BTC', tickSize: 0.1, stepSize: 0.001, minNotional: 100, source: 'exchangeInfo' },
  { symbol: 'MANTRAUSDT', base: 'MANTRA', tickSize: 0.00001, stepSize: 1, minNotional: 5, source: 'exchangeInfo' },
];
jest.mock('../lib/usePolling', () => ({ __esModule: true, default: (url) => ({ data: String(url).endsWith('/symbols') ? mockSyms : null, loading: false }) }));
jest.mock('../lib/useOverview', () => ({ __esModule: true, default: () => ({ data: null, error: null }) }));
jest.mock('../lib/usePortfolio', () => ({ __esModule: true, default: () => ({ balance: 0, trades: [], loading: false, reload() {} }) }));
jest.mock('../lib/useFutures', () => ({ __esModule: true, default: () => ({ positions: [], orders: [] }) }));
jest.mock('../lib/useStrategyOverlay', () => ({ __esModule: true, default: () => ({ overlays: [], markers: [], chip: null }) }));
const mockSubscribe = jest.fn();
jest.mock('../store/futuresStore', () => {
  const state = { candles: [], book: null, mark: null, trades: [], interval: '1h', error: null, symbol: 'BTCUSDT', reloadSeq: 0, klineSource: null, subscribe: (...a) => mockSubscribe(...a), unsubscribe() {}, setTimeframe() {} };
  const use = (sel) => sel(state);
  use.getState = () => state;
  return { __esModule: true, default: use };
});
const mockCard = jest.fn();
const stub = (name) => ({ __esModule: true, default: () => <div data-testid={name} /> });
jest.mock('../components/trade/MarketChartPanel', () => stub('chart'));
jest.mock('../components/trade/SymbolHeader', () => stub('symbol-header'));
jest.mock('../components/trade/OrderBookPanel', () => stub('order-book'));
jest.mock('../components/trade/TradesTapePanel', () => stub('trades-tape'));
jest.mock('../components/trade/OrderCard', () => ({ __esModule: true, default: (p) => { mockCard(p); return <div data-testid="order-card" />; } }));
jest.mock('../components/trade/BottomStrip', () => stub('strip'));
jest.mock('../components/trade/MarketStatsPanel', () => stub('stats'));
jest.mock('../components/trade/SymbolLiquidations', () => stub('liqs'));
jest.mock('../components/ai/AgentLauncher', () => stub('launcher'));
jest.mock('../components/ai/StrategyChip', () => stub('chip'));

const Trade = require('./Trade').default;
let container; let root;
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => {
  localStorage.clear(); mockSubscribe.mockClear(); mockCard.mockClear(); mockUrl = 'FAKECOIN';
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); delete window.matchMedia; });
const mount = () => act(async () => { root.render(<Trade />); });

test('an unlisted ?symbol= shows the notice with a Markets link and falls back to the last valid symbol', async () => {
  localStorage.setItem('tm:v1:anon:trade.symbol', JSON.stringify('MANTRA'));
  await mount();
  const n = container.querySelector('[data-testid="unknown-symbol"]');
  expect(n.textContent).toContain('FAKECOIN is not available for paper trading');
  expect(n.textContent).toContain('Showing MANTRA');
  expect(n.querySelector('a').getAttribute('href')).toBe('/market');
  expect(mockSubscribe).toHaveBeenCalledWith('MANTRAUSDT', expect.anything());
  expect(mockSubscribe).not.toHaveBeenCalledWith('FAKECOINUSDT', expect.anything());
});

test('no stored symbol falls back to BTC; a listed symbol shows no notice and passes its exchange spec to the order card', async () => {
  await mount();
  expect(container.querySelector('[data-testid="unknown-symbol"]').textContent).toContain('Showing BTC');
  act(() => root.unmount());
  mockUrl = 'MANTRA'; mockCard.mockClear();
  root = createRoot(container);
  await mount();
  expect(container.querySelector('[data-testid="unknown-symbol"]')).toBeNull();
  expect(mockCard.mock.calls[0][0].futures.spec).toEqual({ tickSize: 0.00001, stepSize: 1, minNotional: 5 });
});

test('symbol list missing: nothing is called unknown (cannot tell)', async () => {
  mockSyms = null;
  await mount();
  expect(container.querySelector('[data-testid="unknown-symbol"]')).toBeNull();
  expect(mockCard.mock.calls[0][0].futures.spec).toBeNull();
});
