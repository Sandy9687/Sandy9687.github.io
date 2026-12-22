(function () {
  'use strict';
  var D = window.QUAKE, B = D.box;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var DAYS = 30;
  function el(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function r(m) { return Math.max(3, 2.2 + m * 2.6); }
  function ago(ms) { var h = (Date.now() - ms) / 3.6e6; return h < 1 ? Math.round(h * 60) + ' min ago' : h < 48 ? Math.round(h) + ' h ago' : Math.round(h / 24) + ' days ago'; }
  function ageColor(ms) { var d = (Date.now() - ms) / 864e5; return d < 1 ? '#c2410c' : d < 7 ? '#f47230' : '#f9c9a3'; }

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[B.minlatitude, B.minlongitude], [B.maxlatitude, B.maxlongitude]], { padding: [6, 6] });
  L.rectangle([[B.minlatitude, B.minlongitude], [B.maxlatitude, B.maxlongitude]], { color: '#1f2328', weight: 1, dashArray: '4 3', fill: false, interactive: false }).addTo(map);

  // historic layer: M1.5+ 1984-2025
  var hist = L.layerGroup();
  D.hist.forEach(function (h) { L.circleMarker([h[0], h[1]], { radius: Math.max(1.5, h[2] - 0.5), stroke: false, fillColor: '#5b6470', fillOpacity: 0.28, interactive: false }).addTo(hist); });
  var swarms = L.layerGroup();
  D.swarms.slice(0, 12).forEach(function (s) {
    L.circleMarker([s.lat, s.lon], { radius: 6 + Math.sqrt(s.n) / 2.5, color: '#6a4ce2', weight: 2, fillOpacity: 0.08 })
      .bindTooltip('<b>Swarm ' + s.start + ' to ' + s.end + '</b><br>' + s.n + ' quakes of M' + D.mc + ' or larger, largest M' + s.max.toFixed(1) + '<br>' + s.place).addTo(swarms);
  });
  var live = L.layerGroup().addTo(map);
  $('show-hist').onchange = function () { if (this.checked) hist.addTo(map); else map.removeLayer(hist); live.eachLayer(function (l) { l.bringToFront(); }); };
  $('show-swarm').onchange = function () { if (this.checked) swarms.addTo(map); else map.removeLayer(swarms); };

  // swarm table
  var h = '<thead><tr><th>Dates</th><th style="text-align:right">Quakes</th><th style="text-align:right">Largest</th><th>Where</th></tr></thead><tbody>';
  D.swarms.slice(0, 10).forEach(function (s, i) {
    h += '<tr data-i="' + i + '"><td>' + s.start + (s.end !== s.start ? ' to ' + s.end : '') + '</td><td style="text-align:right">' + s.n + '</td><td style="text-align:right">M' + s.max.toFixed(1) + '</td><td>' + s.place + '</td></tr>';
  });
  $('swarm-tbl').innerHTML = h + '</tbody>';
  Array.prototype.forEach.call($('swarm-tbl').querySelectorAll('tbody tr'), function (tr) {
    tr.onclick = function () { var s = D.swarms[+tr.getAttribute('data-i')]; $('show-swarm').checked = true; swarms.addTo(map); map.setView([s.lat, s.lon], 10); };
  });

  // live feed
  var start = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 19);
  var url = 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&eventtype=earthquake&starttime=' + start +
    '&minlatitude=' + B.minlatitude + '&maxlatitude=' + B.maxlatitude + '&minlongitude=' + B.minlongitude + '&maxlongitude=' + B.maxlongitude;
  fetch(url).then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); }).then(show)
    .catch(function () { $('status').textContent = 'The live USGS feed could not be reached right now. The history below still works.'; });

  function show(j) {
    var f = j.features.filter(function (x) { return x.properties.mag != null && x.properties.mag >= -2; });
    var nAll = f.length, nMc = f.filter(function (x) { return x.properties.mag >= D.mc; }).length;
    var big = f.slice().sort(function (a, b) { return b.properties.mag - a.properties.mag; })[0];
    var bs = D.base.all, level = nAll <= bs['0.5'] ? ['quieter than a typical month', '#00b894'] : nAll <= bs['0.9'] ? ['within the normal range', '#257de0'] : nAll <= bs['0.99'] ? ['busier than 9 in 10 months', '#f47230'] : ['among the busiest 1% of months', '#c2410c'];
    $('k-all').textContent = nAll.toLocaleString();
    $('k-mc').textContent = nMc.toLocaleString();
    $('k-big').textContent = big ? 'M' + big.properties.mag.toFixed(1) : '–';
    $('k-big-s').textContent = big ? 'largest, ' + ago(big.properties.time) : 'largest';
    $('k-level').innerHTML = '<span style="color:' + level[1] + '">●</span> ' + level[0];
    $('status').textContent = 'Live from USGS, last ' + DAYS + ' days, loaded ' + new Date().toLocaleString() + '. A typical 30 days since 2015 has about ' + bs['0.5'] + ' quakes of any size (9 in 10 months have ' + bs['0.9'] + ' or fewer).';
    f.slice().reverse().forEach(function (x) {
      var p = x.properties, c = x.geometry.coordinates;
      L.circleMarker([c[1], c[0]], { radius: r(p.mag), color: '#ffffff', weight: 1, fillColor: ageColor(p.time), fillOpacity: 0.95 })
        .bindPopup('<b>M' + p.mag.toFixed(1) + '</b> · ' + new Date(p.time).toLocaleString() + '<br>' + p.place + '<br>Depth ' + c[2].toFixed(1) + ' km · <a href="' + p.url + '" target="_blank" rel="noopener">USGS event page</a>').addTo(live);
    });
    // latest list
    var lh = '';
    f.slice(0, 15).forEach(function (x) { var p = x.properties; lh += '<div><b>M' + p.mag.toFixed(1) + '</b> ' + p.place + ' <span>' + ago(p.time) + ', ' + x.geometry.coordinates[2].toFixed(1) + ' km deep</span></div>'; });
    $('latest').innerHTML = lh || 'No earthquakes in the last ' + DAYS + ' days.';
    // daily bars
    var box = $('c-daily'), W = 760, H = 200, pd = { l: 34, r: 8, t: 10, b: 24 };
    var counts = [], t0 = new Date(); t0.setHours(0, 0, 0, 0);
    for (var i = DAYS - 1; i >= 0; i--) counts.push({ d: new Date(t0.getTime() - i * 864e5), n: 0 });
    f.forEach(function (x) { var k = Math.floor((x.properties.time - (t0.getTime() - (DAYS - 1) * 864e5)) / 864e5); if (k >= 0 && k < DAYS) counts[k].n++; });
    var max = Math.max(5, Math.max.apply(null, counts.map(function (c) { return c.n; }))), step = max > 40 ? 20 : max > 20 ? 10 : 5, top = Math.ceil(max / step) * step;
    var Y = function (v) { return H - pd.b - v / top * (H - pd.t - pd.b); }, bw = (W - pd.l - pd.r) / DAYS;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Earthquakes per day, last 30 days' }, box);
    for (var g = 0; g <= top; g += step) { el('line', { x1: pd.l, x2: W - pd.r, y1: Y(g), y2: Y(g), stroke: '#e6e8eb' }, svg); var tt = el('text', { x: pd.l - 6, y: Y(g) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#5b6470' }, svg); tt.textContent = g; }
    var typical = bs['0.5'] / 30;
    el('line', { x1: pd.l, x2: W - pd.r, y1: Y(typical), y2: Y(typical), stroke: '#1f2328', 'stroke-dasharray': '4 3' }, svg);
    $('daily-note').textContent = 'Dashed line: a typical day since 2015, about ' + typical.toFixed(1) + ' earthquakes (the median 30-day count divided by 30). Hover a bar for the count.';
    counts.forEach(function (c, i) {
      var x = pd.l + i * bw + 2;
      if (c.n) el('rect', { x: x, width: bw - 4, y: Y(c.n), height: Y(0) - Y(c.n), fill: '#f47230', rx: 2 }, svg);
      if (i % 5 === 4 || i === DAYS - 1) { var lb = el('text', { x: x + (bw - 4) / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#5b6470' }, svg); lb.textContent = (c.d.getMonth() + 1) + '/' + c.d.getDate(); }
      var hit = el('rect', { x: pd.l + i * bw, width: bw, y: pd.t, height: H - pd.t - pd.b, fill: 'transparent' }, svg);
      hit.addEventListener('mouseenter', function () { $('daily-read').textContent = c.d.toDateString() + ': ' + c.n + ' earthquake' + (c.n === 1 ? '' : 's'); });
      hit.addEventListener('mouseleave', function () { $('daily-read').textContent = ''; });
    });
  }
})();
