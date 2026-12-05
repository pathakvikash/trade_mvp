import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import LiveChartPanel from './LiveChartPanel';
import useFuturesStore from '../../store/futuresStore';

jest.mock('axios', () => ({ __esModule: true, default: {} }));
jest.mock('../../lib/socket', () => ({ getFuturesSocket: () => ({ on() {}, emit() {}, connected: true }) }));
jest.mock('../../lib/useStrategyOverlay', () => ({ __esModule: true, default: () => ({ overlays: [], markers: [], chip: null }) }));
const mockSeen = [];
jest.mock('./MarketChartPanel', () => ({ __esModule: true, default: (p) => { mockSeen.push(p.lines); return null; } }));

const candle = (i) => ({ time: i, open: 1, high: 1, low: 1, close: 100 + i, volume: 1 });
const base = { futuresSymbol: 'BTCUSDT', symbol: 'BTC', futuresOrders: [], spotOrders: [], accountTrades: [], interval: '1m' };
const POS = [{ _id: 'p1', status: 'open', symbol: 'BTCUSDT', side: 'long', leverage: 5, size: 1, entryPrice: 90, liqPrice: 50 }];

let host;
let root;
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => {
  mockSeen.length = 0;
  host = document.createElement('div');
  root = createRoot(host);
  useFuturesStore.setState({ symbol: 'BTCUSDT', candles: [candle(0)], mark: null });
});
afterEach(() => { act(() => root.unmount()); });

const tick = (n) => { for (let i = 1; i <= n; i += 1) act(() => useFuturesStore.setState({ candles: [candle(i)] })); };

test('lines keep their identity across price ticks when the symbol has no open position', () => {
  act(() => root.render(<LiveChartPanel {...base} positions={[]} />));
  tick(30);
  expect(mockSeen.length).toBeGreaterThan(5); // the chart did re-render for candles
  expect(new Set(mockSeen).size).toBe(1);
});

test('with an open position the P/L text follows the price at most once per throttle window, not per tick', () => {
  act(() => root.render(<LiveChartPanel {...base} positions={POS} />));
  tick(30);
  expect(new Set(mockSeen).size).toBeLessThanOrEqual(3); // mount, leading update, one trailing update
  expect(mockSeen[mockSeen.length - 1].some((l) => l.kind === 'entry')).toBe(true);
});
