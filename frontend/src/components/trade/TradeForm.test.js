import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import TradeForm from './TradeForm';
import { pushPrice } from '../../lib/orderPrefill';

let container;
let root;
let onSubmit;

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => localStorage.clear());
beforeEach(async () => {
  onSubmit = jest.fn(async () => true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<TradeForm coin={{ symbol: 'BTC', price: 100 }} symbols={['BTC', 'ETH']} overview={[]} onSymbol={() => {}} onSubmit={onSubmit} message={{ type: '', text: '' }} isSubmitting={false} balance={1000} />);
  });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const $ = (sel) => container.querySelector(sel);
const tab = (name) => [...container.querySelectorAll('[role="tab"]')].find((t) => t.textContent === name);
const setValue = (el, v) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const submitBtn = () => $('button[type="submit"]');

test('Market is the default: read-only market price, plain button label, no limit field', () => {
  expect(tab('Market').getAttribute('aria-selected')).toBe('true');
  expect($('#order-limit')).toBeNull();
  expect($('#order-price').textContent).toBe('Market price ~ 100');
  expect(submitBtn().textContent).toBe('Buy BTC');
});

test('switching to Limit prefills the last price, relabels the button and prices the total at the limit', async () => {
  await act(async () => { tab('Limit').click(); });
  expect($('#order-limit').value).toBe('100');
  expect(submitBtn().textContent).toBe('Place limit buy BTC');
  await setValue($('#order-amount'), '2');
  await setValue($('#order-limit'), '50');
  expect(container.textContent).toContain('$100.00'); // 2 x 50, not 2 x 100
});

test('limit price must be > 0: error shown and submit disabled', async () => {
  await act(async () => { tab('Limit').click(); });
  await setValue($('#order-amount'), '1');
  expect(submitBtn().disabled).toBe(false);
  await setValue($('#order-limit'), '0');
  expect(container.textContent).toContain('Limit price must be greater than 0');
  expect(submitBtn().disabled).toBe(true);
});

test('submit sends orderType and limitPrice only for limit orders', async () => {
  await setValue($('#order-amount'), '1');
  await act(async () => { $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(onSubmit).toHaveBeenLastCalledWith({ type: 'buy', amount: '1', orderType: 'market' });
  await act(async () => { tab('Limit').click(); });
  await setValue($('#order-amount'), '1');
  await setValue($('#order-limit'), '90');
  await act(async () => { $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(onSubmit).toHaveBeenLastCalledWith({ type: 'buy', amount: '1', orderType: 'limit', limitPrice: '90' });
});

test('submit bar is the last sticky element with safe-area bottom padding; one Buy/Sell control set', () => {
  const bar = submitBtn().parentElement;
  expect(bar.className).toMatch(/(^|\s)sticky(\s|$)/);
  expect(bar.className).toContain('safe-area-inset-bottom');
  expect(bar.nextElementSibling).toBeNull(); // last child of the form: nothing is left hidden under it at scroll end
  expect([...container.querySelectorAll('[aria-label="Side"] button')].map((b) => b.textContent)).toEqual(['Buy', 'Sell']);
  expect(container.querySelectorAll('button[type=submit]')).toHaveLength(1);
});

const click = (el) => act(async () => { el.click(); });
const btnText = (t) => [...container.querySelectorAll('button')].find((b) => b.textContent === t);
const pd = (el) => act(async () => { el.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true })); el.dispatchEvent(new Event('pointerup', { bubbles: true })); });

test('percent chips fill the amount from the balance and Max stays affordable; typing moves the slider', async () => {
  await click(btnText('50%'));
  expect($('#order-amount').value).toBe('4.97'); // 500 / (100 x 1.005 x 1.001): market buy headroom, 0.001 step
  expect($('input[type="range"]').getAttribute('aria-valuenow')).toBe('50');
  await click(btnText('Max'));
  expect(Number($('#order-amount').value) * 100 * 1.001).toBeLessThanOrEqual(1000);
  expect(submitBtn().disabled).toBe(false);
  await setValue($('#order-amount'), '2');
  expect($('input[type="range"]').getAttribute('aria-valuenow')).toBe('20');
});

test('slider drag fills the amount', async () => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call($('input[type="range"]'), '25');
    $('input[type="range"]').dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect($('#order-amount').value).toBe('2.485');
  expect($('input[type="range"]').getAttribute('aria-valuenow')).toBe('25');
});

