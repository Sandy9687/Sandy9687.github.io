(function () {
  'use strict';
  var D = window.VIEW;
  var $ = function (id) { return document.getElementById(id); };

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });
  var layers = { tip: L.imageOverlay('data/view_tip.png', D.bounds, { opacity: 0.85 }), hub: L.imageOverlay('data/view_hub.png', D.bounds, { opacity: 0.85 }) };
  var cur = 'tip';
  layers.tip.addTo(map);

  var rend = L.canvas({ padding: 0.3 });
  var tb = L.layerGroup().addTo(map);
  D.turbines.forEach(function (t) {
    L.circleMarker([t[0], t[1]], { renderer: rend, radius: 2.2, stroke: false, fillColor: '#f47230', fillOpacity: 0.95 })
      .bindTooltip('<b>' + t[2] + '</b> (' + t[5] + ')<br>Online ' + t[3] + ' · ' + t[4] + ' m to blade tip').addTo(tb);
  });
  var st = L.layerGroup().addTo(map);
  D.sites.forEach(function (s) {
    L.circleMarker([s.lat, s.lon], { radius: 6, color: '#ffffff', weight: 2, fillColor: s.k === 'Landmark' ? '#6a4ce2' : '#00b894', fillOpacity: 1 })
      .bindTooltip('<b>' + s.n + '</b><br>' + s.k + '<br>Blade tips in view: ' + s.tip.toLocaleString() + ' here, up to ' + s.tip1.toLocaleString() + ' within 1 km<br>Hubs in view: ' + s.hub.toLocaleString() + ' here, up to ' + s.hub1.toLocaleString() + ' within 1 km<br>Nearest turbine ' + s.d.toFixed(0) + ' km').addTo(st);
  });
  $('show-tb').onchange = function () { if (this.checked) tb.addTo(map); else map.removeLayer(tb); };

  function setLayer(k) {
    map.removeLayer(layers[cur]); cur = k; layers[cur].addTo(map); layers[cur].bringToBack();
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === cur); });
    $('map-title').textContent = cur === 'tip' ? 'Number of turbines with a blade tip in view (within 48 km)' : 'Number of turbines with the hub in view (within 48 km)';
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { setLayer(b.getAttribute('data-m')); }; });
  setLayer('tip');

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
  var txt = function (v) { return v; }, int = function (v) { return Math.round(v).toLocaleString(); }, pct = function (v) { return Math.round(v) + '%'; }, km = function (v) { return Math.round(v) + ' km'; };
  table('site-tbl', [['n', 'Site', 0, txt], ['tip', 'Tips in view here', 1, int], ['tip1', 'Most within 1 km', 1, int], ['hub1', 'Hubs, most within 1 km', 1, int], ['d', 'Nearest turbine', 1, km]], D.sites, 'tip1', false);
  table('hw-tbl', [['route', 'Highway', 0, txt], ['miles', 'Miles in Wyoming', 1, int], ['pct_view', 'Miles with a turbine in view', 1, pct], ['pct_near', 'With one within 8 km', 1, pct], ['max_in_view', 'Most in view at once', 1, int]], D.highways, 'pct_view', false);
  table('town-tbl', [['NAME', 'Town', 0, txt], ['pop', 'People', 1, int], ['pct_see_tip', 'Residents with a turbine in view from home', 1, pct], ['max_tip', 'Most in view', 1, int], ['nearest_km', 'Nearest turbine', 1, km]], D.towns, 'pct_see_tip', false);
})();
