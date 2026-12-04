import React, { useRef } from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import useZoomPan from './useZoomPan';
import { FULL, zoomAt } from './zoomView';
import LiqHeatmap from './LiqHeatmap';

global.IS_REACT_ACT_ENVIRONMENT = true;

// Plot is 300x200 at the origin. The harness exposes the view as JSON so pan offsets are checkable, not just the zoom label.
let zp;
function Harness() {
  const ref = useRef(null);
  zp = useZoomPan(ref);
  const h = zp.handlers;
  return <div ref={ref} data-testid="plot" data-view={JSON.stringify(zp.view)} onPointerDown={h.down} onPointerMove={h.move} onPointerUp={h.up} onPointerCancel={h.up} />;
}

let container; let root; let origRect;
beforeEach(() => {
  origRect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 300, bottom: 200, width: 300, height: 200 });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Harness />));
});
afterEach(() => { act(() => root.unmount()); container.remove(); Element.prototype.getBoundingClientRect = origRect; });

const plot = () => container.querySelector('[data-testid="plot"]');
const view = () => JSON.parse(plot().dataset.view);
const frame = () => act(async () => { await new Promise((r) => requestAnimationFrame(r)); });
// jsdom has no PointerEvent: a MouseEvent with pointer fields is what React's onPointer* handlers read.
const ptr = (el, type, id, x, y) => {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(e, 'pointerId', { value: id });
  Object.defineProperty(e, 'pointerType', { value: 'touch' });
  act(() => { el.dispatchEvent(e); });
};
const touchEv = (type, n) => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  e.touches = new Array(n).fill({});
  act(() => { plot().dispatchEvent(e); });
  return e;
};
const zoomIn = () => act(() => zp.zoomBy(4, { fx: 0.5, fy: 0.5 }));

test('two fingers: pinch zooms at the midpoint and the midpoint moving does not pan', async () => {
  const el = plot();
  ptr(el, 'pointerdown', 1, 100, 100); ptr(el, 'pointerdown', 2, 200, 100);
  ptr(el, 'pointermove', 2, 250, 100); // spread 100 -> 150 and the midpoint slides 150 -> 175
  await frame();
  const want = zoomAt(FULL, 1.5, 175 / 300, 0.5); // pure zoom at the new midpoint: a midpoint pan would add to this
  expect(view().k).toBeCloseTo(want.k);
  expect(view().ox).toBeCloseTo(want.ox);
  expect(view().oy).toBeCloseTo(want.oy);
});

test('three fingers pan on both axes and keep the zoom', async () => {
  zoomIn(); // k=4, centred
  const before = view();
  const el = plot();
  ptr(el, 'pointerdown', 1, 100, 100); ptr(el, 'pointerdown', 2, 150, 100); ptr(el, 'pointerdown', 3, 200, 100);
  [[1, 100], [2, 150], [3, 200]].forEach(([id, x]) => ptr(el, 'pointermove', id, x + 30, 130)); // all move (+30, +30)
  await frame();
  const after = view();
  expect(after.k).toBe(before.k);
  expect(after.ox).toBeLessThan(before.ox); // content moved right
  expect(after.oy).toBeLessThan(before.oy); // and down: both axes
});

test('2 -> 3 and 3 -> 2 fingers re-baseline without a jump', async () => {
  zoomIn();
  const el = plot();
  ptr(el, 'pointerdown', 1, 100, 100); ptr(el, 'pointerdown', 2, 200, 100);
  const start = view();
  ptr(el, 'pointerdown', 3, 280, 180); // centroid jumps, but nothing is applied
  await frame();
  expect(view()).toEqual(start);
  ptr(el, 'pointermove', 3, 280, 180); // a no-op move after the baseline
  await frame();
  expect(view()).toEqual(start);
  ptr(el, 'pointerup', 3, 280, 180); // back to two: the spread baseline is fresh
  ptr(el, 'pointermove', 1, 100, 100);
  await frame();
  expect(view()).toEqual(start);
});

test('touchmove with two touches is cancelled, with one it is not (page keeps scrolling)', () => {
  expect(touchEv('touchmove', 2).defaultPrevented).toBe(true);
  expect(touchEv('touchstart', 2).defaultPrevented).toBe(true);
  expect(touchEv('touchmove', 1).defaultPrevented).toBe(false);
  expect(touchEv('touchstart', 1).defaultPrevented).toBe(false);
});

