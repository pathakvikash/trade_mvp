import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import Toasts from './Toasts';
import useAlertStore, { MAX_TOASTS } from '../../store/alertStore';

const mockHandlers = {};
jest.mock('axios', () => ({ __esModule: true, default: {} }));
jest.mock('../../lib/socket', () => ({ __esModule: true, getAlertsSocket: () => ({ on: (e, f) => { mockHandlers[e] = f; }, off() {}, connect() {}, disconnect() {} }) }));

const trig = (n) => ({ symbol: 'BTCUSDT', condition: 'above', threshold: n, observed: n + 1, direction: 'above' });
let container;
let root;
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => { jest.useFakeTimers(); useAlertStore.setState({ toasts: [] }); container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); jest.useRealTimers(); });

test('at most two toasts are kept; the oldest is dropped', () => {
  const off = useAlertStore.getState().connect('t');
  act(() => { [1, 2, 3].forEach((n) => mockHandlers['alert:triggered'](trig(n))); });
  expect(MAX_TOASTS).toBe(2);
  expect(useAlertStore.getState().toasts.map((t) => t.threshold)).toEqual([2, 3]);
  off();
});

test('auto-dismisses after 8 seconds', () => {
  const off = useAlertStore.getState().connect('t');
  act(() => mockHandlers['alert:triggered'](trig(1)));
  expect(useAlertStore.getState().toasts).toHaveLength(1);
  act(() => { jest.advanceTimersByTime(8100); });
  expect(useAlertStore.getState().toasts).toHaveLength(0);
  off();
});

test('tap on a toast dismisses it, and so does a sideways swipe', () => {
  useAlertStore.setState({ toasts: [{ id: 1, ...trig(1) }, { id: 2, ...trig(2) }] });
  act(() => { root.render(<Toasts />); });
  let toasts = container.querySelectorAll('[data-testid="toast"]');
  expect(toasts).toHaveLength(2);
  act(() => toasts[0].click());
  expect(useAlertStore.getState().toasts.map((t) => t.id)).toEqual([2]);
  toasts = container.querySelectorAll('[data-testid="toast"]');
  const touch = (type, x) => new TouchEvent(type, { bubbles: true, touches: type === 'touchstart' ? [{ clientX: x }] : [], changedTouches: [{ clientX: x }] });
  act(() => { toasts[0].dispatchEvent(touch('touchstart', 200)); toasts[0].dispatchEvent(touch('touchend', 60)); });
  expect(useAlertStore.getState().toasts).toHaveLength(0);
});
