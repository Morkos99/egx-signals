import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildRightsWindows, isRightsBlocked, buildDividendEvents, loadConfirmedActions, defaultActionsPath } from './corporate_actions.mjs';

const cal = ['2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23'];

test('rights window blocks from last cum session until LISTED_SHARES increase', () => {
  const actions = [{ ticker: 'ADIB', type: 'rights', status: 'confirmed', ex_date: '2026-12-21' }];
  const listed = new Map([['ADIB', [['2026-12-18', 100], ['2026-12-23', 130]]]]);
  const wins = buildRightsWindows(actions, cal, listed);
  assert.equal(wins.length, 1);
  assert.equal(wins[0].lastCum, '2026-12-18');
  assert.equal(wins[0].listingDate, '2026-12-23');
  assert.equal(isRightsBlocked(wins, 'ADIB', '2026-12-17'), false);
  assert.equal(isRightsBlocked(wins, 'ADIB', '2026-12-18'), true);
  assert.equal(isRightsBlocked(wins, 'ADIB', '2026-12-21'), true);
  assert.equal(isRightsBlocked(wins, 'ADIB', '2026-12-22'), true);
  assert.equal(isRightsBlocked(wins, 'ADIB', '2026-12-23'), false);
});

test('rights without listed shares increase stays blocked', () => {
  const actions = [{ ticker: 'ADIB', type: 'rights', status: 'confirmed', ex_date: '2026-12-21' }];
  const wins = buildRightsWindows(actions, cal, new Map([['ADIB', [['2026-12-18', 100], ['2026-12-23', 100]]]]));
  assert.equal(wins[0].listingDate, null);
  assert.equal(isRightsBlocked(wins, 'ADIB', '2026-12-23'), true);
  const noData = buildRightsWindows(actions, cal, new Map());
  assert.equal(isRightsBlocked(noData, 'ADIB', '2026-12-21'), true);
});

test('pending AIHC action never enters confirmed actions or rights/group windows', () => {
  const raw = JSON.parse(fs.readFileSync(defaultActionsPath(), 'utf8'));
  const aihc = raw.actions.find(a => a.ticker === 'AIHC');
  assert.equal(aihc.status, 'pending');
  assert.equal(aihc.rights_tradable_separately, true);
  assert.equal(aihc.listing_date, null);
  assert.equal(loadConfirmedActions().some(a => a.ticker === 'AIHC'), false);
  const wins = buildRightsWindows([aihc], cal, new Map());
  assert.equal(wins.some(w => w.ticker === 'AIHC'), false);
  assert.equal(isRightsBlocked(wins, 'AIHC', '2026-12-17'), false);
  assert.equal(isRightsBlocked(wins, 'AIHC', '2026-12-23'), false);
  const divs = buildDividendEvents([{ ticker: 'AIHC', type: 'cash_dividend', status: 'pending', ex_date: '2026-12-21', payment_date: '2026-12-23', cash_per_share: 1 }]);
  assert.equal(divs.length, 0);
});

test('dividend events require cash and payment date', () => {
  const ev = buildDividendEvents([
    { ticker: 'COMI', type: 'cash_dividend', status: 'confirmed', ex_date: '2026-12-21', payment_date: '2026-12-30', cash_per_share: 0.75 },
    { ticker: 'X', type: 'cash_dividend', status: 'confirmed', ex_date: '2026-12-21', payment_date: null, cash_per_share: 1 },
  ]);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].ticker, 'COMI');
  assert.equal(ev[0].cash, 0.75);
});
