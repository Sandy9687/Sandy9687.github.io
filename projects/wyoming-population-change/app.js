(function () {
  'use strict';
  var D = window.POP;
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return n == null ? '–' : n.toLocaleString(); };
  var sg = function (x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d == null ? 1 : d); };

  var MODES = {
    pct: { label: 'Percent change, 2010 to 2020', bins: [[-15, '#c2410c', 'below −15%'], [-5, '#f47230', '−15 to −5%'], [-1, '#f9c9a3', '−5 to −1%'], [1, '#e4e6e9', '−1 to +1%'], [5, '#b9d5f5', '+1 to +5%'], [15, '#6aa6ea', '+5 to +15%'], [1e9, '#1f5fb0', 'above +15%']], key: 'pct' },
    dens: { label: 'People per square mile, 2020', bins: [[1, '#f1f5fb', 'under 1'], [5, '#d3e3f7', '1 to 5'], [25, '#9cc3ee', '5 to 25'], [250, '#5d9be4', '25 to 250'], [1000, '#257de0', '250 to 1,000'], [1e9, '#174f91', 'over 1,000']], key: 'dens20' },
    lisa: { label: 'Clusters of change (local Moran\'s I, p < 0.05)', cats: { 'Growth cluster': '#257de0', 'Decline cluster': '#f47230', 'High next to low': '#9cc3ee', 'Low next to high': '#f9c9a3', 'Not significant': '#f1f2f4', 'No data': '#ffffff' } }
  };
  var mode = 'pct';
  function color(p) {
    var m = MODES[mode];
    if (m.cats) return m.cats[p.lisa];
    var v = p[m.key];
    if (v == null) return '#ffffff';
    for (var i = 0; i < m.bins.length; i++) if (v < m.bins[i][0]) return m.bins[i][1];
    return m.bins[m.bins.length - 1][1];
  }

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [10, 10] });

  var sel = null;
  var tracts = L.geoJSON(D.tracts, {
    style: function (f) { return { color: '#ffffff', weight: 0.8, fillColor: color(f.properties), fillOpacity: 0.82 }; },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindTooltip('<b>' + p.name + '</b><br>' + fmt(p.POP10) + ' → ' + fmt(p.POP20) + (p.pct != null ? ' (' + sg(p.pct) + '%)' : ''), { sticky: true });
      l.on('click', function () { show(p, l); });
    }
  }).addTo(map);

  var dotRend = L.canvas({ padding: 0.2 });
  var dots = L.layerGroup();
  for (var i = 0; i < D.dots.length; i += 2) L.circleMarker([D.dots[i], D.dots[i + 1]], { renderer: dotRend, radius: 1.1, stroke: false, fillColor: '#1f2328', fillOpacity: 0.7, interactive: false }).addTo(dots);
  $('show-dots').onchange = function () { if (this.checked) dots.addTo(map); else map.removeLayer(dots); };

  function show(p, l) {
    if (sel) tracts.resetStyle(sel);
    sel = l; l.setStyle({ color: '#1f2328', weight: 2.5 }); l.bringToFront();
    $('detail').innerHTML = '<b>' + p.name + '</b>' +
      '<div class="kv"><span>2010 (on 2020 lines)</span><b>' + fmt(p.POP10) + '</b></div>' +
      '<div class="kv"><span>2020</span><b>' + fmt(p.POP20) + '</b></div>' +
      '<div class="kv"><span>Change</span><b>' + sg(p.chg, 0) + (p.pct != null ? ' (' + sg(p.pct) + '%)' : '') + '</b></div>' +
      '<div class="kv"><span>People per sq mi, 2020</span><b>' + (p.dens20 < 10 ? p.dens20.toFixed(1) : Math.round(p.dens20).toLocaleString()) + '</b></div>' +
      '<div class="kv"><span>Cluster test</span><b>' + p.lisa + '</b></div>';
  }

  function legend() {
    var m = MODES[mode], h = '';
    if (m.cats) Object.keys(m.cats).forEach(function (k) { if (k !== 'No data') h += '<span><i style="background:' + m.cats[k] + '"></i>' + k + '</span>'; });
    else m.bins.forEach(function (b) { h += '<span><i style="background:' + b[1] + '"></i>' + b[2] + '</span>'; });
    $('legend').innerHTML = h + '<span><i class="dot" style="background:#1f2328"></i>' + D.per + ' people (dots)</span>';
    $('map-label').textContent = m.label;
  }
  function restyle() {
    tracts.setStyle(function (f) { return { color: '#ffffff', weight: 0.8, fillColor: color(f.properties), fillOpacity: 0.82 }; });
    if (sel) sel.setStyle({ color: '#1f2328', weight: 2.5 });
    legend();
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { mode = b.getAttribute('data-m'); restyle(); }; });
  restyle();

  // KPIs
  var c10 = 0, c20 = 0, e20 = 0, e25 = 0, up = 0, down = 0;
  D.counties.forEach(function (c) { c10 += c.p10; c20 += c.p20; e20 += c.e20; e25 += c.e25; });
  D.tracts.features.forEach(function (f) { if (f.properties.chg > 0) up++; else if (f.properties.chg < 0) down++; });
  $('k-20').textContent = fmt(c20);
  $('k-20s').textContent = 'people in 2020, ' + sg((c20 / c10 - 1) * 100) + '% since 2010';
  $('k-25').textContent = fmt(e25);
  $('k-25s').textContent = 'estimated July 2025, ' + sg((e25 / e20 - 1) * 100) + '% since July 2020';
  $('k-tr').textContent = up + ' / ' + down;
  $('k-mi').textContent = D.moran.toFixed(2);

  // county table, sortable
  var ck = 'pct1', cd = -1;
  function crow(c) { return { name: c.name, p10: c.p10, p20: c.p20, pct1: (c.p20 / c.p10 - 1) * 100, e25: c.e25, pct2: (c.e25 / c.e20 - 1) * 100 }; }
  var C = D.counties.map(crow);
  function ctable() {
    C.sort(function (a, b) { return (a[ck] < b[ck] ? -1 : a[ck] > b[ck] ? 1 : 0) * cd; });
    var cols = [['name', 'County', 0], ['p10', '2010', 1], ['p20', '2020', 1], ['pct1', '2010 to 2020', 1], ['e25', '2025 est.', 1], ['pct2', '2020 to 2025', 1]];
    var h = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[1] + (c[0] === ck ? (cd > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    C.forEach(function (r) { h += '<tr><td>' + r.name + '</td><td style="text-align:right">' + fmt(r.p10) + '</td><td style="text-align:right">' + fmt(r.p20) + '</td><td style="text-align:right">' + sg(r.pct1) + '%</td><td style="text-align:right">' + fmt(r.e25) + '</td><td style="text-align:right">' + sg(r.pct2) + '%</td></tr>'; });
    $('cty-tbl').innerHTML = h + '</tbody>';
    Array.prototype.forEach.call($('cty-tbl').querySelectorAll('th'), function (th) { th.onclick = function () { var k = th.getAttribute('data-k'); if (k === ck) cd = -cd; else { ck = k; cd = k === 'name' ? 1 : -1; } ctable(); }; });
  }
  ctable();

  // towns
  function towns() {
    var q = $('town-q').value.trim().toLowerCase();
    var T = D.towns.filter(function (t) { return t.p10 && t.p20 && (q ? t.name.toLowerCase().indexOf(q) >= 0 : t.p10 >= 2500); })
      .map(function (t) { return { name: t.name, p10: t.p10, p20: t.p20, pct: (t.p20 / t.p10 - 1) * 100 }; })
      .sort(function (a, b) { return b.pct - a.pct; });
    var h = '<thead><tr><th>Town or place</th><th style="text-align:right">2010</th><th style="text-align:right">2020</th><th style="text-align:right">Change</th></tr></thead><tbody>';
    T.forEach(function (t) { h += '<tr><td>' + t.name + '</td><td style="text-align:right">' + fmt(t.p10) + '</td><td style="text-align:right">' + fmt(t.p20) + '</td><td style="text-align:right">' + sg(t.pct) + '%</td></tr>'; });
    $('town-tbl').innerHTML = h + (T.length ? '' : '<tr><td colspan="4">No match.</td></tr>') + '</tbody>';
  }
  $('town-q').oninput = towns;
  towns();
})();