test('Safari gesturechange zooms by the ratio of successive scales and is cancelled', async () => {
  const g = (type, scale) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(e, { scale, clientX: 150, clientY: 100 });
    act(() => { plot().dispatchEvent(e); });
    return e;
  };
  expect(g('gesturestart', 1).defaultPrevented).toBe(true);
  expect(g('gesturechange', 1.5).defaultPrevented).toBe(true);
  expect(g('gesturechange', 3).defaultPrevented).toBe(true); // 1.5 then x2, not x3 again
  await frame();
  expect(view().k).toBeCloseTo(3);
  expect(g('gestureend', 3).defaultPrevented).toBe(true);
});

const gev = (type, scale) => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { scale, clientX: 150, clientY: 100 });
  act(() => { plot().dispatchEvent(e); });
  return e;
};

test('a touch pinch zooms once: gesturechange is ignored while fingers are down', async () => {
  const el = plot();
  ptr(el, 'pointerdown', 1, 100, 100); ptr(el, 'pointerdown', 2, 200, 100);
  gev('gesturestart', 1);
  const e = gev('gesturechange', 2);
  await frame();
  expect(e.defaultPrevented).toBe(true);
  expect(view().k).toBe(1); // only the pointer path zooms, and no pointermove has happened yet
  ptr(el, 'pointermove', 2, 250, 100);
  await frame();
  expect(view().k).toBeCloseTo(1.5);
});

test('ctrl+wheel is cancelled but does not zoom between gesturestart and gestureend', async () => {
  const wheel = () => {
    const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 150, clientY: 100, deltaY: -100, ctrlKey: true });
    act(() => { plot().dispatchEvent(e); });
    return e;
  };
  gev('gesturestart', 1);
  expect(wheel().defaultPrevented).toBe(true);
  await frame();
  expect(view().k).toBe(1);
  gev('gestureend', 1);
  wheel();
  await frame();
  expect(view().k).toBeGreaterThan(1);
});

test('lifting from two fingers to one and moving the remaining finger does not jump the view', async () => {
  zoomIn();
  const el = plot();
  ptr(el, 'pointerdown', 1, 100, 100); ptr(el, 'pointerdown', 2, 200, 100);
  const start = view();
  ptr(el, 'pointerup', 2, 200, 100);
  ptr(el, 'pointermove', 1, 101, 100); // under the drag threshold from its own start: no pan, no zoom
  await frame();
  expect(view()).toEqual(start);
});

test('Ctrl+wheel still zooms', async () => {
  const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 150, clientY: 100, deltaY: -100, ctrlKey: true });
  act(() => { plot().dispatchEvent(e); });
  await frame();
  expect(e.defaultPrevented).toBe(true);
  expect(view().k).toBeGreaterThan(1);
});

test('the click that ends a pinch does not place a Measure point on the heatmap', () => {
  const d = { cols: 10, rows: 8, t0: 1700000000000, colMs: 300000, priceMin: 100, priceStep: 10, price: 145, max: 1000, generatedAt: 1700003000000, cells: [], candles: [], totals: { longUsd: 5, shortUsd: 6 }, largest: null };
  for (let c = 0; c < 10; c += 1) { d.candles.push({ open: 140, close: 141, high: 150, low: 130 }); for (let r = 0; r < 8; r += 1) d.cells.push(c === 3 ? (r + 1) * 10 : 0); }
  const orig = HTMLCanvasElement.prototype.getContext;
  const origRO = global.ResizeObserver;
  const stub = new Proxy({}, { get: (t, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true });
  HTMLCanvasElement.prototype.getContext = () => stub;
  global.ResizeObserver = class { observe() {} disconnect() {} };
  try {
    act(() => root.render(<LiqHeatmap symbol="BTCUSDT" range="24h" onRange={() => {}} data={d} source={null} loading={false} error={null} onRefresh={() => {}} refreshing={false} />));
    act(() => [...container.querySelectorAll('button')].find((b) => b.textContent === 'Measure').click());
    const el = container.querySelector('[aria-label^="Heatmap cell cursor"]');
    const points = () => container.querySelectorAll('[data-testid="measure-point"]').length;
    ptr(el, 'pointerdown', 1, 100, 100); ptr(el, 'pointerdown', 2, 200, 100);
    ptr(el, 'pointermove', 2, 220, 100);
    ptr(el, 'pointerup', 2, 220, 100); ptr(el, 'pointerup', 1, 100, 100);
    act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 100 })); });
    expect(points()).toBe(0);
    act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 100 })); }); // a real tap afterwards counts
    expect(points()).toBe(1);
  } finally {
    HTMLCanvasElement.prototype.getContext = orig;
    global.ResizeObserver = origRO;
  }
});
