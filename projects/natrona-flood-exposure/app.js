(function () {
  'use strict';
  var D = window.FLOOD;
  var $ = function (id) { return document.getElementById(id); };
  var SEQ = ['#ffffff', '#e4dcf8', '#c2b0f0', '#9a80e6', '#6a4ce2'];
  var ZC = { '1%': '#1f63b8', '0.2%': '#8db8ee' };
  var UC = { Residential: '#f47230', Commercial: '#d6336c', Industrial: '#5b6470', Education: '#00b894', Government: '#00b894', Assembly: '#00b894' };
  var MEAS = {
    people_1pct: { label: 'Residents in the 1% floodplain (estimate)', cls: [[0, 'none'], [25, '1 to 25'], [75, '26 to 75'], [200, '76 to 200'], [1e9, 'over 200']], f: function (v) { return Math.round(v).toLocaleString(); } },
    share_1pct: { label: 'Share of residents in the 1% floodplain', cls: [[0, '0%'], [2, 'up to 2%'], [5, 'up to 5%'], [10, 'up to 10%'], [1e9, 'over 10%']], f: function (v) { return v.toFixed(1) + '%'; } },
    people_02pct: { label: 'Residents in the 0.2% zone (estimate)', cls: [[0, 'none'], [50, '1 to 50'], [150, '51 to 150'], [400, '151 to 400'], [1e9, 'over 400']], f: function (v) { return Math.round(v).toLocaleString(); } }
  };
  var st = { meas: 'people_1pct', bg: null, show: { '1%': true, '0.2%': true } };
  function cls(m, v) { var c = MEAS[m].cls; for (var i = 0; i < c.length; i++) if (v <= c[i][0]) return i; return c.length - 1; }
  function bgName(g) { var t = parseInt(g.slice(5, 9), 10), s = g.slice(9, 11); return 'Tract ' + t + (s === '00' ? '' : '.' + s) + ', block group ' + g.slice(11); }
  function money(v) { return v == null ? 'no data' : '$' + Math.round(v).toLocaleString(); }

  // KPIs
  var T = D.totals, n1 = T.by_zone['1%'] || 0, n02 = T.by_zone['0.2%'] || 0;
  var res1 = D.b.filter(function (x) { return x[2] === '1%' && x[3] === 'Residential'; }).length;
  $('kpis').innerHTML =
    '<div class="stat"><b>' + n1.toLocaleString() + '</b><span>buildings in the 1% floodplain</span></div>' +
    '<div class="stat"><b>' + res1.toLocaleString() + '</b><span>of them homes</span></div>' +
    '<div class="stat"><b>' + n02.toLocaleString() + '</b><span>more buildings in the 0.2% zone</span></div>' +
    '<div class="stat"><b>about ' + (Math.round(T.people['1%'] / 10) * 10).toLocaleString() + '</b><span>residents in the 1% floodplain</span></div>';

  Object.keys(MEAS).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = MEAS[k].label; $('meas').appendChild(o); });
  $('meas').onchange = function () { st.meas = this.value; styleBg(); legend(); table(); };

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.createPane('bgPane').style.zIndex = 410;
  map.createPane('zPane').style.zIndex = 420;
  map.createPane('bPane').style.zIndex = 430;

  var bgLayer = L.geoJSON(D.bg, {
    pane: 'bgPane',
    style: function () { return { weight: 1, color: '#ffffff', fillOpacity: 0.55 }; },
    onEachFeature: function (f, l) {
      l.on('click', function () { pick(f.properties.GEOID); });
      l.on('mouseover', function () { l.setStyle({ weight: 2.5, color: '#1f2328' }); });
      l.on('mouseout', function () { l.setStyle({ weight: f.properties.GEOID === st.bg ? 3 : 1, color: f.properties.GEOID === st.bg ? '#1f2328' : '#ffffff' }); });
      l.bindTooltip(function () { var p = f.properties, v = p[st.meas]; return '<b>' + bgName(p.GEOID) + '</b><br>' + MEAS[st.meas].label + ': ' + (v == null ? 'no data' : MEAS[st.meas].f(v)); }, { sticky: true });
    }
  }).addTo(map);
  function styleBg() {
    bgLayer.eachLayer(function (l) {
      var p = l.feature.properties, v = p[st.meas] || 0, sel = p.GEOID === st.bg;
      var k = cls(st.meas, v); l.setStyle({ fillColor: SEQ[k], fillOpacity: k === 0 ? 0 : 0.5, weight: sel ? 3 : 1, color: sel ? '#1f2328' : '#ffffff' });
      if (sel) l.bringToFront();
    });
  }
  var zLayer = L.geoJSON(D.zones, {
    pane: 'zPane', interactive: false,
    style: function (f) { return { stroke: true, weight: 0.6, color: '#0b3d7a', fillColor: ZC[f.properties.grp], fillOpacity: f.properties.grp === '1%' ? 0.75 : 0.6 }; }
  }).addTo(map);
  var bLayer = L.layerGroup().addTo(map);
  D.b.forEach(function (x) {
    if (x[2] === 'outside') return;
    var m = L.circleMarker([x[1], x[0]], { pane: 'bPane', radius: 3.2, weight: 0.8, color: '#ffffff', fillColor: UC[x[3]] || '#9aa1a9', fillOpacity: 1 });
    m.zone = x[2];
    m.bindPopup('<b>' + x[3] + (x[4] && x[4] !== x[3] ? ': ' + x[4] : '') + '</b><br>' + (x[2] === '1%' ? '1% annual chance floodplain' : '0.2% annual chance zone') + (x[5] ? '<br>About ' + x[5].toLocaleString() + ' sq ft' : ''));
    m.addTo(bLayer);
  });
  var all = [];
  bLayer.eachLayer(function (m) { all.push(m); });
  function applyToggles() {
    zLayer.eachLayer(function (l) { var g = l.feature.properties.grp, on = st.show[g]; l.setStyle({ fillOpacity: on ? (g === '1%' ? 0.75 : 0.6) : 0, opacity: on ? 1 : 0 }); });
    bLayer.clearLayers();
    all.forEach(function (m) { if (st.show[m.zone]) bLayer.addLayer(m); });
  }
  $('z1').onchange = function () { st.show['1%'] = this.checked; applyToggles(); };
  $('z02').onchange = function () { st.show['0.2%'] = this.checked; applyToggles(); };
  function legend() {
    var h = '<span><i style="background:' + ZC['1%'] + '"></i>1% floodplain (100-year)</span><span><i style="background:' + ZC['0.2%'] + '"></i>0.2% zone (500-year)</span>' +
      '<span><i class="dot" style="background:#f47230"></i>Home</span><span><i class="dot" style="background:#d6336c"></i>Business</span><span><i class="dot" style="background:#5b6470"></i>Industrial</span><span><i class="dot" style="background:#00b894"></i>School or public</span><span><i class="dot" style="background:#9aa1a9"></i>Other</span>';
    $('lg').innerHTML = h;
    var g = '<span style="width:100%;color:var(--text-faint)">Block groups: ' + MEAS[st.meas].label.toLowerCase() + '</span>';
    MEAS[st.meas].cls.forEach(function (c, i) { g += '<span><i style="background:' + SEQ[i] + (i === 0 ? ';opacity:.5' : '') + '"></i>' + (i === 0 ? c[1] + ' (unshaded)' : c[1]) + '</span>'; });
    $('lg2').innerHTML = g;
  }

  function table() {
    var rows = D.bg.features.map(function (f) { return f.properties; }).filter(function (p) { return (p.people_1pct || 0) + (p.people_02pct || 0) > 0; });
    rows.sort(function (a, b) { return (b[st.meas] || 0) - (a[st.meas] || 0); });
    var h = '<thead><tr><th>Block group</th><th style="text-align:right">1% zone</th><th style="text-align:right">0.2% zone</th><th style="text-align:right">Share in 1%</th></tr></thead><tbody>';
    rows.forEach(function (p) {
      h += '<tr data-g="' + p.GEOID + '"' + (p.GEOID === st.bg ? ' class="sel"' : '') + '><td>' + bgName(p.GEOID) + '</td><td style="text-align:right">' + Math.round(p.people_1pct).toLocaleString() +
        '</td><td style="text-align:right">' + Math.round(p.people_02pct).toLocaleString() + '</td><td style="text-align:right">' + (p.share_1pct == null ? '–' : p.share_1pct.toFixed(1) + '%') + '</td></tr>';
    });
    $('tbl').innerHTML = h + '</tbody>';
    Array.prototype.forEach.call($('tbl').querySelectorAll('tbody tr'), function (tr) { tr.onclick = function () { pick(tr.getAttribute('data-g'), true); }; });
  }

  function pick(g, zoom) {
    st.bg = g; styleBg(); table();
    var p = null, lay = null;
    bgLayer.eachLayer(function (l) { if (l.feature.properties.GEOID === g) { p = l.feature.properties; lay = l; } });
    if (!p) return;
    if (zoom) map.fitBounds(lay.getBounds(), { maxZoom: 15, padding: [20, 20] });
    $('d-label').textContent = bgName(g);
    $('detail').innerHTML = '<p style="margin:0 0 6px"><b>About ' + Math.round(p.people_1pct).toLocaleString() + '</b> of ' + (p.hh_pop || 0).toLocaleString() + ' household residents live in the 1% floodplain (' +
      (p.share_1pct == null ? '–' : p.share_1pct.toFixed(1) + '%') + '), in ' + (p.homes_1pct || 0) + ' home' + (p.homes_1pct === 1 ? '' : 's') + ', and about ' + Math.round(p.people_02pct).toLocaleString() + ' more in the 0.2% zone.</p>' +
      '<p style="margin:0;color:var(--text-dim)">Median household income ' + money(p.income) + ' · renters ' + (p.renter_pct == null ? '–' : p.renter_pct.toFixed(0) + '%') + ' of households · age 65 or older ' + (p.age65_pct == null ? '–' : p.age65_pct.toFixed(0) + '%') + ' (ACS 2019 to 2023, with margins of error)</p>';
  }

  // start on Casper's flood zones
  var zb = zLayer.getBounds();
  map.fitBounds([[42.79, -106.45], [42.90, -106.22]]);
  if (!zb.isValid()) map.fitBounds(bgLayer.getBounds());
  styleBg(); legend(); table();
  if (location.hash === '#demo') {
    var top = D.bg.features.slice().sort(function (a, b) { return b.properties.people_1pct - a.properties.people_1pct; })[0];
    pick(top.properties.GEOID, true);
  }
})();
