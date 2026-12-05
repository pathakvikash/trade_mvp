import React, { useEffect, useRef, useState } from 'react';
import Panel from '../ui/Panel';
import SegTabs from '../ui/SegTabs';
import CandleChart from './CandleChart';
import AlertsPanel from '../alerts/AlertsPanel';
import { sourceNote } from '../ui/sourceNote';
import MaximizeButton, { MaximizeBackdrop } from '../ui/MaximizeButton';
import useMaximize from '../ui/useMaximize';
import usePersistedState from '../../lib/usePersistedState';
import useLiqLevels from '../../lib/useLiqLevels';
import { LiqToggle, LiqChip } from './LiqLevelsControl';
import useLiqHeatOverlay, { LiqHeatControls, LiqHeatChip, HeatSettingsBody, CAPTION as HEAT_CAPTION } from './LiqHeatOverlay';
import BottomSheet from '../ui/BottomSheet';

const TF_NAME = { m: 'minute', h: 'hour', d: 'day' };
const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', '1d'].map((id) => ({ id, label: id, title: `${parseInt(id, 10)}-${TF_NAME[id.slice(-1)]} candles` }));

const LEGEND = [['entry', 'Entry', '#22d3ee'], ['liq', 'Liq', '#f43f5e'], ['tp', 'TP', '#34d399'], ['sl', 'SL', '#fb923c']];

// Live ticks only fold into an existing 1m candle (futuresStore / candleSync), so other timeframes stay empty.
const noHistory = (interval) => (interval === '1m'
  ? 'No candle history from this server; live candles will build up'
  : 'No candle history from this server. Switch to 1m for live candles.');

const Message = ({ tone = 'text-slate-400', children }) => (
  <div className={`absolute inset-0 flex items-center justify-center text-sm ${tone}`}>{children}</div>
);

// One switch row in the phone settings sheet.
const SwitchRow = ({ label, on, onToggle, hint }) => (
  <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="focus-ring flex min-h-[44px] w-full items-center justify-between gap-3 text-left text-sm text-slate-200">
    <span>{label}{hint && <span className="block text-[10px] text-slate-500">{hint}</span>}</span>
    <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-cyan-500/70' : 'bg-slate-700'}`}>
      <span className={`h-4 w-4 rounded-full bg-white transition-transform ${on ? 'translate-x-4' : ''}`} />
    </span>
  </button>
);

