#!/usr/bin/env node
// اختبار تكافؤ: الأوضاع الثلاثة على نفس البيانات لازم تطلع نفس الأرقام.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, 'test/tmp');

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function copy(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function run(mode, extra = []) {
  const res = spawnSync(process.execPath, [path.join(root, 'src/main.mjs'), '--mode=' + mode, '--root=' + tmp, ...extra], {
    encoding: 'utf8'
  });
  const out = (res.stdout || '') + (res.stderr || '');
  const statusLines = out.split(/\r?\n/).filter((l) => l.startsWith('الحالة —'));
  if (res.status !== 0) throw new Error('الوضع ' + mode + ' خرج بكود ' + res.status + '\n' + out);
  if (statusLines.length !== 1) throw new Error('الوضع ' + mode + ': عدد أسطر الحالة ليس 1\n' + out);
  const latestPath = path.join(tmp, 'out/latest.json');
  if (!fs.existsSync(latestPath)) throw new Error('الوضع ' + mode + ': لا يوجد out/latest.json');
  const report = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
  return { report, statusLine: statusLines[0], out };
}

rmrf(tmp);
copy(path.join(root, 'data/prices.csv'), path.join(tmp, 'data/prices.csv'));
copy(path.join(root, 'data/actions.csv'), path.join(tmp, 'data/actions.csv'));
copy(path.join(root, 'data/prices.csv'), path.join(tmp, 'data/instinct/instinct-sample.csv'));
copy(path.join(root, 'config.json'), path.join(tmp, 'config.json'));
for (const f of fs.readdirSync(path.join(root, 'test/fixtures/live'))) {
  copy(path.join(root, 'test/fixtures/live', f), path.join(tmp, 'fixtures/live/' + f));
}

const lastSession = fs.readFileSync(path.join(root, 'test/fixtures/live/last-session.txt'), 'utf8').trim();

const csvRun = run('csv');
rmrf(path.join(tmp, 'out'));
const instinctRun = run('instinct');
rmrf(path.join(tmp, 'out'));
const liveRun = run('live', ['--fixtures=' + path.join(tmp, 'fixtures/live'), '--date=' + lastSession]);

const failures = [];
if (csvRun.report.counts.entries + csvRun.report.counts.exits === 0) {
  failures.push('لا توجد أي إشارات في البيانات التجريبية — الاختبار بلا معنى.');
}
const compare = (a, b, label) => {
  if (a !== b) failures.push('اختلاف بين csv و ' + label);
};
compare(csvRun.report.signature, instinctRun.report.signature, 'instinct');
compare(csvRun.report.signature, liveRun.report.signature, 'live');
const j = (o) => JSON.stringify(o.groups) + JSON.stringify(o.positions) + JSON.stringify(o.capital);
compare(j(csvRun.report), j(instinctRun.report), 'instinct');
compare(j(csvRun.report), j(liveRun.report), 'live');

// اختبار الحفاظ على آخر مخرجات: مجلد فاضي في وضع instinct
rmrf(path.join(tmp, 'data/instinct'));
const keepBefore = fs.readFileSync(path.join(tmp, 'out/latest.json'), 'utf8');
const emptyRes = spawnSync(process.execPath, [path.join(root, 'src/main.mjs'), '--mode=instinct', '--root=' + tmp], { encoding: 'utf8' });
const keepAfter = fs.readFileSync(path.join(tmp, 'out/latest.json'), 'utf8');
if (emptyRes.status !== 0) failures.push('وضع instinct بمجلد فاضي خرج بكود ' + emptyRes.status);
if (keepBefore !== keepAfter) failures.push('آخر مخرجات تغيّرت بعد تشغيل فاشل.');

console.log('توقيع csv      : ' + csvRun.report.signature);
console.log('توقيع instinct : ' + instinctRun.report.signature);
console.log('توقيع live     : ' + liveRun.report.signature);
console.log('الإشارات       : دخول ' + csvRun.report.counts.entries + ' / خروج ' + csvRun.report.counts.exits + ' | آخر جلسة ' + csvRun.report.lastSession);
console.log('سطر الحالة     : ' + csvRun.statusLine);

if (failures.length) {
  console.error('فشل الاختبار:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('نجح: الأوضاع الثلاثة أعطت نفس الأرقام، والمخرجات القديمة محفوظة عند الفشل.');
