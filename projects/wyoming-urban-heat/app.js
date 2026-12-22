(function () {
  'use strict';
  var D = window.HEAT;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var STOPS = ['#164f91', '#5b9be6', '#c8d9ee', '#eeeeee', '#f9c9a3', '#f47230', '#a83a0c'];
  var CC = { Cheyenne: '#257de0', Casper: '#f47230' };
  var MEAS = {
    dlst: { label: 'Surface temperature vs open land', f: function (v) { return (v > 0 ? '+' : '') + v.toFixed(1) + ' °C'; }, div: true },
    ndvi: { label: 'Greenness (NDVI)', f: function (v) { return v.toFixed(2); }, cls: [0.15, 0.2, 0.25, 0.3], ramp: ['#f2efe6', '#d5e6c3', '#a6cf8e', '#6cae5c', '#2f7d32'] },
    income: { label: 'Median household income', f: function (v) { return '$' + Math.round(v).toLocaleString(); }, cls: [50000, 70000, 90000, 110000], ramp: ['#eef0f2', '#c9d0d8', '#9aa6b4', '#66758a', '#3a4659'] }
  };
  var st = { city: 'Cheyenne', meas: 'dlst', layer: 'raster', bg: null };

  function el(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function lerp(a, b, t) { var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); var r = [16, 8, 0].map(function (s) { return Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t); }); return '#' + r.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function divColor(v) { var t = Math.max(0, Math.min(1, (v + 8) / 16)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(t)); return lerp(STOPS[i], STOPS[i + 1], t - i); }
  function color(m, v) {
    if (v == null || isNaN(v)) return '#ffffff';
    var M = MEAS[m]; if (M.div) return divColor(v);
    for (var i = 0; i < M.cls.length; i++) if (v <= M.cls[i]) return M.ramp[i];
    return M.ramp[M.ramp.length - 1];
  }
  function bgName(g) { var t = parseInt(g.slice(5, 9), 10), s = g.slice(9, 11); return 'Tract ' + t + (s === '00' ? '' : '.' + s) + ', block group ' + g.slice(11); }

  Object.keys(MEAS).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = MEAS[k].label; $('meas').appendChild(o); });
  $('meas').onchange = function () { st.meas = this.value; if (st.meas !== 'dlst') setLayer('bg'); draw(); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-city]'), function (b) { b.onclick = function () { st.city = b.getAttribute('data-city'); st.bg = null; load(); }; });
  Array.prototype.forEach.call(document.querySelectorAll('[data-layer]'), function (b) { b.onclick = function () { setLayer(b.getAttribute('data-layer')); draw(); }; });
  function setLayer(l) { st.layer = l; if (l === 'raster') { st.meas = 'dlst'; $('meas').value = 'dlst'; } }

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  var img = null, bgL = null, lim = null;

  function load() {
    var C = D.cities[st.city];
    if (img) map.removeLayer(img); if (bgL) map.removeLayer(bgL); if (lim) map.removeLayer(lim);
    img = L.imageOverlay(C.img, C.bounds, { opacity: 0.85 });
    bgL = L.geoJSON(C.bg, {
      style: function () { return { weight: 1, color: '#ffffff', fillOpacity: 0.8 }; },
      onEachFeature: function (f, l) {
        l.on('click', function () { pick(f.properties.GEOID); });
        l.bindTooltip(function () { var p = f.properties, v = p[st.meas]; return '<b>' + bgName(p.GEOID) + '</b><br>' + MEAS[st.meas].label + ': ' + (v == null ? 'no data' : MEAS[st.meas].f(v)); }, { sticky: true });
      }
    });
    lim = L.geoJSON(C.limits, { interactive: false, style: { color: '#1f2328', weight: 1.6, fill: false, dashArray: '4 3' } }).addTo(map);
    map.fitBounds(lim.getBounds(), { padding: [10, 10] });
    draw();
  }

  function draw() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-city]'), function (b) { b.classList.toggle('on', b.getAttribute('data-city') === st.city); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-layer]'), function (b) { b.classList.toggle('on', b.getAttribute('data-layer') === st.layer); });
    if (st.layer === 'raster') { img.addTo(map); if (map.hasLayer(bgL)) map.removeLayer(bgL); }
    else { bgL.addTo(map); if (map.hasLayer(img)) map.removeLayer(img); }
    bgL.eachLayer(function (l) {
      var p = l.feature.properties, sel = p.GEOID === st.bg;
      l.setStyle({ fillColor: color(st.meas, p[st.meas]), weight: sel ? 3 : 1, color: sel ? '#1f2328' : '#ffffff' });
      if (sel) l.bringToFront();
    });
    lim.bringToFront && lim.bringToFront();
    legend(); table(); detail();
    $('l-map').textContent = st.city + ': ' + (st.layer === 'raster' ? 'summer surface temperature, 30 m' : MEAS[st.meas].label.toLowerCase() + ' by block group') + ', 2021 to 2025';
  }

  function legend() {
    var M = MEAS[st.meas], h = '';
    if (M.div) {
      h = '<span style="display:flex;align-items:center;gap:8px;width:100%"><span>−8 °C or less</span><span style="flex:1;max-width:320px;height:12px;border-radius:2px;background:linear-gradient(90deg,' + STOPS.join(',') + ')"></span><span>+8 °C or more</span></span>' +
        '<span>Cooler (blue) or hotter (orange) than the open grass and shrub land around the city, at about 10:30 a.m.</span>';
    } else {
      M.ramp.forEach(function (c, i) { h += '<span><i style="background:' + c + '"></i>' + (i === 0 ? 'up to ' + M.f(M.cls[0]) : i === M.ramp.length - 1 ? 'over ' + M.f(M.cls[i - 1]) : M.f(M.cls[i - 1]) + ' to ' + M.f(M.cls[i])) + '</span>'; });
    }
    $('lg').innerHTML = h;
  }

  function rows() { return D.cities[st.city].bg.features.map(function (f) { return f.properties; }); }
  function table() {
    var r = rows().slice().sort(function (a, b) { return b.dlst - a.dlst; });
    var h = '<thead><tr><th>Block group</th><th style="text-align:right">°C vs open land</th><th style="text-align:right">NDVI</th><th style="text-align:right">Income</th></tr></thead><tbody>';
    r.forEach(function (p) {
      h += '<tr data-g="' + p.GEOID + '"' + (p.GEOID === st.bg ? ' class="sel"' : '') + '><td>' + bgName(p.GEOID) + '</td><td style="text-align:right">' + MEAS.dlst.f(p.dlst) + '</td><td style="text-align:right">' + p.ndvi.toFixed(2) +
        '</td><td style="text-align:right">' + (p.income == null ? '–' : '$' + Math.round(p.income / 1000) + 'k') + '</td></tr>';
    });
    $('tbl').innerHTML = h + '</tbody>';
    $('t-label').innerHTML = st.city + ' block groups, warmest first <span class="count">' + r.length + '</span>';
    Array.prototype.forEach.call($('tbl').querySelectorAll('tbody tr'), function (tr) { tr.onclick = function () { pick(tr.getAttribute('data-g'), true); }; });
  }
  function detail() {
    var p = rows().filter(function (x) { return x.GEOID === st.bg; })[0];
    if (!p) { $('detail').innerHTML = 'Click a block group on the map or in the table. Switch the map to "Neighborhoods" to click block groups.'; return; }
    $('detail').innerHTML = '<p style="margin:0 0 6px"><b>' + bgName(p.GEOID) + '</b></p><p style="margin:0;color:var(--text-dim)">Summer surface ' + MEAS.dlst.f(p.dlst) + ' compared with open land · greenness (NDVI) ' + p.ndvi.toFixed(2) +
      ' · built-up ' + Math.round(p.built * 100) + '% of the area · median household income ' + (p.income == null ? 'not reported' : MEAS.income.f(p.income)) + ' · ' + (p.pop || 0).toLocaleString() + ' residents</p>';
  }
  function pick(g, zoom) {
    st.bg = g;
    if (st.layer !== 'bg') setLayer('bg');
    draw();
    if (zoom) bgL.eachLayer(function (l) { if (l.feature.properties.GEOID === g) map.fitBounds(l.getBounds(), { maxZoom: 14, padding: [30, 30] }); });
  }

  // yearly chart, both cities
  (function chart() {
    var box = $('c-trend'), W = 760, H = 260, pd = { l: 44, r: 80, t: 12, b: 26 };
    var ys = D.years, x0 = 1985, x1 = 2025;
    var vals = ys.map(function (d) { return d.diff; }), lo = Math.floor(Math.min.apply(null, vals.concat([0])) - 0.5), hi = Math.ceil(Math.max.apply(null, vals.concat([0])) + 0.5);
    var X = function (y) { return pd.l + (y - x0) / (x1 - x0) * (W - pd.l - pd.r); }, Y = function (v) { return pd.t + (hi - v) / (hi - lo) * (H - pd.t - pd.b); };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Yearly urban minus rural surface temperature for Cheyenne and Casper' }, box);
    var step = (hi - lo) > 8 ? 2 : 1;
    for (var v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      el('line', { x1: pd.l, x2: W - pd.r, y1: Y(v), y2: Y(v), stroke: v === 0 ? '#1f2328' : '#e6e8eb', 'stroke-width': v === 0 ? 1 : 1 }, svg);
      var t = el('text', { x: pd.l - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#5b6470' }, svg); t.textContent = (v > 0 ? '+' : '') + v;
    }
    for (var y = 1985; y <= 2025; y += 5) { var tx = el('text', { x: X(y), y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: '#5b6470' }, svg); tx.textContent = y; }
    var read = $('trend-read');
    var lastY = {};
    Object.keys(CC).forEach(function (c) {
      var d = ys.filter(function (r) { return r.city === c; });
      // 5-year rolling mean
      var pts = [];
      for (var yy = x0; yy <= x1; yy++) {
        var w = d.filter(function (r) { return Math.abs(r.year - yy) <= 2; });
        if (w.length >= 3) pts.push([yy, w.reduce(function (s, r) { return s + r.diff; }, 0) / w.length]);
      }
      el('path', { d: pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]) + ',' + Y(p[1]); }).join(''), fill: 'none', stroke: CC[c], 'stroke-width': 2 }, svg);
      if (pts.length) { var ly = Y(pts[pts.length - 1][1]) + 4; Object.keys(lastY).forEach(function (k) { if (Math.abs(lastY[k] - ly) < 14) ly = lastY[k] + (ly >= lastY[k] ? 14 : -14); }); lastY[c] = ly; var lb = el('text', { x: X(pts[pts.length - 1][0]) + 8, y: ly, 'font-size': 12, fill: '#1f2328' }, svg); lb.textContent = c; }
      d.forEach(function (r) {
        var dot = el('circle', { cx: X(r.year), cy: Y(r.diff), r: 4, fill: CC[c], stroke: '#fff', 'stroke-width': 1.5 }, svg);
        var hit = el('circle', { cx: X(r.year), cy: Y(r.diff), r: 9, fill: 'transparent' }, svg);
        hit.addEventListener('mouseenter', function () { dot.setAttribute('r', 6); read.textContent = c + ' ' + r.year + ': ' + MEAS.dlst.f(r.diff) + ' (built-up ' + r.urban.toFixed(1) + ' °C, open land ' + r.rural.toFixed(1) + ' °C, ' + r.scenes + ' scenes)'; });
        hit.addEventListener('mouseleave', function () { dot.setAttribute('r', 4); read.textContent = ''; });
      });
    });
  })();

  load();
  if (location.hash === '#demo') {
    var hot = rows().slice().sort(function (a, b) { return b.dlst - a.dlst; })[0];
    pick(hot.GEOID, false);
    setLayer('raster'); draw();
  }
})();
