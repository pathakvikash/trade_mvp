import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import useOverview, { __resetOverview } from './useOverview';

jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(), isCancel: () => false } }));

let a;
let b;
const A = ({ ms }) => { a = useOverview(ms); return null; };
const B = ({ ms, on }) => { b = useOverview(ms, on); return null; };
const mount = async (el) => { const root = createRoot(document.createElement('div')); await act(async () => { root.render(el); }); return root; };
const tick = (ms) => act(async () => { jest.advanceTimersByTime(ms); });

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => { jest.useFakeTimers(); axios.get.mockReset(); axios.get.mockResolvedValue({ data: [{ symbol: 'BTCUSDT' }] }); __resetOverview(); });
afterEach(() => jest.useRealTimers());

test('two subscribers share one request and one data reference', async () => {
  const ra = await mount(<A ms={60000} />);
  const rb = await mount(<B ms={30000} on />);
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(a.data).toBe(b.data);
  expect(a.data).toEqual([{ symbol: 'BTCUSDT' }]);
  act(() => { ra.unmount(); rb.unmount(); });
});

test('polls at the shortest active interval, relaxes when it leaves, idles with no subscribers', async () => {
  const ra = await mount(<A ms={60000} />);
  const rb = await mount(<B ms={15000} on />);
  await tick(15100);
  expect(axios.get).toHaveBeenCalledTimes(2);
  act(() => rb.unmount());
  await tick(30000);
  expect(axios.get).toHaveBeenCalledTimes(2); // now 60 s
  await tick(31000);
  expect(axios.get).toHaveBeenCalledTimes(3);
  act(() => ra.unmount());
  await tick(120000);
  expect(axios.get).toHaveBeenCalledTimes(3);
});

test('a disabled subscriber does not poll; an identical reply keeps the reference', async () => {
  const rb = await mount(<B ms={1000} on={false} />);
  await tick(5000);
  expect(axios.get).not.toHaveBeenCalled();
  act(() => rb.unmount());
  const ra = await mount(<A ms={1000} />);
  const first = a.data;
  await tick(1100);
  expect(axios.get).toHaveBeenCalledTimes(2);
  expect(a.data).toBe(first);
  act(() => ra.unmount());
});
