import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
jest.mock('react-router-dom', () => ({ __esModule: true, Link: ({ to, children, ...r }) => require('react').createElement('a', { href: to, ...r }, children) }), { virtual: true });
jest.mock('axios', () => ({ __esModule: true, default: {} }));
jest.mock('../../lib/usePolling', () => ({ __esModule: true, default: () => ({ data: null }) }));
const FundingStrip = require('./FundingStrip').default;
const BotList = require('../bots/BotList').default;

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container; let root;
beforeEach(() => { container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); });

// The row action stays a button; the Trade link is its sibling (never nested in it).
const check = (action, link, href) => {
  expect(link.getAttribute('href')).toBe(href);
  expect(link.closest('button')).toBeNull();
  expect(action.contains(link)).toBe(false);
};

test('FundingStrip: cell button selects, sibling link opens Trade without selecting', () => {
  const onSelect = jest.fn();
  act(() => root.render(<FundingStrip rows={[{ symbol: 'ETHUSDT', fundingRate: 0.0001, quoteVolume: 5 }]} selected={null} onSelect={onSelect} />));
  const button = container.querySelector('button[aria-pressed]');
  check(button, container.querySelector('a[aria-label="Trade ETH"]'), '/trade?symbol=ETH');
  act(() => container.querySelector('a[aria-label="Trade ETH"]').click());
  expect(onSelect).not.toHaveBeenCalled();
  act(() => button.click());
  expect(onSelect).toHaveBeenCalledWith('ETHUSDT');
});

test('BotList: row button selects, sibling Trade link goes to the bot symbol', () => {
  const onSelect = jest.fn();
  act(() => root.render(<BotList bots={[{ _id: 'b1', name: 'Bot', symbol: 'SOL', interval: '1h', sizeUsd: 100, leverage: 2, status: 'paused' }]} selectedId={null} onSelect={onSelect} />));
  check(container.querySelector('li button'), container.querySelector('a[aria-label="Trade SOL"]'), '/trade?symbol=SOL');
  act(() => container.querySelector('li button').click());
  expect(onSelect).toHaveBeenCalledWith('b1');
});
