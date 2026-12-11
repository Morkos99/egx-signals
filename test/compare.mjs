#!/usr/bin/env node
// اختبار وضع instinct: استقبال إشارات إنستنكت ومقارنتها بإشاراتنا.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, 'test/tmp-compare');
const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
};

fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, 'data/instinct-signals'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'out'), { recursive: true });
fs.copyFileSync(path.join(root, 'config.json'), path.join(tmp, 'config.json'));
fs.copyFileSync(path.join(root, 'data/prices.csv'), path.join(tmp, 'data/prices.csv'));
fs.copyFileSync(path.join(root, 'data/actions.csv'), path.join(tmp, 'data/actions.csv'));

// إشارات جاهزة: اثنتان متطابقتان + ثلاث حالات مختلفة
const signals = [
  'date,group,ticker,side,ref_price,note',
  '2024-03-24,G01,AALR,entry,1.462,مطابقة',
  '2024-03-24,G02,COMI,exit,37.02,مطابقة',
  '2024-03-24,G07,SWDY,entry,32.99,مفاتيحنا مطفية',
  '2024-03-24,G11,COMI,entry,37.02,مركز مفتوح عندنا',
  '2024-03-24,G05,ETEL,exit,54.61,مركز في مجموعة أخرى'
].join('\n') + '\n';
fs.writeFileSync(path.join(tmp, 'data/instinct-signals/signals_2024-03-24.csv'), signals, 'utf8');

const run = spawnSync(process.execPath, [path.join(root, 'src/main.mjs'), '--mode=instinct', '--root=' + tmp], { encoding: 'utf8' });
const out = (run.stdout || '') + (run.stderr || '');
check(run.status === 0, 'وضع instinct خرج بكود ' + run.status + '\n' + out);

const file = path.join(tmp, 'out/compare-2024-03-24.json');
check(fs.existsSync(file), 'لم يُكتب ملف المقارنة out/compare-2024-03-24.json');
if (fs.existsSync(file)) {
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  check(c.summary.theirTotal === 5, 'عدد إشاراتهم: ' + c.summary.theirTotal);
  check(c.summary.agree === 2, 'الاتفاق يجب أن يكون 2: ' + c.summary.agree);
  check(c.summary.onlyTheirs === 3, 'عندهم فقط يجب أن يكون 3: ' + c.summary.onlyTheirs);
  check(c.summary.disagree === 0, 'لا يوجد اختلاف اتجاه في هذه البيانات');
  const byTicker = Object.fromEntries(c.onlyTheirs.map((r) => [r.ticker, r.reason]));
  check(/مفاتيح/.test(byTicker.SWDY || ''), 'سبب SWDY غير واضح: ' + byTicker.SWDY);
  check(/مركز مفتوح/.test(byTicker.COMI || ''), 'سبب COMI غير واضح: ' + byTicker.COMI);
  check(/مجموعة أخرى|مجموعة G02/.test(byTicker.ETEL || ''), 'سبب ETEL غير واضح: ' + byTicker.ETEL);
  check(c.agree.every((a) => a.priceDiff === 0), 'أسعار الاتفاق لا تطابق');
}

// اختلاف اتجاه صريح: إنستنكت تقول دخول ونحن نقول خروج لنفس (المجموعة، السهم)
fs.writeFileSync(
  path.join(tmp, 'data/instinct-signals/signals_2024-03-24.csv'),
  'date,group,ticker,side,ref_price\n2024-03-24,G02,COMI,entry,37.02\n',
  'utf8'
);
const run2 = spawnSync(process.execPath, [path.join(root, 'src/main.mjs'), '--mode=instinct', '--root=' + tmp], { encoding: 'utf8' });
check(run2.status === 0, 'تشغيل المقارنة الثاني فشل');
const c2 = JSON.parse(fs.readFileSync(file, 'utf8'));
check(c2.summary.disagree === 1, 'اختلاف الاتجاه لم يُكتشف: ' + JSON.stringify(c2.summary));
check(/خروج/.test(c2.disagree[0] ? c2.disagree[0].reason : ''), 'سبب اختلاف الاتجاه غير واضح');

// ملف إشارات تالف: تحذير + الحفاظ على آخر مقارنة
const before = fs.readFileSync(file, 'utf8');
fs.writeFileSync(path.join(tmp, 'data/instinct-signals/signals_2024-03-24.csv'), 'date,ticker\n2024-03-24,COMI\n', 'utf8');
const run3 = spawnSync(process.execPath, [path.join(root, 'src/main.mjs'), '--mode=instinct', '--root=' + tmp], { encoding: 'utf8' });
check(run3.status === 0, 'ملف إشارات تالف أوقف التشغيل');
check(fs.readFileSync(file, 'utf8') === before, 'آخر مقارنة تغيّرت بعد ملف تالف');

fs.rmSync(tmp, { recursive: true, force: true });

console.log('— المقارنة: اتفاق 2، عندهم فقط 3، والسبب موضح لكل حالة');
if (failures.length) {
  console.error('فشل اختبار المقارنة:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('نجح: وضع instinct يستقبل إشارات إنستنكت ويقارنها بأسباب واضحة، ولا يحسب إشاراته من بياناتهم.');
