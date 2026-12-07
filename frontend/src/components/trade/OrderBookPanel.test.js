import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import OrderBookPanel from './OrderBookPanel';
import useFuturesStore from '../../store/futuresStore';

jest.mock('axios', () => ({ __esModule: true, default: {} }));
jest.mock('../../lib/socket', () => ({ getFuturesSocket: () => ({ on() {}, emit() {} }) }));

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });

test('clicking a book row hands its price and side to onPickPrice; Enter works too', async () => {
  useFuturesStore.setState({ book: { asks: [['101.5', '1'], ['102', '2']], bids: [['100.5', '3']] }, error: null });
  const onPick = jest.fn();
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => { root.render(<OrderBookPanel onPickPrice={onPick} />); });
  const row = (p) => el.querySelector(`[aria-label="Use ${p} as limit price"]`);
  await act(async () => { row('101.5').click(); });
  expect(onPick).toHaveBeenLastCalledWith('101.5', 'ask');
  await act(async () => { row('100.5').click(); });
  expect(onPick).toHaveBeenLastCalledWith('100.5', 'bid');
  await act(async () => { row('102').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect(onPick).toHaveBeenLastCalledWith('102', 'ask');
  act(() => root.unmount());
  el.remove();
});
