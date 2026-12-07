import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
jest.mock('react-router-dom', () => ({ __esModule: true, Link: ({ to, children, ...r }) => require('react').createElement('a', { href: to, ...r }, children) }), { virtual: true });
const TradeLink = require('./TradeLink').default;

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container; let root;
beforeEach(() => { container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); });

test('renders accessible Trade link and stops propagation', () => {
  const row = jest.fn();
  act(() => root.render(<div onClick={row}><TradeLink symbol="ethusdt">ETH</TradeLink></div>));
  const a = container.querySelector('a[aria-label="Trade ETH"]');
  expect(a.getAttribute('href')).toBe('/trade?symbol=ETH');
  act(() => a.click());
  expect(row).not.toHaveBeenCalled();
});

test('view-only instrument links to its page; unlinkable renders text', () => {
  act(() => root.render(<><TradeLink symbol="GOLD" category="commodity" /><TradeLink symbol="!!" /></>));
  expect(container.querySelector('a[aria-label="Open GOLD"]').getAttribute('href')).toBe('/derivatives?instrument=GOLD&category=commodity');
  expect(container.textContent).toContain('!!');
});
