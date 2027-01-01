// Daily EGX price pull with cross-check.
// Primary: Arab Finance marketwatch API.
// Cross-checks: (1) the official exchange feed (beta.egx.com.eg BFF, needs header x-egx-bff-request: 1),
//               (2) Mubasher, only on rows that fail a sanity test.
// TradingView stays out: its EGX prices are pre-auction (owner's rule, 11 Dec 2026).
import fs from 'fs';
import { execFileSync } from 'child_process';
import { normalizeAfRow, cairoDateTime, latestTradeDate, closingSessionStatus } from './day_row.mjs';

const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const UNIV = WORK + '/egx-instinct/prices-eaa362b7.csv';
const OUTDIR = WORK + '/egx-instinct/live/days';
const SOURCEDIR = WORK + '/egx-instinct/live/sources';
fs.mkdirSync(OUTDIR, { recursive: true });
fs.mkdirSync(SOURCEDIR, { recursive: true });

const universe = new Set();
for (const line of fs.readFileSync(UNIV, 'utf8').trim().split('\n').slice(1)) {
  const t = line.split(',')[1]; if (t) universe.add(t.trim().toUpperCase());
}

const curl = (args) => execFileSync('curl', ['-s', '--max-time', '45', '-H', 'User-Agent: Mozilla/5.0', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// 1) Arab Finance: full market in one call
const afRaw = JSON.parse(curl(['-H', 'Accept: application/json', 'https://www.arabfinance.com/api/Feed/marketwatch']));
const af = new Map();
for (const r of afRaw) {
  const t = (r.Reuters || '').split('.')[0].trim().toUpperCase();
  if (!t || !universe.has(t)) continue;
  if (r.CLOSE_PRICE == null || r.OPEN_PRICE == null || r.HIGH_PRICE == null || r.LOW_PRICE == null) continue;
  af.set(t, normalizeAfRow(r));
}

// 2) Official exchange feed (the new EGX site's own backend). One call, every listed stock.
const egxOff = new Map();
let egxRows = [];
let egxErr = null;
try {
  const raw = curl(['-H', 'x-egx-bff-request: 1', '-H', 'Accept: application/json',
    'https://beta.egx.com.eg/api/bff/egx/market-watch?Page=1&PageSize=500&SortBy=value&SortDescending=true']);
  const j = JSON.parse(raw);
  egxRows = j?.data?.data || [];
  for (const r of egxRows) {
    const t = (r.reuters || '').split('.')[0].trim().toUpperCase();
    if (!t) continue;
    egxOff.set(t, {
      close: r.closePrice, open: r.openPrice, high: r.high, low: r.low,
      prev: r.prevClose, vol: r.volume ?? null, val: r.value ?? null,
      date: (r.lastTradeDate || '').slice(0, 10), name: r.name, isin: r.isin,
    });
  }
} catch (e) { egxErr = e.message; console.error('official feed failed:', e.message); }

// بند 85: نحفظ لقطة من المصدرين (الكون بس) عشان engine/crosscheck.py يقارنهم قبل أي دمج.
// أراب فاينانس: CLOSE_PRICE و PREVIOUS_CLOSE بس. البورصة: closePrice و prevClose بس.
// last trade بيتحفظ للمعلومة ومش بيتقارن ومينفعش يوقف التشغيل.
// بند 12: لقطة LISTED_SHARES (لو الفيد بيرجعها) لمعرفة تاريخ إدراج أسهم الحقوق.
const listedShares = new Map();
for (const r of afRaw) {
  const t = (r.Reuters || '').split('.')[0].trim().toUpperCase();
  const n = Number(r.LISTED_SHARES ?? r.ListedShares ?? r.listed_shares ?? NaN);
  if (t && universe.has(t) && Number.isFinite(n) && n > 0) listedShares.set(t, n);
}
for (const r of egxRows) {
  const t = (r.reuters || '').split('.')[0].trim().toUpperCase();
  const n = Number(r.listedShares ?? r.listed_shares ?? r.LISTED_SHARES ?? NaN);
  if (t && universe.has(t) && Number.isFinite(n) && n > 0 && !listedShares.has(t)) listedShares.set(t, n);
}

const afSnapRows = [];
for (const r of afRaw) {
  const t = (r.Reuters || '').split('.')[0].trim().toUpperCase();
  if (!t || !universe.has(t)) continue;
  afSnapRows.push({
    ticker: t, close: r.CLOSE_PRICE ?? null, prev: r.PREVIOUS_CLOSE ?? null,
    date: String(r.LAST_TRADE_DATE || '').slice(0, 10),
    lastTrade: r.LAST_TRADE_PRICE ?? null, lastChange: r.LAST_CHANGE_PRC ?? null,
  });
}
const egxSnapRows = [];
for (const r of egxRows) {
  const t = (r.reuters || '').split('.')[0].trim().toUpperCase();
  if (!t || !universe.has(t)) continue;
  egxSnapRows.push({
    ticker: t, close: r.closePrice ?? null, prev: r.prevClose ?? null,
    date: String(r.lastTradeDate || '').slice(0, 10),
    lastTrade: r.lastPrice ?? null,
  });
}
const afDates = afSnapRows.map(r => String(r.date || '').slice(0, 10)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
const afDate = latestTradeDate(afDates);
const egxDates = egxRows.map(r => String(r.lastTradeDate || '').slice(0, 10)).filter(Boolean).sort();

// 3) Sanity test on Arab Finance rows; Mubasher is the fallback for the ones that fail.
const suspicious = [];
for (const [t, a] of af) {
  const c = a.close, hi = a.high, lo = a.low;
  if (!(c > 0)) { suspicious.push(t); continue; }
  if (Number.isFinite(hi) && Number.isFinite(lo) && (c > hi * 1.001 || c < lo * 0.999)) { suspicious.push(t); continue; }
  // Change is always close / previous close - 1, never the feed's LAST_CHANGE_PRC.
  if (a.changePct != null && Math.abs(a.changePct) > 15) suspicious.push(t);
}
const mub = new Map();
for (const t of suspicious.slice(0, 60)) {
  try {
    const h = curl([`https://english.mubasher.info/markets/EGX/stocks/${t}`]);
    const m = h.match(/"date":"(\d{4}-\d{2}-\d{2})","close":([0-9.]+)/);
    if (m) mub.set(t, { date: m[1], close: +m[2] });
  } catch {}
}

// Trading date: never trust one feed. Take the newest date any corroborating source states,
// and prove Arab Finance is really on that session by matching closes with Mubasher.
const offDates = [...egxOff.values()].map(v => v.date).filter(Boolean).sort();
const officialDate = offDates.length ? offDates[offDates.length - 1] : null;
const probe = ['COMI', 'HRHO', 'ETEL', 'SWDY', 'ORAS', 'TMGH'].filter(t => af.has(t));
const mubDates = [], mubAgree = [];
for (const t of probe) {
  try {
    const h = curl([`https://english.mubasher.info/markets/EGX/stocks/${t}`]);
    const m = h.match(/"date":"(\d{4}-\d{2}-\d{2})","close":([0-9.]+)/);
    if (!m) continue;
    mubDates.push(m[1]);
    if (Math.abs(+m[2] - af.get(t).close) <= 0.011) mubAgree.push(t);
  } catch {}
}
const mubDate = mubDates.sort().pop() || null;
const probed = probe.length, agree = mubAgree.length;
const forcedDate = process.env.EGX_SESSION_DATE || null;
const cairoNow = cairoDateTime();
// تاريخ الجلسة = آخر جلسة موجودة فعلاً في أراب فاينانس. لو النهاردة مش يوم جلسة
// (أو المصدر لسه على جلسة فاتت) دي جلسة استدراك، والبوابة تحت بتمنع وقت السوق المفتوح ومنع التكرار.
const today = forcedDate || afDate || cairoNow.date;

// بند 85: نحفظ لقطتين من المصدرين (الكون بس) بعد ما عرفنا تاريخ الجلسة، عشان crosscheck.py يقارنهم قبل أي دمج.
// كل صف أراب فاينانس فيه تاريخه؛ crosscheck بيحسب المتداول النهاردة بس (تاريخه = تاريخ الجلسة).
fs.writeFileSync(`${SOURCEDIR}/arabfinance.json`, JSON.stringify({
  source: 'arabfinance', ok: true, error: null,
  date: today, session_date: today,
  universe: universe.size, rows: afSnapRows,
}));
const egxSnapDate = egxDates.length ? egxDates[egxDates.length - 1] : null;
fs.writeFileSync(`${SOURCEDIR}/egx_official.json`, JSON.stringify({
  source: 'egx_official', ok: egxErr == null, error: egxErr,
  date: egxSnapDate,
  session_date: egxSnapDate,
  universe: universe.size, rows: egxSnapRows,
}));

// Never write a session the engine already has, and shout when the two feeds disagree.
const PRICES = WORK + '/egx-instinct/prices-eaa362b7.csv';
let lastHave = null;
try {
  const lines = fs.readFileSync(PRICES, 'utf8').trim().split('\n');
  for (let i = lines.length - 1; i > 0; i--) {
    const d = lines[i].split(',')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { lastHave = d; break; }
  }
} catch {}
if (!process.env.EGX_REFRESH && lastHave && today <= lastHave) {
  console.log(`SKIP: ${today} is not newer than ${lastHave} already loaded | af ${af.size} | official ${officialDate} | mubasher ${mubDate} | agree ${agree}/${probed}`);
  process.exit(0);
}
// بند إغلاق المزاد: ممنوع نكتب/ننشر جلسة النهاردة قبل ما آخر LAST_TRADE_DATE من أراب فاينانس
// يساوي تاريخ النهاردة في القاهرة وبعد 15:00. لو مش متحقق نتخطى من غير نشر ونجرب في التشغيل اللي بعده.
const closeStatus = closingSessionStatus({
  cairoDate: cairoNow.date, cairoHM: cairoNow.hm, afDate, forcedDate,
});
if (!closeStatus.ok) {
  console.log(`WAIT: ${closeStatus.reason} | af ${afDate || '—'} | official ${officialDate || '—'} | mubasher ${mubDate || '—'} | last ${lastHave || '—'}`);
  process.exit(0);
}
if (closeStatus.backfill) console.log(`BACKFILL: session ${today} is older than Cairo today ${cairoNow.date} — catch-up publish after market close`);
if (egxErr) console.log(`WARN: official exchange feed unavailable (${egxErr}) — using Arab Finance close; documented second-source fallback`);
else if (officialDate && officialDate < today) console.log(`WARN: official exchange feed is stale (official ${officialDate} < session ${today}) — using Arab Finance close; documented second-source fallback`);
if (probed && mubDates.length === 0) console.log('WARN: Mubasher unreachable — using Arab Finance close; documented second-source fallback');
if (probed && agree < Math.ceil(probed * 0.6)) console.log(`WARN: arab finance looks stale — agrees with Mubasher on only ${agree}/${probed} probes`);
console.log(`session ${today}: official ${officialDate} | mubasher ${mubDate} | af ${afDate} | cairo ${cairoNow.date} ${cairoNow.time} | agree ${agree}/${probed}`);
const rows = [];
const disagree = [];
for (const [t, a] of [...af].sort()) {
  const o = egxOff.get(t);
  let status = 'ok', src = 'af';
  if (suspicious.includes(t)) {
    const m = mub.get(t);
    if (m && Math.abs(m.close - a.close) <= 0.011) { status = 'ok-mubasher'; }
    else if (m) { status = 'FLAG-mubasher'; }
    else { status = 'FLAG-nosanity'; }
  }
  // official cross-check on every row
  if (o && Number.isFinite(o.close) && Math.abs(o.close - a.close) > 0.011) {
    disagree.push([t, a.close, o.close]);
    if (status === 'ok') { status = 'FLAG-official'; }
    else status = status + '+official';
  }
  rows.push([today, t, a.open, a.high, a.low, a.close, a.vol ?? '', a.val ?? '', src, status, o ? o.close : '', a.prev ?? '', a.changePct == null ? '' : a.changePct.toFixed(4), a.flags.join(';')].join(','));
}
// احفظ/زد صفوف LISTED_SHARES في ملف تاريخي بسيط للقراءة في الباكست (date,ticker,listed_shares).
if (listedShares.size) {
  try {
    const LF = WORK + '/egx-instinct/listed_shares.csv';
    let have = new Set();
    if (fs.existsSync(LF)) {
      for (const line of fs.readFileSync(LF, 'utf8').trim().split(/\r?\n/).slice(1)) {
        const p = line.split(','); if (p[0] && p[1]) have.add(p[0] + '|' + p[1]);
      }
    } else {
      fs.writeFileSync(LF, 'date,ticker,listed_shares\n');
    }
    const add = [];
    for (const [t, n] of [...listedShares].sort()) {
      if (!have.has(today + '|' + t)) add.push([today, t, n].join(','));
    }
    if (add.length) fs.appendFileSync(LF, add.join('\n') + '\n');
  } catch (e) { console.error('listed shares snapshot failed:', e.message); }
}

const file = `${OUTDIR}/${today}.csv`;
fs.writeFileSync(file, 'date,ticker,open,high,low,close,volume,value,source,status,official_close,prev_close,change_pct,flags\n' + rows.join('\n') + '\n');
const flagged = rows.filter(r => r.includes('FLAG'));
const noAuction = [...af].filter(([, a]) => a.flags.includes('close_no_auction')).map(([t]) => t);
console.log(`date ${today} | af ${af.size} | official ${egxOff.size} | suspicious ${suspicious.length} | flagged ${flagged.length} | disagree ${disagree.length} | file ${file}`);
console.log(`close_no_auction ${noAuction.length}/${af.size}${noAuction.length ? ': ' + noAuction.slice(0, 20).join(',') : ''}`);
if (flagged.length) console.log(flagged.join('\n'));
if (disagree.length) console.log('official disagreements:', JSON.stringify(disagree));
