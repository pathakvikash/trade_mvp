import { useEffect, useRef, useState } from 'react';

// True while the element is within `rootMargin` of the viewport (false again once it leaves, so pollers can pause).
// Without IntersectionObserver (old browsers, jsdom) it is always true: polling never silently stops.
export default function useInView(rootMargin = '300px') {
  const ref = useRef(null);
  const [inView, setInView] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, inView];
}

// 5 s polls are fine on desktop; on a phone-width screen halve their rate (battery, data).
export const pollMs = (ms) => (ms <= 5000 && typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches ? 10000 : ms);
