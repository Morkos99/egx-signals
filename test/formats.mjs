#!/usr/bin/env node
// اختبار صيغة ملف مرقس (تصدير TradingView العربي) + بقاء صيغتنا.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectPriceFormat, dateFromFilename, normalizeTicker, parseLooseNumber, parseAnyPriceCsv } from '../src/formats.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
};

const file = path.join(root, 'test/fixtures/tradingview/watchlist_07122026.csv');
const text = fs.readFileSync(file, 'utf8');

// 1) كشف الصيغة والتاريخ
check(detectPriceFormat(text) === 'tradingview', 'كشف الصيغة فشل: ليست tradingview');
check(dateFromFilename('watchlist_07122026.csv') === '2026-12-07', 'تاريخ اسم الملف غلط: ' + dateFromFilename('watchlist_07122026.csv'));
check(dateFromFilename('watchlist_2026-12-07.csv') === '2026-12-07', 'تاريخ ISO في اسم الملف غلط');
check(dateFromFilename('prices.csv') === null, 'ملف بدون تاريخ قبل خطأ');

// 2) الأرقام: فواصل آلاف، +، %، "--" و "-"
check(parseLooseNumber('6,099,325') === 6099325, 'فواصل الآلاف فشلت');
check(parseLooseNumber('+0.0030') === 0.003, 'علامة + فشلت');
check(parseLooseNumber('-0.39%') === -0.39, 'النسبة فشلت');
check(parseLooseNumber('--') === null, '"--" يجب أن تصبح null');
check(parseLooseNumber('-') === null, '"-" يجب أن تصبح null');
check(parseLooseNumber('') === null, 'الفراغ يجب أن يصبح null');
check(parseLooseNumber('1,234.50') === 1234.5, 'رقم بفواصل ونقطة فشل');
check(normalizeTicker('MLIC.CA') === 'MLIC', 'إزالة .CA فشلت');

// 3) قراءة الملف نفسه
const parsed = parseAnyPriceCsv(text, { label: 'watchlist_07122026.csv' });
check(parsed.rows.length === 275, 'عدد الأسهم المقروءة: ' + parsed.rows.length + ' بدل 275');
check(parsed.sessionDate === '2026-12-07', 'تاريخ الجلسة من الملف غلط: ' + parsed.sessionDate);
check(parsed.rows.every((r) => r.date === '2026-12-07'), 'بعض الصفوف بدون تاريخ الجلسة');
check(parsed.rows.some((r) => r.volume === null), 'الحجم الناقص لم يبقَ فاضيًا (اخترعنا صفرًا)');
check(parsed.rows.some((r) => r.volume > 0), 'لا يوجد أي حجم صالح');
check(new Set(parsed.rows.map((r) => r.ticker)).size === 275, 'توجد رموز مكررة');
check(parsed.rows.filter((r) => r.volume === null).every((r) => r.value === null), 'قيمة تداول مقدّرة لسهم بدون حجم');
check(parsed.rows.every((r) => r.high >= Math.max(r.open, r.close) && r.low <= Math.min(r.open, r.close)), 'عدم اتساق أعلى/أدنى سعر');

// 4) ملف بدون تاريخ يُرفض بتحذير واضح
let rejected = false;
try {
  parseAnyPriceCsv(text, { label: 'prices.csv' });
} catch (err) {
  rejected = /تاريخ/.test(err.message);
}
check(rejected, 'ملف TradingView بدون تاريخ لم يُرفض برسالة عن التاريخ');

// 5) فواصل داخل علامات تنصيص + BOM
const tricky =
  '\uFEFF"اسم","الرمز","آخر سعر","سعر الفتح","عالي","منخفض","الحجم"\r\n' +
  '"شركة, اختبار","TEST.CA","1,234.50","--","1,300","1,200","2,000"\r\n';
const t = parseAnyPriceCsv(tricky, { date: '2026-12-07', label: 'tricky.csv' });
check(t.rows.length === 1, 'سطر بفاصلة داخل تنصيص لم يُقرأ');
check(t.rows[0].close === 1234.5, 'سعر بفاصلة آلاف داخلها تنصيص فشل');
check(t.rows[0].open === 1234.5 && t.rows[0].high === 1300, 'سعر فتح "--" لم يُستبدل بالإغلاق');
check(t.rows[0].volume === 2000, 'الحجم داخل تنصيص فشل');

// 6) صيغتنا القديمة لسه تعمل
const canonical = 'date,ticker,open,high,low,close,volume,value\n2026-12-07,COMI,10,11,9,10.5,1000,10500\n';
check(detectPriceFormat(canonical) === 'canonical', 'كشف صيغتنا فشل');
check(parseAnyPriceCsv(canonical, { label: 'prices.csv' }).rows.length === 1, 'قراءة صيغتنا فشلت');

// 7) وضع csv على الملف نفسه: عدد الأسماء يظهر في سطر الحالة
const tmp = path.join(root, 'test/tmp-format');
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, 'data'), { recursive: true });
fs.copyFileSync(path.join(root, 'config.json'), path.join(tmp, 'config.json'));
fs.copyFileSync(path.join(root, 'data/actions.csv'), path.join(tmp, 'data/actions.csv'));

const run = spawnSync(
  process.execPath,
  [path.join(root, 'src/main.mjs'), '--mode=csv', '--root=' + tmp, '--file=' + file, '--date=2026-12-07'],
  { encoding: 'utf8' }
);
const out = (run.stdout || '') + (run.stderr || '');
check(run.status === 0, 'وضع csv على ملف TradingView خرج بكود ' + run.status + '\n' + out);
const statusLine = out.split(/\r?\n/).find((l) => l.startsWith('الحالة —')) || '';
check(/الأسماء: 275/.test(statusLine), 'سطر الحالة لا يعرض 275 اسمًا: ' + statusLine);
const latestPath = path.join(tmp, 'out/latest.json');
check(fs.existsSync(latestPath), 'لم يُكتب out/latest.json');
if (fs.existsSync(latestPath)) {
  const report = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
  check(report.counts.tickers === 275, 'التقرير يقول ' + report.counts.tickers + ' اسمًا بدل 275');
  check(report.lastSession === '2026-12-07', 'آخر جلسة في التقرير: ' + report.lastSession);
}

fs.rmSync(tmp, { recursive: true, force: true });

console.log('— صيغة TradingView: ' + parsed.rows.length + ' سهم، جلسة ' + parsed.sessionDate);
console.log('— سطر الحالة: ' + statusLine);
if (failures.length) {
  console.error('فشل اختبار الصيغة:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('نجح: صيغة مرقس مدعومة، وصيغتنا القديمة مدعومة، والملف بدون تاريخ يُرفض.');
