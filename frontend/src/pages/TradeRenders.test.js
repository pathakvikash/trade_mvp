import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import Trade from './Trade';
import useFuturesStore from '../store/futuresStore';
import usePortfolio from '../lib/usePortfolio';

// Selector isolation: socket-driven store slices must re-render only the component that shows them, never the Trade page
// (counted by how often Trade calls usePortfolio, one call per Trade render) or its heavy children.
jest.mock('react-router-dom', () => ({ useSearchParams: () => [new URLSearchParams(), () => {}], useNavigate: () => () => {} }), { virtual: true });
jest.mock('axios', () => ({ __esModule: true, default: { get: () => new Promise(() => {}) } }));
jest.mock('../lib/socket', () => ({ getFuturesSocket: () => ({ on() {}, emit() {}, connected: true }) }));
jest.mock('../lib/usePolling', () => ({ __esModule: true, default: () => ({ data: null, loading: false }) }));
jest.mock('../lib/useOverview', () => ({ __esModule: true, default: () => ({ data: null, error: null }) }));
jest.mock('../lib/usePortfolio', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../lib/useFutures', () => { const f = { positions: [], orders: [] }; return { __esModule: true, default: () => f }; });
jest.mock('../lib/useStrategyOverlay', () => ({ __esModule: true, default: () => ({ overlays: [], markers: [], chip: null }) }));
const mockCount = {};
const counted = (name) => ({ __esModule: true, default: React.memo(() => { mockCount[name] = (mockCount[name] || 0) + 1; return <div data-testid={name} />; }) });
jest.mock('../components/trade/MarketChartPanel', () => counted('chart'));
jest.mock('../components/trade/OrderCard', () => counted('order-card'));
jest.mock('../components/trade/BottomStrip', () => counted('strip'));
jest.mock('../components/trade/SymbolLiquidations', () => counted('liqs'));
jest.mock('../components/ai/AgentLauncher', () => counted('launcher'));

let container;
let root;
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(async () => {
  localStorage.clear();
  Object.keys(mockCount).forEach((k) => delete mockCount[k]);
  usePortfolio.mockReset(); // CRA resets mocks between tests
  const acct = { balance: 0, trades: [], loading: false, reload() {} };
  usePortfolio.mockImplementation(() => acct);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<Trade />); });
  act(() => useFuturesStore.setState({ symbol: 'BTCUSDT', error: null, candles: [{ time: 1, open: 1, high: 1, low: 1, close: 100, volume: 1 }], mark: { markPrice: 100 }, book: null, trades: [] }));
});
afterEach(() => { act(() => root.unmount()); container.remove(); useFuturesStore.setState({ symbol: null, candles: [], book: null, trades: [], mark: null }); });

test('50 book / trades / candle / mark updates re-render only the panels that show them', () => {
  const tradeRenders = usePortfolio.mock.calls.length;
  const strip = mockCount.strip;
  const card = mockCount['order-card'];
  const liqs = mockCount.liqs;
  const chart = mockCount.chart;
  for (let i = 1; i <= 50; i += 1) {
    act(() => useFuturesStore.setState({
      book: { asks: [[String(101 + i), '1']], bids: [[String(99 - i), '2']] },
      trades: [{ ts: i, price: 100 + i, qty: 1, side: 'buy' }],
      candles: [{ time: 1 + i, open: 1, high: 1, low: 1, close: 100 + i, volume: 1 }],
      mark: { markPrice: 100 + i },
    }));
  }
  expect(usePortfolio.mock.calls.length).toBe(tradeRenders); // the page itself never re-rendered
  expect(mockCount.strip).toBe(strip);
  expect(mockCount.liqs).toBe(liqs);
  expect(mockCount['order-card']).toBe(card); // the stub has no store hook; the real one only re-renders on its 1 s price throttle
  expect(mockCount.chart).toBeGreaterThan(chart); // the chart does follow the candles
  expect(container.textContent).toMatch(/Order bookPriceSizeTotal151/); // OrderBookPanel shows the latest book (best ask 151)
  expect(container.textContent).toContain('▲ buy 150'); // TradesTapePanel shows the latest print
  expect(container.textContent).toContain('BTCUSDT$150'); // SymbolHeader follows the last close
});
