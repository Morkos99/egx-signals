#!/usr/bin/env node
// اختبار تراكم اللقطات اليومية: قراءة كل ملفات data/snapshots بالترتيب الزمني،
// بناء تاريخ متراكم، عدم حذف سهم ناقص، وتحذير فقط.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, 'test/tmp-snapshots');
const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
};

const HEADER = '"اسم","الرمز","آخر سعر","سعر الفتح","عالي","منخفض","الحجم"';
function row(code, close, volume = '1,200,000') {
  return `"شركة ${code}","${code}.CA","${close}","${close}","${close}","${close}","${volume}"`;
}
function snapshot(codes) {
  return [HEADER, ...codes.map(([c, p]) => row(c, p))].join('\r\n') + '\r\n';
}

fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, 'data/snapshots'), { recursive: true });
fs.copyFileSync(path.join(root, 'config.json'), path.join(tmp, 'config.json'));

// ثلاثة أيام: اليوم الثالث ناقص سهمين (ABUK و ETEL)
const threeTickers = [['COMI', 70.1], ['ETEL', 40.2], ['ABUK', 55.3]];
fs.writeFileSync(
  path.join(tmp, 'data/snapshots/watchlist_01122026.csv'),
  snapshot([['COMI', 68.0], ['ETEL', 39.0], ['ABUK', 54.0], ['HRHO', 25.0]]),
  'utf8'
);
fs.writeFileSync(path.join(tmp, 'data/snapshots/watchlist_02122026.csv'), snapshot(threeTickers), 'utf8');
fs.writeFileSync(path.join(tmp, 'data/snapshots/watchlist_03122026.csv'), snapshot([['COMI', 72.5], ['HRHO', 26.0]]), 'utf8');
// ملف بدون تاريخ: يجب أن يُرفض بتحذير واضح
fs.writeFileSync(path.join(tmp, 'data/snapshots/watchlist.csv'), snapshot(threeTickers), 'utf8');

const run = spawnSync(process.execPath, [path.join(root, 'src/main.mjs'), '--mode=csv', '--root=' + tmp], { encoding: 'utf8' });
const out = (run.stdout || '') + (run.stderr || '');
check(run.status === 0, 'وضع csv على اللقطات خرج بكود ' + run.status + '\n' + out);
check(/بدون تاريخ|لا يوجد تاريخ/.test(out), 'ملف بدون تاريخ لم يظهر كتحذير واضح');

const latestPath = path.join(tmp, 'out/latest.json');
check(fs.existsSync(latestPath), 'لم يُكتب out/latest.json');
if (fs.existsSync(latestPath)) {
  const report = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
  check(report.lastSession === '2026-12-03', 'آخر جلسة يجب أن تكون 2026-12-03: ' + report.lastSession);
  check(report.counts.tickers === 4, 'عدد الأسهم في التاريخ التراكمي: ' + report.counts.tickers + ' بدل 4');
  const missingWarn = report.warnings.find((w) => w.includes('ناقص') && w.includes('2026-12-03'));
  check(!!missingWarn, 'لا يوجد تحذير عن الأسهم الناقصة في 2026-12-03');
  check(/ABUK/.test(missingWarn || ''), 'التحذير لا يذكر ABUK: ' + missingWarn);
}

// السجل التراكمي: 3 جلسات لـCOMI، والأسهم الناقصة في اليوم الأخير تبقى موجودة
const historyPath = path.join(tmp, 'data/prices-history.csv');
check(fs.existsSync(historyPath), 'لم يُكتب data/prices-history.csv');
if (fs.existsSync(historyPath)) {
  const lines = fs.readFileSync(historyPath, 'utf8').trim().split(/\r?\n/).slice(1);
  const comi = lines.filter((l) => l.includes(',COMI,'));
  check(comi.length === 3, 'جلسات COMI في السجل: ' + comi.length + ' بدل 3');
  const lastDay = lines.filter((l) => l.startsWith('2026-12-03,'));
  check(lastDay.length === 2, 'جلسة 2026-12-03 يجب أن تحتوي سهمين فقط: ' + lastDay.length);
  check(lines.some((l) => l.includes(',ABUK,')), 'ABUK حُذف من التاريخ بعد غيابه في اليوم الأخير');
  check(lines.some((l) => l.includes(',ETEL,')), 'ETEL حُذف من التاريخ بعد غيابه في اليوم الأخير');
}

fs.rmSync(tmp, { recursive: true, force: true });

if (failures.length) {
  console.error('فشل اختبار اللقطات:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('نجح: اللقطات تُدمج بالترتيب الزمني، السهم الناقص يبقى في التاريخ مع تحذير، وآخر جلسة فقط تولّد الإشارات.');
