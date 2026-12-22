(function () {
  'use strict';
  var D = window.WELLS;
  var $ = function (id) { return document.getElementById(id); };
  var BANDS = [[2, '#d3e3f7', 'under 2 years'], [5, '#9cc3ee', '2 to 5'], [10, '#257de0', '5 to 10'], [1e9, '#174f91', '10 or more']];
  function band(y) { if (y == null) return ['', '#c8c8c8', 'unknown']; for (var i = 0; i < BANDS.length; i++) if (y < BANDS[i][0]) return BANDS[i]; return BANDS[3]; }
  var STAT = { SI: 'Shut-in', TA: 'Temporarily abandoned', DR: 'Dormant' };

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });
  var rend = L.canvas({ padding: 0.3 });

  var idle = L.layerGroup().addTo(map), marks = [];
  D.idle.forEach(function (w) {
    var m = L.circleMarker([w[0], w[1]], { renderer: rend, radius: 3, color: '#ffffff', weight: 0.6, fillColor: band(w[5])[1], fillOpacity: 0.95 });
    m.w = w;
    m.bindTooltip('<b>' + STAT[w[4]] + (w[6] ? ', coal-bed methane' : '') + '</b><br>' + w[2] + '<br>Field: ' + w[3] + '<br>' + (w[5] == null ? 'Status date unknown' : w[5].toFixed(1) + ' years since the status was reported'));
    marks.push(m);
  });
  var ni = L.layerGroup();
  D.ni.forEach(function (w) { L.circleMarker([w[0], w[1]], { renderer: rend, radius: 2.5, color: '#5b6470', weight: 1, fill: false }).bindTooltip('<b>Notice of intent to abandon</b><br>' + w[2]).addTo(ni); });
  var orph = L.layerGroup().addTo(map);
  D.orphans.forEach(function (w) {
    L.circleMarker([w[0], w[1]], { renderer: rend, radius: 4.5, color: '#ffffff', weight: 1, fillColor: '#f47230', fillOpacity: 1 })
      .bindTooltip('<b>Orphaned well</b> (' + w[3] + ')<br>' + w[2] + '<br>' + w[4] + ' County').addTo(orph);
  });
  $('show-ni').onchange = function () { if (this.checked) ni.addTo(map); else map.removeLayer(ni); };
  $('show-orph').onchange = function () { if (this.checked) orph.addTo(map); else map.removeLayer(orph); };

  var kind = 'all';
  function update() {
    idle.clearLayers();
    var n = 0, n5 = 0;
    marks.forEach(function (m) {
      if (kind === 'cbm' && !m.w[6]) return;
      if (kind === 'other' && m.w[6]) return;
      m.addTo(idle); n++; if (m.w[5] != null && m.w[5] >= 5) n5++;
    });
    orph.eachLayer(function (l) { l.bringToFront(); });
    $('count').textContent = n.toLocaleString() + ' idle wells shown, ' + n5.toLocaleString() + ' of them idle 5 years or more';
    Array.prototype.forEach.call(document.querySelectorAll('#kind button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === kind); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#kind button'), function (b) { b.onclick = function () { kind = b.getAttribute('data-k'); update(); }; });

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
  var txt = function (v) { return v; }, int = function (v) { return v == null ? '' : Math.round(v).toLocaleString(); }, pct = function (v) { return v == null ? '' : Math.round(v) + '%'; };
  var title = function (v) { return v.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).replace(/\bLlc\b/g, 'LLC').replace(/\bL\.p\./g, 'L.P.').replace(/\bLp\b/g, 'LP').replace(/\bUsa\b/g, 'USA'); };
  table('cty-tbl', [['county', 'County', 0, txt], ['idle', 'Idle wells', 1, int], ['pct_idle', 'Share of wells', 1, pct], ['years5', 'Idle 5+ years', 1, int], ['cbm', 'Coal-bed', 1, int], ['orphans', 'Orphans (unplugged)', 1, int]], D.counties, 'idle', false);
  table('op-tbl', [['company', 'Operator', 0, title], ['idle', 'Idle wells', 1, int], ['years5', 'Idle 5+ years', 1, int], ['all_wells', 'All wells', 1, int], ['pct_idle', 'Share idle', 1, pct]], D.operators, 'idle', false);
  update();
})();
