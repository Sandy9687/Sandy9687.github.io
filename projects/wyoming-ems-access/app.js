(function () {
  'use strict';
  var D = window.EMS;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });
  var rend = L.canvas({ padding: 0.3 });

  var MODES = {
    sta: { i: 3, label: 'Drive from the nearest fire or EMS station', brk: [9, 14, 20, 30], unit: ' min' },
    er: { i: 4, label: 'Drive to the nearest emergency department', brk: [15, 30, 45, 60], unit: ' min' },
    beyond: { i: 5, label: 'Share of residents beyond the NFPA 1720 drive target', brk: [1, 25, 50, 75], unit: '%' }
  };
  var COLS = ['#d3e3f7', '#9cc3ee', '#257de0', '#174f91', '#0b2d57'];
  var CLS = { urban: 'Urban', suburban: 'Suburban', rural: 'Rural' };
  var mode = 'sta';
  function color(v) { var b = MODES[mode].brk; for (var i = 0; i < b.length; i++) if (v < b[i]) return COLS[i]; return COLS[4]; }

  var bgl = L.layerGroup().addTo(map), marks = D.bgs.map(function (g) {
    var m = L.circleMarker([g[0], g[1]], { renderer: rend, radius: Math.max(3, Math.min(12, Math.sqrt(g[2]) / 6)), color: '#ffffff', weight: 0.6, fillOpacity: 0.9 });
    m.g = g;
    m.bindTooltip(function () {
      return '<b>' + g[2].toLocaleString() + ' residents</b> (' + CLS[g[6]] + ' area)<br>From the nearest station: ' + g[3].toFixed(0) + ' min<br>To the nearest emergency department: ' + g[4].toFixed(0) +
        ' min<br>Beyond the drive target: ' + g[5] + '% of residents';
    });
    m.addTo(bgl);
    return m;
  });
  var stl = L.layerGroup().addTo(map);
  D.stations.forEach(function (s) {
    L.circleMarker([s[0], s[1]], { renderer: rend, radius: 3, color: '#1f2328', weight: 1, fillColor: '#ffffff', fillOpacity: 1 }).bindTooltip('<b>' + s[2] + '</b><br>' + s[3] + (s[4] !== 'WY' ? ' (' + s[4] + ')' : '')).addTo(stl);
  });
  var erl = L.layerGroup().addTo(map);
  D.er.forEach(function (h) {
    L.circleMarker([h[0], h[1]], { renderer: rend, radius: 6, color: '#ffffff', weight: 1.5, fillColor: '#00b894', fillOpacity: 1 }).bindTooltip('<b>' + h[2] + '</b><br>Emergency department, ' + h[3]).addTo(erl);
  });
  var pkl = L.layerGroup().addTo(map);
  D.picks.forEach(function (p) {
    L.marker([p[0], p[1]], { icon: L.divIcon({ className: '', html: '<div class="pick">' + p[2] + '</div>', iconSize: [22, 22], iconAnchor: [11, 11] }) })
      .bindTooltip('<b>Suggested site ' + p[2] + '</b>, near ' + p[3] + ' (' + p[4] + ' County)<br>' + p[5].toLocaleString() + ' more people within 14 minutes of a station').addTo(pkl);
  });
  ['st', 'er', 'pk'].forEach(function (k) {
    var l = { st: stl, er: erl, pk: pkl }[k];
    $('show-' + k).onchange = function () { if (this.checked) l.addTo(map); else map.removeLayer(l); };
  });

  function update() {
    var M = MODES[mode];
    marks.forEach(function (m) { m.setStyle({ fillColor: color(m.g[M.i]) }); });
    var b = M.brk, labs = ['under ' + b[0], b[0] + ' to ' + b[1], b[1] + ' to ' + b[2], b[2] + ' to ' + b[3], 'over ' + b[3]];
    if (mode === 'beyond') labs[0] = 'none';
    $('legend').innerHTML = labs.map(function (l, i) { return '<span><i class="dot" style="background:' + COLS[i] + '"></i>' + l + M.unit + '</span>'; }).join('') +
      '<span><i class="dot" style="background:#fff;border:2px solid #1f2328"></i>Fire/EMS station</span><span><i class="dot" style="background:#00b894"></i>Emergency department</span><span><i class="dot" style="background:#f47230"></i>Suggested site</span>';
    $('layer-title').textContent = M.label + ', by block group';
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { mode = b.getAttribute('data-k'); update(); }; });

  function table(id, cols, rows, key, asc) {
    function draw() {
      var r = rows.slice().sort(function (a, b) { var x = a[key], y = b[key]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      var h = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[1] + (c[0] === key ? (asc ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
      r.forEach(function (o) { h += '<tr>' + cols.map(function (c) { return '<td' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[3](o[c[0]]) + '</td>'; }).join('') + '</tr>'; });
      $(id).innerHTML = h + '</tbody>';
      Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' th'), function (th) {
        th.onclick = function () { var k = th.getAttribute('data-k'); if (k === key) asc = !asc; else { key = k; asc = typeof rows[0][k] === 'string'; } draw(); };
      });
    }
    draw();
  }
  var txt = function (v) { return v; }, int = function (v) { return v == null ? '' : Math.round(v).toLocaleString(); }, pct = function (v) { return v == null ? '' : Math.round(v) + '%'; }, mn = function (v) { return v == null ? '' : Math.round(v) + ' min'; };
  table('cty-tbl', [['county', 'County', 0, txt], ['pop', 'Residents', 1, int], ['stations', 'Stations', 1, int], ['beyond_target_pct', 'Beyond target', 1, pct], ['over20_pct', 'Over 20 min', 1, pct], ['median_station_min', 'Median from station', 1, mn], ['median_trip_min', 'Median full trip', 1, mn]], D.counties, 'beyond_target_pct', false);
  update();
})();
