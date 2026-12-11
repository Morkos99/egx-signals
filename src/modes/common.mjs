// أدوات مشتركة بين الأوضاع.
import path from 'node:path';
import fs from 'node:fs';
import { readText, ensureDir } from '../io.mjs';
import { parsePricesCsv, parseActionsCsv } from '../csv.mjs';

export function readPricesFile(file, warnings, label) {
  const text = readText(file);
  if (text === null) return null;
  const { rows, warnings: w } = parsePricesCsv(text, label);
  warnings.push(...w);
  return rows;
}

export function readActionsFile(file, warnings) {
  const text = readText(file);
  if (text === null) return [];
  const { rows, warnings: w } = parseActionsCsv(text, 'data/actions.csv');
  warnings.push(...w);
  return rows;
}

/** يدمج عدة ملفات أسعار (نفس الصيغة) مع إزالة التكرار. */
export function mergePriceRows(list) {
  const map = new Map();
  for (const rows of list) {
    for (const r of rows) map.set(r.ticker + '|' + r.date, r);
  }
  return [...map.values()].sort((a, b) => (a.date === b.date ? a.ticker.localeCompare(b.ticker) : a.date < b.date ? -1 : 1));
}

export function listCsvFiles(dir) {
  try {
    return fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith('.csv'))
      .sort()
      .map((f) => path.join(dir, f));
  } catch {
    return [];
  }
}

export function toCsv(header, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [header.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n') + '\n';
}

export function saveFile(file, text) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, text, 'utf8');
}
