import React from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';

const mockSockets = {};
jest.mock('socket.io-client', () => ({
  io: (url) => {
    const ns = url.slice(url.lastIndexOf('/'));
    mockSockets[ns] = mockSockets[ns] || { connect: jest.fn(), on() {}, off() {}, io: { on() {}, off() {} }, connected: false };
    return mockSockets[ns];
  },
}));
const { getMarketSocket, connectMarketSocket, getFuturesSocket, useSocketStatus } = require('./socket');

global.IS_REACT_ACT_ENVIRONMENT = true;

test('nothing connects until a page asks: creating or watching the market socket does not open it', () => {
  getMarketSocket();
  let seen;
  const C = () => { seen = useSocketStatus(); return null; };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<C />));
  expect(mockSockets['/market'].connect).not.toHaveBeenCalled();
  expect(seen).toBe('idle'); // the status chip renders nothing for this
  act(() => root.unmount());
});

test('connectMarketSocket and getFuturesSocket connect their namespace exactly once', () => {
  connectMarketSocket(); connectMarketSocket();
  getFuturesSocket(); getFuturesSocket();
  expect(mockSockets['/market'].connect).toHaveBeenCalledTimes(1);
  expect(mockSockets['/futures'].connect).toHaveBeenCalledTimes(1);
});
