import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import Liquidation from './Liquidation';
import { usePanels } from '../components/liquidation/heatView';
import useAgentStore from '../store/agentStore';

let mockQuery = '';
jest.mock('react-router-dom', () => {
  const React = require('react');
  return { __esModule: true, Link: ({ to, children, ...r }) => React.createElement('a', { href: to, ...r }, children), useSearchParams: () => [new URLSearchParams(mockQuery), jest.fn()] };
}, { virtual: true });
const mockOverview = [
  { symbol: 'BTCUSDT', quoteVolume: 900 }, { symbol: 'ETHUSDT', quoteVolume: 800 }, { symbol: 'SOLUSDT', quoteVolume: 700 }, { symbol: 'BADCOIN', quoteVolume: 9999 },
  ...Array.from({ length: 25 }, (_, i) => ({ symbol: `C${i}USDT`, quoteVolume: i })),
];
jest.mock('../lib/usePolling', () => ({ __esModule: true, default: () => ({ data: null, error: null }) }));
jest.mock('../lib/useOverview', () => ({ __esModule: true, default: () => ({ data: mockOverview, error: null }) }));
jest.mock('../components/LiquidationHeatmap', () => () => null);
jest.mock('../components/liquidation/Summary', () => () => null);
jest.mock('../components/liquidation/CoinTreemap', () => () => null);
jest.mock('../components/liquidation/LiqHeat', () => () => null);
jest.mock('../components/liquidation/LiqMap', () => function LiqMapStub() {
  const { setPanel } = require('../components/liquidation/heatView').usePanels();
  return <button id="liqmap" onClick={() => setPanel('liqMap', false)}>map</button>;
});
jest.mock('../components/liquidation/Cvd', () => () => null);
jest.mock('../components/liquidation/LiveFeed', () => () => null);
jest.mock('../components/ui/PairPicker', () => ({ onChange }) => <button id="pick" onClick={() => onChange('ETHUSDT')} />);

let container;
let root;
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => { localStorage.clear(); mockQuery = ''; container = document.createElement('div'); root = createRoot(container); });
afterEach(() => act(() => root.unmount()));

const render = () => act(() => root.render(<Liquidation />));
const title = () => container.querySelector('h1').textContent;

test('selected symbol survives unmount/remount, URL still wins', () => {
  render();
  expect(title()).toContain('BTCUSDT');
  act(() => container.querySelector('#pick').click());
  act(() => root.unmount());
  root = createRoot(container);
  render();
  expect(title()).toContain('ETHUSDT');
  act(() => root.unmount());
  root = createRoot(container);
  mockQuery = 'symbol=SOLUSDT';
  render();
  expect(title()).toContain('SOLUSDT');
});

test('a stale stored symbol falls back to BTCUSDT', () => {
  localStorage.setItem('tm:v1:anon:liquidation.symbol', '"nonsense"');
  render();
  expect(title()).toContain('BTCUSDT');
});

test('Ask AI opens the dock with the liquidation page context', () => {
  render();
  act(() => [...container.querySelectorAll('button')].find((b) => b.textContent === 'Ask AI').click());
  expect(useAgentStore.getState().open).toBe(true);
  expect(useAgentStore.getState().ctx).toMatchObject({ kind: 'perp', symbol: 'BTCUSDT', page: 'liquidation' });
});

test('below the feed: related tools, other coins (top 20 by volume, not the current coin), FAQ', () => {
  render();
  expect(container.textContent).toContain('Related tools');
  const links = [...container.querySelectorAll('ul[aria-label="Other coins"] a')].map((a) => a.textContent);
  expect(links).toHaveLength(20);
  expect(links[0]).toBe('ETH Liquidation Heatmap'); // BTCUSDT is the current symbol, BADCOIN is not a valid perp symbol
  expect(links).not.toContain('BTC Liquidation Heatmap');
  expect(container.textContent).toContain('About these numbers');
});

test('picking another coin switches the page symbol', () => {
  render();
  act(() => [...container.querySelectorAll('ul[aria-label="Other coins"] a')].find((a) => a.textContent.startsWith('SOL')).click());
  expect(title()).toContain('SOLUSDT');
});

const has = (t) => container.textContent.includes(t);

test('an unchecked panel disappears and stays hidden after a remount', () => {
  localStorage.setItem('tm:v1:anon:liquidation.panels', JSON.stringify({ related: false, faq: false }));
  render();
  expect(has('Related tools')).toBe(false);
  expect(has('About these numbers')).toBe(false);
  expect(has('Liquidation heatmaps of other coins')).toBe(true);
  act(() => root.unmount());
  root = createRoot(container);
  render();
  expect(has('Related tools')).toBe(false);
});

test('the map close button hides it and the stored flag brings it back', () => {
  render();
  act(() => container.querySelector('#liqmap').click());
  expect(container.querySelector('#liqmap')).toBeNull();
  let setBack;
  const Probe = () => { setBack = usePanels().setPanel; return null; };
  const probe = createRoot(document.createElement('div'));
  act(() => probe.render(<Probe />));
  act(() => setBack('liqMap', true)); // what ticking the Display checkbox does
  act(() => probe.unmount());
  expect(container.querySelector('#liqmap')).not.toBeNull();
});