const MarketChartPanel = ({
  mobile = false, ticker, interval, onInterval, candles, reloadSeq, error, ready, onRetry, klineSource,
  view = 'chart', onView, alertsSymbol, unread = 0, className = '', lines, overlays, markers, strategyChip, headerExtra, liqSymbol,
}) => {
  const mx = useMaximize();
  const [sheet, setSheet] = useState(false);
  const alertsView = view === 'alerts';
  const [liqOn, setLiqOn] = usePersistedState('chart.liqLevels', false, { validate: (v) => typeof v === 'boolean' });
  // Liquidation heat behind the candles: needs a futures symbol and a market (instruments without one never get it, so nothing is faked)
  const heatOk = !!liqSymbol && error !== 'no_market';
  const hm = useLiqHeatOverlay(liqSymbol, heatOk && !alertsView);
  const liq = useLiqLevels(liqSymbol, liqOn && !!liqSymbol && !alertsView);
  const tabs = [
    { id: 'chart', label: 'Chart', title: 'Price chart' },
    { id: 'alerts', label: <>Alerts{unread > 0 && <span className="ml-1.5 rounded-full bg-rose-400 px-1 text-[10px] font-semibold tabular-nums text-slate-950" aria-label={`${unread} unread`}>{unread}</span>}</>, title: 'Price alerts for this symbol' },
  ];
  const pick = (id) => onView?.(id === 'alerts' ? 'alerts' : 'chart');
  // A new symbol never inherits the Alerts view (the stored choice otherwise stays).
  const lastSym = useRef(alertsSymbol);
  useEffect(() => {
    if (lastSym.current !== alertsSymbol) { lastSym.current = alertsSymbol; if (view === 'alerts') onView?.('chart'); }
  }, [alertsSymbol]); // eslint-disable-line react-hooks/exhaustive-deps
  const legend = LEGEND.filter(([k]) => (lines || []).some((l) => l.kind === k)).map(([k, t, fb]) => [k, t, lines.find((l) => l.kind === k).color || fb]);
  return (
    <>
    <MaximizeBackdrop max={mx.max} onClose={mx.exit} />
    <Panel
      title={mobile ? undefined : alertsView ? 'Alerts' : 'Chart'}
      className={`${className} ${mx.panelClass}`}
      {...mx.panelProps}
      right={mobile ? (
        // phones: tabs, timeframes and settings share ONE row that scrolls sideways; fullscreen stays pinned outside it so the exit is always on screen
        <div className="flex w-full items-center gap-2">
          <div className="hide-scrollbar -mx-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-1 [&>*]:shrink-0">
            <SegTabs tabs={tabs} active={alertsView ? 'alerts' : 'chart'} onChange={pick} label="Panel view" className="[&_button]:min-h-[44px]" />
            {!alertsView && <SegTabs tabs={TIMEFRAMES} active={interval} onChange={onInterval} label="Timeframe" className="[&_button]:min-h-[44px] [&_button]:px-2.5" />}
            {!alertsView && (
              <button type="button" aria-haspopup="dialog" onClick={() => setSheet(true)} className="focus-ring min-h-[44px] whitespace-nowrap rounded-md border border-slate-700 px-2.5 text-xs font-medium text-slate-300 hover:bg-slate-900">Chart settings</button>
            )}
          </div>
          <MaximizeButton max={mx.max} onToggle={mx.toggle} />
        </div>
      ) : (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          {headerExtra}
          <SegTabs tabs={tabs} active={alertsView ? 'alerts' : 'chart'} onChange={pick} label="Panel view" className="max-w-full overflow-x-auto [&_button]:min-h-[44px] sm:[&_button]:min-h-0" />
          {liqSymbol && !alertsView && <LiqToggle on={liqOn} onToggle={() => setLiqOn(!liqOn)} />}
          {!alertsView && <LiqHeatControls h={hm} />}
          {!alertsView && <SegTabs tabs={TIMEFRAMES} active={interval} onChange={onInterval} label="Timeframe" className="[&_button]:min-h-[36px] sm:[&_button]:min-h-0" />}
          <MaximizeButton max={mx.max} onToggle={mx.toggle} />
        </div>
      )}
      bodyClassName={`relative ${mx.max ? 'min-h-0' : 'min-h-[320px] xl:min-h-0'} ${alertsView ? 'p-0' : mobile ? 'p-0' : 'p-1.5 pt-0'}`}
    >
      {alertsView ? (
        <AlertsPanel symbol={alertsSymbol} />
      ) : error === 'no_market' ? (
        <Message>No perpetual futures market for {ticker}</Message>
      ) : error ? (
        <Message tone="text-rose-300">
          <span>Unable to load futures data.</span>
          <button type="button" onClick={onRetry} className="ml-3 rounded-md border border-rose-300/40 px-2 py-0.5 text-xs hover:bg-rose-300/10">Retry</button>
        </Message>
      ) : candles.length === 0 && ready && klineSource === 'unavailable' ? (
        <Message tone="text-slate-500">{noHistory(interval)}</Message>
      ) : !ready || candles.length === 0 ? (
        <Message tone="text-slate-500">Loading candles…</Message>
      ) : (
        <>
          {sourceNote(klineSource) && <div className="pointer-events-none absolute left-2 top-1 z-10 text-[10px] text-slate-500 max-sm:top-7">{sourceNote(klineSource)}</div>}
          {legend.length > 0 && (
            <div className="pointer-events-none absolute right-16 top-1 z-10 hidden gap-x-3 text-[10px] text-slate-400 sm:flex" aria-label="Chart line legend">
              {legend.map(([k, t, c]) => (
                <span key={k} className="flex items-center gap-1"><span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: c }} />{t}</span>
              ))}
            </div>
          )}
          {liqOn && liqSymbol && <LiqChip liq={liq} />}
          <LiqHeatChip h={hm} />
          <CandleChart key={`${ticker}-${interval}`} candles={candles} reloadSeq={reloadSeq} label={`${ticker} ${interval} candlestick chart`} lines={lines} priceLines={liqOn ? liq.lines : undefined} heat={hm.heat} overlays={overlays} markers={markers} strategyChip={mobile ? undefined : strategyChip} compact={mobile} />
        </>
      )}
    </Panel>
    {mobile && (
      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Chart settings">
        <div className="divide-y divide-slate-800/80">
          {liqSymbol && <SwitchRow label="Liq levels" hint="Estimated liquidation levels from open interest" on={liqOn} onToggle={() => setLiqOn(!liqOn)} />}
          {hm.available && <SwitchRow label="Liq heatmap" hint="Estimate behind the candles" on={hm.on} onToggle={() => hm.setOn(!hm.on)} />}
        </div>
        {hm.available && hm.on && <div className="mt-2 space-y-2 text-xs text-slate-300"><HeatSettingsBody h={hm} /></div>}
        {hm.available && <p className="mt-2 text-[10px] text-slate-500">{HEAT_CAPTION}</p>}
        {strategyChip && <div className="mt-3">{strategyChip}</div>}
      </BottomSheet>
    )}
    </>
  );
};

export default MarketChartPanel;
