import { useEffect, useSyncExternalStore } from 'react';
import axios from 'axios';
import { API } from './apiBase';

// One shared poll of /futures/overview for every component that wants it: a single in-flight request, the interval of the
// shortest active subscriber, idle when nobody subscribes or the tab is hidden. Keeps the old data reference when a reply is identical.
// NOTE (Trade.js owner): Trade still polls /futures/overview itself every 15 s; switching it to `useOverview(15000)` removes the duplicate.
const URL = `${API}/api/market/futures/overview`;
const subs = new Map(); // token -> interval ms
const listeners = new Set();
let snap = { data: null, error: null };
let json = null;
let timer = null;
let timerMs = 0;
let ctl = null;
let lastAt = 0;

const emit = (next) => { snap = next; listeners.forEach((l) => l()); };

const load = async () => {
  if (ctl || document.hidden || subs.size === 0) return;
  ctl = new AbortController();
  const mine = ctl;
  try {
    const r = await axios.get(URL, { signal: mine.signal });
    lastAt = Date.now();
    const j = JSON.stringify(r.data);
    if (j !== json) { json = j; emit({ data: r.data, error: null }); }
    else if (snap.error) emit({ data: snap.data, error: null });
  } catch (e) {
    if (!axios.isCancel(e)) emit({ ...snap, error: e });
  } finally {
    if (ctl === mine) ctl = null;
  }
};

const schedule = () => {
  const ms = subs.size ? Math.min(...subs.values()) : 0;
  if (ms === timerMs) return;
  clearInterval(timer);
  timer = null;
  timerMs = ms;
  if (!ms) { if (ctl) ctl.abort(); ctl = null; return; }
  timer = setInterval(load, ms);
  if (Date.now() - lastAt >= ms) load(); // fresh data from another subscriber is reused
};

const onVis = () => { if (!document.hidden) load(); };

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export default function useOverview(ms = 30000, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const token = Symbol('overview');
    if (subs.size === 0) document.addEventListener('visibilitychange', onVis);
    subs.set(token, ms);
    schedule();
    return () => {
      subs.delete(token);
      if (subs.size === 0) document.removeEventListener('visibilitychange', onVis);
      schedule();
    };
  }, [ms, enabled]);
  return useSyncExternalStore(subscribe, () => snap);
}

export const __resetOverview = () => { // tests only
  subs.clear(); clearInterval(timer); timer = null; timerMs = 0; ctl = null; lastAt = 0; json = null; snap = { data: null, error: null };
};
