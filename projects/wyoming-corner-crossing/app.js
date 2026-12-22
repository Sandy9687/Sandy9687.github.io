(function () {
  'use strict';
  var D = window.LAND;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });
  map.createPane('land'); map.getPane('land').style.zIndex = 350;
  var overlay = L.imageOverlay('data/access.png', D.bounds, { pane: 'land', opacity: 1 }).addTo(map);
  var rend = L.canvas({ padding: 0.3, pane: 'overlayPane' });

  var COL = { corner: '#f47230', landlocked: '#6a4ce2' };
  var NAME = { road: 'Road access', corner: 'Corner-locked', landlocked: 'Landlocked' };
  var show = 'all';
  var polys = D.polys.map(function (p) {
    var l = L.polygon(p[0], { renderer: rend, stroke: false, fill: true, fillColor: COL[p[1]], fillOpacity: 0.02 });
    l.p = p;
    l.bindTooltip(function () {
      var h = p[1] === 'corner' ? (p[4] === 1 ? 'one corner crossing' : p[4] + ' corner crossings') + ' from a road-accessible patch' : 'no road and no chain of corners to one';
      return '<b>' + NAME[p[1]] + '</b>, ' + p[2].toLocaleString() + ' acres<br>Mostly ' + p[3] + '<br>' + h;
    }, { sticky: true });
    l.addTo(map);
    return l;
  });
  var cl = L.layerGroup();
  D.corners.forEach(function (c) {
    L.circleMarker(c, { renderer: rend, radius: 2.5, color: '#1f2328', weight: 1, fillColor: '#ffffff', fillOpacity: 1, interactive: false }).addTo(cl);
  });
  function cornersVisible() {
    var on = $('show-cn').checked && map.getZoom() >= 9;
    if (on && !map.hasLayer(cl)) cl.addTo(map);
    if (!on && map.hasLayer(cl)) map.removeLayer(cl);
    $('cn-note').style.display = $('show-cn').checked && map.getZoom() < 9 ? '' : 'none';
  }
  map.on('zoomend', cornersVisible);
  $('show-cn').onchange = cornersVisible;

  function update() {
    overlay.setOpacity(show === 'all' ? 1 : 0);
    polys.forEach(function (l) {
      var vis = show === 'all' || show === l.p[1];
      l.setStyle({ fillOpacity: show === 'all' ? 0.02 : (vis ? 0.85 : 0) });
      if (vis && !map.hasLayer(l)) l.addTo(map);
      if (!vis && map.hasLayer(l)) map.removeLayer(l);
    });
    $('legend').innerHTML = (show === 'all' ? '<span><i class="dot" style="background:#257de0;opacity:.5"></i>Road access</span>' : '') +
      (show !== 'landlocked' ? '<span><i class="dot" style="background:#f47230"></i>Corner-locked</span>' : '') +
      (show !== 'corner' ? '<span><i class="dot" style="background:#6a4ce2"></i>Landlocked</span>' : '') +
      '<span><i class="dot" style="background:#fff;border:2px solid #1f2328"></i>Corner touching locked land</span>';
    $('layer-title').textContent = { all: 'Wyoming public land by access', corner: 'Public land reachable only by corner crossing', landlocked: 'Public land with no road and no corner path' }[show];
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === show); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { show = b.getAttribute('data-k'); update(); }; });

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
  var txt = function (v) { return v; }, ka = function (v) { return Math.round(v / 1000).toLocaleString(); }, pc = function (v) { return v.toFixed(1) + '%'; };
  table('ag-tbl', [['agency', 'Manager', 0, txt], ['total', 'Public (1,000 ac)', 1, ka], ['corner', 'Corner-locked', 1, ka], ['landlocked', 'Landlocked', 1, ka], ['corner_pct', 'Corner %', 1, pc], ['landlocked_pct', 'Landlocked %', 1, pc]], D.agency, 'total', false);
  table('cty-tbl', [['county', 'County', 0, txt], ['total', 'Public (1,000 ac)', 1, ka], ['corner', 'Corner-locked', 1, ka], ['landlocked', 'Landlocked', 1, ka], ['locked_pct', 'Locked %', 1, pc]], D.county, 'corner', false);
  update(); cornersVisible();
})();
