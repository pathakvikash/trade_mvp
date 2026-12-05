import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import useInView, { pollMs } from './useInView';

let io;
let seen;
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => {
  io = null;
  global.IntersectionObserver = class {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; io = this; }
    observe() {}
    disconnect() { this.gone = true; }
  };
});
afterEach(() => { delete global.IntersectionObserver; delete window.matchMedia; });

const Probe = () => { const [ref, inView] = useInView(); seen = inView; return <div ref={ref} />; };
const mount = async () => { const root = createRoot(document.createElement('div')); await act(async () => { root.render(<Probe />); }); return root; };

test('starts out of view, follows the observer both ways, observes with a 300px margin', async () => {
  const root = await mount();
  expect(seen).toBe(false);
  expect(io.opts.rootMargin).toBe('300px');
  act(() => io.cb([{ isIntersecting: true }]));
  expect(seen).toBe(true);
  act(() => io.cb([{ isIntersecting: false }]));
  expect(seen).toBe(false);
  act(() => root.unmount());
  expect(io.gone).toBe(true);
});

test('without IntersectionObserver the element counts as in view', async () => {
  delete global.IntersectionObserver;
  const root = await mount();
  expect(seen).toBe(true);
  act(() => root.unmount());
});

test('pollMs doubles 5 s polls only on narrow screens', () => {
  window.matchMedia = (q) => ({ matches: q.includes('767') });
  expect(pollMs(5000)).toBe(10000);
  expect(pollMs(15000)).toBe(15000);
  window.matchMedia = () => ({ matches: false });
  expect(pollMs(5000)).toBe(5000);
});
