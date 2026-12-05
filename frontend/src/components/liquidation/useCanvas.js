import { useCallback, useEffect, useRef } from 'react';

export const MAX_DPR = 2; // a 3x phone screen would paint 2.25x the pixels for no visible gain on heat/line charts

// Size the backing store for a CSS w x h at the capped dpr, touching width/height/style only when they changed
// (assigning canvas.width reallocates and clears the bitmap even with the same value). Returns { ctx, dpr }, cleared and scaled.
export function fitCanvas(c, W, H) {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const pw = Math.round(W * dpr);
  const ph = Math.round(H * dpr);
  if (c.width !== pw) c.width = pw;
  if (c.height !== ph) c.height = ph;
  if (c.style.width !== `${W}px`) c.style.width = `${W}px`;
  if (c.style.height !== `${H}px`) c.style.height = `${H}px`;
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx, dpr };
}

// DPR-aware canvas that repaints when `draw(ctx, width, height)` changes or its container resizes.
// Attach `wrap` to the container (position: relative) and `canvas` to the <canvas>.
export default function useCanvas(draw, height) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const paint = useCallback(() => {
    const c = canvas.current;
    const w = wrap.current;
    if (!c || !w) return;
    const W = w.clientWidth;
    const { ctx } = fitCanvas(c, W, height);
    draw(ctx, W, height);
  }, [draw, height]);
  useEffect(() => {
    // the container is absent while a loading/empty state is shown; the effect
    // re-runs when `draw` changes with the data, by which time it is mounted
    if (!wrap.current) return undefined;
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [paint]);
  return { wrap, canvas };
}
