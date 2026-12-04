import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';
import useHeatView, { PANEL_ITEMS, usePanels } from './heatView';

global.IS_REACT_ACT_ENVIRONMENT = true;

const read = (stored) => {
  localStorage.clear();
  localStorage.setItem('tm:v1:anon:liquidation.heatIntensity', stored);
  let out;
  const C = () => { out = useHeatView().intensity; return null; };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<C />));
  act(() => root.unmount());
  return out;
};

test('saved intensity must be two integers 0..100 with lo < hi, else the defaults', () => {
  expect(read('[10,60]')).toEqual([10, 60]);
  expect(read('[null,50]')).toEqual([0, 100]); // null is >= 0 in JS: used to pass
  expect(read('[0,null]')).toEqual([0, 100]);
  expect(read('["5",50]')).toEqual([0, 100]);
  expect(read('[10.5,60]')).toEqual([0, 100]);
  expect(read('[60,10]')).toEqual([0, 100]);
  expect(read('[-5,50]')).toEqual([0, 100]);
  expect(read('[10,150]')).toEqual([0, 100]);
  expect(read('{bad')).toEqual([0, 100]);
});

const readPanels = (stored) => {
  localStorage.clear();
  if (stored !== undefined) localStorage.setItem('tm:v1:anon:liquidation.panels', stored);
  let out;
  const C = () => { out = usePanels().panels; return null; };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<C />));
  act(() => root.unmount());
  return out;
};

test('panels: all shown by default, a stored object missing a newer key still shows it, corrupt values fall back', () => {
  expect(PANEL_ITEMS.every((p) => readPanels()[p.id] === true)).toBe(true);
  const old = readPanels('{"liqMap":false}');
  expect(old.liqMap).toBe(false);
  expect(old.cvd).toBe(true);
  for (const bad of ['{bad', '[true]', '{"liqMap":"no"}', '"x"', 'null']) expect(readPanels(bad).liqMap).toBe(true);
});
