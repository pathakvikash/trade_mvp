import { futuresQty, floorTo, pctOf, qtyStep, roundTo, spotBuyQty, spotQuote, spotSellQty, tickSize } from './orderMath';
import { openQuote } from './futuresMath';

test('steps scale with price, thin coins included', () => {
  expect(tickSize(61207)).toBe(1);
  expect(tickSize(0.0025)).toBe(1e-7);
  expect(qtyStep(61207)).toBe(1e-5);
  expect(qtyStep(0.0025)).toBe(100);
  expect(floorTo(0.123456, 0.001)).toBe(0.123);
  expect(roundTo(100.04, 0.01)).toBe(100.04);
});

test('spot buy: percent of balance incl. fee, Max never exceeds the balance', () => {
  [[1000, 100], [100000, 61207.3], [37.77, 0.0025], [10, 3]].forEach(([bal, px]) => {
    const max = spotBuyQty(bal, px, 100);
    expect(max).toBeGreaterThan(0);
    expect(spotQuote('buy', max, px).total).toBeLessThanOrEqual(Math.floor(bal * 100));
    expect(spotBuyQty(bal, px, 50)).toBeLessThanOrEqual(max / 2 + qtyStep(px));
    expect(spotQuote('buy', spotBuyQty(bal, px, 50), px).total).toBeLessThanOrEqual(Math.floor(bal * 50));
  });
  expect(spotBuyQty(1000, 100, 100)).toBe(9.99); // 9.99 x 100 = 999 + 0.999 fee
});

test('spot sell: share of holdings, Max sells everything', () => {
  expect(spotSellQty(2, 100, 25)).toBe(0.5);
  expect(spotSellQty(1.23456789123, 100, 100)).toBe(1.23456789);
  expect(spotSellQty(0, 100, 50)).toBe(0);
});

test('futures: margin + fee at leverage fits the balance, Max included', () => {
  [[1000, 100, 10, 'long'], [1000, 100, 50, 'short'], [123.45, 0.0025, 5, 'long'], [5000, 61207, 20, 'long']].forEach(([bal, px, lev, side]) => {
    const max = futuresQty(bal, px, lev, side, 100);
    expect(max).toBeGreaterThan(0);
    expect(openQuote(side, max, px, lev).debit).toBeLessThanOrEqual(Math.floor(bal * 100));
    const half = futuresQty(bal, px, lev, side, 50);
    expect(openQuote(side, half, px, lev).debit).toBeLessThanOrEqual(Math.floor(bal * 50));
  });
  // 1000 / (100 * (1/10 + 0.0005)) = 99.5024..., floored to the 0.001 step
  expect(futuresQty(1000, 100, 10, 'long', 100)).toBe(99.502);
  expect(futuresQty(0, 100, 10, 'long', 100)).toBe(0);
});

test('pctOf clamps', () => {
  expect(pctOf(5, 10)).toBe(50);
  expect(pctOf(50, 10)).toBe(100);
  expect(pctOf(0, 10)).toBe(0);
  expect(pctOf(1, 0)).toBe(0);
});

test('server spec wins over the derived steps; bad spec falls back; step never below 1e-8', () => {
  const mantra = { tickSize: 1e-5, stepSize: 1 };
  expect(tickSize(0.0025, mantra)).toBe(1e-5); // derived would be 1e-7
  expect(qtyStep(0.0025, mantra)).toBe(1);
  expect(tickSize(0.0025, { tickSize: 0, stepSize: NaN })).toBe(1e-7);
  expect(qtyStep(0.0025, null)).toBe(100);
  expect(qtyStep(100, { stepSize: 1e-12 })).toBe(1e-8);
});

test('quantities land on the server step and are unchanged by the server round8', () => {
  const round8 = (x) => Math.round(x * 1e8) / 1e8; // backend services/tradeMath.round8
  const spec = { tickSize: 0.1, stepSize: 0.001 };
  const q = futuresQty(5000, 61207.3, 20, 'long', 50, undefined, spec);
  expect(q).toBeGreaterThan(0);
  expect(Math.abs(q / 0.001 - Math.round(q / 0.001))).toBeLessThan(1e-9);
  expect(round8(q)).toBe(q);
  const s = spotBuyQty(1000, 3, 100, { stepSize: 1 });
  expect(Number.isInteger(s)).toBe(true);
  expect(spotSellQty(10.7, 3, 50, { stepSize: 1 })).toBe(5);
  expect(spotSellQty(10.5, 3, 100, { stepSize: 1 })).toBe(10.5); // Max sells everything the server holds
});

test('spot sell Max keeps the full holding for float values like 10.7', () => {
  expect(floorTo(10.7, 1e-8)).toBe(10.7);
  expect(spotSellQty(10.7, 1, 100)).toBe(10.7);
  expect(floorTo(0.123456789, 1e-8)).toBe(0.12345678);
});
