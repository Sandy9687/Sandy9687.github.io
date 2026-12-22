(function () {
  'use strict';
  var D = window.SG;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var pc = function (v) { return Math.round(100 * v) + '%'; };
  var R = function (v) { return '<td style="text-align:right">' + v + '</td>'; };
  var ERAS = [['before 1970', 0, 1969, '#c9d6e3'], ['1970s', 1970, 1979, '#8fb0cf'], ['1980s-1990s', 1980, 1999, '#5b8db8'], ['2000s', 2000, 2009, '#2c5d8f'], ['2010s', 2010, 2019, '#e8823f'], ['2020s', 2020, 2100, '#a5311c']];
  var eraCol = function (y) { for (var i = 0; i < ERAS.length; i++) if (y <= ERAS[i][2]) return ERAS[i][3]; return '#a5311c'; };
  var dec = {}; D.decades.forEach(function (r) { dec[r.decade] = r; });
  var P = {}; D.permits.forEach(function (r) { P[r.year] = r; });
  var sum = function (a, b, k) { var s = 0; for (var y = a; y <= b; y++) if (P[y]) s += P[y][k]; return s; };
  var Y = D.yearly, ysum = function (a, b, k) { var s = 0; for (var y = a; y <= b; y++) if (Y[y]) s += Y[y][k]; return s; };

  // stats
  $('s-lots').textContent = n0(D.n_lots);
  $('s-lots-t').textContent = 'lots in ' + n0(D.n_sub) + ' subdivisions platted in Laramie County since ' + D.first_year;
  var r00 = ysum(2000, 2026, 'lr'), t00 = r00 + ysum(2000, 2026, 'lt');
  $('s-rural').textContent = pc(r00 / t00);
  $('s-rural-t').textContent = 'of lots platted since 2000 are in rural subdivisions outside the towns, covering ' + n0(ysum(2000, 2026, 'ra')) + ' acres';
  $('s-empty').textContent = pc(D.empty.parcels / D.empty.of);
  $('s-empty-t').textContent = 'of rural parcels platted 1970 to 2015 had no building by about 2019: ' + n0(D.empty.parcels) + ' parcels, ' + n0(D.empty.acres) + ' acres';
  var l90 = sum(1990, 2024, 'lots'), u90 = sum(1990, 2024, 'units_1');
  $('s-ratio').textContent = (l90 / u90).toFixed(2);
  $('s-ratio-t').textContent = 'lots platted per single-unit home permitted, 1990 to 2024 (' + n0(l90) + ' lots, ' + n0(u90) + ' homes)';

  // tables
  var h = '<thead><tr><th>Decade</th><th style="text-align:right">Subdivisions</th><th style="text-align:right">Lots</th><th style="text-align:right">Rural share</th><th style="text-align:right">Rural acres</th><th style="text-align:right">Median rural lot (ac)</th><th style="text-align:right">Miles out</th></tr></thead><tbody>';
  D.decades.forEach(function (r) { if (r.decade < 1950) return; h += '<tr><td>' + r.decade + 's</td>' + R(n0(r.subdivisions)) + R(n0(r.lots)) + R(pc(r.rural_share_lots)) + R(n0(r.rural_acres)) + R(r.median_rural_lot_acres.toFixed(1)) + R(r.rural_miles.toFixed(1)) + '</tr>'; });
  $('dec-tbl').innerHTML = h + '</tbody>';
  var SZ = {}; D.sizes.forEach(function (r) { SZ[r.decade] = r; });
  h = '<thead><tr><th>Decade</th><th style="text-align:right">Parcels</th><th style="text-align:right">3-7 ac</th><th style="text-align:right">35-40 ac</th><th style="text-align:right">Built on</th><th style="text-align:right">Empty acres</th></tr></thead><tbody>';
  D.buildout.forEach(function (r) { var s = SZ[r.decade] || {}; h += '<tr><td>' + r.decade + 's</td>' + R(n0(r.parcels)) + R(pc(s['3-7 ac'] || 0)) + R(pc(s['35-40 ac'] || 0)) + R(pc(r.share_built)) + R(n0(r.empty_acres)) + '</tr>'; });
  $('bo-tbl').innerHTML = h + '</tbody>';
  h = '<thead><tr><th>Period</th><th style="text-align:right">Lots platted</th><th style="text-align:right">Single-unit homes</th><th style="text-align:right">All units</th><th style="text-align:right">5+ unit share</th><th style="text-align:right">Lots per home</th></tr></thead><tbody>';
  [[1990, 1999], [2000, 2009], [2010, 2019], [2020, 2024]].forEach(function (p) {
    var l = sum(p[0], p[1], 'lots'), u = sum(p[0], p[1], 'units_1'), a = sum(p[0], p[1], 'units_all'), f = sum(p[0], p[1], 'units_5plus');
    h += '<tr><td>' + p[0] + '-' + p[1] + '</td>' + R(n0(l)) + R(n0(u)) + R(n0(a)) + R(pc(f / a)) + R((l / u).toFixed(2)) + '</tr>';
  });
  $('bps-tbl').innerHTML = h + '</tbody>';

  // map
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25, preferCanvas: true });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.topo.addTo(map);
  var cty = L.geoJSON(D.county, { style: { color: '#1b1f24', weight: 1.5, fill: false }, interactive: false }).addTo(map);
  L.geoJSON(D.towns, { style: { color: '#1b1f24', weight: 1, fillColor: '#9aa0a6', fillOpacity: 0.45 }, onEachFeature: function (f, l) { l.bindTooltip(f.properties.NAME); } }).addTo(map);
  map.fitBounds(cty.getBounds(), { padding: [6, 6] });
  var mode = 'era', year = 2026;
  var builtCol = function (p) { var s = p.p ? p.b / p.p : 0; return s >= 0.75 ? '#1b5e3b' : s >= 0.5 ? '#4f9a6a' : s >= 0.25 ? '#a9cf8f' : '#f2e6a5'; };
  var feats = D.subs.features.slice().sort(function (a, b) { return b.properties.a - a.properties.a; });
  var subs = L.geoJSON({ type: 'FeatureCollection', features: feats }, {
    style: function (f) { return { color: '#ffffff', weight: 0.4, fillOpacity: 0.85, fillColor: mode === 'era' ? eraCol(f.properties.y) : builtCol(f.properties) }; },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindPopup('<b>' + (p.n || 'Subdivision') + '</b><br>Platted ' + p.y + '<br>' + n0(p.a) + ' acres in ' + p.p + ' parcel' + (p.p === 1 ? '' : 's') + '<br>' + p.b + ' of ' + p.p + ' with a building by about 2019<br>' + p.mi.toFixed(1) + ' miles from the State Capitol');
    }
  }).addTo(map);
  function legend() {
    $('legend').innerHTML = mode === 'era'
      ? ERAS.map(function (e) { return '<span><i style="background:' + e[3] + '"></i>' + e[0] + '</span>'; }).join('')
      : [['#1b5e3b', '75% or more built'], ['#4f9a6a', '50-75%'], ['#a9cf8f', '25-50%'], ['#f2e6a5', 'under 25%']].map(function (e) { return '<span><i style="background:' + e[0] + '"></i>' + e[1] + '</span>'; }).join('');
  }
  function render() {
    var n = 0, ac = 0, list = [];
    subs.eachLayer(function (l) {
      var p = l.feature.properties, on = p.y <= year;
      l.setStyle(on ? { fillOpacity: 0.85, opacity: 1, fillColor: mode === 'era' ? eraCol(p.y) : builtCol(p) } : { fillOpacity: 0, opacity: 0 });
      if (on) { n++; ac += p.a; list.push(l); }
    });
    $('yr-l').textContent = year; $('yr-l2').textContent = year;
    $('c-subs').textContent = n0(n); $('c-acres').textContent = n0(ac);
    var h = '<thead><tr><th>Subdivision</th><th style="text-align:right">Year</th><th style="text-align:right">Acres</th><th style="text-align:right">Built</th></tr></thead><tbody>';
    list.slice(0, 12).forEach(function (l) { var p = l.feature.properties; h += '<tr data-id="' + L.stamp(l) + '" style="cursor:pointer"><td>' + (p.n || '') + '</td>' + R(p.y) + R(n0(p.a)) + R(p.b + '/' + p.p) + '</tr>'; });
    $('big-tbl').innerHTML = h + '</tbody>';
    legend();
  }
  render();
  $('yr').addEventListener('input', function () { year = +this.value; render(); });
  var timer = null;
  $('play').addEventListener('click', function () {
    if (timer) { clearInterval(timer); timer = null; this.textContent = '▶ Play'; return; }
    if (year >= 2026) year = 1950;
    this.textContent = '❚❚ Pause'; var btn = this;
    timer = setInterval(function () { year += 1; $('yr').value = year; render(); if (year >= 2026) { clearInterval(timer); timer = null; btn.textContent = '▶ Play'; } }, 160);
  });
  $('big-tbl').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    subs.eachLayer(function (l) { if (String(L.stamp(l)) === tr.dataset.id) { map.fitBounds(l.getBounds(), { maxZoom: 13 }); l.openPopup(); } });
  });
  $('msel').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); });
    mode = b.dataset.k; render();
  });
  $('bsel').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === bt); });
    map.removeLayer(cur); cur = base[bt.dataset.k].addTo(map); cur.bringToBack();
  });

  // findings
  var d70 = dec[1970], d00 = dec[2000], d10 = dec[2010];
  var sw = D.subs.features.filter(function (f) { return /sweetgrass/i.test(f.properties.n); }).reduce(function (s, f) { return s + f.properties.a; }, 0);
  $('t1').innerHTML = '<b>Growth came in waves, and the 2000s wave reached furthest into the country.</b> The county platted ' + n0(d70.lots) + ' lots in the 1970s, ' + n0(d00.lots) + ' in the 2000s and ' + n0(ysum(2020, 2026, 'lt') + ysum(2020, 2026, 'lr')) + ' from 2020 to 2026. About ' + pc(d70.rural_share_lots) + ' of 1970s lots and ' + pc(d00.rural_share_lots) + ' of 2000s lots were in rural subdivisions. Rural acres platted jumped from ' + n0(d70.rural_acres) + ' in the 1970s to ' + n0(d00.rural_acres) + ' in the 2000s, and the acre-weighted distance from the Capitol grew from ' + d70.rural_miles.toFixed(0) + ' to ' + d00.rural_miles.toFixed(0) + ' miles. The 2010s total of ' + n0(d10.rural_acres) + ' acres is mostly one plat: Sweetgrass (2019), at ' + n0(sw) + ' acres.';
  var s00 = SZ[2000] || {};
  $('t2').innerHTML = '<b>Much rural platted land sits empty.</b> ' + n0(D.empty.parcels) + ' of ' + n0(D.empty.of) + ' rural parcels platted from 1970 to 2015 (' + pc(D.empty.parcels / D.empty.of) + ') had no building in the footprint data, ' + n0(D.empty.acres) + ' acres in all, and ' + pc(D.empty.under40) + ' of them are under 40 acres. Plats from the 1950s to 1990s are 73 to 85% built on; the 2000s, only ' + pc(D.buildout.filter(function (r) { return r.decade === 2000; })[0].share_built) + '. In the 2000s ' + pc(s00['35-40 ac'] || 0) + ' of rural parcels were 35 to 40 acres, just above the size Wyoming exempts from subdivision review.';
  $('t3').innerHTML = '<b>Platting follows the housing market.</b> Yearly lots platted and single-unit permits move together (correlation ' + D.corr.toFixed(2) + '). In the 2000s boom the county platted ' + (sum(2000, 2009, 'lots') / sum(2000, 2009, 'units_1')).toFixed(2) + ' lots per new home, which left a stock of lots for the 2010s, when it platted only ' + (sum(2010, 2019, 'lots') / sum(2010, 2019, 'units_1')).toFixed(2) + ' per home. Apartments have also grown, from ' + pc(sum(1990, 2014, 'units_5plus') / sum(1990, 2014, 'units_all')) + ' of new units before 2015 to ' + pc(sum(2015, 2024, 'units_5plus') / sum(2015, 2024, 'units_all')) + ' since.';
})();
