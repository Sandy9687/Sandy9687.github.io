(function () {
  'use strict';
  var D = window.RES;
  var $ = function (id) { return document.getElementById(id); };
  var BLUE = '#257de0', ORANGE = '#f47230', INK = '#1f2328', MUTED = '#5b6470', GRID = '#e6e8eb';
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  var all = L.latLngBounds([]), layers = {}, cur = null;

  D.res.forEach(function (r) {
    var poly = L.polygon(r.outline, { color: '#ffffff', weight: 1, fillColor: BLUE, fillOpacity: 0.55 });
    var mk = L.circleMarker(r.dam, { radius: 6, color: '#ffffff', weight: 2, fillColor: ORANGE, fillOpacity: 1 });
    var grp = L.featureGroup([poly, mk]).addTo(map);
    grp.bindTooltip('<b>' + r.name + '</b><br>' + r.images + ' matched images · rho ' + r.rho.toFixed(2) + '<br>Typical error ' + r.mae_pct_of_max.toFixed(1) + '% of record storage', { sticky: true });
    grp.on('click', function () { select(r.name); });
    layers[r.name] = { grp: grp, poly: poly };
    all.extend(poly.getBounds());
  });
  map.fitBounds(all.pad(0.05));

  var sel = $('pick');
  D.res.forEach(function (r) { var o = document.createElement('option'); o.value = r.name; o.textContent = r.name; sel.appendChild(o); });
  sel.onchange = function () { select(sel.value); };

  function svgEl(tag, attrs, text) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function ticks(lo, hi, n) {
    var step = Math.pow(10, Math.floor(Math.log10((hi - lo) / n || 1))), err = (hi - lo) / n / step;
    step *= err >= 5 ? 10 : err >= 2 ? 5 : err >= 1 ? 2 : 1;
    var out = []; for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  function chart(svg, opt) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = 560, H = 320, m = { l: 58, r: 14, t: 14, b: 40 };
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var X = function (v) { return m.l + (v - opt.x0) / (opt.x1 - opt.x0) * (W - m.l - m.r); };
    var Y = function (v) { return H - m.b - (v - opt.y0) / (opt.y1 - opt.y0) * (H - m.t - m.b); };
    ticks(opt.y0, opt.y1, 5).forEach(function (t) {
      svg.appendChild(svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: GRID }));
      svg.appendChild(svgEl('text', { x: m.l - 6, y: Y(t) + 4, 'text-anchor': 'end', 'font-size': 11, fill: MUTED }, opt.fy ? opt.fy(t) : t));
    });
    (opt.xt || ticks(opt.x0, opt.x1, 6)).forEach(function (t) {
      svg.appendChild(svgEl('text', { x: X(t), y: H - m.b + 16, 'text-anchor': 'middle', 'font-size': 11, fill: MUTED }, opt.fx ? opt.fx(t) : t));
    });
    svg.appendChild(svgEl('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11.5, fill: INK }, opt.xl));
    svg.appendChild(svgEl('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', 'font-size': 11.5, fill: INK, transform: 'rotate(-90 14 ' + (m.t + H - m.b) / 2 + ')' }, opt.yl));
    opt.draw(svg, X, Y);
  }
  function pad(lo, hi) { var d = (hi - lo) || Math.abs(hi) || 1; return [lo - 0.06 * d, hi + 0.06 * d]; }

  function select(name) {
    var r = D.res.filter(function (x) { return x.name === name; })[0];
    if (cur) layers[cur].poly.setStyle({ fillColor: BLUE, color: '#ffffff', weight: 1 });
    cur = name; sel.value = name;
    layers[name].poly.setStyle({ fillColor: ORANGE, color: INK, weight: 2 });
    var P = r.pts;
    $('res-stats').innerHTML = '<b>' + r.name + '</b>: ' + r.images + ' clear images matched to reported storage. Spearman rho ' + r.rho.toFixed(2) +
      '; storage grows with area to the power ' + r.exponent_b.toFixed(2) + '. Left-out-year error ' + r.mae_kaf.toFixed(1) + ' thousand acre-feet (' + r.mae_pct_of_max.toFixed(1) +
      '% of the ' + Math.round(r.record_max_kaf).toLocaleString('en-US') + ' thousand acre-feet record). Surface area ranged from ' + r.area_min_km2.toFixed(1) + ' to ' + r.area_max_km2.toFixed(1) + ' km².';
    var ax = P.map(function (p) { return p[1]; }), ky = P.map(function (p) { return p[2]; });
    var xr = pad(Math.min.apply(null, ax), Math.max.apply(null, ax)), yr = pad(Math.min.apply(null, ky), Math.max.apply(null, ky));
    // power-law fit on logs, all images, for the drawn curve
    var n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    P.forEach(function (p) { if (p[1] > 0 && p[2] > 0) { var lx = Math.log(p[1]), ly = Math.log(p[2]); n++; sx += lx; sy += ly; sxx += lx * lx; sxy += lx * ly; } });
    var b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
    chart($('scatter'), { x0: xr[0], x1: xr[1], y0: yr[0], y1: yr[1], xl: 'Satellite water area (km²)', yl: 'Reported storage (thousand acre-feet)',
      draw: function (svg, X, Y) {
        P.forEach(function (p) {
          var c = svgEl('circle', { cx: X(p[1]), cy: Y(p[2]), r: 3.4, fill: BLUE, 'fill-opacity': 0.6 });
          c.appendChild(svgEl('title', {}, p[0] + ': ' + p[1].toFixed(2) + ' km², ' + p[2].toFixed(1) + ' thousand acre-feet'));
          svg.appendChild(c);
        });
        var d = '', lo = Math.max(xr[0], Math.min.apply(null, ax)), hi = Math.min(xr[1], Math.max.apply(null, ax));
        for (var i = 0; i <= 40; i++) { var x = lo + (hi - lo) * i / 40, y = Math.exp(a + b * Math.log(x)); d += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); }
        svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: ORANGE, 'stroke-width': 2 }));
      } });
    var t = P.map(function (p) { return Date.parse(p[0]); });
    var y2 = ky.concat(P.filter(function (p) { return p[3] != null; }).map(function (p) { return p[3]; }));
    var yr2 = pad(Math.min.apply(null, y2), Math.max.apply(null, y2));
    var Y0 = new Date(t[0]).getUTCFullYear(), Y1 = new Date(t[t.length - 1]).getUTCFullYear() + 1, xt = [];
    for (var yy = Y0; yy <= Y1; yy++) xt.push(Date.UTC(yy, 0, 1));
    chart($('series'), { x0: Date.UTC(Y0, 0, 1), x1: Date.UTC(Y1, 0, 1), y0: yr2[0], y1: yr2[1], xt: xt, fx: function (v) { return new Date(v).getUTCFullYear(); },
      xl: 'Image date', yl: 'Storage (thousand acre-feet)',
      draw: function (svg, X, Y) {
        P.forEach(function (p, i) {
          var c = svgEl('circle', { cx: X(t[i]), cy: Y(p[2]), r: 3.2, fill: BLUE, 'fill-opacity': 0.75 });
          c.appendChild(svgEl('title', {}, p[0] + ' reported ' + p[2].toFixed(1)));
          svg.appendChild(c);
          if (p[3] != null) {
            var q = svgEl('circle', { cx: X(t[i]), cy: Y(p[3]), r: 3.2, fill: 'none', stroke: ORANGE, 'stroke-width': 1.5 });
            q.appendChild(svgEl('title', {}, p[0] + ' predicted from area ' + p[3].toFixed(1)));
            svg.appendChild(q);
          }
        });
      } });
  }

  function table(id, cols, rows) {
    var el = $(id), key = null, asc = true;
    function draw() {
      var r = rows.slice();
      if (key !== null) r.sort(function (a, b) { var x = a[key], y = b[key]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      el.innerHTML = '<thead><tr>' + cols.map(function (c, i) { return '<th data-i="' + i + '" style="cursor:pointer;' + (c.num ? 'text-align:right' : '') + '">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.map(function (row) { return '<tr data-n="' + row.name + '" style="cursor:pointer">' + cols.map(function (c) { return '<td' + (c.num ? ' style="text-align:right"' : '') + '>' + c.f(row) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
      Array.prototype.forEach.call(el.querySelectorAll('th'), function (th) { th.onclick = function () { var k = cols[+th.getAttribute('data-i')].k; if (key === k) asc = !asc; else { key = k; asc = false; } draw(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('tbody tr'), function (tr) { tr.onclick = function () { select(tr.getAttribute('data-n')); }; });
    }
    draw();
  }
  table('fit-tbl', [
    { t: 'Reservoir', k: 'name', f: function (r) { return r.name; } },
    { t: 'Images', k: 'images', num: 1, f: function (r) { return r.images; } },
    { t: 'Record storage (kaf)', k: 'record_max_kaf', num: 1, f: function (r) { return Math.round(r.record_max_kaf).toLocaleString('en-US'); } },
    { t: 'Storage range seen', k: 'range_pct_of_max', num: 1, f: function (r) { return r.range_pct_of_max.toFixed(0) + '%'; } },
    { t: 'Spearman rho', k: 'rho', num: 1, f: function (r) { return r.rho.toFixed(2); } },
    { t: 'Typical error', k: 'mae_pct_of_max', num: 1, f: function (r) { return r.mae_pct_of_max.toFixed(1) + '%'; } },
    { t: 'Area swing (km²)', k: 'area_swing_km2', num: 1, f: function (r) { return r.area_swing_km2.toFixed(1); } }
  ], D.res);
  select(D.res.some(function (r) { return r.name === 'Boysen'; }) ? 'Boysen' : D.res[0].name);
})();
