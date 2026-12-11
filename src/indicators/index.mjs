// سجل المؤشرات: اسم المفتاح في config.json → معاملات افتراضية + دالة صافية.
import * as dcmid from './dcmid.mjs';
import * as emax_50_200 from './emax_50_200.mjs';
import * as radarS from './radarS.mjs';
import * as rtx from './rtx.mjs';
import * as blackflag from './blackflag.mjs';
import * as radarT from './radarT.mjs';
import * as obvfc from './obvfc.mjs';
import * as volob from './volob.mjs';
import * as bayes_int from './bayes_int.mjs';
import * as smctl from './smctl.mjs';
import * as trendmagic from './trendmagic.mjs';
import * as btm from './btm.mjs';
import * as scalp from './scalp.mjs';
import * as ema73050200 from './ema73050200.mjs';
import * as ats from './ats.mjs';
import * as pac from './pac.mjs';
import * as apex from './apex.mjs';
import * as frama from './frama.mjs';
import * as lnl from './lnl.mjs';
import * as mso from './mso.mjs';

const MODULES = {
  dcmid,
  emax_50_200,
  radarS,
  rtx,
  blackflag,
  radarT,
  obvfc,
  volob,
  bayes_int,
  smctl,
  trendmagic,
  btm,
  scalp,
  ema73050200,
  ats,
  pac,
  apex,
  frama,
  lnl,
  mso
};

export const INDICATOR_NAMES = Object.keys(MODULES).sort();

export function hasIndicator(name) {
  return Object.prototype.hasOwnProperty.call(MODULES, name);
}

/** يبني مواصفة مؤشر من مفتاح مثل "lnl (0.8)" + إعدادات config. */
export function buildIndicator(key, indicatorParams = {}) {
  const m = String(key).match(/^\s*([A-Za-z0-9_]+)\s*(?:\(\s*([-\d.]+)\s*\))?\s*$/);
  const name = m ? m[1] : String(key).trim();
  const inline = m && m[2] !== undefined ? Number(m[2]) : null;
  const mod = MODULES[name];
  if (!mod) return { name, key, ok: false, error: 'مؤشر غير معروف: ' + name };
  const params = { ...mod.defaults, ...(indicatorParams[name] || {}) };
  if (inline !== null && Number.isFinite(inline)) params[mod.primary] = inline;
  return { name, key: String(key), ok: true, params, compute: mod.compute };
}

export function computeState(indicator, series) {
  if (!indicator.ok) throw new Error(indicator.error);
  return indicator.compute(series, indicator.params);
}
