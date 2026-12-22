(function () {
  'use strict';
  var D = window.FC;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var f1 = function (v) { return (+v).toFixed(1); };
  var reg = {}; D.regions.forEach(function (r) { reg[r.region] = r; });
  var sc = D.scenarios;
  var dl = reg.Delta, rest = reg['Rest of state'];
  var priv = D.delta_owners.filter(function (r) { return r.owner === 'Private'; })[0];
  var pub = D.delta_owners.filter(function (r) { return r.owner === 'Public'; })[0];

  // headline numbers
  $('s-delta').textContent = f1(dl.carbon_Mt) + ' Mt C';
  $('s-delta-t').textContent = 'in live trees on the Delta\u2019s ' + f1(dl.forest_acres / 1e6) + ' million forest acres (\u00b1' + f1(dl.carbon_pct_se) + '%), about ' + n0(dl.carbon_MtCO2e) + ' million tonnes CO2e';
  $('s-dens').textContent = f1(dl.t_per_acre) + ' t/ac';
  $('s-dens-t').textContent = 'carbon per forest acre in the Delta, against ' + f1(rest.t_per_acre) + ' in the rest of Arkansas';
  $('s-diff').textContent = '+' + Math.round(sc.diff_mean) + ' t CO2e';
  $('s-diff-t').textContent = 'per acre, 100-year average, extended rotation over the diameter-limit baseline (90% interval ' + Math.round(sc.diff_ci90[0]) + ' to ' + Math.round(sc.diff_ci90[1]) + ')';
  $('s-runs').textContent = n0(sc.stands * 3) + ' runs';
  $('s-runs-t').textContent = 'of the Forest Vegetation Simulator: ' + sc.stands + ' real FIA stands representing ' + f1(sc.acres_represented / 1e6) + ' million acres, three prescriptions each';

  var big = D.delta_types.slice().sort(function (a, b) { return b.carbon_Mt - a.carbon_Mt; })[0];
  var grp = D.scenario_by_group.filter(function (r) { return r.stands >= 10; }).sort(function (a, b) { return b.diff - a.diff; });
  $('t1').innerHTML = '<b>The Delta is Arkansas\u2019s densest forest carbon, but a small share of the total.</b> Its forests hold ' + f1(dl.t_per_acre) + ' tonnes of carbon per acre in live trees, more than the ' + f1(rest.t_per_acre) + ' of the rest of the state, yet they are only ' + Math.round(100 * dl.forest_acres / reg.Arkansas.forest_acres) + '% of Arkansas\u2019s forest and ' + Math.round(100 * dl.carbon_Mt / reg.Arkansas.carbon_Mt) + '% of its ' + n0(reg.Arkansas.carbon_Mt) + ' million tonnes. ' + big.group + ' forests alone hold ' + f1(big.carbon_Mt) + ' million tonnes, ' + Math.round(100 * big.carbon_Mt / dl.carbon_Mt) + '% of the Delta total.';
  $('t2').innerHTML = '<b>Most Delta forest is private, and it carries less carbon per acre than public land.</b> Private owners hold ' + f1(priv.forest_acres / 1e6) + ' million of the ' + f1(dl.forest_acres / 1e6) + ' million forest acres, at ' + f1(priv.t_per_acre) + ' tonnes per acre against ' + f1(pub.t_per_acre) + ' on public land. That gap is the room an improved forest management project works in.';
  $('t3').innerHTML = '<b>A longer rotation keeps about ' + Math.round(sc.diff_mean) + ' more tonnes of CO2e per acre on average over 100 years.</b> The average stand starts at ' + Math.round(sc.start_t_co2e_per_acre) + ' t CO2e per acre. Under the diameter-limit baseline it averages ' + Math.round(sc.avg100_baseline) + ' over the century; under the extended rotation, ' + Math.round(sc.avg100_extended) + '; left uncut, ' + Math.round(sc.avg100_growth_only) + '. The gain is largest in ' + grp[0].group.toLowerCase() + ' stands (' + Math.round(grp[0].diff) + ') and smallest in ' + grp[grp.length - 1].group.toLowerCase() + ' (' + Math.round(grp[grp.length - 1].diff) + '). The 90% interval is \u00b1' + f1(sc.uncertainty_pct) + '% of the mean, inside the \u00b110% that ACR allows before it deducts credits, so no deduction would apply here.';

  // sortable table helper
  function table(id, cols, rows, onRow) {
    var el = $(id), key = null, asc = true;
    function draw() {
      var r = rows.slice();
      if (key !== null) r.sort(function (a, b) { var x = a[key], y = b[key]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      el.innerHTML = '<thead><tr>' + cols.map(function (c, i) { return '<th data-i="' + i + '" style="cursor:pointer;' + (c.num ? 'text-align:right' : '') + '">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.map(function (row, i) { return '<tr data-r="' + rows.indexOf(row) + '">' + cols.map(function (c) { return '<td' + (c.num ? ' style="text-align:right"' : '') + '>' + c.f(row) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
      Array.prototype.forEach.call(el.querySelectorAll('th'), function (th) {
        th.onclick = function () { var k = cols[+th.getAttribute('data-i')].k; if (key === k) asc = !asc; else { key = k; asc = false; } draw(); };
      });
      if (onRow) Array.prototype.forEach.call(el.querySelectorAll('tbody tr'), function (tr) { tr.onclick = function () { onRow(rows[+tr.getAttribute('data-r')], tr); }; });
    }
    draw();
  }

  table('type-tbl', [
    { t: 'Forest type', k: 'group', f: function (r) { return r.group; } },
    { t: 'Plots', k: 'plots', num: 1, f: function (r) { return r.plots; } },
    { t: 'Forest acres', k: 'forest_acres', num: 1, f: function (r) { return n0(r.forest_acres); } },
    { t: 'Carbon (Mt C)', k: 'carbon_Mt', num: 1, f: function (r) { return f1(r.carbon_Mt) + ' \u00b1 ' + f1(r.carbon_Mt_se); } },
    { t: 't C per acre', k: 't_per_acre', num: 1, f: function (r) { return f1(r.t_per_acre); } }
  ], D.delta_types.filter(function (r) { return r.group !== 'Nonstocked'; }));

  table('scen-tbl', [
    { t: 'Forest type', k: 'group', f: function (r) { return r.group; } },
    { t: 'Stands', k: 'stands', num: 1, f: function (r) { return r.stands; } },
    { t: 'Baseline', k: 'baseline', num: 1, f: function (r) { return Math.round(r.baseline); } },
    { t: 'Extended', k: 'extended', num: 1, f: function (r) { return Math.round(r.extended); } },
    { t: 'No harvest', k: 'growth_only', num: 1, f: function (r) { return Math.round(r.growth_only); } },
    { t: 'Gain', k: 'diff', num: 1, f: function (r) { return '<b>+' + Math.round(r.diff) + '</b>'; } }
  ], D.scenario_by_group);

  table('db-tbl', [
    { t: 'Table', k: 'table', f: function (r) { return '<code>' + r.table + '</code>'; } },
    { t: 'Rows', k: 'rows', num: 1, f: function (r) { return n0(r.rows); } }
  ], D.table_rows);
  table('qa-tbl', [
    { t: 'Check', k: 'check', f: function (r) { return r.check; } },
    { t: 'Failures', k: 'failures', num: 1, f: function (r) { return r.failures === 0 ? '0 \u2713' : r.failures; } }
  ], D.database_checks);

  // map
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  var seq = ['#e4eefb', '#bcd5f5', '#86b5ec', '#4f92e3', '#257de0', '#1b5ca6', '#123e70'];
  var SCALES = {
    t_per_acre: { bins: [0, 15, 20, 25, 30, 35, 40, 60], fmt: function (v) { return f1(v) + ' t C/ac'; }, unit: 't C per forest acre' },
    carbon_kt: { bins: [0, 2000, 4000, 6000, 8000, 10000, 13000, 30000], fmt: function (v) { return f1(v / 1000) + ' Mt C'; }, unit: 'thousand t C' },
    forest_acres: { bins: [0, 50000, 100000, 150000, 200000, 250000, 300000, 600000], fmt: function (v) { return n0(v) + ' ac'; }, unit: 'forest acres' }
  };
  var metric = 't_per_acre';
  function colour(v) { var b = SCALES[metric].bins; for (var i = b.length - 2; i >= 0; i--) if (v >= b[i]) return seq[i]; return seq[0]; }
  function tip(p) {
    return '<b>' + p.county + ' County</b>' + (p.region === 'Delta' ? ' (Delta)' : '') + '<br>' + f1(p.t_per_acre) + ' \u00b1 ' + f1(p.t_per_acre_se) + ' t C per forest acre<br>' +
      n0(p.forest_acres) + ' forest acres, ' + f1(p.carbon_kt / 1000) + ' Mt C (\u00b1' + Math.round(p.carbon_pct_se) + '%)<br>' + p.forest_plots + ' forested FIA plots';
  }
  var layer = L.geoJSON(D.counties, {
    style: function (f) { return { fillColor: colour(f.properties[metric]), fillOpacity: 0.8, color: '#fff', weight: 1, dashArray: f.properties.forest_plots < 15 ? '3 3' : null }; },
    onEachFeature: function (f, l) { l.bindTooltip(tip(f.properties), { sticky: true }); }
  }).addTo(map);
  var deltaLines = L.geoJSON({ type: 'FeatureCollection', features: D.counties.features.filter(function (f) { return f.properties.region === 'Delta'; }) },
    { style: { fill: false, color: '#1f2328', weight: 1.2, opacity: 0.7 }, interactive: false }).addTo(map);
  map.fitBounds(layer.getBounds(), { padding: [6, 6] });
  function legend() {
    var s = SCALES[metric], b = s.bins;
    $('legend').innerHTML = seq.map(function (c, i) { return '<span><i style="background:' + c + '"></i>' + (i === b.length - 2 ? b[i].toLocaleString('en-US') + '+' : b[i].toLocaleString('en-US') + '\u2013' + b[i + 1].toLocaleString('en-US')) + '</span>'; }).join('') + '<span style="color:var(--text-faint)">' + s.unit + '</span>';
  }
  function restyle() { layer.setStyle(function (f) { return { fillColor: colour(f.properties[metric]), fillOpacity: 0.8, color: '#fff', weight: 1, dashArray: f.properties.forest_plots < 15 ? '3 3' : null }; }); deltaLines.bringToFront(); legend(); }
  legend();
  Array.prototype.forEach.call(document.querySelectorAll('#msel button'), function (btn) {
    btn.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll('#msel button'), function (x) { x.classList.remove('on'); });
      btn.classList.add('on'); metric = btn.getAttribute('data-k'); restyle();
    };
  });

  var byName = {}; layer.eachLayer(function (l) { byName[l.feature.properties.county] = l; });
  var props = D.counties.features.map(function (f) { return f.properties; }).sort(function (a, b) { return a.county < b.county ? -1 : 1; });
  $('cty-count').textContent = props.length + ' counties';
  table('cty-tbl', [
    { t: 'County', k: 'county', f: function (r) { return r.county + (r.region === 'Delta' ? ' <span class="count">Delta</span>' : ''); } },
    { t: 'Plots', k: 'forest_plots', num: 1, f: function (r) { return r.forest_plots; } },
    { t: 'Forest acres', k: 'forest_acres', num: 1, f: function (r) { return n0(r.forest_acres); } },
    { t: 't C/ac', k: 't_per_acre', num: 1, f: function (r) { return f1(r.t_per_acre) + ' \u00b1 ' + f1(r.t_per_acre_se); } }
  ], props, function (r, tr) {
    Array.prototype.forEach.call(document.querySelectorAll('#cty-tbl tr.sel'), function (x) { x.classList.remove('sel'); });
    tr.classList.add('sel');
    var l = byName[r.county]; map.fitBounds(l.getBounds(), { maxZoom: 9 }); l.openTooltip(l.getBounds().getCenter());
  });
})();
