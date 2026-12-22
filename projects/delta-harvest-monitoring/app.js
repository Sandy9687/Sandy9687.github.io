(function () {
  'use strict';
  var D = window.HD;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var k1 = function (v) { return (v / 1000).toFixed(1) + 'k'; };
  var f1 = function (v) { return (+v).toFixed(1); };
  var pc = function (v) { return Math.round(100 * v) + '%'; };
  var F = D.fia, all = F['All harvest'], rep = F['Stand-replacing harvest'], par = F['Partial harvest'];
  var cy = D.compare_years;

  $('s-gfc').textContent = k1(D.gfc_rate) + ' ac/yr';
  $('s-gfc-t').textContent = 'of Delta forest loss recorded by Global Forest Change, ' + cy[0] + ' to ' + cy[1] + ' average';
  $('s-fia').textContent = k1(all.acres_per_year) + ' ac/yr';
  $('s-fia-t').textContent = 'harvested, by FIA ground records (90% interval ' + k1(all.ci90_low) + ' to ' + k1(all.ci90_high) + '); ' + pc(par.acres_per_year / all.acres_per_year) + ' of it partial cuts';
  $('s-share').textContent = pc(D.gfc_rate / all.acres_per_year);
  $('s-share-t').textContent = 'the satellite loss rate as a share of FIA\u2019s harvest rate. It records far more than FIA\u2019s stand-replacing harvest, but far less than all harvest';
  var s2 = D.s2_years, s2tot = 0, s2only = 0;
  s2.forEach(function (r) { s2tot += r.acres; s2only += r.acres_not_in_gfc; });
  $('s-s2').textContent = pc(s2only / s2tot);
  $('s-s2-t').textContent = 'of the forest drop Sentinel-2 flagged in the ' + D.focus_county + ' County focus area, 2019 to 2024, was missing from Global Forest Change (' + n0(s2only) + ' acres)';

  // comparison table
  var h = '<thead><tr><th>Source</th><th style="text-align:right">Acres/yr</th><th style="text-align:right">90% interval</th></tr></thead><tbody>';
  h += '<tr><td>Global Forest Change loss, ' + cy[0] + '-' + cy[1] + ' mean</td><td style="text-align:right">' + n0(D.gfc_rate) + '</td><td></td></tr>';
  [['FIA: all harvest', all], ['FIA: stand-replacing', rep], ['FIA: partial', par],
   ['FIA: weather damage', F['Disturbance: Weather (wind, ice, flood)']], ['FIA: fire', F['Disturbance: Fire']]].forEach(function (r) {
    h += '<tr><td>' + r[0] + '</td><td style="text-align:right">' + n0(r[1].acres_per_year) + '</td><td style="text-align:right">' + n0(Math.max(0, r[1].ci90_low)) + ' to ' + n0(r[1].ci90_high) + '</td></tr>';
  });
  $('cmp-tbl').innerHTML = h + '</tbody>';
  $('cmp-note').textContent = 'FIA: ' + D.fia_n.conditions + ' forested conditions on Delta plots measured 2021 to 2025, ' + D.fia_n.cut + ' with a cutting record (' + D.fia_n.replacing + ' stand-replacing), over an average ' + f1(D.fia_n.period) + '-year period. Forest base: ' + (all.forest_acres / 1e6).toFixed(2) + ' million acres by FIA, ' + (D.delta_forest_2000_ac / 1e6).toFixed(2) + ' million by tree cover in 2000.';

  h = '<thead><tr><th>Patch size</th><th style="text-align:right">Patches</th><th style="text-align:right">Acres</th><th style="text-align:right">Share of area</th></tr></thead><tbody>';
  D.patches.forEach(function (r) { h += '<tr><td>' + r.size_class + '</td><td style="text-align:right">' + n0(r.patches) + '</td><td style="text-align:right">' + n0(r.acres) + '</td><td style="text-align:right">' + pc(r.share_of_area) + '</td></tr>'; });
  $('patch-tbl').innerHTML = h + '</tbody>';

  h = '<thead><tr><th>Year</th><th style="text-align:right">Sentinel-2 patches</th><th style="text-align:right">Acres</th><th style="text-align:right">Also in GFC</th><th style="text-align:right">Sentinel-2 only</th><th style="text-align:right">GFC loss</th></tr></thead><tbody>';
  s2.forEach(function (r) { h += '<tr><td>' + r.year + '</td><td style="text-align:right">' + r.patches + '</td><td style="text-align:right">' + n0(r.acres) + '</td><td style="text-align:right">' + n0(r.acres_in_gfc) + '</td><td style="text-align:right">' + n0(r.acres_not_in_gfc) + '</td><td style="text-align:right">' + n0(r.gfc_loss_acres) + '</td></tr>'; });
  $('s2-tbl').innerHTML = h + '</tbody>';

  // county table
  var cs = D.counties.features.map(function (f) { return f.properties; }).sort(function (a, b) { return b.loss_pct_per_year - a.loss_pct_per_year; });
  h = '<thead><tr><th>County</th><th style="text-align:right">Forest 2000 (ac)</th><th style="text-align:right">Loss 2016-24 (ac)</th><th style="text-align:right">%/yr</th></tr></thead><tbody>';
  cs.forEach(function (p) { h += '<tr data-n="' + p.NAME + '"><td>' + p.NAME + '</td><td style="text-align:right">' + n0(p.forest_2000_ac) + '</td><td style="text-align:right">' + n0(p.loss_2016_2024_ac) + '</td><td style="text-align:right">' + f1(p.loss_pct_per_year) + '</td></tr>'; });
  $('cty-tbl').innerHTML = h + '</tbody>';

  var big = D.patches.filter(function (r) { return r.size_class === '40 ac and over'; })[0];
  $('t1').innerHTML = '<b>The global product records about ' + pc(D.gfc_rate / all.acres_per_year) + ' of the harvested area.</b> Global Forest Change shows ' + n0(D.gfc_rate) + ' acres of Delta forest lost a year from ' + cy[0] + ' to ' + cy[1] + '. FIA crews found ' + n0(all.acres_per_year) + ' acres a year harvested (90% interval ' + n0(all.ci90_low) + ' to ' + n0(all.ci90_high) + '), about 1% of the forest each year. Only ' + n0(rep.acres_per_year) + ' acres of that were stand-replacing. The satellite loss is more than that, because it also counts storms, flooding and clearing (FIA crews logged about ' + n0(F['Disturbance: Weather (wind, ice, flood)'].acres_per_year) + ' acres a year of weather damage). So satellite loss is not a harvest count in either direction.';
  $('t2').innerHTML = '<b>Most satellite loss is in large patches, concentrated in the southwest.</b> ' + pc(big.share_of_area) + ' of the 2016 to 2024 loss area is in patches of 40 acres or more, the size of commercial clearcuts. ' + cs[0].NAME + ' and ' + cs[1].NAME + ' counties lose the largest share of their forest each year (' + f1(cs[0].loss_pct_per_year) + '% and ' + f1(cs[1].loss_pct_per_year) + '%). ' + cs[0].NAME + ' County, on the Delta\u2019s western edge, loses forest at about twice the rate of any other county; its aerial photos show pine plantations next to the hardwoods.';
  $('t3').innerHTML = '<b>A yearly Sentinel-2 index finds some of the partial cuts, but not most.</b> In the ' + D.focus_county + ' County focus area, Sentinel-2 flagged ' + n0(s2tot) + ' acres of canopy drop from 2019 to 2024. ' + pc(1 - s2only / s2tot) + ' of it Global Forest Change also records, and ' + n0(s2only) + ' acres it does not. In aerial photos, the four largest of those extra patches show thinned canopy, skid trails and log landings: partial harvests. That is still far less than FIA\u2019s partial-harvest rate implies, because a light thinning can close over within one growing season. Monitoring a carbon project for partial cutting needs more than a global loss layer: denser time series, finer imagery, or repeat lidar over the project itself.';

  // map
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 17, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.topo.addTo(map);
  $('bsel').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.k === 'topo'); });
  var lb = D.loss_bounds, fb = D.focus_bounds, ff = D.focus;
  var ovs = L.layerGroup([
    L.imageOverlay('data/loss_periods.png', [[lb[1], lb[0]], [lb[3], lb[2]]], { opacity: 0.95 }),
    L.imageOverlay('data/s2_focus.png', [[fb[1], fb[0]], [fb[3], fb[2]]], { opacity: 1 })
  ]).addTo(map);
  var focusBox = [[ff[1], ff[0]], [ff[3], ff[2]]];
  L.rectangle(focusBox, { color: '#1b1f24', weight: 2, fill: false }).addTo(map);
  var layers = {};
  var gj = L.geoJSON(D.counties, {
    style: { color: '#5b6470', weight: 1, fill: true, fillOpacity: 0 },
    onEachFeature: function (f, l) {
      var p = f.properties; layers[p.NAME] = l;
      l.bindPopup('<b>' + p.NAME + ' County</b><br>Forest 2000: ' + n0(p.forest_2000_ac) + ' ac<br>Loss 2016-2024: ' + n0(p.loss_2016_2024_ac) + ' ac (' + f1(p.loss_pct_per_year) + '%/yr)');
    }
  }).addTo(map);
  map.fitBounds(gj.getBounds(), { padding: [6, 6] });
  $('cty-tbl').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-n]'); if (!tr) return;
    [].forEach.call(this.querySelectorAll('tr'), function (r) { r.classList.toggle('sel', r === tr); });
    var l = layers[tr.dataset.n]; map.fitBounds(l.getBounds()); l.openPopup();
  });
  $('go-focus').addEventListener('click', function () { map.fitBounds(focusBox); });
  $('bsel').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === bt); });
    map.removeLayer(cur); cur = base[bt.dataset.k].addTo(map); cur.bringToBack();
  });
  $('ovl').addEventListener('change', function () { if (this.checked) ovs.addTo(map); else map.removeLayer(ovs); });
})();
