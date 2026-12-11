/* IXLine — interactive line chart (SVG): crosshair + tooltip, drag to zoom, legend toggle */
(function (global) {
  function fmtNum(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString('en-US');
    if (Math.abs(v) >= 100) return v.toFixed(0);
    if (Math.abs(v) >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }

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

    el.innerHTML = '';
    el.classList.add('ixl');
    var legend = document.createElement('div');
    legend.className = 'ixl-legend';
    var wrap = document.createElement('div');
    wrap.className = 'ixl-wrap';
    var tip = document.createElement('div');
    tip.className = 'ixl-tip';
    tip.style.display = 'none';
    wrap.appendChild(tip);
    var reset = document.createElement('button');
    reset.className = 'ixl-reset';
    reset.textContent = 'إظهار كل الفترة';
    reset.style.display = 'none';
    var foot = document.createElement('div');
    foot.className = 'ixl-foot';

    el.appendChild(legend);
    el.appendChild(wrap);
    el.appendChild(foot);
    if (opts.zoomable !== false) el.appendChild(reset);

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

    function draw() {
      var vis = visible();
      var shown = vis.length ? vis : series;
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

      function showTip(clientX, clientY) {
        var i = idxAt(clientX);
        cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', '1');
        var rows = shown.filter(function (s) { return s.pts[i] && s.pts[i][1] !== null && s.pts[i][1] !== undefined; }).map(function (s) {
          return '<div class="ixl-r"><i style="background:' + s.color + '"></i><span>' + s.name + '</span><b>' + yFmt(s.pts[i][1]) + '</b></div>';
        }).join('');
        tip.innerHTML = '<div class="ixl-d">' + xFmt(dates[i]) + '</div>' + rows;
        tip.style.display = 'block';
        var r = wrap.getBoundingClientRect();
        var tx = clientX - r.left + 12;
        if (tx + 170 > r.width) tx = clientX - r.left - 182;
        tip.style.left = Math.max(4, tx) + 'px';
        tip.style.top = '8px';
        tip.style.display = 'block';
      }
      function hideTip() {
        tip.style.display = 'none';
        if (cross) cross.setAttribute('opacity', '0');
      }

      var dragging = false, startX = null, startIdx = null;
      wrap.onpointerdown = function (e) {
        dragging = true; startX = e.clientX; startIdx = idxAt(e.clientX);
        showTip(e.clientX, e.clientY);
        if (e.pointerType !== 'mouse') e.preventDefault();
      };
      wrap.onpointermove = function (e) {
        showTip(e.clientX, e.clientY);
      };
      wrap.onpointerup = function (e) {
        var moved = startX === null ? 0 : Math.abs(e.clientX - startX);
        if (dragging && moved > 24) {
          var a = Math.min(startIdx, idxAt(e.clientX)), b = Math.max(startIdx, idxAt(e.clientX));
          if (b - a >= 2) {
            i0 = a; i1 = b;
            reset.style.display = 'inline-block';
            var keep = tip.innerHTML;
            draw();
            if (opts.onRange) opts.onRange(dates[i0], dates[i1]);
            dragging = false; startX = null;
            return;
          }
        }
        dragging = false; startX = null;
        showTip(e.clientX, e.clientY);   // اللمسة تسيب الصندوق ظاهر
      };
      wrap.onpointerleave = function (e) {
        dragging = false; startX = null;
        if (e.pointerType === 'mouse') hideTip();
      };
      wrap.onpointercancel = function () { dragging = false; startX = null; };
      // لمسة على حتة تانية في الصفحة تخفي الصندوق
      document.addEventListener('pointerdown', function (ev) {
        if (!wrap.contains(ev.target)) hideTip();
      }, true);

      var last = shown.map(function (s) { return (s.pts[i1] && s.pts[i1][1] !== null) ? s.name + ' ' + yFmt(s.pts[i1][1]) : null; }).filter(Boolean).join(' · ');
      foot.textContent = last + '  ·  مرّر إصبعك على الرسم تشوف القيم، واسحب أفقي تعمل زووم';
      reset.onclick = function () {
        i0 = 0; i1 = dates.length - 1; reset.style.display = 'none'; draw();
        if (opts.onRange) opts.onRange(dates[0], dates[dates.length - 1]);
      };
    }

    paintLegend();
    draw();
  }

  global.IXLine = IXLine;
})(window);
