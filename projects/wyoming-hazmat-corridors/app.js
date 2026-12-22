(function () {
  'use strict';
  var D = window.HAZ;
  var $ = function (id) { return document.getElementById(id); };
  var RAIL = '#6a4ce2', LIQ = '#f47230', GAS = '#257de0', SCH = '#00b894', INK = '#1f2328';
  var OWN = { UP: 'Union Pacific', BNSF: 'BNSF Railway', BDW: 'Bighorn Divide and Wyoming', RCPE: 'Rapid City, Pierre and Eastern' };

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });
  var rend = L.canvas({ padding: 0.3, tolerance: 4 });

  var groups = { rail: L.layerGroup().addTo(map), liq: L.layerGroup().addTo(map), gas: L.layerGroup().addTo(map), sch: L.layerGroup().addTo(map), acc: L.layerGroup() };
  D.pipes.forEach(function (p) {
    var g = p[0] === 'Natural gas';
    L.polyline(p[2], { renderer: rend, color: g ? GAS : LIQ, weight: 2, opacity: 0.85 })
      .bindTooltip('<b>' + p[0] + ' pipeline</b><br>' + (p[1] || 'Operator not listed')).addTo(g ? groups.gas : groups.liq);
  });
  D.rail.forEach(function (r) {
    L.polyline(r[1], { renderer: rend, color: RAIL, weight: 3, opacity: 0.95 })
      .bindTooltip('<b>Rail main line</b><br>' + (OWN[r[0]] || r[0] || 'Owner not listed')).addTo(groups.rail);
  });
  D.acc.forEach(function (a) {
    var hz = a[6] > 0;
    L.circleMarker([a[0], a[1]], { renderer: rend, radius: a[7] > 0 ? 7 : 4, color: INK, weight: hz ? 1 : 1.2, fillColor: INK, fillOpacity: hz ? 0.9 : 0 })
      .bindTooltip('<b>' + a[5] + '</b>, ' + a[2] + '<br>' + a[3] + ' (' + a[4] + ')<br>' + (hz ? a[6] + ' hazmat cars in the train' + (a[7] > 0 ? ', <b>' + a[7] + ' released</b>' : ', none released') : 'No hazmat cars in the train'))
      .addTo(groups.acc);
  });

  var schMarks = D.schools.map(function (s) {
    var m = L.circleMarker([s[0], s[1]], { renderer: rend, radius: 5, color: '#ffffff', weight: 1.2, fillOpacity: 1 });
    m.s = s;
    var km = function (v) { return v < 1000 ? v + ' m' : (v / 1000).toFixed(1) + ' km'; };
    m.bindTooltip('<b>' + s[2] + '</b><br>' + s[3] + '<br>Rail main line: ' + km(s[4]) + '<br>Liquid pipeline: ' + km(s[5]) + '<br>Gas pipeline: ' + km(s[6]));
    m.addTo(groups.sch);
    return m;
  });

  var IDX = { any: null, rail: 4, liq: 5, gas: 6 }, NAME = { any: 'a rail main line or pipeline', rail: 'a rail main line', liq: 'a hazardous liquid pipeline', gas: 'a natural gas pipeline' };
  var mode = 'any';
  function dist(s) { return mode === 'any' ? Math.min(s[4], s[5], s[6]) : s[IDX[mode]]; }
  function update() {
    var n = 0;
    schMarks.forEach(function (m) {
      var near = dist(m.s) <= 800;
      if (near) n++;
      m.setStyle({ fillColor: near ? SCH : '#c8c8c8', radius: near ? 5.5 : 4 });
      if (near) m.bringToFront();
    });
    $('count').textContent = n + ' of ' + schMarks.length + ' public schools within 800 m of ' + NAME[mode];
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { mode = b.getAttribute('data-k'); update(); }; });
  ['rail', 'liq', 'gas', 'sch', 'acc'].forEach(function (k) {
    $('show-' + k).onchange = function () { if (this.checked) groups[k].addTo(map); else map.removeLayer(groups[k]); };
  });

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
  var txt = function (v) { return v; }, int = function (v) { return v == null ? '' : Math.round(v).toLocaleString(); }, pct = function (v) { return v == null ? '' : v.toFixed(1) + '%'; };
  table('town-tbl', [['town', 'Town', 0, txt], ['pop', 'Residents', 1, int], ['rail_800', 'Within 800 m of rail', 1, int], ['rail_800_pct', 'Share', 1, pct], ['liq_800', 'Liquid pipeline', 1, int], ['gas_800', 'Gas pipeline', 1, int]], D.towns, 'rail_800', false);
  var rel = D.releases.map(function (r) { return { date: r[0], place: r[1] + ', ' + r[2], rr: r[3], cars: r[5], rel: r[6], evac: r[7] }; });
  table('rel-tbl', [['date', 'Date', 0, txt], ['place', 'Station, county', 0, txt], ['rr', 'Railroad', 0, txt], ['cars', 'Hazmat cars', 1, int], ['rel', 'Released', 1, int], ['evac', 'Evacuated', 1, int]], rel, 'date', false);
  update();
})();
