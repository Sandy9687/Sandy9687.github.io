(function () {
  'use strict';
  var D = window.SNOW;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });

  var SEQ = ['#f4f8fd', '#d3e3f7', '#9cc3ee', '#5fa0e8', '#257de0', '#174f91', '#0b2d57'];
  var DIV = ['#a5401a', '#f47230', '#f9b48a', '#e4e4e4', '#9cc3ee', '#257de0', '#174f91'];
  var LAYERS = {
    mean: { img: 'data/mean_days.png', title: 'Average snow-covered days a year, 2001 to 2026',
      legend: [['under 15', SEQ[0]], ['15 to 30', SEQ[1]], ['30 to 60', SEQ[2]], ['60 to 90', SEQ[3]], ['90 to 120', SEQ[4]], ['120 to 150', SEQ[5]], ['150 to 200', SEQ[6]], ['over 200', '#061a33']] },
    trend: { img: 'data/trend_days.png', title: 'Change in snow-covered days per decade (faded where not significant)',
      legend: [['fewer than −15', DIV[0]], ['−15 to −8', DIV[1]], ['−8 to −3', DIV[2]], ['−3 to +3', DIV[3]], ['+3 to +8', DIV[4]], ['+8 to +15', DIV[5]], ['more than +15', DIV[6]]] },
    melt: { img: 'data/trend_melt.png', title: 'Change in spring melt-out date, days per decade (faded where not significant)',
      legend: [['over 10 days earlier', DIV[0]], ['5 to 10 earlier', DIV[1]], ['2 to 5 earlier', DIV[2]], ['within 2 days', DIV[3]], ['2 to 5 later', DIV[4]], ['5 to 10 later', DIV[5]], ['over 10 later', DIV[6]]] }
  };
  var overlay = null, cur = 'mean';
  function show(k) {
    cur = k;
    if (overlay) map.removeLayer(overlay);
    overlay = L.imageOverlay(LAYERS[k].img, D.bounds, { opacity: 0.85, interactive: false, pane: 'snow' }).addTo(map);
    $('layer-title').textContent = LAYERS[k].title;
    $('legend').innerHTML = LAYERS[k].legend.map(function (l) { return '<span><i class="dot" style="background:' + l[1] + ';border-radius:2px"></i>' + l[0] + '</span>'; }).join('') +
      '<span><i class="dot" style="background:#fff;border:2px solid #1f2328"></i>SNOTEL station</span>';
    Array.prototype.forEach.call(document.querySelectorAll('#layer button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === k); });
  }
  map.createPane('snow').style.zIndex = 350;
  var sn = L.layerGroup().addTo(map);
  D.snotel.forEach(function (s) {
    L.circleMarker([s.lat, s.lon], { radius: 5, color: '#1f2328', weight: 1.6, fillColor: '#ffffff', fillOpacity: 1 })
      .bindTooltip('<b>' + s.name + ' SNOTEL</b> (' + Math.round(s.elev_m).toLocaleString() + ' m)<br>Snow on the ground: ' + Math.round(s.snotel_days) + ' days a year; MODIS ' + Math.round(s.modis_days) +
        '<br>Year-to-year agreement r = ' + s.r.toFixed(2) + '<br>Trend: ' + (s.snotel_trend > 0 ? '+' : '') + s.snotel_trend.toFixed(1) + ' days per decade at the station, ' +
        (s.modis_trend > 0 ? '+' : '') + s.modis_trend.toFixed(1) + ' from MODIS').addTo(sn);
  });
  $('show-sn').onchange = function () { if (this.checked) sn.addTo(map); else map.removeLayer(sn); };
  Array.prototype.forEach.call(document.querySelectorAll('#layer button'), function (b) { b.onclick = function () { show(b.getAttribute('data-k')); }; });

  var G = D.grid, last = 0;
  map.on('mousemove', function (e) {
    var now = Date.now(); if (now - last < 60) return; last = now;
    var la = e.latlng.lat, lo = e.latlng.lng, best = -1, bd = 1e9, c = Math.cos(la * Math.PI / 180);
    for (var i = 0; i < G.length; i++) { var dy = G[i][0] - la, dx = (G[i][1] - lo) * c, d = dy * dy + dx * dx; if (d < bd) { bd = d; best = i; } }
    if (best < 0 || bd > 0.0012) { $('probe').textContent = 'Move the pointer over Wyoming for values.'; return; }
    var g = G[best], f = function (v, u) { return v == null ? 'n/a' : (v > 0 ? '+' : '') + v.toFixed(1) + u; };
    $('probe').textContent = 'About ' + g[5].toLocaleString() + ' m elevation: ' + g[2] + ' snow-covered days a year on average; trend ' + f(g[3], ' days') + ' per decade; melt-out ' + f(g[4], ' days') + ' per decade (negative is earlier).';
  });
  map.on('mouseout', function () { $('probe').textContent = 'Move the pointer over Wyoming for values.'; });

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
  var txt = function (v) { return v; }, int = function (v) { return v == null ? '' : Math.round(v).toLocaleString(); };
  var sl = function (v) { return v == null || isNaN(v) ? '' : (v > 0 ? '+' : '') + v.toFixed(1); }, pv = function (v) { return v == null || isNaN(v) ? '' : v < 0.01 ? '<0.01' : v.toFixed(2); };
  table('band-tbl', [['band', 'Elevation', 0, txt], ['mean_days', 'Avg days', 1, int], ['first5', '2001–05', 1, int], ['last5', '2022–26', 1, int], ['trend_per_decade', 'Per decade', 1, sl], ['p', 'p', 1, pv], ['melt_trend_per_decade', 'Melt-out', 1, sl]], D.bands, 'mean_days', true);
  table('cty-tbl', [['county', 'County', 0, txt], ['mean_days', 'Avg days', 1, int], ['first5', '2001–05', 1, int], ['last5', '2022–26', 1, int], ['trend_per_decade', 'Per decade', 1, sl], ['p', 'p', 1, pv]], D.counties, 'trend_per_decade', true);
  show('mean');
})();
