(function () {
  'use strict';
  var D = window.SMOKE;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[24.5, -124.8], [49.4, -66.9]], { padding: [4, 4] });
  var rend = L.canvas({ padding: 0.3 });

  var MODES = {
    any: { f: function (c) { return c[4]; }, label: 'Smoke days a year, 2018 to 2025', brk: [40, 60, 80, 100], unit: ' days' },
    heavy: { f: function (c) { return c[6]; }, label: 'Medium or heavy smoke days a year, 2018 to 2025', brk: [10, 15, 20, 30], unit: ' days' },
    change: { f: function (c) { return c[6] - c[5]; }, label: 'Change in medium or heavy smoke days a year, 2010-2017 to 2018-2025', brk: [5, 10, 15, 20], unit: ' more' },
    asthma: { f: function (c) { return c[8]; }, label: 'Adults with current asthma (age-adjusted), PLACES 2025', brk: [9.5, 10, 10.5, 11], unit: '%' }
  };
  var COLS = { any: ['#fde5d6', '#f9b98f', '#f47230', '#b94a14', '#6e2a0a'], heavy: ['#fde5d6', '#f9b98f', '#f47230', '#b94a14', '#6e2a0a'],
    change: ['#fde5d6', '#f9b98f', '#f47230', '#b94a14', '#6e2a0a'], asthma: ['#d3e3f7', '#9cc3ee', '#257de0', '#174f91', '#0b2d57'] };
  var mode = 'heavy';
  function color(v) { if (v == null || isNaN(v)) return '#e6e8eb'; var b = MODES[mode].brk; for (var i = 0; i < b.length; i++) if (v < b[i]) return COLS[mode][i]; return COLS[mode][4]; }
  var f1 = function (v) { return v == null ? 'n/a' : v.toFixed(1); };

  var polys = D.counties.map(function (c) {
    var p = L.polygon(c[0], { renderer: rend, color: '#ffffff', weight: 0.3, fillOpacity: 0.9 });
    p.c = c;
    p.bindTooltip(function () {
      return '<b>' + c[2] + '</b><br>Smoke days a year: ' + f1(c[3]) + ' (2010-17) → ' + f1(c[4]) + ' (2018-25)<br>Medium or heavy: ' + f1(c[5]) + ' → ' + f1(c[6]) +
        '<br>Trend: ' + (c[7] > 0 ? '+' : '') + f1(c[7]) + ' smoke days per decade<br>Adults with asthma: ' + f1(c[8]) + '%, COPD: ' + f1(c[9]) + '%, smoking: ' + f1(c[10]) + '%';
    }, { sticky: true });
    p.addTo(map);
    return p;
  });

  function update() {
    var M = MODES[mode];
    polys.forEach(function (p) { p.setStyle({ fillColor: color(M.f(p.c)) }); });
    var b = M.brk, labs = ['under ' + b[0], b[0] + ' to ' + b[1], b[1] + ' to ' + b[2], b[2] + ' to ' + b[3], b[3] + ' or more'];
    $('legend').innerHTML = labs.map(function (l, i) { return '<span><i class="dot" style="background:' + COLS[mode][i] + ';border-radius:2px"></i>' + l + M.unit + '</span>'; }).join('');
    $('layer-title').textContent = M.label + ', by county';
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (bt) { bt.classList.toggle('on', bt.getAttribute('data-k') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (bt) { bt.onclick = function () { mode = bt.getAttribute('data-k'); update(); }; });

  var NAME = { asthma: 'Current asthma', copd: 'COPD', teethlost: 'Tooth loss (negative control)' };
  var h = '<thead><tr><th>Outcome</th><th>Model</th><th style="text-align:right">Per 10 days</th><th style="text-align:right">95% CI or SE</th><th style="text-align:right">p</th></tr></thead><tbody>';
  D.reg.forEach(function (r) {
    h += '<tr><td>' + NAME[r.outcome] + '</td><td>' + (r.state_fixed_effects ? 'Within state' : 'All counties') + '</td><td style="text-align:right">' + (r.coef_per_10_days > 0 ? '+' : '') + r.coef_per_10_days.toFixed(2) +
      '</td><td style="text-align:right">' + r.ci_low.toFixed(2) + ' to ' + r.ci_high.toFixed(2) + '</td><td style="text-align:right">' + (r.p < 0.001 ? '<0.001' : r.p.toFixed(3)) + '</td></tr>';
  });
  D.spatial.forEach(function (r) {
    h += '<tr><td>' + NAME[r.outcome] + '</td><td>Spatial error model</td><td style="text-align:right">' + (r.coef_per_10_days > 0 ? '+' : '') + r.coef_per_10_days.toFixed(2) +
      '</td><td style="text-align:right">SE ' + r.se.toFixed(2) + '</td><td style="text-align:right">' + (r.p < 0.001 ? '<0.001' : r.p.toFixed(3)) + '</td></tr>';
  });
  $('reg-tbl').innerHTML = h + '</tbody>';
  update();
})();
