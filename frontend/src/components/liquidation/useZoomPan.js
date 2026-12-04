import { useCallback, useEffect, useRef, useState } from 'react';
import { FULL, STEP, clampView, panBy, zoomAt } from './zoomView';

const DRAG_PX = 4; // movement before a press counts as a drag (below it, it is still a click)

// Zoom/pan state for a canvas chart whose pointer target is `ref` (the plot area; `pad` = space inside it taken by axes).
//  - Ctrl/Cmd+wheel and trackpad pinch (Chrome sends those as ctrl+wheel; Safari sends gesture* events instead) zoom at the pointer; a plain wheel is never
//    touched, so the page keeps scrolling.
//  - mouse drag pans when zoomed; one finger pans horizontally when zoomed (vertical stays the page's scroll, so the element
//    should be touch-action: pan-y).
//  - two fingers pinch-zoom at their midpoint (the midpoint never pans); three fingers pan both axes by the centroid's movement
//    and leave zoom alone. Changing finger count re-baselines, so adding/lifting a finger never jumps the view.
//  - while 2+ fingers are down, non-passive touch listeners cancel the page's own scroll/zoom (touch-action alone is not
//    honoured everywhere); Safari's trackpad pinch (gesture* events, no ctrl+wheel) zooms by the change in e.scale. iOS Safari
//    also fires gesture* for touch pinches, which the pointer path already handles, so gesture* is ignored while a touch is down.
//  - zoomBy/reset for buttons, key() for +/-/0, resetKey changes (symbol/range) reset.
// Wheel/drag/pinch updates are coalesced into one state change per animation frame; buttons and keys apply at once.
export default function useZoomPan(ref, { axes = 'xy', pad = { l: 0, r: 0, t: 0, b: 0 }, resetKey, enabled = true } = {}) {
  const [view, setView] = useState(FULL);
  const cur = useRef(FULL);
  const raf = useRef(0);
  const dragged = useRef(false);
  const dragging = useRef(false);
  const pts = useRef(new Map()); // pointerId -> {x, y}
  const gesture = useRef(null);
  const gestureActive = useRef(false); // between gesturestart and gestureend: ctrl+wheel must not zoom a second time
  const padRef = useRef(pad);
  padRef.current = pad;

  const set = useCallback((v, now) => {
    cur.current = clampView(v, axes);
    if (now) { cancelAnimationFrame(raf.current); raf.current = 0; setView(cur.current); return; }
    if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; setView(cur.current); });
  }, [axes]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => { set(FULL, true); }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Plot-area fractions of a viewport point.
  const frac = useCallback((cx, cy) => {
    const b = ref.current.getBoundingClientRect();
    const p = padRef.current;
    const w = b.width - p.l - p.r;
    const h = b.height - p.t - p.b;
    return { fx: w > 0 ? (cx - b.left - p.l) / w : 0.5, fy: h > 0 ? (cy - b.top - p.t) / h : 0.5, w, h };
  }, [ref]);
  const inPlot = (f) => f.fx >= 0 && f.fx <= 1 && f.fy >= 0 && f.fy <= 1;

  const zoomBy = useCallback((factor, at, now = true) => {
    set(zoomAt(cur.current, factor, at?.fx ?? 0.5, at?.fy ?? 0.5, axes), now);
  }, [set, axes]);
  const reset = useCallback(() => set(FULL, true), [set]);

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return undefined;
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return; // plain wheel: leave it to the page
      const f = frac(e.clientX, e.clientY);
      if (!inPlot(f)) return;
      e.preventDefault();
      if (gestureActive.current) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomBy(Math.exp(-Math.max(-100, Math.min(100, dy)) * 0.01), f, false);
    };
    // Multi-finger gestures are ours: stop the browser scrolling/zooming the page under them. One finger is left alone.
    const onTouch = (e) => { if (e.touches.length >= 2) e.preventDefault(); };
    // Safari reports a trackpad pinch as gesture* events with a cumulative e.scale instead of ctrl+wheel.
    let lastScale = 1;
    const onGesture = (e) => {
      e.preventDefault();
      if (e.type === 'gesturestart') { lastScale = 1; gestureActive.current = true; return; }
      if (e.type === 'gestureend') { gestureActive.current = false; return; }
      if (pts.current.size || !(e.scale > 0)) return; // fingers down: the pointer path owns the zoom
      zoomBy(e.scale / lastScale, frac(e.clientX, e.clientY), false);
      lastScale = e.scale;
    };
    const gestures = ['gesturestart', 'gesturechange', 'gestureend'];
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouch, { passive: false });
    el.addEventListener('touchmove', onTouch, { passive: false });
    gestures.forEach((g) => el.addEventListener(g, onGesture, { passive: false }));
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouch);
      el.removeEventListener('touchmove', onTouch);
      gestures.forEach((g) => el.removeEventListener(g, onGesture));
    };
  }, [ref, enabled, frac, zoomBy]);

  // Baseline of a multi-finger gesture: centroid, plus the finger spread (only meaningful for exactly two fingers).
  const spread = () => {
    const v = [...pts.current.values()];
    const mx = v.reduce((s, p) => s + p.x, 0) / v.length;
    const my = v.reduce((s, p) => s + p.y, 0) / v.length;
    return { d: v.length === 2 ? Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) || 1 : 1, mx, my };
  };
  const down = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    const multi = pts.current.size >= 2;
    dragged.current = multi; // a 2/3-finger gesture is never a tap
    gesture.current = multi ? spread() : null;
  };
  // returns true when the event was part of a pan/pinch (the caller then skips hover)
  const move = (e) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return false;
    const x = e.clientX;
    const y = e.clientY;
    if (pts.current.size >= 2 && gesture.current) {
      pts.current.set(e.pointerId, { ...p, x, y });
      const g = spread();
      const f = frac(g.mx, g.my);
      const v = pts.current.size === 2
        ? zoomAt(cur.current, g.d / gesture.current.d, f.fx, f.fy, axes) // two fingers: zoom only
        : panBy(cur.current, (g.mx - gesture.current.mx) / f.w, (g.my - gesture.current.my) / f.h, axes); // three: move only
      gesture.current = g;
      set(v);
      return true;
    }
    const wasDrag = dragging.current;
    if (!wasDrag && Math.hypot(x - p.x0, y - p.y0) < DRAG_PX) return false;
    if (cur.current.k <= 1) return false; // nothing to pan
    if (!wasDrag) { dragging.current = true; dragged.current = true; try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ } }
    const f = frac(x, y);
    set(panBy(cur.current, (x - p.x) / f.w, e.pointerType === 'touch' ? 0 : (y - p.y) / f.h, axes)); // touch: vertical drag is the page's
    pts.current.set(e.pointerId, { ...p, x, y });
    return true;
  };
  const up = (e) => {
    pts.current.delete(e.pointerId);
    gesture.current = pts.current.size >= 2 ? spread() : null;
    if (!pts.current.size) dragging.current = false;
  };
  // True once after a drag/pinch: a click that ends one must not also count as a tap or measure point.
  const wasDragged = () => { const d = dragged.current; dragged.current = false; return d; };

  // +/-/0 keys; true when handled.
  const key = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === '+' || e.key === '=') zoomBy(STEP);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / STEP);
    else if (e.key === '0') reset();
    else return false;
    e.preventDefault();
    return true;
  };

  return { view, setView: (v) => set(v, true), zoomBy, reset, key, frac, handlers: { down, move, up }, wasDragged, isDragging: () => dragging.current };
}
