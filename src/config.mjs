// تحميل وفحص config.json + مسارات المشروع.
import path from 'node:path';
import { readJson } from './io.mjs';

export const DEFAULT_CONFIG = {
  capital: 100000,
  slots: 10,
  liquidity: { lookback: 250, minAvgValue: 250000 },
  grid: { highFrom: 2, highStep: 0.01, lowStep: 0.001 },
  costs: { commissionPct: 0.18, commissionPerOrder: 2, slippagePct: 0.5 },
  entry: { maxGapPct: 19.5 },
  exit: { trailingStopPct: 25 },
  data: {
    prices: 'data/prices.csv',
    snapshots: 'data/snapshots',
    actions: 'data/actions.csv',
    instinctDir: 'data/instinct',
    instinctSignalsDir: 'data/instinct-signals',
    outDir: 'out',
    liveHistory: 'data/live-history.csv'
  },
  live: { timeoutMs: 20000, allowPartial: true, sources: {} },
  groups: [],
  indicatorParams: {}
};

function merge(base, extra) {
  if (Array.isArray(base) || Array.isArray(extra)) return extra === undefined ? base : extra;
  if (typeof base === 'object' && base && typeof extra === 'object' && extra) {
    const out = { ...base };
    for (const k of Object.keys(extra)) out[k] = merge(base[k], extra[k]);
    return out;
  }
  return extra === undefined ? base : extra;
}

export function loadConfig(root) {
  const raw = readJson(path.join(root, 'config.json'), null);
  if (!raw) throw new Error('config.json غير موجود أو غير صالح في: ' + root);
  const cfg = merge(DEFAULT_CONFIG, raw);
  const warnings = [];

  if (!Array.isArray(cfg.groups) || cfg.groups.length === 0) {
    throw new Error('config.json: لا توجد مجموعات في "groups".');
  }
  for (const g of cfg.groups) {
    if (!g.key || !Array.isArray(g.keys) || g.keys.length === 0) {
      throw new Error('config.json: مجموعة بدون key أو keys.');
    }
    if (g.exitRule !== 'keys' && g.exitRule !== 'trail25') {
      g.exitRule = 'keys';
      warnings.push('مجموعة ' + g.key + ': قاعدة خروج غير معروفة، استُخدمت keys.');
    }
    if (g.enabled === undefined) g.enabled = true;
  }
  if (!(cfg.capital > 0)) throw new Error('config.json: capital يجب أن يكون رقمًا موجبًا.');
  if (!(cfg.slots > 0)) throw new Error('config.json: slots يجب أن يكون رقمًا موجبًا.');

  return { config: cfg, warnings, root };
}

/** يفك مفتاح مجموعة مثل "lnl (0.8)" إلى اسم المؤشر ورقم تجاوز. */
export function parseKey(key) {
  const m = String(key).match(/^\s*([A-Za-z0-9_]+)\s*(?:\(\s*([-\d.]+)\s*\))?\s*$/);
  if (!m) return { name: String(key).trim(), param: null };
  return { name: m[1], param: m[2] === undefined ? null : Number(m[2]) };
}

export function dataPaths(root, config) {
  const d = config.data;
  return {
    root,
    prices: path.join(root, d.prices),
    snapshots: path.join(root, d.snapshots || 'data/snapshots'),
    actions: path.join(root, d.actions),
    instinctDir: path.join(root, d.instinctDir),
    instinctSignals: path.join(root, d.instinctSignalsDir || 'data/instinct-signals'),
    outDir: path.join(root, d.outDir),
    latest: path.join(root, d.outDir, 'latest.json'),
    liveHistory: path.join(root, d.liveHistory)
  };
}
