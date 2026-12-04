import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import LiqHeat from './LiqHeat';

let mockCols = 0;
jest.mock('../../lib/usePolling', () => ({
  __esModule: true,
  default: () => ({ data: { cols: mockCols, max: 800, candles: [] }, error: null, loading: false, fetching: false, source: null }),
}));
jest.mock('./MaxPain', () => () => <div data-testid="maxpain" />);
jest.mock('./LiqHeatmap', () => ({ __esModule: true, default: () => null, RANGES: [{ id: '24h', label: '24h' }] }));
jest.mock('./LiqSide', () => ({ KeyLevels: () => <div data-testid="levels" />, Overview: () => <div data-testid="overview" /> }));

global.IS_REACT_ACT_ENVIRONMENT = true;

test('the floating legend is mounted with the heatmap and can be opened', () => {
  localStorage.clear();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<LiqHeat symbol="BTCUSDT" />));
  const fab = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Legend');
  expect(fab).toBeTruthy();
  act(() => fab.click());
  expect(container.querySelector('[role="region"][aria-label="Heatmap legend"]')).not.toBeNull();
  act(() => root.unmount());
  container.remove();
});

test('hiding every side panel removes the side column; one left keeps it', () => {
  mockCols = 5;
  localStorage.clear();
  localStorage.setItem('tm:v1:anon:liquidation.panels', JSON.stringify({ levels: false, maxPain: false, overview: false }));
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<LiqHeat symbol="BTCUSDT" />));
  expect(container.querySelector('[data-testid="levels"]')).toBeNull();
  expect(container.querySelector('[data-testid="maxpain"]')).toBeNull();
  expect(container.firstChild.className).not.toContain('340px');
  localStorage.setItem('tm:v1:anon:liquidation.panels', JSON.stringify({ levels: false, maxPain: false, overview: true }));
  act(() => root.unmount());
  const root2 = createRoot(container);
  act(() => root2.render(<LiqHeat symbol="BTCUSDT" />));
  expect(container.querySelector('[data-testid="overview"]')).not.toBeNull();
  expect(container.firstChild.className).toContain('340px');
  act(() => root2.unmount());
  container.remove();
  mockCols = 0;
});
