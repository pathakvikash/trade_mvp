import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import MarketSocket, { LINGER_MS, toMarketRows } from './MarketSocket';
import TickerBar from './shell/TickerBar';
import useMarketStore from '../store/marketStore';
import useUserStore from '../store/userStore';
import { __resetOverview } from '../lib/useOverview';
import { disconnectMarketSocket } from '../lib/socket';

// react-router-dom is not resolvable in jest here (other tests mock it virtually): a tiny path holder stands in.
let mockPath = '/';
jest.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: mockPath }), Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(), isCancel: () => false } }));
jest.mock('../lib/socket', () => ({ disconnectMarketSocket: jest.fn(), getMarketSocket: jest.fn() }));

global.IS_REACT_ACT_ENVIRONMENT = true;
const ROWS = [{ symbol: 'BTCUSDT', lastPrice: 61234, priceChangePercent: 2.5 }];
let root;
let initSocket;
let cleanup;
const mount = async (path) => {
  mockPath = path;
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(<MarketSocket />));
};
const nav = (p) => act(async () => { mockPath = p; root.render(<MarketSocket />); });

beforeEach(() => {
  jest.useFakeTimers();
  __resetOverview();
  cleanup = jest.fn();
  initSocket = jest.fn(() => cleanup);
  useMarketStore.setState({ marketData: [], initSocket });
  axios.get.mockResolvedValue({ data: ROWS });
  disconnectMarketSocket.mockClear();
});
afterEach(() => { act(() => root.unmount()); jest.useRealTimers(); });

test.each(['/', '/news', '/news/42', '/docs', '/stocks'])('no socket on %s, ticker data comes from the REST snapshot', async (p) => {
  await mount(p);
  expect(initSocket).not.toHaveBeenCalled();
  expect(axios.get).toHaveBeenCalled();
  expect(useMarketStore.getState().marketData[0]).toMatchObject({ symbol: 'btc', current_price: 61234 });
});

test.each(['/trade', '/market', '/dashboard', '/derivatives', '/liquidation', '/portfolio', '/bots'])('socket connects on %s', async (p) => {
  await mount(p);
  expect(initSocket).toHaveBeenCalledTimes(1);
  expect(axios.get).not.toHaveBeenCalled();
});

test('auth pages use neither', async () => {
  await mount('/login');
  expect(initSocket).not.toHaveBeenCalled();
  expect(axios.get).not.toHaveBeenCalled();
});

test('leaving a live page keeps the socket for LINGER_MS, returning does not reconnect, then it disconnects', async () => {
  await mount('/trade');
  await nav('/news');
  act(() => jest.advanceTimersByTime(LINGER_MS - 1000));
  expect(disconnectMarketSocket).not.toHaveBeenCalled();
  expect(axios.get).not.toHaveBeenCalled(); // the socket still feeds the store
  await nav('/trade');
  act(() => jest.advanceTimersByTime(LINGER_MS * 2));
  expect(initSocket).toHaveBeenCalledTimes(1);
  expect(disconnectMarketSocket).not.toHaveBeenCalled();
  await nav('/docs');
  await act(async () => jest.advanceTimersByTime(LINGER_MS));
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(disconnectMarketSocket).toHaveBeenCalledTimes(1);
  expect(axios.get).toHaveBeenCalled(); // snapshot polling resumes
  await nav('/trade');
  expect(initSocket).toHaveBeenCalledTimes(2);
});

test('ticker renders snapshot prices on a public page', async () => {
  useUserStore.setState({ token: 't', user: { _id: 'u', preferences: {} } });
  mockPath = '/';
  const el = document.createElement('div');
  const r2 = createRoot(el);
  await act(async () => r2.render(<><MarketSocket /><TickerBar /></>));
  expect(el.textContent).toContain('BTC');
  expect(el.textContent).toContain('+2.50%');
  act(() => r2.unmount());
});

test('toMarketRows maps futures rows to ticker rows', () => {
  expect(toMarketRows(ROWS)).toEqual([{ id: 'btc', symbol: 'btc', name: 'BTC', current_price: 61234, price_change_percentage_24h: 2.5 }]);
});
