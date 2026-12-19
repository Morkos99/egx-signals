import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAfRow, pctChange } from './day_row.mjs';

const raw = (over = {}) => ({
  Reuters: 'TEST.CA',
  OPEN_PRICE: 10,
  HIGH_PRICE: 10.5,
  LOW_PRICE: 9.9,
  CLOSE_PRICE: 10.5,
  PREVIOUS_CLOSE: 10,
  LAST_TRADE_PRICE: 10.5,
  LAST_CHANGE_PRC: 5,
  TOTAL_VOLUME: 1000,
  TOTAL_VALUE: 10000,
  ...over,
});

test('normal auction: close equals last trade, no flag', () => {
  const q = normalizeAfRow(raw());
  assert.deepEqual(q.flags, []);
  assert.ok(Math.abs(q.changePct - 5) < 1e-9);
  assert.equal(q.close, 10.5);
});

test('close differs from last trade: change uses close / previous close, no flag', () => {
  // AALR on 17/12/2026. The feed says -2.18% from the last trade; the official close is -2.34%.
  const q = normalizeAfRow(raw({
    Reuters: 'AALR.CA', CLOSE_PRICE: 201.67, PREVIOUS_CLOSE: 206.51,
    LAST_TRADE_PRICE: 202.01, LAST_CHANGE_PRC: -2.18, TOTAL_VOLUME: 14525,
  }));
  assert.deepEqual(q.flags, []);
  const expected = (201.67 / 206.51 - 1) * 100;
  assert.ok(Math.abs(q.changePct - expected) < 1e-9);
  assert.ok(Math.abs(q.changePct - (-2.34)) < 0.01);
  assert.notEqual(q.changePct, -2.18);
});

test('no auction: close stays at previous close after trading, flag is set', () => {
  // ICLE on 17/12/2026: official close 15.76, last trade 18.91, previous close 15.76.
  const q = normalizeAfRow(raw({
    Reuters: 'ICLE.CA', CLOSE_PRICE: 15.76, PREVIOUS_CLOSE: 15.76,
    LAST_TRADE_PRICE: 18.91, LAST_CHANGE_PRC: 19.99, TOTAL_VOLUME: 1,
  }));
  assert.deepEqual(q.flags, ['close_no_auction']);
  assert.equal(q.changePct, 0);
});

test('no auction needs a traded session: zero volume is not flagged', () => {
  const q = normalizeAfRow(raw({ CLOSE_PRICE: 10, PREVIOUS_CLOSE: 10, TOTAL_VOLUME: 0 }));
  assert.deepEqual(q.flags, []);
  assert.equal(q.changePct, 0);
});

test('pctChange returns null when previous close is missing or zero', () => {
  assert.equal(pctChange(10, null), null);
  assert.equal(pctChange(10, 0), null);
});
