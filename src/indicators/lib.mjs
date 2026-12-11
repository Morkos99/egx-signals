// دوال مساعدة صافية للمؤشرات. لا حالة، لا شبكة، لا وقت.

export function meanAt(a, n, i) {
  if (i < n - 1 || n <= 0) return NaN;
  let s = 0;
  for (let j = i - n + 1; j <= i; j++) s += a[j];
  return s / n;
}

export function smaSeries(a, n) {
  const out = new Array(a.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i];
    if (i >= n) sum -= a[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

/** طول فعال: لو التاريخ أقصر من الفترة، نصغّر الفترة تلقائيًا (للمعاينة). */
export function adaptiveN(len, n) {
  if (n <= len) return n;
  return Math.max(3, Math.floor(len / 3));
}

export function emaSeries(a, n) {
  const out = new Array(a.length).fill(NaN);
  if (n <= 0 || a.length === 0) return out;
  const k = 2 / (n + 1);
  let prev = NaN;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i])) continue;
    if (i === n - 1) {
      sum = 0;
      for (let j = 0; j <= i; j++) sum += a[j];
      prev = sum / n;
      out[i] = prev;
    } else if (i > n - 1) {
      prev = a[i] * k + prev * (1 - k);
      out[i] = prev;
    } else {
      sum += a[i];
    }
  }
  return out;
}

export function emaAdaptive(a, n) {
  return emaSeries(a, adaptiveN(a.length, n));
}

export function rsiSeries(a, n = 14) {
  const out = new Array(a.length).fill(NaN);
  if (a.length <= n) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = a[i] - a[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let ag = gain / n;
  let al = loss / n;
  out[n] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  for (let i = n + 1; i < a.length; i++) {
    const d = a[i] - a[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    ag = (ag * (n - 1) + g) / n;
    al = (al * (n - 1) + l) / n;
    out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  }
  return out;
}

export function trueRange(h, l, c, i) {
  if (i < 1) return h[i] - l[i];
  return Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
}

export function atrSeries(h, l, c, n = 14) {
  const out = new Array(c.length).fill(NaN);
  if (c.length <= n) return out;
  let sum = 0;
  for (let i = 1; i <= n; i++) sum += trueRange(h, l, c, i);
  let atr = sum / n;
  out[n] = atr;
  for (let i = n + 1; i < c.length; i++) {
    atr = (atr * (n - 1) + trueRange(h, l, c, i)) / n;
    out[i] = atr;
  }
  return out;
}

export function obvSeries(c, v) {
  const out = new Array(c.length).fill(0);
  for (let i = 1; i < c.length; i++) {
    const prev = out[i - 1];
    if (c[i] > c[i - 1]) out[i] = prev + v[i];
    else if (c[i] < c[i - 1]) out[i] = prev - v[i];
    else out[i] = prev;
  }
  return out;
}

export function rocAt(a, n, i) {
  if (i < n || !Number.isFinite(a[i]) || !Number.isFinite(a[i - n]) || a[i - n] === 0) return NaN;
  return ((a[i] - a[i - n]) / a[i - n]) * 100;
}

export function sdAt(a, n, i) {
  const m = meanAt(a, n, i);
  if (!Number.isFinite(m)) return NaN;
  let s = 0;
  for (let j = i - n + 1; j <= i; j++) s += (a[j] - m) ** 2;
  return Math.sqrt(s / n);
}

export function highestAt(a, n, i) {
  if (i < 0) return NaN;
  const start = Math.max(0, i - n + 1);
  let m = -Infinity;
  for (let j = start; j <= i; j++) m = Math.max(m, a[j]);
  return Number.isFinite(m) ? m : NaN;
}

export function lowestAt(a, n, i) {
  if (i < 0) return NaN;
  const start = Math.max(0, i - n + 1);
  let m = Infinity;
  for (let j = start; j <= i; j++) m = Math.min(m, a[j]);
  return Number.isFinite(m) ? m : NaN;
}

/** انحدار خطي بسيط على آخر n نقطة، يرجع القيمة المتوقعة عند i والميل. */
export function linregAt(a, n, i) {
  if (i < n - 1 || n < 2) return { value: NaN, slope: NaN, sd: NaN };
  const start = i - n + 1;
  const xm = (n - 1) / 2;
  let ym = 0;
  for (let j = 0; j < n; j++) ym += a[start + j];
  ym /= n;
  let num = 0;
  let den = 0;
  for (let j = 0; j < n; j++) {
    const dx = j - xm;
    num += dx * (a[start + j] - ym);
    den += dx * dx;
  }
  const slope = den === 0 ? 0 : num / den;
  const value = ym + slope * xm;
  let s = 0;
  for (let j = 0; j < n; j++) {
    const fit = ym + slope * (j - xm);
    s += (a[start + j] - fit) ** 2;
  }
  return { value, slope, sd: Math.sqrt(s / n) };
}

export function macdSeries(a, fast, slow, signal) {
  const ef = emaSeries(a, fast);
  const es = emaSeries(a, slow);
  const line = a.map((_, i) => (Number.isFinite(ef[i]) && Number.isFinite(es[i]) ? ef[i] - es[i] : NaN));
  const valid = line.filter((v) => Number.isFinite(v));
  const sig = new Array(a.length).fill(NaN);
  if (valid.length) {
    const compact = emaSeries(valid, signal);
    let k = 0;
    for (let i = 0; i < a.length; i++) {
      if (Number.isFinite(line[i])) {
        sig[i] = compact[k];
        k++;
      }
    }
  }
  return { line, signal: sig };
}

export function statesFrom(a, test) {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = test(i) ? 1 : 0;
  return out;
}
