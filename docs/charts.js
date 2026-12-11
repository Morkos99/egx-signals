/* IXLine — interactive line chart (SVG)
   - crosshair + tooltip
   - drag to zoom (when not zoomed) / drag to pan (when zoomed)
   - pinch + wheel zoom, buttons: + - arrows undo all
   - tooltip value modes: money / profit % / value / vs index
*/
(function (global) {
  function fmtNum(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString('en-US');
    if (Math.abs(v) >= 100) return v.toFixed(0);
    if (Math.abs(v) >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }
  function fmtMoney(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return Math.round(v).toLocaleString('en-US') + ' ج';
  }
  function fmtPct(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
  }

  var MODES = {
    value: { label: 'القيمة', fmt: fmtNum },
    money: { label: 'رأس المال بالجنيه', fmt: fmtMoney },
    profit: { label: 'الربح % من بداية الرسم', fmt: fmtPct },
    vsidx: { label: 'الفرق عن المؤشر', fmt: function (v) {
      if (v === null || !isFinite(v)) return '—';
      return (v >= 0 ? '+' : '') + v.toFixed(1) + ' نقطة%';
    } }
  };

  function IXLine(el, opts) {
    opts = opts || {};
    var series = (opts.series || []).map(function (s) {
      return { name: s.name, color: s.color, dash: s.dash, dots: s.dots, pts: s.pts.slice(), hidden: false };
    });
    if (!series.length) { el.innerHTML = '<div class="ixl-empty">مفيش بيانات.</div>'; return; }

    var H = opts.height || 260;
    var W = 760, padL = 52, padR = 14, padT = 14, padB = 30;
    var yFmt = opts.yFmt || fmtNum;
    var xFmt = opts.xFmt || function (d) { return d; };
    var dates = series[0].pts.map(function (p) { return p[0]; });
    var i0 = 0, i1 = dates.length - 1;
    var stack = [];

    series.forEach(function (s) {
      var b = null;
      for (var i = 0; i < s.pts.length; i++) {
        if (s.pts[i] && s.pts[i][1] !== null && s.pts[i][1] !== undefined) { b = s.pts[i][1]; break; }
      }
      s.base = (opts.base100 ? 100 : (b || 1));
      if (!s.base) s.base = 1;
    });
    var idxName = opts.indexName || (series.filter(function (s) { return /EGX/i.test(s.name); })[0] || {}).name;

    var modes = ['value'];
    if (opts.money !== false) modes = ['money', 'profit', 'value'];
    if (idxName) modes.push('vsidx');
    var mode = opts.mode || modes[0];
    try {
      var savedMode = localStorage.getItem('ixl-mode');
      if (savedMode && modes.indexOf(savedMode) >= 0) mode = savedMode;
    } catch (e) {}

    el.innerHTML = '';
    el.classList.add('ixl');

    var bar = document.createElement('div');
    bar.className = 'ixl-bar';
    var legend = document.createElement('div');
    legend.className = 'ixl-legend';
    var wrap = document.createElement('div');
    wrap.className = 'ixl-wrap';
    var tip = document.createElement('div');
    tip.className = 'ixl-tip';
    tip.style.display = 'none';
    wrap.appendChild(tip);
    var foot = document.createElement('div');
    foot.className = 'ixl-foot';

    bar.innerHTML =
      '<label class="ixl-pick">الصندوق يعرض: <select class="ixl-sel">' +
      modes.map(function (m) { return '<option value="' + m + '"' + (m === mode ? ' selected' : '') + '>' + MODES[m].label + '</option>'; }).join('') +
      '</select></label>' +
      (opts.zoomable === false ? '' :
        '<div class="ixl-ctl">' +
        '<button type="button" class="ixl-btn" data-a="zin" title="زووم +">+</button>' +
        '<button type="button" class="ixl-btn" data-a="zout" title="زووم -">-</button>' +
        '<button type="button" class="ixl-btn" data-a="left" title="حرّك شمال">&lt;</button>' +
        '<button type="button" class="ixl-btn" data-a="right" title="حرّك يمين">&gt;</button>' +
        '<button type="button" class="ixl-btn" data-a="undo" title="رجوع">رجوع</button>' +
        '<button type="button" class="ixl-btn ixl-reset" data-a="all" title="كل الفترة">كل الفترة</button>' +
        '</div>');

    el.appendChild(bar);
    el.appendChild(legend);
    el.appendChild(wrap);
    el.appendChild(foot);

    var sel = bar.querySelector('.ixl-sel');
    sel.onchange = function () {
      mode = sel.value;
      try { localStorage.setItem('ixl-mode', mode); } catch (e) {}
      draw();
    };

    legend.onclick = function (e) {
      var t = e.target.closest ? e.target.closest('[data-i]') : null;
      if (!t) return;
      var k = +t.dataset.i;
      series[k].hidden = !series[k].hidden;
      paintLegend(); draw();
    };

    function paintLegend() {
      legend.innerHTML = series.map(function (s, i) {
        return '<span class="ixl-k' + (s.hidden ? ' off' : '') + '" data-i="' + i + '">' +
          '<i style="background:' + s.color + '"></i>' + s.name + '</span>';
      }).join('');
    }

    function visible() { return series.filter(function (s) { return !s.hidden; }); }
    function isZoomed() { return i0 > 0 || i1 < dates.length - 1; }

    function valueAt(s, i) {
      var p = s.pts[i];
      return (p && p[1] !== null && p[1] !== undefined) ? p[1] : null;
    }
    function shownValue(s, i) {
      var v = valueAt(s, i);
      if (v === null) return null;
      if (mode === 'money') return v / s.base * (opts.capital || 100000);
      if (mode === 'profit') return 100 * (v / s.base - 1);
      if (mode === 'vsidx') {
        var ix = series.filter(function (x) { return x.name === idxName; })[0];
        if (!ix) return null;
        var a = valueAt(s, i), b = valueAt(ix, i);
        if (a === null || b === null) return null;
        return 100 * (a / s.base - b / ix.base);
      }
      return v;
    }
    function fmtByMode(v) { return MODES[mode].fmt(v); }

    function setRange(a, b, push) {
      a = Math.max(0, Math.min(dates.length - 1, a));
      b = Math.max(0, Math.min(dates.length - 1, b));
      if (b - a < 3) b = Math.min(dates.length - 1, a + 3);
      if (b === i1 && a === i0) return;
      if (push !== false) stack.push([i0, i1]);
      i0 = a; i1 = b;
      draw();
      if (opts.onRange) opts.onRange(dates[i0], dates[i1]);
    }
    function zoomAt(factor) {
      var span = i1 - i0;
      var mid = (i0 + i1) / 2;
      var ns = Math.max(6, Math.round(span * factor));
      ns = Math.min(dates.length - 1, ns);
      var a = Math.round(mid - ns / 2), b = a + ns;
      if (a < 0) { b -= a; a = 0; }
      if (b > dates.length - 1) { a -= (b - (dates.length - 1)); b = dates.length - 1; }
      setRange(Math.max(0, a), b);
    }
    function pan(direction) {
      if (!isZoomed()) return;
      var span = i1 - i0;
      var step = Math.max(1, Math.round(span * 0.25)) * direction;
      var a = i0 + step, b = i1 + step;
      if (a < 0) { b -= a; a = 0; }
      if (b > dates.length - 1) { a -= (b - (dates.length - 1)); b = dates.length - 1; }
      setRange(a, b);
    }

    bar.querySelector('.ixl-ctl').onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var a = b.dataset.a;
      if (a === 'zin') zoomAt(0.6);
      else if (a === 'zout') zoomAt(1.6);
      else if (a === 'left') pan(1);
      else if (a === 'right') pan(-1);
      else if (a === 'undo') {
        if (stack.length) { var r = stack.pop(); i0 = r[0]; i1 = r[1]; draw(); if (opts.onRange) opts.onRange(dates[i0], dates[i1]); }
      } else if (a === 'all') { stack.push([i0, i1]); i0 = 0; i1 = dates.length - 1; draw(); if (opts.onRange) opts.onRange(dates[0], dates[dates.length - 1]); }
    };

    function draw() {
      var vis = visible();
      var shown = vis.length ? vis : series;
      var zoomed = isZoomed();
      wrap.style.touchAction = zoomed ? 'none' : 'pan-y';
      var y0 = Infinity, y1 = -Infinity;
      shown.forEach(function (s) {
        for (var i = i0; i <= i1; i++) {
          var v = s.pts[i] ? s.pts[i][1] : null;
          if (v === null || v === undefined) continue;
          if (v < y0) y0 = v;
          if (v > y1) y1 = v;
        }
      });
      if (!isFinite(y0)) { y0 = 0; y1 = 1; }
      if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
      var pd = (y1 - y0) * 0.07; y0 -= pd; y1 += pd;

      var n = i1 - i0;
      var X = function (i) { return n <= 0 ? (padL + W - padR) / 2 : padL + (W - padL - padR) * ((i - i0) / n); };
      var Y = function (v) { return padT + (H - padT - padB) * (1 - (v - y0) / (y1 - y0)); };

      var svg = '<svg class="ixl-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">';
      for (var t = 0; t <= 4; t++) {
        var vv = y0 + (y1 - y0) * t / 4, yy = Y(vv);
        svg += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '" stroke="#1f2c3b"/>';
        svg += '<text x="' + (padL - 7) + '" y="' + (yy + 4) + '" fill="#8ba0b6" font-size="11" text-anchor="end">' + yFmt(vv) + '</text>';
      }
      if (opts.base100 && y0 < 100 && y1 > 100) {
        svg += '<line x1="' + padL + '" y1="' + Y(100) + '" x2="' + (W - padR) + '" y2="' + Y(100) + '" stroke="#4a5c70" stroke-dasharray="4 4"/>';
      }
      var svg2dots = '';
      shown.forEach(function (s) {
        if (s.dots) {
          for (var di = i0; di <= i1; di++) {
            var dp = s.pts[di];
            if (!dp || dp[1] === null || dp[1] === undefined) continue;
            svg2dots += '<circle cx="' + X(di) + '" cy="' + Y(dp[1]) + '" r="3.2" fill="' + s.color + '"/>';
          }
        }
        var d = '', started = false;
        for (var i = i0; i <= i1; i++) {
          var pv = s.pts[i];
          if (!pv || pv[1] === null || pv[1] === undefined) { started = false; continue; }
          d += (started ? 'L' : 'M') + X(i) + ',' + Y(pv[1]);
          started = true;
        }
        if (!started) return;
        if (n === 0) {
          svg += '<circle cx="' + X(i0) + '" cy="' + Y(s.pts[i0][1]) + '" r="4" fill="' + s.color + '"/>';
        } else {
          svg += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.2"' +
            (s.dash ? ' stroke-dasharray="6 4"' : '') + ' stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
        }
      });
      svg += svg2dots;
      svg += '<line class="ixl-cross" x1="-99" y1="' + padT + '" x2="-99" y2="' + (H - padB) + '" stroke="#8ba0b6" stroke-dasharray="3 3" opacity="0"/>';
      svg += '<text x="' + padL + '" y="' + (H - 9) + '" fill="#8ba0b6" font-size="11">' + xFmt(dates[i0]) + '</text>';
      svg += '<text x="' + (W - padR) + '" y="' + (H - 9) + '" fill="#8ba0b6" font-size="11" text-anchor="end">' + xFmt(dates[i1]) + '</text>';
      if (n > 1) {
        var mid = Math.round((i0 + i1) / 2);
        svg += '<text x="' + X(mid) + '" y="' + (H - 9) + '" fill="#8ba0b6" font-size="11" text-anchor="middle">' + xFmt(dates[mid]) + '</text>';
      }
      svg += '</svg>';
      wrap.innerHTML = svg;
      wrap.appendChild(tip);
      var svgEl = wrap.querySelector('svg');
      var cross = wrap.querySelector('.ixl-cross');

      function idxAt(clientX) {
        var r = svgEl.getBoundingClientRect();
        var rel = (clientX - r.left) / r.width * W;
        var f = n <= 0 ? 0 : (rel - padL) / (W - padL - padR);
        f = Math.max(0, Math.min(1, f));
        return i0 + Math.round(f * n);
      }

      function showTip(clientX) {
        var i = idxAt(clientX);
        cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', '1');
        var rows = shown.filter(function (s) { return valueAt(s, i) !== null; }).map(function (s) {
          var shownVal = shownValue(s, i);
          return '<div class="ixl-r"><i style="background:' + s.color + '"></i><span>' + s.name +
            '</span><b>' + fmtByMode(shownVal) + '</b></div>';
        }).join('');
        tip.innerHTML = '<div class="ixl-d">' + xFmt(dates[i]) + '</div>' +
          '<div class="ixl-m">' + MODES[mode].label + '</div>' + rows;
        tip.style.display = 'block';
        var r = wrap.getBoundingClientRect();
        var tx = clientX - r.left + 12;
        if (tx + 190 > r.width) tx = clientX - r.left - 202;
        tip.style.left = Math.max(4, tx) + 'px';
        tip.style.top = '8px';
      }
      function hideTip() {
        tip.style.display = 'none';
        if (cross) cross.setAttribute('opacity', '0');
      }

      var drag = null, pointers = {}, pinchStart = null;

      wrap.onpointerdown = function (e) {
        pointers[e.pointerId] = e.clientX;
        if (Object.keys(pointers).length === 2) { drag = null; pinchStart = null; return; }
        drag = { x: e.clientX, mode: isZoomed() ? 'pan' : 'select', a: i0, b: i1, moved: 0, idx: idxAt(e.clientX) };
        try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
        if (e.pointerType !== 'mouse') e.preventDefault();
        showTip(e.clientX);
      };

      wrap.onpointermove = function (e) {
        var keys = Object.keys(pointers);
        if (keys.length === 2) {
          pointers[e.pointerId] = e.clientX;
          var xs = keys.map(function (k) { return pointers[k]; });
          var dist = Math.abs(xs[0] - xs[1]);
          if (!pinchStart) { pinchStart = { dist: dist, a: i0, b: i1 }; return; }
          var ratio = pinchStart.dist / Math.max(20, dist);
          var span = Math.max(6, Math.round((pinchStart.b - pinchStart.a) * ratio));
          span = Math.min(dates.length - 1, span);
          var mid = (pinchStart.a + pinchStart.b) / 2;
          var a2 = Math.round(mid - span / 2), b2 = a2 + span;
          if (a2 < 0) { b2 -= a2; a2 = 0; }
          if (b2 > dates.length - 1) { a2 -= (b2 - (dates.length - 1)); b2 = dates.length - 1; }
          i0 = Math.max(0, a2); i1 = b2; draw();
          return;
        }
        if (!drag) { pointers[e.pointerId] = e.clientX; showTip(e.clientX); return; }
        pointers[e.pointerId] = e.clientX;
        var dx = e.clientX - drag.x;
        drag.moved = Math.abs(dx);
        if (drag.mode === 'pan') {
          var r = wrap.getBoundingClientRect();
          var perPx = (drag.b - drag.a) / Math.max(40, r.width);
          var shift = Math.round(-dx * perPx);
          var a = drag.a + shift, b = drag.b + shift;
          if (a < 0) { b -= a; a = 0; }
          if (b > dates.length - 1) { a -= (b - (dates.length - 1)); b = dates.length - 1; }
          i0 = Math.max(0, a); i1 = b; draw();
          return;
        }
        showTip(e.clientX);
      };

      wrap.onpointerup = function (e) {
        delete pointers[e.pointerId];
        if (pinchStart && !Object.keys(pointers).length) {
          pinchStart = null; drag = null;
          if (opts.onRange) opts.onRange(dates[i0], dates[i1]);
          return;
        }
        if (drag && drag.mode === 'select' && drag.moved > 24) {
          var a = Math.min(drag.idx, idxAt(e.clientX)), b = Math.max(drag.idx, idxAt(e.clientX));
          drag = null;
          if (b - a >= 2) { stack.push([i0, i1]); i0 = a; i1 = b; draw(); if (opts.onRange) opts.onRange(dates[i0], dates[i1]); return; }
        }
        drag = null;
        showTip(e.clientX);
      };
      wrap.onpointercancel = function () { drag = null; pointers = {}; pinchStart = null; };
      wrap.onpointerleave = function (e) {
        drag = null; delete pointers[e.pointerId];
        if (e.pointerType === 'mouse') hideTip();
      };
      wrap.onwheel = function (e) {
        if (!opts.wheelZoom) return;
        if (Math.abs(e.deltaY) < 4) return;
        e.preventDefault();
        zoomAt(e.deltaY > 0 ? 1.25 : 0.8);
      };
      document.addEventListener('pointerdown', function (ev) {
        if (!wrap.contains(ev.target)) hideTip();
      }, true);

      var lastRow = shown.map(function (s) {
        var v = shownValue(s, i1);
        return v === null ? null : s.name + ' ' + fmtByMode(v);
      }).filter(Boolean).join(' · ');
      var hint = isZoomed()
        ? 'بتشوف ' + xFmt(dates[i0]) + ' → ' + xFmt(dates[i1]) + '  ·  اسحب بإصبعك تحرّك يمين وشمال'
        : 'مرّر إصبعك على الرسم تشوف القيم، واسحب أفقي تعمل زووم، أو استخدم + و -';
      foot.innerHTML = '<div class="ixl-now">' + lastRow + '</div><div class="ixl-hint">' + hint + '</div>';
    }

    paintLegend();
    draw();
  }

  global.IXLine = IXLine;
})(window);
