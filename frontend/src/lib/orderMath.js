import { openQuote, TAKER_FEE_BPS } from './futuresMath';

// Pure helpers for the order forms: tick/step sizes, percent-of-balance -> amount, display strings.
// Previews only: the server validates and fills at its own price (DOMAIN.md); nothing here is sent as a price.

const decimals = (step) => Math.min(12, Math.max(0, -Math.floor(Math.log10(step) + 1e-9)));
const toFixedStep = (x, step) => Number(x.toFixed(decimals(step)));

// Steps come from the server (Binance exchangeInfo via /api/market/futures/symbols: tickSize, stepSize) when a `spec` row is
// passed. Without one (exchangeInfo unavailable; the server row says source 'derived', callers pass no spec) they are derived
// from the price magnitude: price tick = 5 significant digits (BTC 1, ETH 0.1, SOL 0.01, MANTRA 1e-7), quantity step keeps one
// step under about $1 (BTC 1e-5, MANTRA 100). The server accepts any size (rounded to 8 decimals) with notional >= $5 and does
// not check tick/step, so these only make the form land on values the exchange would take; nothing here is sent as a fill price.
const derivedTick = (price) => (price > 0 ? 10 ** Math.max(-8, Math.floor(Math.log10(price)) - 4) : 0.01);
const derivedStep = (price) => (price > 0 ? Math.min(1e6, Math.max(1e-8, 10 ** -(Math.floor(Math.log10(price)) + 1))) : 1e-8);
const good = (v) => Number.isFinite(v) && v > 0;
export const tickSize = (price, spec) => (good(spec?.tickSize) ? spec.tickSize : derivedTick(price));
// never below 1e-8: the server rounds sizes to 8 decimals
export const qtyStep = (price, spec) => (good(spec?.stepSize) ? Math.max(1e-8, spec.stepSize) : derivedStep(price));

export const roundTo = (x, step) => toFixedStep(Math.round(x / step) * step, step);
// Relative epsilon: x/step can be ~1e9 (e.g. 10.7 / 1e-8 = 1069999999.9999998), where an absolute 1e-9 is lost.
export const floorTo = (x, step) => toFixedStep(Math.floor((x / step) * (1 + 1e-12) + 1e-9) * step, step);

// Plain decimal text for an input (never 1e-7 notation), trailing zeros trimmed.
export const plain = (n) => (Number.isFinite(n) ? n.toFixed(10).replace(/\.?0+$/, '') : '');

const SPOT_FEE_DIV = 1000; // 0.1%
export const spotQuote = (side, qty, price) => {
  const notional = Math.round(qty * price * 100 * 1e6) / 1e6; // cents, float noise removed like the server
  const fee = Math.max(1, Math.ceil(notional / SPOT_FEE_DIV));
  return { notional, fee, total: side === 'buy' ? Math.ceil(notional + fee) : Math.floor(notional - fee) };
};

const budgetCents = (balance, pct) => Math.floor((Math.floor(balance * 100 + 1e-6) * pct) / 100);

// Largest qty (multiple of the step) whose cost fits the budget; steps down while rounding makes it overshoot.
const fit = (qty, step, costOf, budget) => {
  let q = qty;
  for (let i = 0; i < 5 && q > 0 && costOf(q) > budget; i += 1) q = floorTo(q - step, step);
  return q > 0 ? q : 0;
};

// Spot buy: quote balance share / price, fee included, so total never exceeds the share.
export const spotBuyQty = (balance, price, pct, spec) => {
  if (!(balance > 0) || !(price > 0)) return 0;
  const step = qtyStep(price, spec);
  const budget = budgetCents(balance, pct);
  return fit(floorTo(budget / 100 / (price * (1 + 1 / SPOT_FEE_DIV)), step), step, (q) => spotQuote('buy', q, price).total, budget);
};

// Spot sell: share of the base holdings. Max sells everything (floored to 1e-8) so no dust is left behind.
export const spotSellQty = (held, price, pct, spec) => {
  if (!(held > 0)) return 0;
  return pct >= 100 ? floorTo(held, 1e-8) : floorTo((held * pct) / 100, qtyStep(price, spec));
};

// Futures: free balance share becomes margin + fee (leverage on top), so Max is what the server will still accept.
export const futuresQty = (balance, price, lev, side, pct, config, spec) => {
  if (!(balance > 0) || !(price > 0) || !(lev >= 1)) return 0;
  const step = qtyStep(price, spec);
  const budget = budgetCents(balance, pct);
  const feeRate = config?.takerFeeRate ?? TAKER_FEE_BPS / 10000;
  return fit(floorTo(budget / 100 / (price * (1 / lev + feeRate)), step), step, (q) => openQuote(side, q, price, lev, config).debit, budget);
};

export const pctOf = (qty, max) => (max > 0 && qty > 0 ? Math.min(100, Math.max(0, Math.round((qty / max) * 100))) : 0);
