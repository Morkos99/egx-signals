// #45 Ranked Order Block Zones (Zeiierman) — بورت أمين لنواة الترتيب (إصلاح 7 ديسمبر 2026، قرار المالك).
// المصدر 45.txt: كشف الأوردر بلوك بقلب شمعة، دمج المناطق المتداخلة، تحديث الإمتصاص، وسكور جودة:
//   qualityScore = size*100 + volScore*10 + trendScore*20 - mitigation*50 - age*0.1
//   volScore = volume[1] / sma(volume, volLength)
//   trendScore = 1 لو الاتجاه صاعد والسعر فوق EMA(trendLength) (أو العكس للهابط)
//   mitigation = مسافة الاختراق داخل المنطقة ÷ حجمها، محصورة 0..1، وتتحذف المنطقة عند 1
// والحالة = long طول ما **أعلى منطقة في الترتيب** صاعدة (المصدر: أعلى زون جودة هو الفعّال)، مش أحدث منطقة.
// الفرق الوحيد عن المصدر: الرسم والتنبيهات مش منفذة، والترتيب بيتحسب على كل بار.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]), op = b.map(x => x[1]), v = b.map(x => x[5] || 0);
  const MINB = Q.minFlipBodyAtr ?? 1.1, MAXMERGE = Q.maxMergeAtr ?? 2.0;
  const VL = Q.volLength ?? 20, TL = Q.trendLength ?? 50, MAXST = Q.maxStored ?? 50;
  const MERGE = Q.mergeOverlaps !== false;
  const tr = new Float64Array(n); tr[0] = h[0] - l[0];
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atr = new Float64Array(n); { let a = 0; for (let i = 0; i < n; i++) { a = i === 0 ? tr[i] : (a * 13 + tr[i]) / 14; atr[i] = a; } }
  const volMA = new Float64Array(n); { let s = 0; for (let i = 0; i < n; i++) { s += v[i]; if (i >= VL) s -= v[i - VL]; volMA[i] = s / Math.min(i + 1, VL); } }
  const ema = new Float64Array(n); { const k = 2 / (TL + 1); for (let i = 0; i < n; i++) ema[i] = i === 0 ? c[0] : c[i] * k + ema[i - 1] * (1 - k); }
  const obs = [];
  for (let i = 1; i < n; i++) {
    const body = Math.abs(c[i] - op[i]);
    const valid = body >= atr[i] * MINB;
    const bull = c[i - 1] < op[i - 1] && c[i] > op[i] && valid;
    const bear = c[i - 1] > op[i - 1] && c[i] < op[i] && valid;
    if (bull || bear) {
      const dir = bull ? 1 : -1;
      const top = h[i - 1], bottom = l[i - 1];
      const size = Math.abs(top - bottom);
      const volScore = volMA[i] !== 0 ? v[i - 1] / volMA[i] : 1;
      const trendScore = (dir === 1 && c[i] > ema[i]) || (dir === -1 && c[i] < ema[i]) ? 1 : 0;
      let merged = false;
      if (MERGE) for (const ex of obs) {
        if (ex.dir !== dir) continue;
        const oTop = Math.max(ex.top, top), oBot = Math.min(ex.bottom, bottom);
        const overlap = oTop - oBot;
        if (overlap <= 0) continue;
        const smallest = Math.min(ex.size, size);
        if (!(smallest > 0 && overlap / smallest >= 0.5)) continue;
        const mergedSize = Math.max(ex.top, top) - Math.min(ex.bottom, bottom);
        if (mergedSize > atr[i] * MAXMERGE) continue;
        ex.top = Math.max(ex.top, top); ex.bottom = Math.min(ex.bottom, bottom);
        ex.size = Math.abs(ex.top - ex.bottom);
        ex.volScore = Math.max(ex.volScore, volScore);
        ex.trendScore = Math.max(ex.trendScore, trendScore);
        ex.mitigation = 0;
        merged = true; break;
      }
      if (!merged) obs.push({ top, bottom, dir, born: i, size, volScore, trendScore, mitigation: 0, q: 0 });
    }
    for (let k = obs.length - 1; k >= 0; k--) {
      const ob = obs[k], age = i - ob.born;
      const touched = ob.dir === 1 ? l[i] <= ob.top : h[i] >= ob.bottom;
      if (touched) {
        const fill = ob.dir === 1 ? ob.top - l[i] : h[i] - ob.bottom;
        const zs = Math.max(ob.top - ob.bottom, 1e-9);
        ob.mitigation = Math.min(Math.max(fill / zs, 0), 1);
      }
      ob.q = ob.size * 100 + ob.volScore * 10 + ob.trendScore * 20 - ob.mitigation * 50 - age * 0.1;
      if (ob.mitigation >= 1) obs.splice(k, 1);
    }
    if (obs.length > MAXST) { obs.sort((a, z) => z.q - a.q); obs.length = MAXST; }
    let top = null;
    for (const ob of obs) if (!top || ob.q > top.q) top = ob;
    o[i] = top && top.dir === 1 ? 1 : 0;
  }
  return o;
}
