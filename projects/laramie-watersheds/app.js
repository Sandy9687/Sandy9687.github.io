(function () {
  'use strict';
  var D = window.SHED;
  var $ = function (id) { return document.getElementById(id); };
  var sg = function (x) { return Math.abs(x) < 0.05 ? '0.0' : (x > 0 ? '+' : '−') + Math.abs(x).toFixed(1); };
  var area = function (x) { return x < 10 ? x.toFixed(2) : x < 1000 ? x.toFixed(1) : Math.round(x).toLocaleString(); };

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);

  var nldi = L.geoJSON(D.nldi_basins, { style: { color: '#f47230', weight: 2, dashArray: '6 4', fill: false }, interactive: false }).addTo(map);
  var dem = L.geoJSON(D.dem_basins, { style: { color: '#257de0', weight: 2, fillColor: '#257de0', fillOpacity: 0.05 }, interactive: false }).addTo(map);
  var nhd = L.geoJSON(D.nhd, { style: { color: '#6a4ce2', weight: 1.2, opacity: 0.8 }, interactive: false });
  var streams = L.geoJSON(D.streams, {
    style: function (f) { var o = f.properties.order; return { color: '#174f91', weight: Math.max(0.6, (o - 1) * 0.9), opacity: 0.85 }; },
    onEachFeature: function (f, l) { l.bindTooltip('Strahler order ' + f.properties.order, { sticky: true }); }
  }).addTo(map);
  map.fitBounds(dem.getBounds(), { padding: [10, 10] });

  var gl = L.layerGroup().addTo(map);
  D.gauges.forEach(function (g, i) {
    L.circleMarker([g.lat, g.lon], { radius: 7, color: '#ffffff', weight: 2, fillColor: '#1f2328', fillOpacity: 1 })
      .bindTooltip('<b>' + g.short + '</b><br>USGS ' + g.site + '<br>Published ' + area(g.da_usgs) + ' sq mi · traced ' + area(g.da_dem) + ' sq mi (' + sg(g.diff_pct) + '%)')
      .on('click', function () { pick(i); }).addTo(gl);
  });

  function toggle(id, layer) { $(id).onchange = function () { if (this.checked) layer.addTo(map); else map.removeLayer(layer); gl.eachLayer(function (l) { l.bringToFront(); }); }; }
  toggle('t-dem', dem); toggle('t-nldi', nldi); toggle('t-str', streams); toggle('t-nhd', nhd);

  // table
  var h = '<thead><tr><th>Gauge</th><th style="text-align:right">Published (sq mi)</th><th style="text-align:right">Traced from DEM</th><th style="text-align:right">Difference</th><th style="text-align:right">Overlap with NLDI basin</th></tr></thead><tbody>';
  D.gauges.forEach(function (g, i) {
    h += '<tr data-i="' + i + '"><td>' + g.short + '<br><span class="sub">USGS ' + g.site + '</span></td><td style="text-align:right">' + area(g.da_usgs) + (g.cda_usgs ? '<br><span class="sub">' + g.cda_usgs.toLocaleString() + ' contributing</span>' : '') + '</td><td style="text-align:right">' + area(g.da_dem) + '</td><td style="text-align:right">' + sg(g.diff_pct) + '%</td><td style="text-align:right">' + Math.round(g.iou * 100) + '%</td></tr>';
  });
  $('tbl').innerHTML = h + '</tbody>';
  function pick(i) {
    var g = D.gauges[i];
    Array.prototype.forEach.call($('tbl').querySelectorAll('tbody tr'), function (tr) { tr.classList.toggle('sel', +tr.getAttribute('data-i') === i); });
    dem.eachLayer(function (l) { if (l.feature.properties.site === g.site) map.fitBounds(l.getBounds(), { padding: [20, 20] }); });
  }
  Array.prototype.forEach.call($('tbl').querySelectorAll('tbody tr'), function (tr) { tr.onclick = function () { pick(+tr.getAttribute('data-i')); document.getElementById('map').scrollIntoView({ behavior: 'smooth', block: 'center' }); }; });
  $('reset').onclick = function () { map.fitBounds(dem.getBounds(), { padding: [10, 10] }); };

  // KPIs
  var close = D.gauges.filter(function (g) { return Math.abs(g.diff_pct) <= 1.2; }).length;
  $('k-close').textContent = close + ' of ' + D.gauges.length;
  $('k-nhd').textContent = Math.round(D.agree['150'][0]) + '%';
  $('k-nhd60').textContent = Math.round(D.agree['60'][0]) + '%';
})();
