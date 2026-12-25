(function () {
  var D = window.ALC;
  function pct(v, d) { return v === null || v === undefined ? '' : (v * 100).toFixed(d === undefined ? 1 : d) + '%'; }
  function num(v) { return Math.round(v).toLocaleString(); }

  // ---------- map ----------
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, maxZoom: 15 });
  var topo = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' });
  var imagery = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' });
  topo.addTo(map);
  var cty = L.geoJSON(D.county_geo, {
    style: { color: '#191919', weight: 1.4, fill: true, fillOpacity: 0 },
    onEachFeature: function (f, l) { l.bindTooltip(f.properties.NAME, { sticky: true }); }
  }).addTo(map);
  map.fitBounds(cty.getBounds(), { padding: [6, 6] });

  var layers = {}, sel = document.getElementById('layer'), op = document.getElementById('opacity');
  D.overlays.forEach(function (o) {
    layers[o.key] = L.imageOverlay(o.file, o.bounds, { opacity: 0.85, interactive: false });
    var opt = document.createElement('option'); opt.value = o.key; opt.textContent = o.label; sel.appendChild(opt);
  });
  var cur = null;
  function show() {
    if (cur) map.removeLayer(cur);
    cur = layers[sel.value]; cur.setOpacity(op.value / 100); cur.addTo(map); cty.bringToFront();
  }
  sel.addEventListener('change', show);
  op.addEventListener('input', function () { if (cur) cur.setOpacity(op.value / 100); });
  document.getElementById('base').addEventListener('change', function (e) {
    if (e.target.value === 'imagery') { map.removeLayer(topo); imagery.addTo(map); } else { map.removeLayer(imagery); topo.addTo(map); }
    imagery.bringToBack(); topo.bringToBack();
  });
  show();
  document.getElementById('legend').innerHTML = D.classes.map(function (c) {
    return '<span><i style="background:' + c.color + '"></i>' + c.name + '</span>';
  }).join('');

  // ---------- agreement table ----------
  var bestMl = D.best_ml, bestCl = D.best_cl;
  var t = '<thead><tr><th>Map</th><th>Method</th><th class="n">vs NLCD</th><th class="n">Macro F1</th><th class="n">vs WorldCover</th><th class="n">Macro F1</th></tr></thead><tbody>';
  D.agreement.forEach(function (r) {
    var cls = r.family === 'National map' ? 'ref' : ((r.map === bestMl || r.map === bestCl) ? 'best' : '');
    t += '<tr class="' + cls + '"><td>' + r.map + '</td><td>' + r.family + '</td>' +
      '<td class="n">' + (r.vs_nlcd === null ? '' : pct(r.vs_nlcd)) + '</td><td class="n">' + (r.vs_nlcd_f1 === null ? '' : r.vs_nlcd_f1.toFixed(2)) + '</td>' +
      '<td class="n">' + (r.vs_wc === null ? '' : pct(r.vs_wc)) + '</td><td class="n">' + (r.vs_wc_f1 === null ? '' : r.vs_wc_f1.toFixed(2)) + '</td></tr>';
  });
  document.getElementById('agree-tbl').innerHTML = t + '</tbody>';

  // ---------- area table ----------
  var srcs = [D.best_ml, D.best_cl, 'NLCD 2021', 'ESA WorldCover 2021'];
  var heads = [D.best_ml, D.best_cl + ' clusters', 'NLCD 2021', 'WorldCover 2021'];
  var countyNames = D.counties.map(function (c) { return c.name; });
  function areaTable(which) {
    var rows = D.classes.map(function (c) {
      return [c].concat(srcs.map(function (s) {
        return D.areas.filter(function (a) { return a.map === s && a['class'] === c.name && (which === 'both' || a.county === which); })
          .reduce(function (acc, a) { return acc + a.km2; }, 0);
      }));
    });
    var h = '<thead><tr><th>Class (km²)</th>' + heads.map(function (x) { return '<th class="n">' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td><i class="sw" style="background:' + r[0].color + '"></i>' + r[0].name + '</td>' +
        r.slice(1).map(function (v) { return '<td class="n">' + num(v) + '</td>'; }).join('') + '</tr>';
    });
    document.getElementById('area-tbl').innerHTML = h + '</tbody>';
  }
  var seg = document.getElementById('area-seg');
  [['both', 'Both counties']].concat(countyNames.map(function (n) { return [n, n]; })).forEach(function (p, i) {
    var b = document.createElement('button'); b.textContent = p[1]; if (i === 0) b.className = 'on';
    b.addEventListener('click', function () {
      seg.querySelectorAll('button').forEach(function (x) { x.className = ''; }); b.className = 'on'; areaTable(p[0]);
    });
    seg.appendChild(b);
  });
  areaTable('both');
})();
