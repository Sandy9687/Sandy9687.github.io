(function () {
  var D = window.RGD, Y = D.years;
  var ANOM_COL = ['#8c510a', '#bf812d', '#dfc27d', '#e7e7e7', '#a1d99b', '#41ab5d', '#006d2c'];
  var ANOM_LAB = ['20% or more below', '10 to 20% below', '4 to 10% below', 'Within 4%', '4 to 10% above', '10 to 20% above', '20% or more above'];
  var SENS_COL = ['#0e3d7e', '#1b64be', '#338ced', '#84b9f3', '#cce3fd', '#e7e7e7'];
  var SENS_LAB = ['r below -0.8', '-0.8 to -0.7', '-0.7 to -0.6', '-0.6 to -0.5', '-0.5 to -0.3', 'Weaker than -0.3'];
  var TR_COL = ['#bf812d', '#e7e7e7', '#a1d99b', '#41ab5d', '#006d2c'];
  var TR_LAB = ['Browning', 'No significant trend', 'Greening, under 0.02 per decade', '0.02 to 0.04 per decade', '0.04 or more per decade'];
  function fx(v, d) { return v === null || v === undefined ? '' : (v > 0 ? '+' : '') + v.toFixed(d === undefined ? 1 : d); }

  // ---------- map ----------
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, maxZoom: 12 });
  var topo = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' });
  var imagery = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' });
  topo.addTo(map);
  var over = {}; D.overlays.forEach(function (o) { over[o.key] = L.imageOverlay(o.file, D.bounds, { opacity: 0.9, interactive: false }); });
  var selected = null;
  var cty = L.geoJSON(D.counties, {
    style: function () { return { color: '#191919', weight: 0.8, fill: true, fillOpacity: 0 }; },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindTooltip('<b>' + p.short + ' County</b>' + (p.slope_per100 === null ? '<br>Under 100 km² of rangeland' :
        '<br>' + fx(p.slope_per100) + '% greenness per 100 drought index<br>Correlation ' + p.r.toFixed(2) + '<br>Worst summer ' + p.worst_year + ' (' + fx(p.worst_anom, 0) + '%)'), { sticky: true });
      l.on('click', function () { pick(p.GEOID); });
    }
  }).addTo(map);
  map.fitBounds(cty.getBounds(), { padding: [4, 4] });

  var mode = document.getElementById('mode'), yr = document.getElementById('year'), yrl = document.getElementById('year-label');
  yr.min = Y[0]; yr.max = Y[Y.length - 1]; yr.value = 2012;
  var cur = null;
  function legend(cols, labs) {
    document.getElementById('legend').innerHTML = cols.map(function (c, i) { return '<span><i style="background:' + c + '"></i>' + labs[i] + '</span>'; }).join('');
  }
  function show() {
    if (cur) map.removeLayer(cur);
    var m = mode.value, key = m === 'year' ? String(yr.value) : m;
    document.getElementById('year-ctl').style.display = m === 'year' ? '' : 'none';
    cur = over[key]; cur.addTo(map); cty.bringToFront();
    if (m === 'year') {
      var i = Y.indexOf(+yr.value);
      yrl.textContent = yr.value + ': rangeland ' + fx(D.state_anom[i], 0) + '%, drought index ' + Math.round(D.state_dsci[i]);
      legend(ANOM_COL, ANOM_LAB);
    } else if (m === 'sens') { legend(SENS_COL, SENS_LAB); } else { legend(TR_COL, TR_LAB); }
    drawCounty();
  }
  mode.addEventListener('change', show); yr.addEventListener('input', show);
  document.getElementById('base').addEventListener('change', function (e) {
    if (e.target.value === 'imagery') { map.removeLayer(topo); imagery.addTo(map); } else { map.removeLayer(imagery); topo.addTo(map); }
    imagery.bringToBack(); topo.bringToBack();
  });

  // ---------- county or state charts ----------
  function bars(vals, color, opts) {
    var W = 720, H = 150, m = { l: 44, r: 8, t: 10, b: 22 }, n = vals.length, bw = (W - m.l - m.r) / n;
    var lo = opts.lo, hi = opts.hi, sy = function (v) { return m.t + (H - m.t - m.b) * (hi - v) / (hi - lo); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + opts.label + '">';
    opts.ticks.forEach(function (t) {
      s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + sy(t) + '" y2="' + sy(t) + '" stroke="#e7e7e7"/><text x="' + (m.l - 6) + '" y="' + (sy(t) + 4) + '" font-size="11" fill="#666" text-anchor="end">' + t + '</text>';
    });
    vals.forEach(function (v, i) {
      var y0 = sy(Math.max(0, lo)), y1 = sy(v), x = m.l + i * bw;
      var c = typeof color === 'function' ? color(v) : color;
      var hl = (+yr.value === Y[i] && mode.value === 'year') ? ' stroke="#191919" stroke-width="1.5"' : '';
      s += '<rect x="' + (x + 2) + '" y="' + Math.min(y0, y1) + '" width="' + (bw - 4) + '" height="' + Math.max(1, Math.abs(y1 - y0)) + '" rx="2" fill="' + c + '"' + hl + '><title>' + Y[i] + ': ' + opts.fmt(v) + '</title></rect>';
      if (Y[i] % 4 === 1) s += '<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" font-size="11" fill="#666" text-anchor="middle">' + Y[i] + '</text>';
    });
    return s + '</svg>';
  }
  function drawCounty() {
    var a, d, name;
    if (selected && D.panel[selected]) { a = D.panel[selected].anom; d = D.panel[selected].dsci; name = D.counties.features.filter(function (f) { return f.properties.GEOID === selected; })[0].properties.short + ' County'; }
    else { a = D.state_anom; d = D.state_dsci; name = 'Wyoming (all rangeland)'; }
    document.getElementById('c-name').textContent = name;
    var amax = Math.max(25, Math.ceil(Math.max.apply(null, a.map(Math.abs)) / 10) * 10);
    document.getElementById('c-anom').innerHTML = bars(a, function (v) { return v >= 0 ? '#41ab5d' : '#bf812d'; },
      { lo: -amax, hi: amax, ticks: [-amax, -amax / 2, 0, amax / 2, amax], fmt: function (v) { return fx(v) + '% greenness'; }, label: 'Greenness anomaly by year' });
    document.getElementById('c-dsci').innerHTML = bars(d, '#f47230',
      { lo: 0, hi: 500, ticks: [0, 100, 200, 300, 400, 500], fmt: function (v) { return 'drought index ' + Math.round(v); }, label: 'Drought index by year' });
  }
  function pick(g) { selected = (selected === g) ? null : g; drawCounty(); renderTable(); }
  document.getElementById('c-reset').addEventListener('click', function () { selected = null; drawCounty(); renderTable(); });

  // ---------- county table ----------
  function renderTable() {
    var rows = D.counties.features.map(function (f) { return f.properties; }).filter(function (p) { return p.slope_per100 !== null; })
      .sort(function (a, b) { return a.slope_per100 - b.slope_per100; });
    var t = '<thead><tr><th>County</th><th class="n">Rangeland km²</th><th class="n">Per 100 drought index</th><th class="n">r</th><th class="n">Worst summer</th><th class="n">Cells greening</th></tr></thead><tbody>';
    rows.forEach(function (p) {
      t += '<tr data-g="' + p.GEOID + '"' + (p.GEOID === selected ? ' class="sel"' : '') + '><td>' + p.short + '</td><td class="n">' + Math.round(p.range_km2).toLocaleString() + '</td><td class="n">' + fx(p.slope_per100) + '%</td><td class="n">' + p.r.toFixed(2) +
        '</td><td class="n">' + p.worst_year + ' (' + fx(p.worst_anom, 0) + '%)</td><td class="n">' + Math.round(p.green * 100) + '%</td></tr>';
    });
    var el = document.getElementById('cty-tbl'); el.innerHTML = t + '</tbody>';
    el.querySelectorAll('tbody tr').forEach(function (r) { r.addEventListener('click', function () { pick(r.getAttribute('data-g')); }); });
  }
  renderTable(); show();
})();
