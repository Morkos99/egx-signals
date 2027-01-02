// Test the existing variant 10 flip-count exit used by the بند 48 study.
// Run: node --test flipcount.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tradesFor } from './measure.mjs';

const DATES = ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-06', '2020-01-07', '2020-01-08', '2020-01-09', '2020-01-10'];
function ctxWithStates() {
  const n = DATES.length;
  const c = Float64Array.from([10, 10, 10, 10, 10, 10, 10, 10]);
  const bars = DATES.map((d, i) => [d, c[i], c[i] + 0.2, c[i] - 0.2, c[i], 100000]);
  const st = { t: 'TEST', n, i0: 1, bars, c, bad: new Uint8Array(n) };
  // Both keys long on bar 1 (signal), then key A flat on bar 3, key B flat on bar 5.
  const a = Int8Array.from([0, 1, 1, 0, 0, 0, 0, 0]);
  const b = Int8Array.from([0, 1, 1, 1, 1, 0, 0, 0]);
  return { stocks: [st], prepped: [st], states: new Map([['A', [a]], ['B', [b]]]), cal: DATES, G: n };
}

test('flip 1 exits after the first component flips; flip 2 waits for both', () => {
  const ctx = ctxWithStates();
  const one = tradesFor(ctx, { keys: ['A', 'B'], exitKeys: ['A', 'B'], limitUp: 0, variant: 10, kExit: 1 });
  const two = tradesFor(ctx, { keys: ['A', 'B'], exitKeys: ['A', 'B'], limitUp: 0, variant: 10, kExit: 2 });
  assert.equal(one.length, 1);
  assert.equal(one[0].e, 2);       // entry next close after signal bar 1
  assert.equal(one[0].x, 4);       // A flips at bar 3 -> exit at next close bar 4
  assert.equal(two.length, 1);
  assert.equal(two[0].e, 2);
  assert.equal(two[0].x, 6);       // B flips at bar 5 -> exit at next close bar 6
});
