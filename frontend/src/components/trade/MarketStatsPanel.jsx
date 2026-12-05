import React from 'react';
import Ticker from '../ui/Ticker';
import Panel from '../ui/Panel';
import KeyStats from './KeyStats';
import useFuturesStore from '../../store/futuresStore';
import { fmtCompact, fmtCountdown, fmtPct, fmtPrice, fmtUsd } from '../ui/fmt';

const money = (v) => (v == null ? '--' : `$${fmtPrice(v)}`);
const toneOf = (v) => (v == null ? undefined : v >= 0 ? 'text-emerald-400' : 'text-rose-400');

// Stats for the selected perp, from the futures overview row plus the live mark. No extra requests.
// row: overview entry for the symbol (or null); the live mark is read from futuresStore here (null until the store is on futuresSymbol).
const MarketStatsPanel = ({ row, futuresSymbol, className = '' }) => {
  const mark = useFuturesStore((s) => (s.symbol === futuresSymbol ? s.mark : null));
  const nextFunding = mark?.nextFundingTime ?? row?.nextFundingTime;

  const funding = mark?.fundingRate ?? row?.fundingRate;
  const markPx = mark?.markPrice ?? row?.markPrice;
  const indexPx = mark?.indexPrice ?? row?.indexPrice;
  const premium = markPx && indexPx ? (markPx / indexPx - 1) * 100 : null;

  return (
    <Panel title="Market stats" className={className}>
      <KeyStats
        items={[
          { label: 'Funding rate', value: funding == null ? '--' : `${(funding * 100).toFixed(4)}%`, tone: toneOf(funding) },
          { label: 'Next funding', value: nextFunding ? <Ticker render={(now) => fmtCountdown(nextFunding - now)} /> : '--' },
          { label: 'Open interest', value: fmtUsd(row?.openInterestUsd) },
          { label: 'Mark vs index', value: fmtPct(premium, 3), tone: toneOf(premium) },
          { label: '24h high', value: money(row?.high) },
          { label: '24h low', value: money(row?.low) },
          { label: '24h volume', value: row?.quoteVolume == null ? '--' : `$${fmtCompact(row.quoteVolume)}` },
        ]}
      />
    </Panel>
  );
};

export default React.memo(MarketStatsPanel);
