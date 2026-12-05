import React, { useMemo } from 'react';
import useFuturesStore from '../../store/futuresStore';
import useStrategyOverlay from '../../lib/useStrategyOverlay';
import useLastPrice from '../../lib/useLastPrice';
import { buildChartLines, baseTicker, spotEntryFromTrades } from '../../lib/chartLines';
import StrategyChip from '../ai/StrategyChip';
import MarketChartPanel from './MarketChartPanel';

// The Trade page's chart: owns the candle subscription (and the strategy overlay that reads candles) so a tick re-renders
// only the chart, not the page. Chart price lines are rebuilt when positions/orders change; the live price only matters
// for the P/L in a line title, so it is ignored when this symbol has no open position and throttled to 1/s when it does.
const LiveChartPanel = ({ futuresSymbol, symbol, positions, futuresOrders, spotOrders, accountTrades, ...rest }) => {
  const candles = useFuturesStore((s) => s.candles);
  const overlay = useStrategyOverlay({ kind: 'perp', symbol: futuresSymbol, interval: rest.interval, candles });
  const price = useLastPrice(futuresSymbol, 1000);
  const base = baseTicker(futuresSymbol);
  const hasOpen = useMemo(() => positions.some((p) => p.status === 'open' && baseTicker(p.symbol) === base), [positions, base]);
  const mark = hasOpen ? price : null;
  const lines = useMemo(
    () => buildChartLines({ symbol: futuresSymbol, positions, futuresOrders, spotOrders, spotEntry: spotEntryFromTrades(accountTrades, symbol), mark }),
    [futuresSymbol, symbol, positions, futuresOrders, spotOrders, accountTrades, mark]
  );
  const chip = useMemo(() => <StrategyChip chip={overlay.chip} />, [overlay.chip]);
  return <MarketChartPanel {...rest} ticker={symbol} candles={candles} lines={lines} overlays={overlay.overlays} markers={overlay.markers} strategyChip={chip} />;
};

export default React.memo(LiveChartPanel);
