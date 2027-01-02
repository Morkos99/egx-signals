// corporate_actions.mjs — reads engine/corporate_actions.json for backtest/paper rules.
// Only status=confirmed actions are used. Provisional/pending actions never change prices, cash or entries.
import fs from 'fs';
import path from 'path';

export function defaultActionsPath() {
  return path.resolve(import.meta.dirname, '..', '..', '..', '..', '..', 'corporate_actions.json');
}

export function loadConfirmedActions(file = process.env.EGX_CORP_ACTIONS || defaultActionsPath()) {
  try {
    if (!file || !fs.existsSync(file)) return [];
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = Array.isArray(data) ? data : (data.actions || []);
    return list.filter(a => a && a.status === 'confirmed' && a.ticker && a.ex_date && a.type);
  } catch {
    return [];
  }
}

export function loadListedShares(file = process.env.EGX_LISTED_SHARES || '') {
  const out = new Map(); // ticker -> [[date, shares], ...] sorted by date
  if (!file || !fs.existsSync(file)) return out;
  try {
    const lines = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
    const head = (lines.shift() || '').split(',').map(x => x.trim().toLowerCase());
    const di = head.indexOf('date'), ti = head.indexOf('ticker');
    const si = head.findIndex(x => x === 'listed_shares' || x === 'listedshares' || x === 'shares');
    if (di < 0 || ti < 0 || si < 0) return out;
    for (const line of lines) {
      const p = line.split(',');
      const d = (p[di] || '').trim(), t = (p[ti] || '').trim().toUpperCase(), s = Number(p[si]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !t || !(s > 0)) continue;
      if (!out.has(t)) out.set(t, []);
      out.get(t).push([d, s]);
    }
    for (const arr of out.values()) arr.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  } catch {}
  return out;
}

// Rights: block new entries from the last cum session through the session before the new shares list.
// Listing is proven only by a LISTED_SHARES increase after the rights date. No increase => still blocked.
export function buildRightsWindows(actions, cal, listedShares = new Map()) {
  const wins = [];
  for (const a of actions) {
    if (!a || a.status !== 'confirmed' || a.type !== 'rights') continue;
    const t = String(a.ticker).toUpperCase();
    let lastCumIdx = -1;
    for (let i = 0; i < cal.length; i++) if (cal[i] < a.ex_date) lastCumIdx = i;
    const lastCum = lastCumIdx >= 0 ? cal[lastCumIdx] : a.ex_date;
    let listingDate = a.listing_date || null;
    if (!listingDate) {
      const series = listedShares.get(t) || [];
      let base = null;
      for (const [d, s] of series) if (d <= a.ex_date) base = s;
      if (base != null) {
        for (const [d, s] of series) {
          if (d > a.ex_date && s > base * 1.000001) { listingDate = d; break; }
        }
      }
    }
    wins.push({ ticker: t, lastCum, exDate: a.ex_date, listingDate, action: a });
  }
  return wins;
}

export function isRightsBlocked(windows, ticker, date) {
  for (const w of windows) {
    if (w.ticker !== ticker) continue;
    if (date >= w.lastCum && (w.listingDate == null || date < w.listingDate)) return true;
  }
  return false;
}

// Cash dividends: entitlement recorded at the start of ex-date, cash paid on payment date.
export function buildDividendEvents(actions) {
  const events = [];
  for (const a of actions) {
    if (!a || a.status !== 'confirmed' || a.type !== 'cash_dividend') continue;
    const cash = Number(a.cash_per_share);
    if (!(cash > 0) || !a.ex_date || !a.payment_date) continue;
    events.push({ ticker: String(a.ticker).toUpperCase(), exDate: a.ex_date, paymentDate: a.payment_date, cash });
  }
  return events;
}
