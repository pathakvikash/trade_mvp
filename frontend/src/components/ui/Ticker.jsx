import { useEffect, useState } from 'react';

// Per-second clock confined to this tiny leaf, so the parent panel does not re-render every second.
// Renders render(Date.now()); nothing ticks while `active` is false.
const Ticker = ({ render, active = true }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return render(now);
};

export default Ticker;
