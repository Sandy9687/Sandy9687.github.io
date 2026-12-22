(function () {
  'use strict';
  var D = window.ARR;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var k0 = function (v) { return Math.round(v / 1000).toLocaleString('en-US') + 'k'; };
  var f1 = function (v) { return (+v).toFixed(1); };

  var steps = D.steps_acres, sk = Object.keys(steps);
  var elig = steps[sk[sk.length - 1]], county = steps[sk[0]];
  var cl = D.classes_acres, si = D.site_index, mid = si['0.5'], lo = si['0.25'], hi = si['0.75'];
  var pot = D.potential_t_co2e;
  var y = {}; D.yields.forEach(function (r) { (y[r.site_index] = y[r.site_index] || {})[r.Age] = r; });

  $('s-elig').textContent = k0(elig) + ' ac';
  $('s-elig-t').textContent = 'of farmland not forest since at least 2012, ' + Math.round(100 * elig / county) + '% of the county';
  $('s-high').textContent = k0(cl.High) + ' ac';
  $('s-high-t').textContent = 'high priority: wet, flood-prone, poor for crops, close to woods. Another ' + k0(cl.Medium) + ' acres are medium';
  $('s-blocks').textContent = D.blocks_40ac + ' blocks';
  $('s-blocks-t').textContent = 'of 40 acres or more, covering ' + k0(D.blocks_40ac_acres) + ' acres of high and medium land; the largest is ' + n0(D.largest_block_acres) + ' acres';
  $('s-co2').textContent = f1(pot['40'][mid] / 1e6) + ' Mt CO2e';
  $('s-co2-t').textContent = 'in live trees 40 years after planting the ' + k0(D.hi_block_acres) + ' high-priority acres inside blocks (site index ' + lo + ' to ' + hi + ': ' + f1(pot['40'][lo] / 1e6) + ' to ' + f1(pot['40'][hi] / 1e6) + ')';

  // funnel table
  var prev = null, h = '<thead><tr><th>Step</th><th style="text-align:right">Acres</th><th style="text-align:right">Removed</th></tr></thead><tbody>';
  sk.forEach(function (k) { h += '<tr><td>' + k + '</td><td style="text-align:right">' + n0(steps[k]) + '</td><td style="text-align:right">' + (prev === null ? '' : n0(prev - steps[k])) + '</td></tr>'; prev = steps[k]; });
  $('funnel-tbl').innerHTML = h + '</tbody>';

  var tot = cl.High + cl.Medium + cl.Low;
  h = '<thead><tr><th>Class</th><th style="text-align:right">Acres</th><th style="text-align:right">Share of eligible</th></tr></thead><tbody>';
  ['High', 'Medium', 'Low'].forEach(function (k) { h += '<tr><td>' + k + '</td><td style="text-align:right">' + n0(cl[k]) + '</td><td style="text-align:right">' + Math.round(100 * cl[k] / tot) + '%</td></tr>'; });
  $('class-tbl').innerHTML = h + '</tbody>';

  var names = { 'without hydric': 'Hydric soil', 'without flooding': 'Flooding', 'without marginal': 'Marginal for crops', 'without near_forest': 'Next to forest' };
  var all4 = D.sensitivity_high_acres['all four'];
  h = '<thead><tr><th>Factor left out</th><th style="text-align:right">High-priority acres</th><th style="text-align:right">Change</th></tr></thead><tbody>';
  h += '<tr><td><b>None (all four)</b></td><td style="text-align:right"><b>' + n0(all4) + '</b></td><td></td></tr>';
  Object.keys(names).forEach(function (k) {
    var v = D.sensitivity_high_acres[k], d = 100 * (v - all4) / all4;
    h += '<tr><td>' + names[k] + '</td><td style="text-align:right">' + n0(v) + '</td><td style="text-align:right">' + (d > 0 ? '+' : '') + Math.round(d) + '%</td></tr>';
  });
  $('sens-tbl').innerHTML = h + '</tbody>';

  // yield table with site-index switch
  var sis = Object.keys(y).map(Number).sort(function (a, b) { return a - b; });
  $('ssel').innerHTML = sis.map(function (s) { return '<button data-k="' + s + '"' + (s === mid ? ' class="on"' : '') + '>Site index ' + s + '</button>'; }).join('');
  function drawYield(s) {
    var t = '<thead><tr><th>Age</th><th style="text-align:right">Trees/ac</th><th style="text-align:right">Basal area ft\u00b2/ac</th><th style="text-align:right">Top height ft</th><th style="text-align:right">t CO2e/ac</th></tr></thead><tbody>';
    Object.keys(y[s]).map(Number).sort(function (a, b) { return a - b; }).forEach(function (a) {
      var r = y[s][a]; if (a === 0) return;
      t += '<tr><td>' + a + '</td><td style="text-align:right">' + Math.round(r.Tpa) + '</td><td style="text-align:right">' + f1(r.BA) + '</td><td style="text-align:right">' + r.TopHt + '</td><td style="text-align:right">' + f1(r.live_t_co2e_ac) + '</td></tr>';
    });
    $('yield-tbl').innerHTML = t + '</tbody>';
  }
  drawYield(mid);
  $('ssel').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); });
    drawYield(+b.dataset.k);
  });

  // findings
  var top = Object.keys(names).map(function (k) { return [names[k], D.sensitivity_high_acres[k]]; });
  var dropH = top[0][1], addF = top[1][1];
  $('t1').innerHTML = '<b>About half the county is steadily farmed land that could, by these rules, be planted.</b> Of ' + n0(county) + ' acres, ' + n0(steps[sk[1]]) + ' were never forest from 2012 to 2021, ' + n0(steps[sk[2]]) + ' were farmed in 2021 and in at least 8 of those 10 years, and ' + n0(elig) + ' were still open in 2023. Most of the Mississippi and White River bottoms on the east side are already forest, so they drop out at the first step.';
  $('t2').innerHTML = '<b>The best candidates follow old river channels and low, wet ground.</b> ' + n0(cl.High) + ' acres (' + Math.round(100 * cl.High / tot) + '% of eligible land) score high. Many follow old river channels and the edges of the remaining woods. ' + D.blocks_40ac + ' blocks of 40 acres or more hold ' + Math.round(100 * D.hi_block_acres / cl.High) + '% of the high-priority land, so most of it is not scattered. The ranking leans hardest on the hydric soil factor: without it, high-priority land falls to ' + n0(dropH) + ' acres; without flooding it rises to ' + n0(addF) + '. Those two soil layers deserve the closest field check.';
  $('t3').innerHTML = '<b>Planted oaks store little for 15 years, then pick up quickly.</b> At the median site index of ' + mid + ', FVS puts live-tree carbon at ' + f1(y[mid][20].live_t_co2e_ac) + ' t CO2e per acre at age 20 and ' + f1(y[mid][40].live_t_co2e_ac) + ' at age 40 (' + f1(y[lo][40].live_t_co2e_ac) + ' to ' + f1(y[hi][40].live_t_co2e_ac) + ' across the site-index quartiles). Over the ' + n0(D.hi_block_acres) + ' high-priority acres in blocks, that is about ' + n0(pot['20'][mid] / 1000) + ' thousand tonnes at 20 years and ' + f1(pot['40'][mid] / 1e6) + ' million at 40, before any baseline or buffer deduction. The slow start is why ARR credits arrive late and why developers look for large, well-sited blocks.';

  // map
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.img.addTo(map);
  var b = D.bounds_ll, bnd = [[b[1], b[0]], [b[3], b[2]]];
  var ov = L.imageOverlay('data/priority.png', bnd, { opacity: 0.9 }).addTo(map);
  ov.getElement && ov.on('load', function () { if (ov.getElement()) ov.getElement().style.imageRendering = 'pixelated'; });
  L.geoJSON(D.county_geojson, { style: { color: '#fff', weight: 2.5, fill: false } }).addTo(map);
  L.geoJSON(D.county_geojson, { style: { color: '#1b1f24', weight: 1.2, fill: false, dashArray: '4 3' } }).addTo(map);
  map.fitBounds(bnd, { padding: [8, 8] });
  $('bsel').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === bt); });
    map.removeLayer(cur); cur = base[bt.dataset.k].addTo(map); cur.bringToBack();
  });
  $('ovl').addEventListener('change', function () { if (this.checked) ov.addTo(map); else map.removeLayer(ov); });
})();
