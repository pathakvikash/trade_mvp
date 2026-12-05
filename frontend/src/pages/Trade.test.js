import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import Trade from './Trade';

jest.mock('react-router-dom', () => ({ useSearchParams: () => [new URLSearchParams(), () => {}], useNavigate: () => () => {} }), { virtual: true });
jest.mock('axios', () => ({ __esModule: true, default: {} }));
jest.mock('../lib/usePolling', () => ({ __esModule: true, default: () => ({ data: null, loading: false }) }));
jest.mock('../lib/useOverview', () => ({ __esModule: true, default: () => ({ data: null, error: null }) }));
jest.mock('../lib/usePortfolio', () => ({ __esModule: true, default: () => ({ balance: 0, trades: [], loading: false, reload() {} }) }));
jest.mock('../lib/useFutures', () => ({ __esModule: true, default: () => ({ positions: [], orders: [] }) }));
jest.mock('../lib/useStrategyOverlay', () => ({ __esModule: true, default: () => ({ overlays: [], markers: [], chip: null }) }));
jest.mock('../store/futuresStore', () => {
  const state = { candles: [], book: null, mark: null, trades: [], interval: '1h', error: null, symbol: 'BTCUSDT', reloadSeq: 0, klineSource: null, subscribe() {}, unsubscribe() {}, setTimeframe() {} };
  const use = (sel) => sel(state);
  use.getState = () => state;
  return { __esModule: true, default: use };
});
const stub = (name, f) => ({ __esModule: true, default: f || ((p) => <div data-testid={name} data-mobile={String(!!p.mobile)} data-tab={p.panelTab} data-side={p.initialSide} /> ) });
jest.mock('../components/trade/MarketChartPanel', () => stub('chart'));
jest.mock('../components/trade/SymbolHeader', () => stub('symbol-header'));
jest.mock('../components/trade/OrderBookPanel', () => stub('order-book'));
jest.mock('../components/trade/TradesTapePanel', () => stub('trades-tape'));
jest.mock('../components/trade/OrderCard', () => stub('order-card'));
jest.mock('../components/trade/BottomStrip', () => stub('strip'));
jest.mock('../components/trade/MarketStatsPanel', () => stub('stats'));
jest.mock('../components/trade/SymbolLiquidations', () => stub('liqs'));
jest.mock('../components/ai/AgentLauncher', () => stub('launcher'));
jest.mock('../components/ai/StrategyChip', () => stub('chip'));

const mq = (phone) => (q) => ({ matches: phone && /max-width: 767px/.test(q), addEventListener() {}, removeEventListener() {} });
let container;
let root;
const $ = (id) => document.querySelector(`[data-testid="${id}"]`);
const tab = (name) => [...container.querySelectorAll('[role="tab"]')].find((b) => b.textContent === name);
const mount = async (phone) => { window.matchMedia = mq(phone); await act(async () => { root.render(<Trade />); }); };
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => { localStorage.clear(); container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); delete window.matchMedia; });

describe('phone layout', () => {
  test('chart first, then one panel at a time chosen by segmented tabs', async () => {
    await mount(true);
    expect($('chart').getAttribute('data-mobile')).toBe('true');
    expect($('order-card')).toBeNull(); // the form is not in the scroll flow
    expect($('order-book')).toBeNull();
    expect($('strip').getAttribute('data-tab')).toBe('positions');
    act(() => tab('Book').click());
    expect($('order-book')).not.toBeNull();
    expect($('trades-tape')).toBeNull();
    act(() => tab('Trades').click());
    expect($('order-book')).toBeNull();
    expect($('trades-tape')).not.toBeNull();
    act(() => tab('AI Copilot').click());
    expect($('strip').getAttribute('data-tab')).toBe('copilot');
    act(() => tab('Orders').click());
    expect($('strip').getAttribute('data-tab')).toBe('orders');
  });

  test('the sticky bottom bar opens the order form in a sheet on the chosen side', async () => {
    await mount(true);
    const bar = $('trade-action-bar');
    const [, buy, sell] = bar.querySelectorAll('button, [data-testid="launcher"]');
    expect($('order-card')).toBeNull();
    act(() => sell.click());
    expect(document.querySelector('[role="dialog"][aria-label="Order BTC"]')).not.toBeNull();
    expect($('order-card').getAttribute('data-side')).toBe('sell');
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect($('order-card')).toBeNull();
    act(() => buy.click());
    expect($('order-card').getAttribute('data-side')).toBe('buy');
    act(() => document.querySelector('[data-testid="sheet-backdrop"]').click());
    expect($('order-card')).toBeNull();
  });
});

test('desktop keeps the multi-column layout: order form inline, no action bar', async () => {
  await mount(false);
  expect($('order-card')).not.toBeNull();
  expect($('order-book')).not.toBeNull();
  expect($('trade-action-bar')).toBeNull();
  expect($('chart').getAttribute('data-mobile')).toBe('false');
});
