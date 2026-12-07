import { useEffect, useRef } from 'react';
import { create } from 'zustand';

// A price picked in the order book, waiting for the order form to take it. Kept in a store because the book and the form
// are siblings (and on a phone the form mounts only after the sheet opens). The form clears it once applied.
const useStore = create((set) => ({
  pending: null,
  push: (symbol, price) => set({ pending: { symbol, price, id: Math.random() } }),
  clear: () => set({ pending: null }),
}));

export const pushPrice = (symbol, price) => useStore.getState().push(symbol, price);

export function usePrefill(symbol, apply) {
  const pending = useStore((s) => s.pending);
  const ref = useRef(apply);
  ref.current = apply;
  useEffect(() => {
    if (!pending || pending.symbol !== symbol) return;
    ref.current(pending.price);
    useStore.getState().clear();
  }, [pending, symbol]);
}
