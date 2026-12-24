(function () {
  var D = window.LLH, S = D.summary;
  function pct(v, d) { return (v * 100).toFixed(d === undefined ? 1 : d) + '%'; }

  // ---------- map ----------
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true, maxZoom: 19 });
  var imagery = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 16, attribution: 'USGS The National Map' });
  var topo = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 16, attribution: 'USGS The National Map' });
  topo.addTo(map);
  var city = L.geoJSON(D.city, { style: { color: '#191919', weight: 1.2, fill: false }, interactive: false }).addTo(map);
  map.fitBounds(city.getBounds(), { padding: [6, 6] });

  var HB = [4, 6, 10, 15], HC = ['#cce3fd', '#84b9f3', '#338ced', '#1b64be', '#0e3d7e'];
  function hcol(h) { for (var i = 0; i < HB.length; i++) if (h < HB[i]) return HC[i]; return HC[4]; }
  function f1(v) { return v === null || v === undefined ? 'none' : v.toFixed(1) + ' m'; }
  var bld = L.geoJSON(D.buildings, {
    style: function (f) {
      var p = f.properties;
      return p.raised ? { color: '#ffffff', weight: 0.4, fillColor: hcol(p.h_med), fillOpacity: 0.95 }
                      : { color: '#f47230', weight: 1.2, fillOpacity: 0, dashArray: '2 2' };
    },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindTooltip(p.raised
        ? '<b>Roof height ' + f1(p.h_med) + '</b><br>Highest part ' + f1(p.h_p95) + '<br>Microsoft estimate ' + f1(p.ms_h)
        : '<b>No raised structure in the 2020 lidar</b><br>Built later, or not a building<br>Microsoft estimate ' + f1(p.ms_h), { sticky: true });
    }
  });
  var b = S.canopy_png_bounds;
  var canopy = L.imageOverlay('data/canopy.png', b, { opacity: 1, interactive: false });
  var BGB = [2, 4, 6, 10], BGC = ['#e5f5e0', '#a1d99b', '#74c476', '#31a354', '#006d2c'];
  function gcol(v) { for (var i = 0; i < BGB.length; i++) if (v < BGB[i]) return BGC[i]; return BGC[4]; }
  var bg = L.geoJSON(D.bg, {
    style: function (f) {
      var p = f.properties, small = p.city_m2 < 250000;
      return { color: '#ffffff', weight: 1, fillColor: small ? '#e7e7e7' : gcol(p.canopy_pct), fillOpacity: 0.85 };
    },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindTooltip('<b>Block group ' + p.GEOID + '</b><br>' + (p.city_m2 < 250000 ? 'Under 0.25 km² inside the city' :
        'Tree canopy ' + p.canopy_pct.toFixed(1) + '% of ' + (p.city_m2 / 1e6).toFixed(2) + ' km² in the city'), { sticky: true });
    }
  });

  var legend = document.getElementById('legend');
  function sw(c, t, extra) { return '<span><i style="background:' + c + (extra || '') + '"></i>' + t + '</span>'; }
  function setView() {
    var v = document.getElementById('view').value;
    [bld, canopy, bg].forEach(function (l) { map.removeLayer(l); });
    if (v === 'bld') { bld.addTo(map); }
    if (v === 'canopy') { canopy.addTo(map); }
    if (v === 'both') { canopy.addTo(map); bld.addTo(map); }
    if (v === 'bg') { bg.addTo(map); }
    city.bringToFront();
    var h = '';
    if (v === 'bld' || v === 'both') {
      h += sw(HC[0], 'Under 4 m') + sw(HC[1], '4 to 6 m') + sw(HC[2], '6 to 10 m') + sw(HC[3], '10 to 15 m') + sw(HC[4], '15 m and up') +
           sw('transparent', 'No raised structure in 2020', ';border:1.5px dashed #f47230');
    }
    if (v === 'canopy' || v === 'both') {
      h += sw('#c7e9c0', 'Canopy 3 to 6 m') + sw('#74c476', '6 to 10 m') + sw('#31a354', '10 to 15 m') + sw('#006d2c', '15 m and up');
    }
    if (v === 'bg') {
      h += sw(BGC[0], '0 to 2%') + sw(BGC[1], '2 to 4%') + sw(BGC[2], '4 to 6%') + sw(BGC[3], '6 to 10%') + sw(BGC[4], '10% and up') + sw('#e7e7e7', 'Under 0.25 km² in the city');
    }
    legend.innerHTML = h;
  }
  document.getElementById('view').addEventListener('change', setView);
  document.getElementById('base').addEventListener('change', function (e) {
    if (e.target.value === 'imagery') { map.removeLayer(topo); imagery.addTo(map); } else { map.removeLayer(imagery); topo.addTo(map); }
    imagery.bringToBack(); topo.bringToBack();
  });
  setView();

  // ---------- building height histogram (interactive SVG) ----------
  var hist = S.height_hist_1m, W = 720, H = 240, m = { l: 48, r: 12, t: 12, b: 36 };
  var max = Math.max.apply(null, hist), bw = (W - m.l - m.r) / hist.length;
  var yT = Math.ceil(max / 1000) * 1000;
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bar chart of buildings by median roof height in 1 metre steps">';
  for (var g = 0; g <= yT; g += 1000) {
    var y = m.t + (H - m.t - m.b) * (1 - g / yT);
    s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '" stroke="#e7e7e7"/>' +
         '<text x="' + (m.l - 6) + '" y="' + (y + 4) + '" font-size="11" fill="#666" text-anchor="end">' + g.toLocaleString() + '</text>';
  }
  hist.forEach(function (n, i) {
    var x = m.l + i * bw, hh = (H - m.t - m.b) * n / yT, y = H - m.b - hh;
    s += '<rect x="' + (x + 1) + '" y="' + y + '" width="' + (bw - 2) + '" height="' + Math.max(hh, 0) + '" rx="2" fill="#338ced"/>' +
         '<rect class="hit" data-i="' + i + '" x="' + x + '" y="' + m.t + '" width="' + bw + '" height="' + (H - m.t - m.b) + '" fill="transparent"/>';
    if (i % 5 === 0) s += '<text x="' + x + '" y="' + (H - m.b + 16) + '" font-size="11" fill="#666" text-anchor="middle">' + i + '</text>';
  });
  s += '<text x="' + (m.l + hist.length * bw) + '" y="' + (H - m.b + 16) + '" font-size="11" fill="#666" text-anchor="middle">30</text>';
  s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (H - m.b) + '" y2="' + (H - m.b) + '" stroke="#c2c2c2"/>';
  s += '<text x="' + ((W + m.l) / 2) + '" y="' + (H - 4) + '" font-size="11.5" fill="#666" text-anchor="middle">Median roof height above ground (m); the last bar includes everything 29 m and up</text></svg>';
  var ch = document.getElementById('c-hist'); ch.innerHTML = s;
  var rd = document.getElementById('hist-read');
  ch.querySelectorAll('.hit').forEach(function (r) {
    r.addEventListener('mouseenter', function () {
      var i = +r.getAttribute('data-i');
      rd.textContent = i + ' to ' + (i + 1) + ' m: ' + hist[i].toLocaleString() + ' buildings';
      r.setAttribute('fill', 'rgba(25,25,25,.06)');
    });
    r.addEventListener('mouseleave', function () { r.setAttribute('fill', 'transparent'); });
  });

  // ---------- block group table ----------
  var rows = D.bg.features.map(function (f) { return f.properties; }).filter(function (p) { return p.city_m2 >= 250000; })
    .sort(function (a, b) { return b.canopy_pct - a.canopy_pct; });
  var t = '<thead><tr><th>Block group</th><th style="text-align:right">Area in city (km²)</th><th style="text-align:right">Tree canopy</th></tr></thead><tbody>';
  rows.forEach(function (p) {
    t += '<tr><td>' + p.GEOID + '</td><td style="text-align:right">' + (p.city_m2 / 1e6).toFixed(2) + '</td><td style="text-align:right">' + p.canopy_pct.toFixed(1) + '%</td></tr>';
  });
  document.getElementById('tbl').innerHTML = t + '</tbody>';
})();
