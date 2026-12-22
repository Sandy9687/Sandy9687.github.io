(function () {
  'use strict';
  var D = window.CRASH;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  // crash row: lat, lon, year, month, hour, deaths, road, event, winter, dark
  var ROAD_C = { 'Interstate': '#257de0', 'U.S. highway': '#f47230', 'State highway': '#00b894', 'Local or other': '#6a4ce2' };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // controls
  var y0 = D.years[0], y1 = D.years[1], opt = '';
  for (var y = y0; y <= y1; y++) opt += '<option>' + y + '</option>';
  $('from').innerHTML = opt; $('to').innerHTML = opt; $('from').value = y0; $('to').value = y1;
  ['Interstate', 'U.S. highway', 'State highway', 'Local or other'].forEach(function (r) { $('road').insertAdjacentHTML('beforeend', '<option>' + r + '</option>'); });
  ['Rollover', 'Another vehicle', 'Other, mostly fixed objects', 'Pedestrian', 'Animal', 'Cyclist'].forEach(function (r) { $('event').insertAdjacentHTML('beforeend', '<option>' + r + '</option>'); });

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });

  // segments: gray for segments with any crash, orange-red for Gi* hot spots
  var segLayer = L.geoJSON(D.segments, {
    style: function (f) { return f.properties.hot ? { color: '#c2410c', weight: 7, opacity: 0.8 } : { color: '#8a929c', weight: 2, opacity: 0.55 }; },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindTooltip('<b>' + p.road + '</b> near ' + p.near + '<br>' + p.crashes + ' fatal crash' + (p.crashes === 1 ? '' : 'es') + ', ' + p.deaths + ' killed, ' + p.km.toFixed(1) + ' km segment<br>' +
        (p.hot ? 'Hot spot (Gi* z ' + p.z.toFixed(1) + ', p ' + p.p.toFixed(3) + ')' : 'Not a hot spot (p ' + p.p.toFixed(3) + ')'), { sticky: true });
    }
  }).addTo(map);
  segLayer.eachLayer(function (l) { if (l.feature.properties.hot) l.bringToFront(); });
  $('show-seg').onchange = function () { if (this.checked) { segLayer.addTo(map); pts.bringToFront(); } else map.removeLayer(segLayer); };

  var pts = L.featureGroup().addTo(map);

  function filtered() {
    var a = +$('from').value, b = +$('to').value, rd = $('road').value, ev = $('event').value, w = $('winter').checked, dk = $('dark').checked;
    if (a > b) { var t = a; a = b; b = t; }
    return D.crashes.filter(function (c) {
      return c[2] >= a && c[2] <= b && (!rd || c[6] === rd) && (!ev || c[7] === ev) && (!w || c[8]) && (!dk || c[9]);
    });
  }

  function draw() {
    var f = filtered();
    pts.clearLayers();
    f.forEach(function (c) {
      L.circleMarker([c[0], c[1]], { radius: c[5] > 1 ? 4.5 : 3, color: '#ffffff', weight: 1, fillColor: ROAD_C[c[6]], fillOpacity: 0.9 })
        .bindTooltip('<b>' + MONTHS[c[3] - 1] + ' ' + c[2] + '</b>' + (c[4] != null ? ', ' + (c[4] < 10 ? '0' : '') + c[4] + ':00' : '') + '<br>' + c[6] + ' · ' + c[7] + '<br>' + c[5] + ' killed' + (c[8] ? ' · winter weather' : '') + (c[9] ? ' · dark' : '')).addTo(pts);
    });
    var deaths = f.reduce(function (s, c) { return s + c[5]; }, 0);
    var nw = f.filter(function (c) { return c[8]; }).length, nd = f.filter(function (c) { return c[9]; }).length;
    $('k-n').textContent = f.length.toLocaleString();
    $('k-d').textContent = deaths.toLocaleString();
    $('k-w').textContent = f.length ? Math.round(nw / f.length * 100) + '%' : '–';
    $('k-dk').textContent = f.length ? Math.round(nd / f.length * 100) + '%' : '–';
    months(f);
  }

  function months(f) {
    var box = $('c-month'); box.innerHTML = '';
    var W = 460, H = 300, pd = { l: 34, r: 4, t: 12, b: 24 };
    var n = MONTHS.map(function () { return 0; });
    f.forEach(function (c) { n[c[3] - 1]++; });
    var max = Math.max(5, Math.max.apply(null, n)), step = max > 100 ? 50 : max > 40 ? 20 : max > 20 ? 10 : 5, top = Math.ceil(max / step) * step;
    var Y = function (v) { return H - pd.b - v / top * (H - pd.t - pd.b); }, bw = (W - pd.l - pd.r) / 12;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Fatal crashes by month for the current filter' }, box);
    for (var g = 0; g <= top; g += step) { el('line', { x1: pd.l, x2: W - pd.r, y1: Y(g), y2: Y(g), stroke: '#e6e8eb' }, svg); var tt = el('text', { x: pd.l - 6, y: Y(g) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#5b6470' }, svg); tt.textContent = g; }
    n.forEach(function (v, i) {
      var x = pd.l + i * bw + 3;
      if (v) el('rect', { x: x, width: bw - 6, y: Y(v), height: Y(0) - Y(v), fill: '#257de0', rx: 2 }, svg);
      var lb = el('text', { x: x + (bw - 6) / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#5b6470' }, svg); lb.textContent = MONTHS[i];
      var hit = el('rect', { x: pd.l + i * bw, width: bw, y: pd.t, height: H - pd.t - pd.b, fill: 'transparent' }, svg);
      hit.addEventListener('mouseenter', function () { $('month-read').textContent = MONTHS[i] + ': ' + v + ' fatal crash' + (v === 1 ? '' : 'es'); });
      hit.addEventListener('mouseleave', function () { $('month-read').textContent = ''; });
    });
  }

  ['from', 'to', 'road', 'event', 'winter', 'dark'].forEach(function (id) { $(id).onchange = draw; });
  $('reset').onclick = function () { $('from').value = y0; $('to').value = y1; $('road').value = ''; $('event').value = ''; $('winter').checked = false; $('dark').checked = false; draw(); };
  draw();

  // hot spot table: hot segments with the most crashes
  var hot = [];
  segLayer.eachLayer(function (l) { if (l.feature.properties.hot) hot.push(l); });
  hot.sort(function (a, b) { var p = a.feature.properties, q = b.feature.properties; return q.crashes - p.crashes || q.z - p.z; });
  var h = '<thead><tr><th>Road</th><th>Nearest town</th><th style="text-align:right">Fatal crashes</th><th style="text-align:right">Killed</th><th style="text-align:right">Gi* z</th></tr></thead><tbody>';
  hot.slice(0, 15).forEach(function (l, i) { var p = l.feature.properties; h += '<tr data-i="' + i + '"><td>' + p.road + '</td><td>' + p.near + '</td><td style="text-align:right">' + p.crashes + '</td><td style="text-align:right">' + p.deaths + '</td><td style="text-align:right">' + p.z.toFixed(1) + '</td></tr>'; });
  $('tbl').innerHTML = h + '</tbody>';
  Array.prototype.forEach.call($('tbl').querySelectorAll('tbody tr'), function (tr) {
    tr.onclick = function () {
      var l = hot[+tr.getAttribute('data-i')];
      Array.prototype.forEach.call($('tbl').querySelectorAll('tr.sel'), function (x) { x.classList.remove('sel'); }); tr.classList.add('sel');
      if (!$('show-seg').checked) { $('show-seg').checked = true; segLayer.addTo(map); }
      map.fitBounds(l.getBounds(), { maxZoom: 11, padding: [40, 40] }); l.openTooltip(l.getBounds().getCenter());
      document.getElementById('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  });
})();
