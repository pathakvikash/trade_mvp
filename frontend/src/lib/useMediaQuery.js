import { useEffect, useState } from 'react';

// Live matchMedia flag. false where matchMedia is missing (jsdom, SSR), so tests and old browsers get the desktop layout.
const get = (q) => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(q).matches;

const useMediaQuery = (query) => {
  const [on, setOn] = useState(() => get(query));
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(query);
    const h = () => setOn(mq.matches);
    h();
    mq.addEventListener ? mq.addEventListener('change', h) : mq.addListener(h);
    return () => (mq.removeEventListener ? mq.removeEventListener('change', h) : mq.removeListener(h));
  }, [query]);
  return on;
};

// Phones: below Tailwind's md. Tablets and desktop keep the multi-column / stacked page.
export const useIsPhone = () => useMediaQuery('(max-width: 767px)');

export default useMediaQuery;
