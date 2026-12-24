(function () {
  'use strict';
  var D = window.I80;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  var NAME = { I80: 'I-80', I25: 'I-25', I90: 'I-90', US30: 'U.S. 30', US287: 'U.S. 287', WY28: 'WY 28' };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---- storm map: sections colored by hours closed (one blue ramp, light to dark)
  var SEQ = ['#cce3fd', '#84b9f3', '#338ced', '#1b64be', '#0e3d7e'];
  var BINS = [6, 12, 24, 48];
  var LAB = ['under 6 h', '6 to 12 h', '12 to 24 h', '24 to 48 h', '48 h or more'];
  function color(h) { var k = 0; while (k < BINS.length && h >= BINS[k]) k++; return SEQ[k]; }

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[41.0, -111.05], [41.9, -104.05]], { padding: [4, 4] });
  var layer = L.layerGroup().addTo(map);

  function fmtWin(w) { return w[0].slice(0, 10) + ' to ' + w[1].slice(0, 10); }
  function drawMap() {
    var storm = $('storm').value, dir = $('dir').value, kind = $('kind').value;
    layer.clearLayers();
    D.storms.features.forEach(function (f) {
      var p = f.properties;
      if (p.log !== storm || p.dir !== dir) return;
      var h = p[kind];
      var line = L.geoJSON(f, { style: h > 0 ? { color: color(h), weight: 7, opacity: 0.95, lineCap: 'butt' } : { color: '#8a929c', weight: 2, opacity: 0.8 } });
      line.bindTooltip('<b>' + p.between + '</b><br>Milepost ' + p.mp0.toFixed(1) + ' to ' + p.mp1.toFixed(1) + ' Â· ' + (dir === 'EB' ? 'eastbound' : 'westbound') +
        '<br>Closed to all vehicles: ' + p.full.toFixed(1) + ' h<br>Closed to light, high-profile vehicles: ' + p.hp.toFixed(1) + ' h' +
        (p.reason ? '<br>Main reason for full closures: ' + p.reason : ''), { sticky: true });
      line.addTo(layer);
    });
    var w = D.windows[storm];
    var hrs = Math.round((new Date(w[1].replace(' ', 'T')) - new Date(w[0].replace(' ', 'T'))) / 36e5);
    $('legend').innerHTML = LAB.map(function (l, i) { return '<span><i style="background:' + SEQ[i] + ';height:6px;border:0;vertical-align:3px"></i>' + l + '</span>'; }).join('') +
      '<span><i style="background:#8a929c;height:2px;border:0;vertical-align:4px"></i>no closure of this type</span><span>Log covers ' + fmtWin(w) + ', ' + hrs + ' hours.</span>';
  }
  ['storm', 'dir', 'kind'].forEach(function (id) { $(id).onchange = drawMap; });
  drawMap();

  // ---- monthly chart: stacked bars, all-vehicle closures under high-profile-only closures
  Object.keys(NAME).forEach(function (r) { if (D.monthly[r]) $('route').insertAdjacentHTML('beforeend', '<option value="' + r + '">' + NAME[r] + '</option>'); });
  function drawMonths() {
    var r = $('route').value, rows = D.monthly[r], box = $('c-month');
    box.innerHTML = '';
    var W = 960, H = 280, pd = { l: 40, r: 6, t: 12, b: 26 };
    var max = Math.max(20, Math.max.apply(null, rows.map(function (d) { return d[1] + d[2]; })));
    var step = max > 200 ? 100 : max > 80 ? 50 : max > 40 ? 20 : 10, top = Math.ceil(max / step) * step;
    var Y = function (v) { return H - pd.b - v / top * (H - pd.t - pd.b); }, bw = (W - pd.l - pd.r) / rows.length;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Route-average hours closed each month on ' + NAME[r] }, box);
    for (var g = 0; g <= top; g += step) {
      el('line', { x1: pd.l, x2: W - pd.r, y1: Y(g), y2: Y(g), stroke: g ? '#e7e7e7' : '#c2c2c2' }, svg);
      var t = el('text', { x: pd.l - 6, y: Y(g) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#666' }, svg); t.textContent = g;
    }
    rows.forEach(function (d, i) {
      var x = pd.l + i * bw + 1, w = Math.max(1, bw - 2), m = +d[0].slice(5, 7);
      if (d[1] > 0) el('rect', { x: x, width: w, y: Y(d[1]), height: Y(0) - Y(d[1]), fill: '#257de0' }, svg);
      if (d[2] > 0) el('rect', { x: x, width: w, y: Y(d[1] + d[2]), height: Y(d[1]) - Y(d[1] + d[2]), fill: '#f47230' }, svg);
      if (m === 1) { var lb = el('text', { x: x + w / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#666' }, svg); lb.textContent = d[0].slice(0, 4); }
      var hit = el('rect', { x: pd.l + i * bw, width: bw, y: pd.t, height: H - pd.t - pd.b, fill: 'transparent' }, svg);
      hit.addEventListener('mouseenter', function () {
        hit.setAttribute('fill', 'rgba(0,0,0,0.05)');
        $('month-read').textContent = MON[m - 1] + ' ' + d[0].slice(0, 4) + ' Â· ' + NAME[r] + ': ' + d[1].toFixed(0) + ' h closed to all vehicles, ' + (d[1] + d[2]).toFixed(0) + ' h closed to light, high-profile vehicles';
      });
      hit.addEventListener('mouseleave', function () { hit.setAttribute('fill', 'transparent'); });
    });
  }
  $('route').onchange = drawMonths;
  drawMonths();

  // ---- route table from the notebook summary
  var h = '<thead><tr><th>Route</th><th style="text-align:right">Closed to all vehicles</th><th style="text-align:right">Closed to light, high-profile</th></tr></thead><tbody>';
  D.summary.routes_year.slice(0, 10).forEach(function (r) {
    var nm = r.route.replace(/^I(\d+)$/, 'I-$1').replace(/^US(\d+)$/, 'U.S. $1').replace(/^WY(\d+)$/, 'WY $1');
    h += '<tr' + (r.route === 'I80' ? ' class="sel"' : '') + '><td>' + nm + '</td><td style="text-align:right">' + r.all_vehicles_h.toFixed(0) + ' h</td><td style="text-align:right">' + r.high_profile_h.toFixed(0) + ' h</td></tr>';
  });
  $('tbl').innerHTML = h + '</tbody>';
})();
