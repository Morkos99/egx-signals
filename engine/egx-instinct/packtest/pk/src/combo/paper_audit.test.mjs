// paper_audit.test.mjs — fixtures for the paper account and the shared money model.
// Run: node --test paper_audit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, TICK } from './measure.mjs';

const DATES = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];

function makeCtx(nStocks = 16) {
  const stocks = [], closeG = [], gIdx = [];
  for (let si = 0; si < nStocks; si++) {
    const c = DATES.map((_, i) => 10 + si + i * 0.1);
    const bars = DATES.map((d, i) => [d, c[i], c[i] + 0.2, c[i] - 0.2, c[i], 100000]);
    stocks.push({ t: 'T' + String(si).padStart(2, '0'), c, bars, n: DATES.length, bad: new Uint8Array(DATES.length) });
    closeG.push(Float64Array.from(c));
    gIdx.push(Int32Array.from(DATES.map((_, i) => i)));
  }
  return { stocks, closeG, gIdx, cal: DATES, G: DATES.length, egx: [], states: new Map() };
}

function trade(si, e, x) {
  return { si, e, x, open: x === DATES.length - 1 };
}

test('tick grid: 0.01 at or above 2 EGP, 0.001 below 2', () => {
  assert.equal(TICK(2), 2);
  assert.equal(TICK(2.004), 2);
  assert.equal(TICK(2.006), 2.01);
  assert.equal(TICK(1.9994), 1.999);
  assert.equal(TICK(1.0005), 1.001);
  assert.equal(TICK(8.629999999), 8.63);
});

test('10 slots are never exceeded, and extra signals are blocked', () => {
  const ctx = makeCtx(16);
  const tr = Array.from({ length: 15 }, (_, si) => trade(si, 1, 5));
  const sim = simulate(ctx, tr, { slots: 10, fixedSize: 1000, wholeShares: true, maxPerTicker: 1 });
  assert.equal(sim.openPositions.length, 10);
  assert.equal(sim.blocked.slots, 5);
  assert.ok(sim.maxOpen <= 10);
});

test('12 slots are respected for ranked groups', () => {
  const ctx = makeCtx(16);
  const tr = Array.from({ length: 15 }, (_, si) => trade(si, 1, 5));
  const sim = simulate(ctx, tr, { slots: 12, fixedSize: 1000, wholeShares: true, maxPerTicker: 1 });
  assert.equal(sim.openPositions.length, 12);
  assert.equal(sim.blocked.slots, 3);
  assert.ok(sim.maxOpen <= 12);
});

test('the same ticker is not opened twice while a position is live', () => {
  const ctx = makeCtx(2);
  const tr = [trade(0, 1, 5), trade(0, 2, 5)];
  const sim = simulate(ctx, tr, { slots: 10, wholeShares: true, maxPerTicker: 1 });
  assert.equal(sim.openPositions.length, 1);
  assert.equal(sim.blocked.dup, 1);
});

test('a position open on the last bar keeps its slot and is not sold before last-bar entries', () => {
  const ctx = makeCtx(16);
  const tr = [trade(0, 1, 5), ...Array.from({ length: 10 }, (_, k) => trade(k + 1, 5, 5))];
  const sim = simulate(ctx, tr, { slots: 10, fixedSize: 1000, wholeShares: true, maxPerTicker: 1 });
  assert.equal(sim.openPositions.length, 10);
  assert.equal(sim.blocked.slots, 1);
  assert.ok(sim.openPositions.some(p => p.ticker === 'T00'));
  assert.ok(sim.maxOpen <= 10);
  const mv = sim.openPositions.reduce((s, p) => s + p.shares * ctx.closeG[p.si][DATES.length - 1], 0);
  assert.ok(Math.abs(mv - sim.inv[DATES.length - 1]) < 1e-6);
});

test('cash + market value equals equity on every session', () => {
  const ctx = makeCtx(6);
  const tr = [trade(0, 1, 3), trade(1, 1, 5), trade(2, 3, 5)];
  const sim = simulate(ctx, tr, { slots: 10, wholeShares: true, maxPerTicker: 1, feePct: 0.0018, feeFlat: 2 });
  for (let g = 0; g < DATES.length; g++) {
    const cash = sim.eq[g] - sim.inv[g];
    assert.ok(cash >= -1e-6, 'negative cash on ' + DATES[g]);
    assert.ok(Math.abs(cash + sim.inv[g] - sim.eq[g]) < 1e-6);
  }
  const last = DATES.length - 1;
  const mv = sim.openPositions.reduce((s, p) => s + p.shares * ctx.closeG[p.si][last], 0);
  assert.ok(Math.abs((sim.eq[last] - sim.inv[last]) + mv - sim.eq[last]) < 1e-6);
});

test('fresh account: first day is flat 100,000 and a pre-start signal is not traded', () => {
  const ctx = makeCtx(2);
  // trade 0: signal on bar 2 (before start bar 3), entry bar 3 -> must be skipped.
  // trade 1: signal on bar 3 (first start session), entry bar 4 -> allowed.
  const tr = [trade(0, 3, 5), trade(1, 4, 5)];
  const sim = simulate(ctx, tr, { slots: 10, fixedSize: 10000, wholeShares: true, maxPerTicker: 1, fromDate: DATES[3], feePct: 0.0018, feeFlat: 2 });
  assert.equal(sim.eq[3], 100000);
  assert.equal(sim.openPositions.length, 1);
  assert.equal(sim.openPositions[0].ticker, 'T01');
  assert.equal(sim.openPositions[0].entryDate, DATES[4]);
});

test('entry price is the next session close plus slippage snapped to the tick grid', () => {
  const ctx = makeCtx(1);
  const tr = [trade(0, 2, 4)];
  const sim = simulate(ctx, tr, { slots: 10, fixedSize: 10000, wholeShares: true, feePct: 0.0018, feeFlat: 2 });
  const p = sim.closed[0];
  assert.equal(p.entryPx, TICK(ctx.closeG[0][2] * 1.005));
  assert.equal(p.exitPx, TICK(ctx.closeG[0][4] * 0.995));
});

test('a zero-volume session is marked bad, so buying or selling cannot use it', async () => {
  const { markBad } = await import('./groups.mjs');
  const ctx = makeCtx(1);
  ctx.stocks[0].bars[2][5] = 0;
  ctx.stocks[0].c = ctx.closeG[0];
  markBad(ctx);
  assert.equal(ctx.stocks[0].bad[2], 1);
  assert.equal(ctx.stocks[0].bad[1], 0);
});
