/* Pally-style display charts: growth + drawdown, capital + yearly bars.
   View only. Reads the existing curves.json, yearly.json and egx100.json.
   No strategy value, data file or published backtest is changed. */
(function () {
  'use strict';
  if (window.PallyCharts) return;

  var CSS = [
    '.pc-card{margin-bottom:12px}',
    '.pc-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:4px}',
    '.pc-head h3{margin:0;font-size:16px}',
    '.pc-sub{color:var(--dim);font-size:12px;direction:ltr;text-align:left}',
    '.pc-svg{display:block;width:100%;height:auto;overflow:visible;touch-action:pan-y;direction:ltr}',
    '.pc-svg text{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
    '.pc-note{color:var(--dim);font-size:11.5px;margin-top:3px}',
    '.pc-legend{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--dim);margin:0 2px 4px}',
    '.pc-legend i{display:inline-block;width:16px;height:3px;border-radius:2px;vertical-align:middle;margin-inline-end:5px}',
    '@media(max-width:620px){.pc-head h3{font-size:14.5px}.pc-legend{font-size:11px;gap:10px}}',
    '@media(prefers-reduced-motion:reduce){.pc-card *{animation:none!important;transition:none!important}}'
  ].join('');

  function css() {
    if (document.getElementById('pc-style')) return;
    var s = document.createElement('style');
    s.id = 'pc-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function getJSON(url) {
    return fetch(url + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(url); return r.json();
    });
  }

  var D = null;
  function data() {
    if (D) return D;
    var c0 = window.CURVES;
    var y0 = window.YEARLY || (typeof YEARLY !== 'undefined' ? YEARLY : null);
    var i0 = window.I100 || (typeof I100 !== 'undefined' ? I100 : null);
    if (!c0 || !Object.keys(c0).length) c0 = null;
    if (!y0 || !y0.length) y0 = null;
    if (!i0 || !i0.length) i0 = null;
    var pCur = c0 ? Promise.resolve(c0) : getJSON('curves.json');
    var pY = y0 ? Promise.resolve(y0) : getJSON('yearly.json');
    var pI = i0 ? Promise.resolve(i0) : getJSON('egx100.json').catch(function () { return []; });
    D = Promise.all([pCur, pY, pI]).then(function (a) {
      return { curves: a[0], yearly: a[1], i100: a[2] || [] };
    });
    return D;
  }

  function money(v) {
    return Math.round(v).toLocaleString('en-US');
  }
  function shortNum(v) {
    var a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k';
    if (a >= 100) return v.toFixed(0);
    if (a >= 10) return v.toFixed(1).replace(/\.0$/, '');
    return v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  }
  function pct(v) { return (v >= 0 ? '+' : '') + v.toFixed(1) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function at(arr, d) {
    var v = null;
    for (var i = 0; i < arr.length; i++) { if (arr[i][0] <= d) v = arr[i][1]; else break; }
    return v;
  }
  function lastDate(a) { return a.length ? a[a.length - 1][0] : null; }
  function logTicks(min, max) {
    var out = [], p0 = Math.floor(Math.log10(min)), p1 = Math.ceil(Math.log10(max));
    for (var p = p0; p <= p1; p++) {
      [1, 2, 5].forEach(function (m) {
        var v = m * Math.pow(10, p);
        if (v >= min * 0.96 && v <= max * 1.04) out.push(v);
      });
    }
    return out;
  }
  function fmtAxis(v, capital) {
    if (!capital) return v < 10 ? String(+v.toFixed(2)) : shortNum(v);
    return shortNum(v);
  }
  function xPos(i, n, x0, x1) { return x0 + (x1 - x0) * (n <= 1 ? 0 : i / (n - 1)); }
  function yPos(v, lo, hi, y0, y1, log) {
    var f = log
      ? (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))
      : (v - lo) / (hi - lo);
    return y1 - (y1 - y0) * Math.max(0, Math.min(1, f));
  }
  function pathOf(vals, dates, x0, x1, y0, y1, lo, hi, log) {
    var d = '', started = false, n = dates.length;
    for (var i = 0; i < n; i++) {
      var v = vals[i];
      if (v === null || v === undefined || !isFinite(v) || v <= 0) { started = false; continue; }
      var x = xPos(i, n, x0, x1), y = yPos(v, lo, hi, y0, y1, log);
      d += (started ? 'L' : 'M') + x.toFixed(2) + ',' + y.toFixed(2);
      started = true;
    }
    return d;
  }
  function areaOf(vals, dates, x0, x1, y0, y1, lo, hi) {
    var d = '', started = false, n = dates.length;
    for (var i = 0; i < n; i++) {
      var v = vals[i];
      if (v === null || v === undefined || !isFinite(v)) { started = false; continue; }
      var x = xPos(i, n, x0, x1), y = yPos(v, lo, hi, y0, y1, false);
      if (!started) { d += 'M' + x.toFixed(2) + ',' + yPos(0, lo, hi, y0, y1, false).toFixed(2) + 'L' + x.toFixed(2) + ',' + y.toFixed(2); started = true; }
      else d += 'L' + x.toFixed(2) + ',' + y.toFixed(2);
    }
    if (!started) return '';
    var lastX = xPos(n - 1, n, x0, x1);
    return d + 'L' + lastX.toFixed(2) + ',' + yPos(0, lo, hi, y0, y1, false).toFixed(2) + 'Z';
  }
  function yearLabels(dates, x0, x1, y, count) {
    var seen = {}, html = '';
    for (var i = 0; i < dates.length; i++) {
      var yr = dates[i].slice(0, 4);
      if (!seen[yr]) {
        seen[yr] = 1;
        if (i === 0 || +yr % 2 === 0 || i === dates.length - 1) {
          var xx = xPos(i, dates.length, x0, x1);
          var anchor = xx < x0 + 18 ? 'start' : (xx > x1 - 18 ? 'end' : 'middle');
          html += '<text x="' + xx.toFixed(1) + '" y="' + y + '" fill="#8ba0b6" font-size="11" text-anchor="' + anchor + '">' + yr + '</text>';
        }
      }
    }
    return html;
  }

  function legend(items) {
    return '<div class="pc-legend">' + items.map(function (it) {
      return '<span><i style="background:' + it.c + '"></i>' + esc(it.n) + '</span>';
    }).join('') + '</div>';
  }

  function chartGrowth(g, d, target) {
    var cur = d.curves[g];
    if (!cur || !cur.length) return '';
    var i100 = d.i100 || [];
    var end = lastDate(cur);
    if (i100.length && lastDate(i100) < end) end = lastDate(i100);
    var baseEq = at(cur, cur[0][0]);
    var baseI = i100.length ? at(i100, cur[0][0]) : null;
    var dates = [], sv = [], iv = [], dsv = [], div = [];
    var peakS = -Infinity, peakI = -Infinity;
    for (var i = 0; i < cur.length; i++) {
      var p = cur[i];
      if (p[0] > end) break;
      dates.push(p[0]);
      var s = p[1] / baseEq;
      sv.push(s);
      peakS = Math.max(peakS, s);
      dsv.push(-100 * (1 - s / peakS));
      if (baseI) {
        var q = at(i100, p[0]);
        if (q) {
          var x = q / baseI;
          iv.push(x);
          peakI = Math.max(peakI, x);
          div.push(-100 * (1 - x / peakI));
        } else { iv.push(null); div.push(null); }
      }
    }
    if (dates.length < 2) return '<div class="note">المنحنى محتاج جلسات أكتر.</div>';

    var W = 900, H = 440, L = 68, R = 16, T = 18, B = 26;
    var topT = T, topB = 255, botT = 285, botB = H - B;
    var x0 = L, x1 = W - R;
    var gLo = Math.min.apply(null, sv.filter(function (x) { return x > 0; }));
    var gHi = Math.max.apply(null, sv);
    gLo = Math.max(0.05, gLo * 0.95);
    gHi = gHi * 1.05;
    if (gHi <= gLo) gHi = gLo * 10;
    var ddLo = Math.min(-15, Math.min.apply(null, dsv.concat(div.filter(function (x) { return x !== null; }))));
    ddLo = Math.floor(ddLo / 15) * 15 - (ddLo % 15 === 0 ? 0 : 0);
    if (ddLo > -15) ddLo = -15;
    var h = '';
    h += '<svg class="pc-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="نمو الحيازة والهبوط">';
    h += '<defs><linearGradient id="pcDD" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3b82f6" stop-opacity=".55"/><stop offset="100%" stop-color="#3b82f6" stop-opacity=".08"/></linearGradient></defs>';
    // top grid + log ticks
    var ticks = logTicks(gLo, gHi);
    ticks.forEach(function (v) {
      var y = yPos(v, gLo, gHi, topT, topB, true);
      h += '<line x1="' + x0 + '" y1="' + y.toFixed(1) + '" x2="' + x1 + '" y2="' + y.toFixed(1) + '" stroke="#243447" stroke-width="1"/>';
      h += '<text x="' + (x0 - 8) + '" y="' + (y + 4).toFixed(1) + '" fill="#8ba0b6" font-size="11" text-anchor="end">' + fmtAxis(v, false) + '</text>';
    });
    for (var yi = 0; yi < dates.length; yi++) {
      var yr = dates[yi].slice(0, 4);
      if (yr !== (dates[yi - 1] || '').slice(0, 4)) {
        var gx = xPos(yi, dates.length, x0, x1);
        h += '<line x1="' + gx.toFixed(1) + '" y1="' + topT + '" x2="' + gx.toFixed(1) + '" y2="' + botB + '" stroke="#1f2c3b" stroke-width="1" stroke-dasharray="2 5" opacity=".8"/>';
      }
    }
    // top lines
    h += '<path class="pc-line" d="' + pathOf(iv, dates, x0, x1, topT, topB, gLo, gHi, true) + '" fill="none" stroke="#d97706" stroke-width="2.2" vector-effect="non-scaling-stroke"/>';
    h += '<path class="pc-line" d="' + pathOf(sv, dates, x0, x1, topT, topB, gLo, gHi, true) + '" fill="none" stroke="#3b82f6" stroke-width="2.4" vector-effect="non-scaling-stroke"/>';
    // bottom dd grid
    for (var dv = 0; dv >= ddLo; dv -= 15) {
      var dy = yPos(dv, ddLo, 0, botT, botB, false);
      h += '<line x1="' + x0 + '" y1="' + dy.toFixed(1) + '" x2="' + x1 + '" y2="' + dy.toFixed(1) + '" stroke="#243447" stroke-width="1"/>';
      h += '<text x="' + (x0 - 8) + '" y="' + (dy + 4).toFixed(1) + '" fill="#8ba0b6" font-size="11" text-anchor="end">' + dv + '%</text>';
    }
    h += '<path class="pc-area" d="' + areaOf(dsv, dates, x0, x1, botT, botB, ddLo, 0) + '" fill="url(#pcDD)"/>';
    h += '<path class="pc-line" d="' + pathOf(div, dates, x0, x1, botT, botB, ddLo, 0, false) + '" fill="none" stroke="#d97706" stroke-width="1.9" vector-effect="non-scaling-stroke"/>';
    h += '<line x1="' + x0 + '" y1="' + yPos(-15, ddLo, 0, botT, botB, false).toFixed(1) + '" x2="' + x1 + '" y2="' + yPos(-15, ddLo, 0, botT, botB, false).toFixed(1) + '" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="5 4"/>';
    h += '<text x="' + (x1 - 2) + '" y="' + (yPos(-15, ddLo, 0, botT, botB, false) - 4).toFixed(1) + '" fill="#ef4444" font-size="10" text-anchor="end">15%</text>';
    h += yearLabels(dates, x0, x1, H - 5);
    h += '</svg>';
    return legend([
      { n: g + ' — بعد التكاليف', c: '#3b82f6' },
      { n: 'EGX100', c: '#d97706' },
      { n: 'هبوط المسار', c: '#3b82f6' },
      { n: 'هبوط EGX100', c: '#d97706' }
    ]) + h + '<div class="pc-note">آخر جلسة مشتركة: ' + end + ' · الهبوط محسوب من القمة اليومية · الخط المتقطع الأحمر عند 15%.</div>';
  }

  function yearlyFor(g, d) {
    var out = {};
    var y = (d.yearly || []).filter(function (x) { return x.n === g; })[0];
    if (y) (y.years || []).forEach(function (r) { out[r.y] = r.ret; });
    var cur = d.curves[g] || [], i100 = d.i100 || [];
    var years = [];
    for (var yy = 2017; yy <= 2026; yy++) years.push(yy);
    years.forEach(function (yr) {
      if (out[yr] !== undefined) return;
      var first = null, last = null;
      for (var i = 0; i < cur.length; i++) {
        if (+cur[i][0].slice(0, 4) === yr) { first = first == null ? cur[i][1] : first; last = cur[i][1]; }
      }
      if (first && last) out[yr] = 100 * (last / first - 1);
    });
    return out;
  }
  function idxYearReturns(i100) {
    var out = {};
    for (var y = 2017; y <= 2026; y++) {
      var first = null, last = null;
      for (var i = 0; i < i100.length; i++) {
        if (+i100[i][0].slice(0, 4) === y) { if (first === null) first = i100[i][1]; last = i100[i][1]; }
      }
      if (first === null || last === null) continue;
      var prev = null;
      for (var j = i100.length - 1; j >= 0; j--) { if (i100[j][0] < y + '-01-01') { prev = i100[j][1]; break; } }
      out[y] = 100 * (last / (prev !== null ? prev : first) - 1);
    }
    return out;
  }

  function chartCapital(g, d, target) {
    var cur = d.curves[g];
    if (!cur || !cur.length) return '';
    var i100 = d.i100 || [], end = lastDate(cur);
    if (i100.length && lastDate(i100) < end) end = lastDate(i100);
    var dates = [], sv = [], iv = [];
    var baseS = cur[0][1], baseI = i100.length ? at(i100, cur[0][0]) : null;
    for (var i = 0; i < cur.length; i++) {
      if (cur[i][0] > end) break;
      dates.push(cur[i][0]);
      sv.push(cur[i][1]);
      if (baseI) { var q = at(i100, cur[i][0]); iv.push(q ? 100000 * q / baseI : null); }
    }
    if (dates.length < 2) return '';
    var W = 900, H = 500, L = 68, R = 16, T = 20, B = 28;
    var topT = T, topB = 270, botT = 315, botB = H - B - 20;
    var x0 = L, x1 = W - R;
    var lo = Math.min.apply(null, sv.concat(iv.filter(function (x) { return x !== null; })));
    var hi = Math.max.apply(null, sv.concat(iv.filter(function (x) { return x !== null; })));
    lo = Math.max(1000, lo * 0.9);
    hi = hi * 1.05;
    if (hi <= lo) hi = lo * 10;
    var h = '';
    h += '<svg class="pc-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="رأس المال والعائد السنوي">';
    var ticks = logTicks(lo, hi);
    ticks.forEach(function (v) {
      var y = yPos(v, lo, hi, topT, topB, true);
      h += '<line x1="' + x0 + '" y1="' + y.toFixed(1) + '" x2="' + x1 + '" y2="' + y.toFixed(1) + '" stroke="#243447"/>';
      h += '<text x="' + (x0 - 8) + '" y="' + (y + 4).toFixed(1) + '" fill="#8ba0b6" font-size="11" text-anchor="end">' + fmtAxis(v, true) + '</text>';
    });
    for (var yi = 0; yi < dates.length; yi++) {
      if (dates[yi].slice(0, 4) !== (dates[yi - 1] || '').slice(0, 4)) {
        var gx = xPos(yi, dates.length, x0, x1);
        h += '<line x1="' + gx.toFixed(1) + '" y1="' + topT + '" x2="' + gx.toFixed(1) + '" y2="' + botB + '" stroke="#1f2c3b" stroke-dasharray="2 5" opacity=".8"/>';
      }
    }
    h += '<path class="pc-line" d="' + pathOf(iv, dates, x0, x1, topT, topB, lo, hi, true) + '" fill="none" stroke="#b93a32" stroke-width="2.2" vector-effect="non-scaling-stroke"/>';
    h += '<path class="pc-line" d="' + pathOf(sv, dates, x0, x1, topT, topB, lo, hi, true) + '" fill="none" stroke="#3b82f6" stroke-width="2.4" vector-effect="non-scaling-stroke"/>';
    h += yearLabels(dates, x0, x1, topB + 17);

    // yearly bars
    var sy = yearlyFor(g, d), iy = idxYearReturns(i100);
    var years = Object.keys(sy).map(Number).filter(function (y) { return y >= 2017 && y <= 2026; }).sort(function (a, b) { return a - b; });
    var vals = [];
    years.forEach(function (y) { vals.push(sy[y]); if (iy[y] !== undefined) vals.push(iy[y]); });
    var mn = Math.min(0, Math.min.apply(null, vals)), mx = Math.max(0, Math.max.apply(null, vals));
    var pad = Math.max(5, (mx - mn) * 0.15);
    mn -= pad; mx += pad;
    if (mx === mn) mx = mn + 10;
    var zeroY = yPos(0, mn, mx, botT, botB, false);
    h += '<line x1="' + x0 + '" y1="' + zeroY.toFixed(1) + '" x2="' + x1 + '" y2="' + zeroY.toFixed(1) + '" stroke="#4a5c70" stroke-width="1"/>';
    [-1, 0, 1].forEach(function (k) {
      var v = k < 0 ? mn : k > 0 ? mx : 0;
      var y = yPos(v, mn, mx, botT, botB, false);
      h += '<text x="' + (x0 - 8) + '" y="' + (y + 4).toFixed(1) + '" fill="#8ba0b6" font-size="10" text-anchor="end">' + Math.round(v) + '%</text>';
    });
    var step = (x1 - x0) / years.length, bw = Math.min(28, step * 0.28), gap = 5;
    years.forEach(function (yr, k) {
      var cx = x0 + step * k + step / 2;
      var v1 = sy[yr], v2 = iy[yr];
      [v1, v2].forEach(function (v, j) {
        if (v === undefined || v === null) return;
        var yy = yPos(v, mn, mx, botT, botB, false);
        var top = Math.min(yy, zeroY), hgt = Math.max(1, Math.abs(zeroY - yy));
        var bx = cx - bw - gap / 2 + j * (bw + gap);
        h += '<rect class="pc-bar" x="' + bx.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hgt.toFixed(1) + '" fill="' + (j ? '#b93a32' : '#1f5a94') + '" style="transform-box:fill-box;transform-origin:center bottom"/>';
        var ly = v >= 0 ? top - 4 : Math.min(top, zeroY) - 4;
        h += '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + ly.toFixed(1) + '" fill="#d8e4f0" font-size="9.5" text-anchor="middle">' + (v >= 0 ? '' : '') + v.toFixed(0) + '%</text>';
      });
      h += '<text x="' + cx.toFixed(1) + '" y="' + (H - 5) + '" fill="#8ba0b6" font-size="10" text-anchor="middle">' + (yr === 2026 ? '2026 YTD' : yr) + '</text>';
    });
    h += '</svg>';
    return legend([
      { n: g + ' — بعد التكاليف', c: '#3b82f6' },
      { n: 'EGX100', c: '#b93a32' }
    ]) + h + '<div class="pc-note">2026 YTD: المسار حتى '+dates[dates.length-1]+' وEGX100 حتى '+(i100.length?i100[i100.length-1][0]:'—')+'.</div>';
  }

  function animate(root) {
    if (!root || !window.anime || window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var lines = root.querySelectorAll('.pc-line');
    lines.forEach(function (p) {
      var L = p.getTotalLength();
      if (!L) return;
      p.style.strokeDasharray = L + ' ' + L;
      p.style.strokeDashoffset = L;
      anime({ targets: p, strokeDashoffset: 0, duration: 620, easing: 'easeOutCubic' });
    });
    var area = root.querySelectorAll('.pc-area');
    if (area.length) anime({ targets: area, opacity: [0, 1], duration: 520, easing: 'easeOutQuad' });
    var bars = root.querySelectorAll('.pc-bar');
    if (bars.length) anime({
      targets: bars, scaleY: [0, 1], opacity: [0, 1], duration: 440,
      delay: anime.stagger(18), easing: 'easeOutCubic'
    });
  }

  function card(title, sub, body) {
    return '<div class="pc-head"><h3>' + esc(title) + '</h3><span class="pc-sub">' + esc(sub) + '</span></div>' + body;
  }

  function ensureCards() {
    var anchor = document.getElementById('chart');
    if (!anchor) return null;
    var old = document.getElementById('pcGrowthCard');
    if (old) return { growth: old.querySelector('.pc-body'), capital: document.getElementById('pcCapitalCard').querySelector('.pc-body') };
    var base = anchor.closest('.card');
    if (!base) return null;
    var a = document.createElement('div'); a.className = 'card pc-card'; a.id = 'pcGrowthCard';
    a.innerHTML = '<div class="pc-body"></div>';
    var b = document.createElement('div'); b.className = 'card pc-card'; b.id = 'pcCapitalCard';
    b.innerHTML = '<div class="pc-body"></div>';
    base.parentNode.insertBefore(a, base);
    base.parentNode.insertBefore(b, base);
    return { growth: a.querySelector('.pc-body'), capital: b.querySelector('.pc-body') };
  }

  function currentPath() {
    var sel = document.getElementById('sel');
    if (sel && sel.value && sel.options && sel.selectedIndex >= 0) return sel.value;
    if (window.SEL && window.SEL.length) return window.SEL[0];
    if (typeof SEL !== 'undefined' && SEL.length) return SEL[0];
    return 'G01';
  }

  function render(forcePath) {
    var g = forcePath || currentPath();
    var cards = ensureCards();
    if (!cards) return;
    data().then(function (d) {
      if (!d.curves[g]) return;
      cards.growth.innerHTML = card('نمو الحيازة والهبوط', g + ' · 2017 → آخر جلسة', chartGrowth(g, d, cards.growth));
      cards.capital.innerHTML = card('رأس المال والعائد السنوي', g + ' · 100,000 جنيه', chartCapital(g, d, cards.capital));
      animate(cards.growth); animate(cards.capital);
    }).catch(function () {
      cards.growth.innerHTML = '<div class="note">تعذر تحميل بيانات الرسم.</div>';
      cards.capital.innerHTML = '';
    });
  }

  function install() {
    css();
    var pageRender = window.render;
    if (typeof pageRender === 'function' && !pageRender.__pc) {
      var wrapped = function () {
        var r = pageRender.apply(this, arguments);
        setTimeout(function () { render(); }, 0);
        return r;
      };
      wrapped.__pc = 1;
      window.render = wrapped;
    }
    var sel = document.getElementById('sel');
    if (sel && !sel.__pc) { sel.__pc = 1; sel.addEventListener('change', function () { setTimeout(function () { render(); }, 40); }); }
    setTimeout(render, 0);
  }

  window.PallyCharts = { render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
