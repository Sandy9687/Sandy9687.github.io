(function () {
  'use strict';
  var D = window.EV;
  var $ = function (id) { return document.getElementById(id); };
  // pts row: lat, lon, route, d_ccs, d_any, d_nevi (straight-line miles)
  var NET = { ccs: { col: 3, gaps: D.gaps, label: 'CCS sites' }, any: { col: 4, gaps: D.gaps_any, label: 'CCS or Tesla sites' }, nevi: { col: 5, gaps: D.gaps_nevi, label: 'NEVI-style sites' } };
  var BANDS = [[10, '#257de0', 'under 10 mi'], [25, '#9cc3ee', '10 to 25 mi'], [50, '#f9c9a3', '25 to 50 mi'], [1e9, '#f47230', 'over 50 mi']];
  function band(d) { for (var i = 0; i < BANDS.length; i++) if (d < BANDS[i][0]) return BANDS[i]; return BANDS[3]; }
  var net = 'ccs';

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });
  var rend = L.canvas({ padding: 0.3 });

  var road = L.layerGroup().addTo(map), roadMarks = [];
  D.pts.forEach(function (p) {
    var m = L.circleMarker([p[0], p[1]], { renderer: rend, radius: 3, stroke: false, fillOpacity: 0.95 });
    m.p = p; m.addTo(road); roadMarks.push(m);
    m.bindTooltip('', { sticky: true });
    m.on('mouseover', function () { m.setTooltipContent('<b>' + p[2] + '</b><br>' + p[NET[net].col].toFixed(0) + ' mi to the nearest ' + NET[net].label.replace(' sites', ' site') + ' (straight line)'); });
  });

  var l2 = L.layerGroup();
  D.level2.forEach(function (s) { L.circleMarker([s[0], s[1]], { radius: 3.5, color: '#fff', weight: 1, fillColor: '#5b6470', fillOpacity: 0.85 }).bindTooltip('<b>' + s[2] + '</b><br>' + s[3] + ' · Level 2 only, ' + s[4] + ' port' + (s[4] === 1 ? '' : 's')).addTo(l2); });
  $('show-l2').onchange = function () { if (this.checked) l2.addTo(map); else map.removeLayer(l2); sta.eachLayer(function (l) { l.bringToFront(); }); };

  var sta = L.layerGroup().addTo(map);
  function drawStations() {
    sta.clearLayers();
    D.stations.forEach(function (s) {
      var tesla = s.k === 'Fast, Tesla only';
      if (net === 'ccs' && tesla) return;
      if (net === 'nevi' && !s.nevi) return;
      if (s.k !== 'Fast, CCS' && !tesla) return;
      L.circleMarker([s.lat, s.lon], { radius: s.nevi ? 8 : 6, color: s.nevi ? '#1f2328' : '#ffffff', weight: s.nevi ? 2.5 : 1.5, fillColor: tesla ? '#f47230' : '#257de0', fillOpacity: 1 })
        .bindTooltip('<b>' + s.n + '</b><br>' + s.c + ', ' + s.s + ' · ' + s.net + '<br>' + (s.ccs ? s.ccs + ' CCS port' + (s.ccs === 1 ? '' : 's') : '') + (s.ccs && s.t ? ', ' : '') + (s.t ? s.t + ' Tesla port' + (s.t === 1 ? '' : 's') : '') + (s.kw ? ', up to ' + s.kw + ' kW' : '') + (s.nevi ? '<br>Meets the NEVI-style test' : '') + '<br>Opened ' + s.o).addTo(sta);
    });
  }

  function update() {
    var col = NET[net].col;
    roadMarks.forEach(function (m) { m.setStyle({ fillColor: band(m.p[col])[1] }); });
    drawStations();
    var far = 0, by = {};
    D.pts.forEach(function (p) {
      var r = by[p[2]] || (by[p[2]] = { n: 0, far: 0, worst: 0 });
      r.n++; if (p[col] >= 25) { r.far++; far++; } r.worst = Math.max(r.worst, p[col]);
    });
    $('k-far').textContent = Math.round(far / D.pts.length * 100) + '%';
    $('k-farmi').textContent = Math.round(far / 2).toLocaleString();
    var g = NET[net].gaps, longest = g.reduce(function (a, b) { return b.gap_mi > a.gap_mi ? b : a; });
    $('k-gap').textContent = Math.round(longest.gap_mi) + ' mi';
    $('k-gap-s').textContent = 'longest Interstate gap, ' + longest.route + ' ' + town(longest.from) + ' to ' + town(longest.to);
    $('k-over').textContent = g.filter(function (x) { return x.gap_mi > 50; }).length;
    // gap table
    var h = '<thead><tr><th>Route</th><th>From</th><th>To</th><th style="text-align:right">Miles</th></tr></thead><tbody>';
    ['I-80', 'I-25', 'I-90'].forEach(function (r) {
      var rows = [];
      g.filter(function (x) { return x.route === r; }).forEach(function (x) {
        if (town(x.from) === town(x.to)) return;
        rows.push(x);
      });
      rows.forEach(function (x) {
        h += '<tr' + (x.gap_mi > 50 ? ' class="over"' : '') + '><td>' + x.route + '</td><td>' + town(x.from) + '</td><td>' + town(x.to) + '</td><td style="text-align:right">' + x.gap_mi.toFixed(0) + '</td></tr>';
      });
    });
    $('gap-tbl').innerHTML = h + '</tbody>';
    // route table
    var rows = Object.keys(by).map(function (k) { return [k, by[k]]; }).sort(function (a, b) { return b[1].far - a[1].far; });
    var rh = '<thead><tr><th>Route</th><th style="text-align:right">Miles in Wyoming</th><th style="text-align:right">Miles over 25 mi from a site</th><th style="text-align:right">Farthest point</th></tr></thead><tbody>';
    rows.forEach(function (r) { rh += '<tr><td>' + r[0] + '</td><td style="text-align:right">' + Math.round(r[1].n / 2) + '</td><td style="text-align:right">' + Math.round(r[1].far / 2) + '</td><td style="text-align:right">' + Math.round(r[1].worst) + ' mi</td></tr>'; });
    $('route-tbl').innerHTML = rh + '</tbody>';
    Array.prototype.forEach.call(document.querySelectorAll('#net button'), function (b) { b.classList.toggle('on', b.getAttribute('data-n') === net); });
  }
  function town(s) {
    var m = /\(([^()]+)\)$/.exec(s);
    return m ? m[1] : s;
  }
  Array.prototype.forEach.call(document.querySelectorAll('#net button'), function (b) { b.onclick = function () { net = b.getAttribute('data-n'); update(); }; });
  $('updated').textContent = D.updated;
  update();
})();
