(function () {
  'use strict';
  var D = window.EN;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var pc = function (v) { return Math.round(100 * v) + '%'; };
  var R = function (v) { return '<td style="text-align:right">' + v + '</td>'; };
  var FCOL = { coal: '#5b4636', 'natural gas': '#e8823f', wind: '#257de0', solar: '#f2b705', hydroelectric: '#00a3a3', batteries: '#8a4fd1', petroleum: '#a5311c' };
  var fcol = function (s) { return FCOL[s] || '#9aa0a6'; };
  var cap = D.capacity, totCap = 0; Object.keys(cap).forEach(function (k) { totCap += cap[k]; });
  var years = Object.keys(D.coal).map(Number), coal24 = D.coal[years[years.length - 1]], coalPk = D.coal[D.coal_peak_year];
  var nearTot = 0; Object.keys(D.near_230).forEach(function (k) { nearTot += D.near_230[k]; });
  var by = D.wind.by_year, pre19 = 0; Object.keys(by).forEach(function (y) { if (+y < 2019) pre19 += by[y]; });
  var plants = D.plants.features.map(function (f) { var p = f.properties; p.lon = f.geometry.coordinates[0]; p.lat = f.geometry.coordinates[1]; return p; });

  $('s-cap').textContent = n0(totCap) + ' MW';
  $('s-cap-t').textContent = 'of generating capacity at ' + D.plants_n + ' Wyoming power plants (EIA, ' + D.period.slice(0, 4) + '), ' + pc(cap.Coal / totCap) + ' of it coal and ' + pc(cap.Wind / totCap) + ' wind';
  $('s-coal').textContent = '\u2212' + pc(1 - coal24 / coalPk);
  $('s-coal-t').textContent = 'Wyoming coal production, ' + Math.round(coalPk) + ' million tons in ' + D.coal_peak_year + ' to ' + Math.round(coal24) + ' million in ' + years[years.length - 1];
  $('s-wind').textContent = n0(D.wind.since_2019_mw) + ' MW';
  $('s-wind-t').textContent = 'of wind turbines put up since 2019, against ' + n0(pre19) + ' MW in all the years before';
  $('s-near').textContent = pc(D.near_230['under 5 km'] / nearTot);
  $('s-near-t').textContent = 'of generating capacity sits within 5 km of a 230 kV or larger line';

  // nearest plant name for junctions
  function dist(a, b, c, d) { var x = (c - a) * Math.cos((b + d) / 2 * Math.PI / 180), y = d - b; return Math.sqrt(x * x + y * y) * 111.2; }
  var crit = D.critical.features.map(function (f) {
    var p = f.properties, lon = f.geometry.coordinates[0], lat = f.geometry.coordinates[1];
    var best = null, bd = 1e9;
    plants.forEach(function (q) { var dd = dist(lon, lat, q.lon, q.lat); if (dd < bd && q.Total_MW >= 50) { bd = dd; best = q; } });
    p.lon = lon; p.lat = lat;
    p.label = p.near_plant ? (p.degree === 1 ? p.near_plant + ' (its own tie-in)' : 'Junction serving ' + p.near_plant) : (best && bd < 3 ? 'Line junction at ' + best.Plant_Name : best && bd < 40 ? 'Line junction ' + Math.round(bd) + ' km from ' + best.Plant_Name : 'Line junction');
    return p;
  });

  // map
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25, preferCanvas: true });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.topo.addTo(map);
  var state = L.geoJSON(D.state, { style: { color: '#1b1f24', weight: 1.5, fill: false }, interactive: false }).addTo(map);
  var lineSty = function (v) { return v >= 345 ? { color: '#1b1f24', weight: 3 } : v >= 230 ? { color: '#5b6470', weight: 2 } : { color: '#9aa0a6', weight: 1 }; };
  var lines = L.geoJSON(D.lines, {
    style: function (f) { return lineSty(f.properties.VOLTAGE); },
    onEachFeature: function (f, l) { l.bindPopup('<b>' + n0(f.properties.VOLTAGE) + ' kV line</b><br>' + (f.properties.OWNER || '')); }
  });
  var turb = L.layerGroup(D.turbines.map(function (t) {
    var nw = t[2] && t[2] >= 2019;
    return L.circleMarker([t[1], t[0]], { radius: 2.5, color: nw ? '#257de0' : '#9cc3ef', weight: 0, fillOpacity: 0.9 }).bindPopup('Wind turbine' + (t[2] ? ', online ' + t[2] : ''));
  }));
  var plantL = L.layerGroup(plants.slice().sort(function (a, b) { return b.Total_MW - a.Total_MW; }).map(function (p) {
    var mix = ['Coal_MW', 'NG_MW', 'Wind_MW', 'Solar_MW', 'Hydro_MW', 'Bat_MW', 'Crude_MW', 'Other_MW'].filter(function (k) { return p[k] > 0; })
      .map(function (k) { return { Coal_MW: 'coal', NG_MW: 'gas', Wind_MW: 'wind', Solar_MW: 'solar', Hydro_MW: 'hydro', Bat_MW: 'battery', Crude_MW: 'oil', Other_MW: 'other' }[k] + ' ' + n0(p[k]); }).join(', ');
    return L.circleMarker([p.lat, p.lon], { radius: Math.max(4, Math.sqrt(p.Total_MW) / 2.2), color: '#fff', weight: 1.5, fillColor: fcol(p.PrimSource), fillOpacity: 0.9 })
      .bindPopup('<b>' + p.Plant_Name + '</b><br>' + n0(p.Total_MW) + ' MW (' + mix + ')<br>' + p.Utility_Na + '<br>' + p.km_to_230kv.toFixed(1) + ' km to a 230 kV+ line');
  }));
  var mines = L.layerGroup(D.mines ? D.mines.features.map(function (f) {
    var p = f.properties, c = f.geometry.coordinates;
    return L.circleMarker([c[1], c[0]], { radius: 7, color: '#5b4636', weight: 2, fillColor: '#e6dccd', fillOpacity: 1, dashArray: '3 2' })
      .bindPopup('<b>' + p.MINE_NAME + '</b><br>' + p.MINE_TYPE + ' coal mine<br>' + (p.PRODUCTION ? n0(p.PRODUCTION) + ' short tons (EIA layer)' : ''));
  }) : []);
  var critL = L.layerGroup(crit.map(function (p, i) {
    return L.circleMarker([p.lat, p.lon], { radius: 11 - Math.min(i, 5), color: '#d7263d', weight: 3, fill: false })
      .bindPopup('<b>' + p.label + '</b><br>Removing it cuts off ' + n0(p.mw_cut_off) + ' MW<br>Lines meeting here: ' + p.degree + '<br>Betweenness: ' + p.betweenness.toFixed(3));
  }));
  var wb = state.getBounds();

  var LEG = {
    plants: '<span><i class="dot" style="background:#5b4636"></i>Coal</span><span><i class="dot" style="background:#e8823f"></i>Natural gas</span><span><i class="dot" style="background:#257de0"></i>Wind farm</span><span><i class="dot" style="background:#f2b705"></i>Solar</span><span><i class="dot" style="background:#00a3a3"></i>Hydro</span>',
    mines: '<span><i class="dot" style="background:#e6dccd;border:2px dashed #5b4636"></i>Coal mine</span>',
    turb: '<span><i class="dot" style="background:#9cc3ef"></i>Turbine before 2019</span><span><i class="dot" style="background:#257de0"></i>Turbine 2019 or later</span>',
    lines: '<span><i style="background:#9aa0a6;height:3px"></i>115-229 kV</span><span><i style="background:#5b6470;height:4px"></i>230-344 kV</span><span><i style="background:#1b1f24;height:5px"></i>345 kV and above</span>',
    crit: '<span><i class="dot" style="background:#fff;border:3px solid #d7263d"></i>Critical junction</span>'
  };

  // chapters
  var coalPl = plants.filter(function (p) { return p.Coal_MW > 0; }).sort(function (a, b) { return b.Coal_MW - a.Coal_MW; });
  var kmOrder = ['345', '220-287', '100-161', 'UNDER 100'];
  var CH = [
    { t: 'A coal state that is adding wind', lay: [lines, plantL], leg: ['plants', 'lines'], fit: wb,
      txt: 'Wyoming\u2019s ' + D.plants_n + ' power plants hold ' + n0(totCap) + ' MW. Coal is still the largest fuel at ' + n0(cap.Coal) + ' MW, but wind is close behind at ' + n0(cap.Wind) + ' MW, followed by natural gas at ' + n0(cap['Natural gas']) + ' MW. The big coal plants are Jim Bridger and Naughton in the southwest, Dave Johnston and Laramie River Station in the east, and Wyodak and Dry Fork at Gillette.',
      tbl: function () { var h = '<table class="data-table" style="width:100%"><thead><tr><th>Fuel</th><th style="text-align:right">MW</th><th style="text-align:right">Share</th></tr></thead><tbody>'; Object.keys(cap).forEach(function (k) { h += '<tr><td>' + k + '</td>' + R(n0(cap[k])) + R(pc(cap[k] / totCap)) + '</tr>'; }); return h + '</tbody></table>'; } },
    { t: 'Coal: the mines and the plants that burn it', lay: [mines, plantL], leg: ['mines', 'plants'], fit: [[43.0, -106.6], [44.9, -104.6]],
      txt: 'Wyoming\u2019s coal comes from huge surface mines in the Powder River Basin around Gillette. Production rose to ' + Math.round(coalPk) + ' million short tons in ' + D.coal_peak_year + ' and fell to ' + Math.round(coal24) + ' million in ' + years[years.length - 1] + ', ' + pc(1 - coal24 / coalPk) + ' lower, as coal plants across the country closed or switched to gas. The map shows the ' + D.coal_mines_n + ' mines in the EIA layer. Two in-state plants have already moved part of their capacity from coal to gas: EIA now lists Jim Bridger and Naughton with gas units.',
      tbl: function () { var h = '<table class="data-table" style="width:100%"><thead><tr><th>Plant with coal units</th><th style="text-align:right">Coal MW</th><th style="text-align:right">Gas MW</th></tr></thead><tbody>'; coalPl.forEach(function (p) { h += '<tr data-ll="' + p.lat + ',' + p.lon + '"><td>' + p.Plant_Name + '</td>' + R(n0(p.Coal_MW)) + R(n0(p.NG_MW)) + '</tr>'; }); return h + '</tbody></table>'; } },
    { t: 'Wind: a second building boom', lay: [turb, lines], leg: ['turb', 'lines'], fit: [[40.95, -107.8], [43.6, -104.0]],
      txt: 'The U.S. Wind Turbine Database counts ' + n0(D.wind.turbines) + ' turbines in Wyoming, ' + n0(D.wind.mw) + ' MW in ' + D.wind.projects + ' projects. ' + n0(D.wind.since_2019_mw) + ' MW of it went up in 2019 or later, twice what was built in all the years before. The new farms cluster in the southeast half of the state, close to the 230 kV lines. (The turbine count runs slightly ahead of EIA\u2019s plant list, which lags new projects by a few months.)',
      tbl: function () { var h = '<table class="data-table" style="width:100%"><thead><tr><th>Wind project</th><th style="text-align:right">MW</th><th style="text-align:right">Online</th></tr></thead><tbody>'; D.wind_projects.slice(0, 10).forEach(function (p) { h += '<tr data-ll="' + p.lat + ',' + p.lon + '"><td>' + p.p_name + '</td>' + R(n0(p.mw)) + R(p.year || '') + '</tr>'; }); return h + '</tbody></table>'; } },
    { t: 'The grid that carries it out', lay: [lines, plantL], leg: ['lines', 'plants'], fit: wb,
      txt: 'The lines matter as much as the plants. The HIFLD layer has ' + n0(D.lines_km['220-287']) + ' km of 220 to 287 kV lines and ' + n0(D.lines_km['345']) + ' km of 345 kV in the state. The 345 kV lines run from Jim Bridger west to Idaho and from Laramie River south to Colorado and east to Nebraska. ' + pc(D.near_230['under 5 km'] / nearTot) + ' of all capacity is within 5 km of a 230 kV or larger line; only ' + n0(D.near_230['20 to 50 km'] + D.near_230['over 50 km']) + ' MW is more than 20 km away.',
      tbl: function () { var h = '<table class="data-table" style="width:100%"><thead><tr><th>Line voltage</th><th style="text-align:right">km in Wyoming</th></tr></thead><tbody>'; kmOrder.forEach(function (k) { if (D.lines_km[k] != null) h += '<tr><td>' + (k === 'UNDER 100' ? 'Under 100' : k) + ' kV</td>' + R(n0(D.lines_km[k])) + '</tr>'; }); return h + '</tbody></table>'; } },
    { t: 'Weak points in the network', lay: [lines, plantL, critL], leg: ['crit', 'lines', 'plants'], fit: wb,
      txt: 'The 230 kV and above lines form a graph of ' + D.graph.nodes + ' nodes and ' + D.graph.edges + ' line segments. Removing one node at a time shows where a single failure would strand the most capacity. The worst cases are the big plants that hang off one junction: the line junction serving Jim Bridger (' + n0(crit[0].mw_cut_off) + ' MW) and Laramie River Station (' + n0(crit[2].mw_cut_off) + ' MW). Dave Johnston\u2019s junction has the highest betweenness of these, so it also carries many through-routes across the state.',
      tbl: function () { var h = '<table class="data-table" style="width:100%"><thead><tr><th>Junction</th><th style="text-align:right">MW cut off</th></tr></thead><tbody>'; crit.slice(0, 6).forEach(function (p) { h += '<tr data-ll="' + p.lat + ',' + p.lon + '"><td>' + p.label + '</td>' + R(n0(p.mw_cut_off)) + '</tr>'; }); return h + '</tbody></table>'; } }
  ];
  var all = [lines, turb, plantL, mines, critL], ch = 0;
  function show(i) {
    ch = i; var c = CH[i];
    all.forEach(function (l) { if (c.lay.indexOf(l) < 0) map.removeLayer(l); });
    c.lay.forEach(function (l) { if (!map.hasLayer(l)) l.addTo(map); });
    if (map.hasLayer(critL)) critL.eachLayer(function (m) { m.bringToFront(); });
    map.flyToBounds(c.fit, { padding: [8, 8], duration: 0.8 });
    $('ch-label').textContent = 'Chapter ' + (i + 1) + ' of ' + CH.length;
    $('map-label').textContent = c.t;
    $('ch-title').textContent = c.t;
    $('ch-text').innerHTML = '<p style="margin:0;">' + c.txt + '</p>';
    $('ch-table').innerHTML = c.tbl();
    $('legend').innerHTML = c.leg.map(function (k) { return LEG[k]; }).join('');
    [].forEach.call($('csel').children, function (b) { b.classList.toggle('on', +b.dataset.k === i); });
    $('prev').disabled = i === 0; $('next').disabled = i === CH.length - 1;
  }
  map.fitBounds(wb, { padding: [8, 8] });
  show(0);
  $('csel').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(+b.dataset.k); });
  $('prev').addEventListener('click', function () { if (ch > 0) show(ch - 1); });
  $('next').addEventListener('click', function () { if (ch < CH.length - 1) show(ch + 1); });
  function zoomRow(e) { var tr = e.target.closest('tr[data-ll]'); if (!tr) return; var ll = tr.dataset.ll.split(',').map(Number); map.flyTo(ll, 11, { duration: 0.8 }); }
  $('ch-table').addEventListener('click', zoomRow);
  $('bsel').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === bt); });
    map.removeLayer(cur); cur = base[bt.dataset.k].addTo(map); cur.bringToBack();
  });

  // network tables
  var h = '<thead><tr><th>Junction</th><th style="text-align:right">MW cut off</th><th style="text-align:right">Lines</th><th style="text-align:right">Betweenness</th></tr></thead><tbody>';
  crit.forEach(function (p) { h += '<tr data-ll="' + p.lat + ',' + p.lon + '" style="cursor:pointer"><td>' + p.label + '</td>' + R(n0(p.mw_cut_off)) + R(p.degree) + R(p.betweenness.toFixed(3)) + '</tr>'; });
  $('crit-tbl').innerHTML = h + '</tbody>';
  $('crit-tbl').addEventListener('click', function (e) { if (ch !== 4) show(4); zoomRow(e); });
  h = '<thead><tr><th>Distance to a 230 kV+ line</th><th style="text-align:right">MW</th><th style="text-align:right">Share</th></tr></thead><tbody>';
  Object.keys(D.near_230).forEach(function (k) { h += '<tr><td>' + k.charAt(0).toUpperCase() + k.slice(1) + '</td>' + R(n0(D.near_230[k])) + R(pc(D.near_230[k] / nearTot)) + '</tr>'; });
  $('near-tbl').innerHTML = h + '</tbody>';
  var g = D.graph;
  $('graph-note').textContent = 'The network: ' + g.nodes + ' nodes, ' + g.edges + ' line segments, in ' + g.pieces + ' separate pieces because of gaps in the line data. ' + D.plants.features.length + ' plants hold ' + n0(g.total_mw) + ' MW; ' + n0(g.attached_mw) + ' MW attach to the network, and ' + n0(g.base_lost_mw) + ' MW already sits outside its main piece before any node is removed.';

  var bigJ = crit.filter(function (p) { return p.degree > 1; });
  $('t1').innerHTML = '<b>Coal is shrinking, but it still anchors the grid.</b> Wyoming coal output fell ' + pc(1 - coal24 / coalPk) + ' from ' + D.coal_peak_year + ' to ' + years[years.length - 1] + '. Coal plants still hold ' + n0(cap.Coal) + ' MW, the largest share of in-state capacity, and two of them, Jim Bridger and Naughton, have already moved part of their units to natural gas.';
  $('t2').innerHTML = '<b>Wind built since 2019 equals about two-thirds of the coal fleet.</b> ' + n0(D.wind.since_2019_mw) + ' MW of turbines went up from 2019 on, more than twice the ' + n0(pre19) + ' MW built before. Most of it is in the southeast half of the state near the 230 kV lines, and across all fuels that puts ' + pc(D.near_230['under 5 km'] / nearTot) + ' of all capacity within 5 km of a high-voltage line.';
  $('t3').innerHTML = '<b>A few junctions carry the biggest plants.</b> In the line network, removing the junction that serves Jim Bridger would cut off ' + n0(bigJ[0].mw_cut_off) + ' MW, and the one for Laramie River Station ' + n0(bigJ[1].mw_cut_off) + ' MW. These are the places where a second line would add the most security. The test uses line geometry only, so it flags places worth a closer look in a real reliability study; it does not show that the system would fail.';
})();
