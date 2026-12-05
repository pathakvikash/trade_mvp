import { fitCanvas } from './useCanvas';

const fake = () => {
  const sets = { width: 0, height: 0 };
  const ctx = { setTransform: jest.fn(), clearRect: jest.fn() };
  const c = { style: {}, getContext: () => ctx };
  ['width', 'height'].forEach((k) => Object.defineProperty(c, k, { get: () => c[`_${k}`] ?? 0, set: (v) => { c[`_${k}`] = v; sets[k] += 1; } }));
  return { c, ctx, sets };
};

afterEach(() => { window.devicePixelRatio = 1; });

test('caps the device pixel ratio at 2', () => {
  window.devicePixelRatio = 3;
  const { c, ctx } = fake();
  const { dpr } = fitCanvas(c, 300, 100);
  expect(dpr).toBe(2);
  expect(c.width).toBe(600);
  expect(c.height).toBe(200);
  expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
});

test('only reallocates the backing store when the CSS size changes', () => {
  window.devicePixelRatio = 2;
  const { c, sets } = fake();
  fitCanvas(c, 300, 100);
  fitCanvas(c, 300, 100);
  expect(sets).toEqual({ width: 1, height: 1 });
  fitCanvas(c, 320, 100);
  expect(sets).toEqual({ width: 2, height: 1 });
});

test('always clears so a redraw into a kept backing store does not stack', () => {
  const { c, ctx } = fake();
  fitCanvas(c, 50, 50);
  fitCanvas(c, 50, 50);
  expect(ctx.clearRect).toHaveBeenCalledTimes(2);
});
