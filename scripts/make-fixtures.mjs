// يبني بيانات تجريبية مزيّفة (5 أسهم × 60 جلسة) + ملفات مقارنة live.
// تشغيل: node scripts/make-fixtures.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20240101);

function roundGrid(p) {
  return p >= 2 ? Number(p.toFixed(2)) : Number(p.toFixed(3));
}

// جلسات أيام الأسبوع فقط
function sessions(startIso, count) {
  const out = [];
  let d = new Date(startIso + 'T00:00:00Z');
  while (out.length < count) {
    const day = d.getUTCDay();
    if (day !== 5 && day !== 6) out.push(d.toISOString().slice(0, 10));
    d = new Date(d.getTime() + 86400000);
  }
  return out;
}

const dates = sessions('2024-01-01', 60);

const TICKERS = [
  { ticker: 'COMI', start: 78.0, drift: 0.0021, vol: 0.011, baseVolume: 1800000 },
  { ticker: 'ETEL', start: 44.0, drift: 0.0017, vol: 0.009, baseVolume: 2500000 },
  { ticker: 'HRHO', start: 21.5, drift: 0.0012, vol: 0.012, baseVolume: 3000000 },
  { ticker: 'SWDY', start: 36.0, drift: -0.0003, vol: 0.016, baseVolume: 700000 },
  // سعر أقل من 2 جنيه: يختبر شبكة التسعير 0.001
  { ticker: 'AALR', start: 1.42, drift: 0.0004, vol: 0.013, baseVolume: 320000 }
];

const SPLIT = { ticker: 'COMI', date: dates[32], factor: 0.5 };

const rows = [];
for (const spec of TICKERS) {
  let level = spec.start;
  let prevClose = spec.start;
  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    const shock = (rnd() - 0.5) * 2 * spec.vol;
    // نهاية المشهد: صعود قوي لمعظم الأسهم وهبوط لسهم واحد، حتى تُرى إشارات في آخر جلسة
    const tail = i >= dates.length - 5;
    let bonus = tail ? (spec.ticker === 'SWDY' || spec.ticker === 'AALR' ? -0.006 : 0.019) : 0;
    // آخر جلسة: هبوط حاد في COMI حتى تظهر إشارة خروج، وصعود حاد في AALR حتى تظهر إشارة دخول
    if (i === dates.length - 1 && spec.ticker === 'COMI') bonus = -0.12;
    if (i === dates.length - 1 && spec.ticker === 'AALR') bonus = 0.09;
    level = level * (1 + spec.drift + bonus + shock);
    if (spec.ticker === SPLIT.ticker && date === SPLIT.date) level *= SPLIT.factor;
    const close = roundGrid(level);
    const open = roundGrid(close * (1 + (rnd() - 0.5) * 0.006));
    const high = roundGrid(Math.max(open, close) * (1 + rnd() * 0.01));
    const low = roundGrid(Math.min(open, close) * (1 - rnd() * 0.01));
    const volume = Math.round(spec.baseVolume * (0.6 + rnd() * 1.1));
    const value = Number((close * volume).toFixed(2));
    rows.push([date, spec.ticker, open, high, low, close, volume, value]);
    prevClose = close;
  }
}

// ترتيب زمني ثم اسم
rows.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0] < b[0] ? -1 : 1));

const pricesCsv =
  'date,ticker,open,high,low,close,volume,value\n' + rows.map((r) => r.join(',')).join('\n') + '\n';
fs.mkdirSync(path.join(root, 'data'), { recursive: true });
fs.writeFileSync(path.join(root, 'data/prices.csv'), pricesCsv, 'utf8');

// أحداث الشركات: تجزئة COMI، حقوق HRHO، توزيع ETEL
const actions = [
  ['COMI', SPLIT.date, 'split', SPLIT.factor, ''],
  ['HRHO', dates[40], 'rights', 0.92, ''],
  ['ETEL', dates[45], 'dividend', '', 1.25]
];
const actionsCsv = 'ticker,date,type,factor,cash\n' + actions.map((r) => r.join(',')).join('\n') + '\n';
fs.writeFileSync(path.join(root, 'data/actions.csv'), actionsCsv, 'utf8');

// ملف instinct تجريبي: نفس الأسعار
fs.mkdirSync(path.join(root, 'data/instinct'), { recursive: true });
fs.writeFileSync(path.join(root, 'data/instinct/instinct-sample.csv'), pricesCsv, 'utf8');

// لقطات live تجريبية لجلسة أخيرة واحدة
const lastDate = dates[dates.length - 1];
const lastRows = rows.filter((r) => r[0] === lastDate);
const af = lastRows.map((r) => ({
  SYMBOL_CODE: 'EGS' + r[1],
  Reuters: r[1] + '.CA',
  ARB_NAME: r[1],
  OPEN_PRICE: r[2],
  HIGH_PRICE: r[3],
  LOW_PRICE: r[4],
  CLOSE_PRICE: r[5],
  TOTAL_VOLUME: r[6],
  TOTAL_VALUE: r[7],
  LAST_TRADE_DATE: lastDate + 'T14:30:00'
}));
const egx = {
  data: {
    data: lastRows.map((r) => ({
      reuters: r[1] + '.CA',
      lastPrice: r[5],
      openPrice: r[2],
      high: r[3],
      low: r[4],
      volume: r[6],
      value: r[7],
      lastTradeDate: lastDate + 'T00:00:00'
    }))
  }
};

fs.mkdirSync(path.join(root, 'test/fixtures/live'), { recursive: true });
fs.writeFileSync(path.join(root, 'test/fixtures/live/arabfinance.json'), JSON.stringify(af, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(root, 'test/fixtures/live/egx.json'), JSON.stringify(egx, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(root, 'test/fixtures/live/last-session.txt'), lastDate + '\n', 'utf8');

console.log('تم توليد البيانات التجريبية: ' + rows.length + ' سطر، آخر جلسة ' + lastDate);
