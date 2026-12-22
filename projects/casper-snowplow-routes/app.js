(function () {
  'use strict';
  var D = window.PLOW;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  var rend = L.canvas({ padding: 0.3, tolerance: 4 });

  var CLS = { A: '#257de0', B: '#f47230', state: '#8a929b', other: '#c8c8c8' };
  var CLSNAME = { A: 'Class A (incl. school routes)', B: 'Class B', state: 'State highway (WYDOT)', other: 'Other snow route' };
  var TRUCK = ['#257de0', '#f47230', '#00b894', '#6a4ce2'];
  var mode = 'cls';

  var bounds = L.latLngBounds([]);
  var lines = D.segments.map(function (s) {
    var l = L.polyline(s[0], { renderer: rend, weight: 3, opacity: 0.95, lineCap: 'round' });
    l.s = s;
    l.bindTooltip(function () {
      return '<b>' + (s[2] || 'Unnamed street') + '</b><br>' + CLSNAME[s[1]] + (s[3] ? '<br>Truck ' + s[3] + ' of Class ' + s[1] : '') + '<br>' + s[4].toFixed(2) + ' center miles';
    }, { sticky: true });
    l.addTo(map);
    if (s[1] === 'A' || s[1] === 'B') bounds.extend(l.getBounds());
    return l;
  });
  map.fitBounds(bounds, { padding: [6, 6] });

  var dead = L.layerGroup().addTo(map);
  var deadLines = D.deadhead.map(function (d) {
    var l = L.polyline(d[2], { renderer: rend, weight: 2, color: '#1f2328', dashArray: '4 4', opacity: 0.9 });
    l.d = d;
    l.bindTooltip('Deadhead link, Class ' + d[0] + ' truck ' + d[1] + ' (blade up, driven once each way)', { sticky: true });
    return l;
  });

  function style(s) {
    if (mode === 'cls') return { color: CLS[s[1]], weight: s[1] === 'A' || s[1] === 'B' ? 3.2 : 2, opacity: s[1] === 'other' ? 0.8 : 0.95 };
    if (s[1] === mode && s[3]) return { color: TRUCK[(s[3] - 1) % 4], weight: 3.4, opacity: 0.95 };
    return { color: '#c8c8c8', weight: 1.6, opacity: 0.7 };
  }
  function update() {
    lines.forEach(function (l) { l.setStyle(style(l.s)); });
    dead.clearLayers();
    if (mode !== 'cls') deadLines.forEach(function (l) { if (l.d[0] === mode) l.addTo(dead); });
    var lg;
    if (mode === 'cls') {
      lg = ['A', 'B', 'state', 'other'].map(function (k) { return '<span><i class="dot" style="background:' + CLS[k] + ';border-radius:2px;height:4px;width:16px"></i>' + CLSNAME[k] + '</span>'; }).join('');
      $('layer-title').textContent = 'Casper area snow routes by priority class';
    } else {
      var tr = D.trucks.filter(function (t) { return t['class'] === mode; });
      lg = tr.map(function (t) { return '<span><i class="dot" style="background:' + TRUCK[(t.truck - 1) % 4] + ';border-radius:2px;height:4px;width:16px"></i>Truck ' + t.truck + ', ' + t.hours.toFixed(1) + ' h</span>'; }).join('') +
        '<span><i class="dot" style="background:none;border-top:2px dashed #1f2328;border-radius:0;height:0;width:16px"></i>Deadhead link</span><span><i class="dot" style="background:#c8c8c8;border-radius:2px;height:4px;width:16px"></i>Other streets</span>';
      $('layer-title').textContent = 'Class ' + mode + ' split into ' + tr.length + (tr.length === 1 ? ' truck route' : ' balanced truck routes');
    }
    $('legend').innerHTML = lg;
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { mode = b.getAttribute('data-k'); update(); }; });

  function table(id, cols, rows, key, asc) {
    function draw() {
      var r = rows.slice().sort(function (a, b) { var x = a[key], y = b[key]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      var h = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[1] + (c[0] === key ? (asc ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
      r.forEach(function (o) { h += '<tr>' + cols.map(function (c) { return '<td' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[3](o[c[0]], o) + '</td>'; }).join('') + '</tr>'; });
      $(id).innerHTML = h + '</tbody>';
      Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' th'), function (th) {
        th.onclick = function () { var k = th.getAttribute('data-k'); if (k === key) asc = !asc; else { key = k; asc = typeof rows[0][k] === 'string'; } draw(); };
      });
    }
    draw();
  }
  var txt = function (v) { return v; }, f1 = function (v) { return v.toFixed(1); }, pc = function (v) { return Math.round(v) + '%'; };
  table('tour-tbl', [['class', 'Class', 0, function (v) { return 'Class ' + v; }], ['required_mi', 'Street mi', 1, f1], ['pieces', 'Pieces', 1, txt],
    ['one_pass_tour_mi', '1 pass', 1, f1], ['one_pass_deadhead_pct', 'Dead', 1, pc], ['two_pass_tour_mi', '2 passes', 1, f1],
    ['two_pass_deadhead_pct', 'Dead', 1, function (v) { return v.toFixed(1) + '%'; }], ['two_pass_hours', 'Hours', 1, f1]], D.tour, 'class', true);
  table('truck-tbl', [['class', 'Class', 0, txt], ['truck', 'Truck', 1, txt], ['plow_mi', 'Street mi', 1, f1], ['deadhead_mi', 'Deadhead mi', 1, f1], ['hours', 'Hours', 1, function (v) { return v.toFixed(2); }]],
    D.trucks, 'class', true);
  update();
})();
