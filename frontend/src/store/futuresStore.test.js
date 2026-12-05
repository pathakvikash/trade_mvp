import axios from 'axios';
import useFuturesStore, { mergeTick } from './futuresStore';

jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn() } }));
const mockHandlers = {};
const mockEmit = jest.fn();
jest.mock('../lib/socket', () => ({ getFuturesSocket: () => ({ on: (ev, fn) => { mockHandlers[ev] = fn; }, emit: mockEmit, connected: false }) }));

const candle = (time, close) => ({ time, open: close, high: close, low: close, close, volume: 1 });
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

test('a late 1m response does not pollute a higher timeframe chart', async () => {
  const oneMin = deferred();
  axios.get.mockImplementation((url, { params } = {}) => {
    if (url.includes('/liquidations/')) return Promise.resolve({ data: { events: [], since: 1 } });
    return params.interval === '1m' ? oneMin.promise : Promise.resolve({ data: [candle(300, 5)] });
  });

  const sub = useFuturesStore.getState().subscribe('BTCUSDT');
  useFuturesStore.getState().setTimeframe('5m');
  await new Promise((r) => setTimeout(r, 0)); // 5m + liquidations land
  oneMin.resolve({ data: [candle(60, 1), candle(120, 2)] });
  await sub;

  const s = useFuturesStore.getState();
  expect(s.interval).toBe('5m');
  expect(s.candles).toEqual([candle(300, 5)]);
});

test('a successful reload clears load_failed; no_market blocks timeframe changes', async () => {
  axios.get.mockResolvedValue({ data: [candle(60, 1)] });
  useFuturesStore.setState({ symbol: 'BTCUSDT', interval: '1m', error: 'load_failed' });
  useFuturesStore.getState().setTimeframe('5m');
  await new Promise((r) => setTimeout(r, 0));
  expect(useFuturesStore.getState().error).toBeNull();

  useFuturesStore.setState({ error: 'no_market' });
  useFuturesStore.getState().setTimeframe('1h');
  expect(useFuturesStore.getState().interval).toBe('5m');
});

test('first socket connect does not refetch klines; a reconnect does; futures:error sets load_failed', async () => {
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.includes('/liquidations/') ? { events: [], since: 1 } : [candle(60, 1)] }));
  await useFuturesStore.getState().subscribe('ETHUSDT'); // wires the socket
  axios.get.mockClear();
  mockHandlers.connect();
  expect(axios.get).not.toHaveBeenCalled();
  mockHandlers.connect();
  expect(axios.get).toHaveBeenCalledTimes(1);
  await new Promise((r) => setTimeout(r, 0));
  mockHandlers['futures:error']({ message: 'x' });
  expect(useFuturesStore.getState().error).toBe('load_failed');
});

describe('persisted timeframe', () => {
  const open = async (pref) => {
    axios.get.mockResolvedValue({ data: [candle(60, 1)] });
    useFuturesStore.getState().unsubscribe();
    await useFuturesStore.getState().subscribe('BTCUSDT', pref);
  };
  beforeEach(() => localStorage.clear());

  test('setTimeframe persists; it survives unsubscribe/subscribe and beats the preference', async () => {
    await open('1h');
    expect(useFuturesStore.getState().interval).toBe('1h'); // nothing stored: preference
    useFuturesStore.getState().setTimeframe('15m');
    await new Promise((r) => setTimeout(r, 0));
    await open('1h');
    expect(useFuturesStore.getState().interval).toBe('15m');
  });

  test('an invalid stored value falls back to the preference, then 1m', async () => {
    localStorage.setItem('tm:v1:anon:trade.timeframe', JSON.stringify('3m'));
    await open('4h');
    expect(useFuturesStore.getState().interval).toBe('4h');
    await open('bogus');
    expect(useFuturesStore.getState().interval).toBe('1m');
  });
});

test('empty spot/unavailable klines are not a failure: klineSource stored and futures:subscribe still emitted', async () => {
  for (const source of ['spot', 'unavailable']) {
    mockEmit.mockClear();
    axios.get.mockImplementation((url) => Promise.resolve(url.includes('/liquidations/')
      ? { data: { events: [], since: 1 } }
      : { data: [], headers: { 'x-data-source': source } }));
    useFuturesStore.getState().unsubscribe();
    await useFuturesStore.getState().subscribe('SOLUSDT');
    const s = useFuturesStore.getState();
    expect(s.error).toBeNull();
    expect(s.klineSource).toBe(source);
    expect(mockEmit).toHaveBeenCalledWith('futures:subscribe', { symbol: 'SOLUSDT' });
  }
});

test('klineSource is null without the header', async () => {
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.includes('/liquidations/') ? { events: [], since: 1 } : [candle(60, 1)] }));
  useFuturesStore.getState().unsubscribe();
  await useFuturesStore.getState().subscribe('XRPUSDT');
  expect(useFuturesStore.getState().klineSource).toBeNull();
});

describe('mergeTick', () => {
  const base = [candle(60, 1), candle(120, 2)];
  test('same time replaces the last candle without touching the input', () => {
    const out = mergeTick(base, candle(120, 9));
    expect(out.map((c) => c.close)).toEqual([1, 9]);
    expect(base[1].close).toBe(2);
  });
  test('newer time appends and caps at 1500', () => {
    expect(mergeTick(base, candle(180, 3)).map((c) => c.time)).toEqual([60, 120, 180]);
    const big = Array.from({ length: 1500 }, (_, i) => candle(i, i));
    const out = mergeTick(big, candle(1500, 0));
    expect(out).toHaveLength(1500);
    expect(out[0].time).toBe(1);
  });
  test('out-of-order tick falls back to a deduped sorted merge', () => {
    expect(mergeTick(base, candle(90, 5)).map((c) => c.time)).toEqual([60, 90, 120]);
    expect(mergeTick(base, candle(60, 7)).map((c) => c.close)).toEqual([7, 2]);
  });
  test('empty series starts with the tick', () => {
    expect(mergeTick([], candle(60, 1))).toHaveLength(1);
  });
});
