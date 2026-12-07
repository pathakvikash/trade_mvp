import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const sockets = {};

function getSocket(namespace, opts = {}) {
  if (!sockets[namespace]) {
    const host = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '') || window.location.origin.replace(/:\d+$/, ':4000');
    sockets[namespace] = io(`${host}${namespace}`, {
      autoConnect: false, // nothing connects until start() below: pages that show no live data never open a socket
      transports: ['websocket', 'polling'],
      ...opts,
    });
  }
  return sockets[namespace];
}

// The shared Manager is created with autoConnect:false, so each namespace socket is connected once, on first use.
const started = new Set();
const start = (ns) => {
  const s = getSocket(ns);
  if (!started.has(ns)) { started.add(ns); s.connect(); }
  return s;
};

export const getMarketSocket = () => getSocket('/market'); // does not connect (the status chip only watches it)
export const connectMarketSocket = () => start('/market'); // marketStore.initSocket(), when a page wants live prices
// Closes the market socket on purpose (battery); the next connectMarketSocket() opens it again. Status goes 'idle', not 'Offline'.
export const disconnectMarketSocket = () => { started.delete('/market'); getSocket('/market').disconnect(); };
export const getFuturesSocket = () => start('/futures'); // first futures subscribe
const marketStarted = () => started.has('/market');

// Authenticated namespace: caller connect()s / disconnect()s.
// It gets its own Manager (forceNew): on the shared, auto-connecting Manager a new namespace
// socket connects by itself on creation, before the token is set and again on connect(),
// which either gets it rejected or joins the user's room several times (duplicate toasts).
let alertsToken = null;
export const getAlertsSocket = (token) => {
  alertsToken = token;
  return getSocket('/alerts', {
    forceNew: true,
    autoConnect: false,
    auth: (cb) => cb({ token: alertsToken }),
  });
};

// 'connected' | 'connecting' (first connect or auto-retrying) | 'disconnected' (gave up / closed on purpose)
// | 'idle' (the default market socket has not been started: no page wanted live data yet)
const initial = (s, own) => (s.connected ? 'connected' : own && !marketStarted() ? 'idle' : 'connecting');
export function useSocketStatus(socket) {
  const [status, setStatus] = useState(() => initial(socket || getMarketSocket(), !socket));
  useEffect(() => {
    const s = socket || getMarketSocket();
    const retry = () => setStatus(!socket && !marketStarted() ? 'idle' : s.active === false ? 'disconnected' : 'connecting');
    const up = () => setStatus('connected');
    setStatus(initial(s, !socket));
    s.on('connect', up);
    s.on('disconnect', retry);
    s.on('connect_error', retry);
    s.io.on('reconnect_attempt', retry);
    return () => {
      s.off('connect', up);
      s.off('disconnect', retry);
      s.off('connect_error', retry);
      s.io.off('reconnect_attempt', retry);
    };
  }, [socket]);
  return status;
}
