import React from 'react';
import { Link } from 'react-router-dom';
import { tradePath, toBase } from '../../lib/tradeLink';

// A token mention that opens it on Trade (or its chart page for view-only instruments). Keeps the surrounding text style
// unless `button` is set. Stops the click so rows with their own onClick (select a chart, open a drawer) do not also fire.
// Renders plain children when the symbol is not linkable.
const TradeLink = ({ symbol, category, children, button = false, className = '', ...rest }) => {
  const to = tradePath(category ? { symbol, category } : symbol);
  const label = children ?? toBase(symbol);
  if (!to) return <>{label}</>;
  const trade = to.startsWith('/trade');
  const look = button ? 'rounded border border-cyan-400/40 px-1.5 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-400/10' : 'hover:underline';
  return (
    <Link
      to={to}
      aria-label={`${trade ? 'Trade' : 'Open'} ${toBase(symbol)}`}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className={`focus-ring ${look} ${className}`}
      {...rest}
    >{button && children == null ? 'Trade' : label}</Link>
  );
};

export default TradeLink;
