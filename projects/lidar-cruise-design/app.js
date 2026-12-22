(function () {
  'use strict';
  var D = window.LC;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var f1 = function (v) { return (+v).toFixed(1); };
  var pc = function (v) { return Math.round(100 * v) + '%'; };
  var ds = D.designs, srs = ds['Simple random'], s4 = ds['4 lidar strata'];
  var chk = {}; D.check.forEach(function (r) { chk[r.design] = r; });
  var COL = { 1: '#c8c8c8', 2: '#257de0', 3: '#6a4ce2', 4: '#f47230' };

  $('s-pts').textContent = f1(D.first_returns / 1e6) + 'M';
  $('s-pts-t').textContent = 'lidar first returns over ' + n0(D.refuge_acres) + ' acres, ' + f1(D.returns_per_m2) + ' per square metre; median canopy height ' + f1(D.p95_median_m) + ' m';
  $('s-fit').textContent = 'R\u00b2 ' + D.model.r2_log.toFixed(2);
  $('s-fit-t').textContent = 'height explains most of the carbon on ' + D.model.plots + ' Delta FIA plots (log scale), but single plots still scatter by a factor of ' + Math.exp(D.model.sigma_log).toFixed(2);
  $('s-plots').textContent = srs + ' \u2192 ' + s4;
  $('s-plots-t').textContent = 'plots for \u00b110% at 90% confidence: simple random against 4 lidar height strata, ' + pc(1 - s4 / srs) + ' fewer';
  $('s-check').textContent = pc(chk['4 lidar strata'].within_10pct);
  $('s-check-t').textContent = 'of 2,000 simulated 78-plot cruises landed within 10% of the true mean, matching the 90% target';

  var h = '<thead><tr><th>Design</th><th style="text-align:right">Plots</th><th style="text-align:right">20 reruns</th><th style="text-align:right">Saved</th></tr></thead><tbody>';
  Object.keys(ds).forEach(function (k) {
    var sp = D.spread[k];
    h += '<tr' + (k === '4 lidar strata' ? ' style="font-weight:600"' : '') + '><td>' + k + '</td><td style="text-align:right">' + ds[k] + '</td><td style="text-align:right">' + sp.min + ' to ' + sp.max + '</td><td style="text-align:right">' + (k === 'Simple random' ? '' : pc(1 - ds[k] / srs)) + '</td></tr>';
  });
  $('design-tbl').innerHTML = h + '</tbody>';

  var b = D.strata['4'], al = D.allocs['4 lidar strata'];
  var edges = [null].concat(b).concat([null]);
  h = '<thead><tr><th>Stratum</th><th>Lidar P95 height</th><th style="text-align:right">Plots</th></tr></thead><tbody>';
  for (var i = 1; i <= 4; i++) {
    var lo = edges[i - 1], hi = edges[i];
    var rng = lo === null ? 'under ' + f1(hi) + ' m' : hi === null ? 'over ' + f1(lo) + ' m' : f1(lo) + ' to ' + f1(hi) + ' m';
    h += '<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + COL[i] + ';margin-right:8px"></i>' + i + '</td><td>' + rng + '</td><td style="text-align:right">' + al[i] + '</td></tr>';
  }
  $('strata-tbl').innerHTML = h + '</tbody>';

  h = '<thead><tr><th>Design</th><th style="text-align:right">Plots</th><th style="text-align:right">Truly within \u00b110%</th><th style="text-align:right">Reports \u00b110%</th></tr></thead><tbody>';
  D.check.forEach(function (r) {
    h += '<tr><td>' + r.design + '</td><td style="text-align:right">' + r.plots + '</td><td style="text-align:right">' + pc(r.within_10pct) + '</td><td style="text-align:right">' + pc(r.own_ci_within_10pct) + '</td></tr>';
  });
  $('check-tbl').innerHTML = h + '</tbody>';

  var half = chk['Simple random, half the plots'];
  $('t1').innerHTML = '<b>The refuge block is a tall, closed bottomland forest.</b> Of ' + n0(D.refuge_acres) + ' acres, ' + n0(D.forest_acres) + ' are forest by the lidar (95th percentile height of 5 m or more and 30% cover). The median canopy is ' + f1(D.p95_median_m) + ' m tall with ' + pc(D.cover_median) + ' cover. Old channels and lakes show as pale bands in the canopy model.';
  $('t2').innerHTML = '<b>Lidar strata cut the plot count by about a quarter.</b> A simple random cruise needs ' + srs + ' plots for \u00b110% at 90% confidence. Splitting the block into 4 height strata and putting more plots where carbon varies most brings that to ' + s4 + '. Going to 5 strata saves only ' + (s4 - ds['5 lidar strata']) + ' more, so 3 or 4 strata capture most of the gain. The saving is modest here because the block is fairly uniform and carbon scatters widely at any given height.';
  $('t3').innerHTML = '<b>Size the cruise with a margin.</b> Over 2,000 simulated cruises, every design sized by the formula hit the target about 91% of the time, as it should. But a cruise sized exactly at the formula only <i>reports</i> \u00b110% from its own plots about ' + pc(chk['4 lidar strata'].own_ci_within_10pct) + ' of the time, because its own estimate of the spread varies. A cruise with half the plots almost never does (' + pc(half.own_ci_within_10pct) + '). So a real cruise is usually planned with some extra plots over the formula, to lower the chance of an uncertainty deduction.';

  // map
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.img.addTo(map);
  var bl = D.bounds_ll, bnd = [[bl[1], bl[0]], [bl[3], bl[2]]];
  var ov = L.imageOverlay('data/chm.png', bnd, { opacity: 0.9 }).addTo(map);
  L.rectangle(bnd, { color: '#fff', weight: 2, fill: false }).addTo(map);
  var pts = L.layerGroup().addTo(map);
  D.plots.forEach(function (p) {
    L.circleMarker([p.lat, p.lon], { radius: 5, color: '#fff', weight: 1.5, fillColor: COL[p.stratum], fillOpacity: 1 })
      .bindPopup('Stratum ' + p.stratum + '<br>Lidar P95 height ' + f1(p.p95_m) + ' m').addTo(pts);
  });
  map.fitBounds(bnd, { padding: [10, 10] });
  $('legend').innerHTML = [1, 2, 3, 4].map(function (i) { return '<span><i class="dot" style="background:' + COL[i] + '"></i>Stratum ' + i + ' (' + al[i] + ' plots)</span>'; }).join('') +
    '<span><i style="background:linear-gradient(90deg,#f2f2f2,#a6dcc9,#2a9d78,#0b5d43)"></i>Canopy height 0 to 45 m</span>';
  $('bsel').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === bt); });
    map.removeLayer(cur); cur = base[bt.dataset.k].addTo(map); cur.bringToBack();
  });
  $('ovl').addEventListener('change', function () { if (this.checked) ov.addTo(map); else map.removeLayer(ov); });
})();
