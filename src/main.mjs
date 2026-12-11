#!/usr/bin/env node
// نقطة الدخول: node src/main.mjs --mode=csv|instinct|live
// كل وضع مستقل. أي خطأ في البيانات = تحذير + الحفاظ على آخر مخرجات + خروج بكود 0.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, dataPaths } from './config.mjs';
import { printStatus } from './status.mjs';
import { readLatest } from './pipeline.mjs';
import { runCsvMode } from './modes/csv.mjs';
import { runInstinctMode } from './modes/instinct.mjs';
import { runLiveMode } from './modes/live.mjs';

function parseArgs(argv) {
  const out = { mode: '', root: '', fixtures: '', date: '', file: '' };
  for (const arg of argv) {
    const m = arg.match(/^--([a-zA-Z0-9_-]+)=(.*)$/);
    if (m) {
      out[m[1]] = m[2];
      continue;
    }
    if (arg.startsWith('--')) out[arg.slice(2)] = true;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = String(args.mode || process.env.MODE || 'csv').toLowerCase();
  if (!['csv', 'instinct', 'live'].includes(mode)) {
    console.error('وضع غير معروف: ' + mode + '. استخدم --mode=csv أو instinct أو live.');
    process.exitCode = 2;
    return;
  }

  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = args.root ? path.resolve(String(args.root)) : path.resolve(here, '..');

  let config;
  try {
    config = loadConfig(root).config;
  } catch (err) {
    console.error('تحذير: ' + err.message);
    printStatus({ mode, report: null, warnings: [err.message] });
    process.exitCode = 0;
    return;
  }
  const paths = dataPaths(root, config);

  try {
    let result;
    if (mode === 'csv') result = runCsvMode({ config, paths, options: { date: args.date || '', file: args.file || '' } });
    else if (mode === 'instinct') result = runInstinctMode({ config, paths, options: { date: args.date || '' } });
    else result = await runLiveMode({ config, paths, options: { fixtures: args.fixtures || '', date: args.date || '' } });

    printStatus({ mode, report: result.report, warnings: result.warnings, note: result.note || '' });
    if (result.comparison) {
      console.log('ملف المقارنة: out/compare-' + result.report.lastSession + '.json');
    } else {
      console.log('الملفات: out/latest.json + out/signals-' + result.report.lastSession + '.json');
    }
    process.exitCode = 0;
  } catch (err) {
    const last = readLatest(paths);
    const warnings = [err.message];
    printStatus({ mode, report: last, warnings, note: 'لم تُحدَّث المخرجات — آخر نتيجة سليمة محفوظة.' });
    console.error('تفصيل: ' + err.message);
    process.exitCode = 0;
  }
}

main().catch((err) => {
  console.error('خطأ غير متوقع: ' + (err && err.stack ? err.stack : err));
  // النظام لا يتعطل: نطبع سطر حالة ونخرج بنجاح.
  printStatus({ mode: 'غير معروف', report: null, warnings: ['خطأ غير متوقع'] });
  process.exitCode = 0;
});