test('validation: below minimum, above balance; submit disabled with the reason', async () => {
  await setValue($('#order-amount'), '0.01');
  expect(container.textContent).toContain('Minimum order value is $5.');
  expect(submitBtn().disabled).toBe(true);
  await setValue($('#order-amount'), '11');
  expect(container.textContent).toContain('Not enough balance');
  expect(submitBtn().disabled).toBe(true);
  await setValue($('#order-amount'), '1');
  expect(submitBtn().disabled).toBe(false);
});

test('limit: chips fill Last/Bid/Ask, stepper moves by a tick, hint shows distance from last', async () => {
  await act(async () => {
    root.render(<TradeForm coin={{ symbol: 'BTC', price: 100 }} quotes={{ mark: 100.5, bid: 99.9, ask: 100.1 }} symbols={['BTC']} overview={[]} onSymbol={() => {}} onSubmit={onSubmit} message={{ type: '', text: '' }} isSubmitting={false} balance={1000} />);
  });
  await act(async () => { tab('Limit').click(); });
  await click(btnText('Bid'));
  expect($('#order-limit').value).toBe('99.9');
  expect(container.textContent).toContain('-0.10% from last');
  await click(btnText('Ask'));
  expect($('#order-limit').value).toBe('100.1');
  await click(btnText('Mark'));
  expect($('#order-limit').value).toBe('100.5');
  await click(btnText('Last'));
  expect($('#order-limit').value).toBe('100');
  await pd($('button[aria-label^="Increase price"]'));
  expect($('#order-limit').value).toBe('100.01'); // 5 significant digits: tick 0.01 at 100
  await pd($('button[aria-label^="Decrease price"]'));
  await pd($('button[aria-label^="Decrease price"]'));
  expect($('#order-limit').value).toBe('99.99');
});

test('limit stepper uses the exchange tickSize when a spec is passed, and Max follows the exchange stepSize', async () => {
  const props = { coin: { symbol: 'MANTRA', price: 0.0025 }, quotes: {}, symbols: ['MANTRA'], overview: [], onSymbol: () => {}, onSubmit, message: { type: '', text: '' }, isSubmitting: false, balance: 1000, balanceLoading: false, holdings: [], spec: { tickSize: 0.00001, stepSize: 1000 } };
  await act(async () => { root.render(<TradeForm {...props} />); });
  await act(async () => { tab('Limit').click(); });
  await click(btnText('Last'));
  await pd($('button[aria-label^="Increase price"]'));
  expect($('#order-limit').value).toBe('0.00251'); // derived tick would be 1e-7
  await click(btnText('Max'));
  expect(Number($('#order-amount').value) % 1000).toBe(0);
  expect(Number($('#order-amount').value)).toBeGreaterThan(0);
});

test('a price picked in the order book fills the limit price and switches to Limit', async () => {
  expect(tab('Market').getAttribute('aria-selected')).toBe('true');
  await act(async () => { pushPrice('BTC', '123.45'); });
  expect(tab('Limit').getAttribute('aria-selected')).toBe('true');
  expect($('#order-limit').value).toBe('123.45');
  await act(async () => { pushPrice('ETH', '9'); }); // another symbol is ignored
  expect($('#order-limit').value).toBe('123.45');
});

test('sell: shows holdings, Max sells them all, more than held is refused', async () => {
  await act(async () => {
    root.render(<TradeForm coin={{ symbol: 'BTC', price: 100 }} holdings={[{ symbol: 'BTC', amount: 3.5 }]} symbols={['BTC']} overview={[]} onSymbol={() => {}} onSubmit={onSubmit} message={{ type: '', text: '' }} isSubmitting={false} balance={1000} />);
  });
  await click(btnText('Sell'));
  expect(container.textContent).toContain('3.5 BTC');
  await click(btnText('Max'));
  expect($('#order-amount').value).toBe('3.5');
  await setValue($('#order-amount'), '4');
  expect(container.textContent).toContain('You hold only 3.5 BTC');
  expect(submitBtn().disabled).toBe(true);
});
