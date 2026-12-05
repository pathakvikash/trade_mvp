import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import Layout from './Layout';

let mockPath = '/trade';
jest.mock('react-router-dom', () => {
  const h = require('react').createElement;
  const NavLink = ({ to, children, className, ...r }) => h('a', { href: to, className: typeof className === 'function' ? className({ isActive: false }) : className, ...r }, children);
  return {
    Link: ({ to, children, ...r }) => h('a', { href: to, ...r }, children),
    NavLink,
    Outlet: () => h('div', { 'data-testid': 'page' }),
    useLocation: () => ({ pathname: mockPath }),
    useNavigate: () => () => {},
  };
}, { virtual: true });
jest.mock('axios', () => ({ __esModule: true, default: {} }));
jest.mock('../lib/usePolling', () => ({ __esModule: true, default: () => ({ data: null }) }));
jest.mock('../lib/socket', () => ({ __esModule: true, useSocketStatus: () => 'connected', getAlertsSocket: () => ({ on() {}, off() {}, connect() {}, disconnect() {} }), getMarketSocket: () => ({ on() {}, off() {}, connected: true }) }));

let container;
let root;
const render = () => act(() => { root.render(<Layout />); });
const menu = () => container.querySelector('[aria-label="Open menu"]');
const drawer = () => container.querySelector('aside[role="dialog"]');
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => { localStorage.clear(); mockPath = '/trade'; container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); });

test.each(['/trade', '/news/42', '/dashboard'])('the header always renders the menu button, never shrinkable (%s)', (path) => {
  mockPath = path;
  render();
  expect(menu()).not.toBeNull();
  expect(menu().className).toMatch(/shrink-0/);
  expect(menu().className).toMatch(/h-11 w-11/); // 44px touch target
});

test('nested pages get a back button in the top bar, top-level pages do not', () => {
  mockPath = '/news/42';
  render();
  expect(container.querySelector('[aria-label="Back"]')).not.toBeNull();
  mockPath = '/trade';
  render();
  expect(container.querySelector('[aria-label="Back"]')).toBeNull();
});

describe('mobile drawer', () => {
  test('opens as a modal dialog and locks the page scroll behind it', () => {
    render();
    expect(drawer()).toBeNull();
    act(() => menu().click());
    expect(drawer().getAttribute('aria-modal')).toBe('true');
    expect(container.querySelector('main').className).toMatch(/overflow-hidden/);
    expect(drawer().contains(document.activeElement)).toBe(true); // focus moved in (trapped)
  });

  test('Escape closes it', () => {
    render();
    act(() => menu().click());
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(drawer()).toBeNull();
    expect(container.querySelector('main').className).not.toMatch(/overflow-hidden/);
  });

  test('a backdrop tap closes it', () => {
    render();
    act(() => menu().click());
    act(() => container.querySelector('[data-testid="drawer-backdrop"]').click());
    expect(drawer()).toBeNull();
  });

  test('a route change closes it', () => {
    render();
    act(() => menu().click());
    expect(drawer()).not.toBeNull();
    mockPath = '/dashboard';
    render();
    expect(drawer()).toBeNull();
  });

  test('Tab wraps inside the drawer', () => {
    render();
    act(() => menu().click());
    const focusables = [...drawer().querySelectorAll('a[href], button')];
    focusables[focusables.length - 1].focus();
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(e); });
    expect(e.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(focusables[0]);
  });
});
