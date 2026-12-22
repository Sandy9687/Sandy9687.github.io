(function () {
  'use strict';
  var D = window.LP;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return v == null ? '' : Math.round(v).toLocaleString('en-US'); };
  var k1 = function (v) { return (v / 1000).toFixed(1) + 'k'; };
  var pc = function (v) { return Math.round(100 * v) + '%'; };
  var S = D.summary, C = D.county_totals, NB = D.neighbours;
  var COL = { 'IFM (forest)': '#1a8a5a', 'ARR (planting)': '#257de0', 'Both': '#8a4fd1' };

  $('s-db').textContent = n0(D.parcels_total);
  $('s-db-t').textContent = 'parcels in a spatial SQL database with keys, constraints and a spatial index; ' + n0(S.parcels_150ac) + ' are 150 acres or more';
  $('s-ifm').textContent = n0(S.ifm_candidates);
  $('s-ifm-t').textContent = 'IFM candidates holding ' + k1(S.ifm_forest_acres) + ' acres of forest, ' + pc(S.ifm_forest_acres / C.forest_acres) + ' of the county\u2019s forest';
  $('s-arr').textContent = n0(S.arr_candidates);
  $('s-arr-t').textContent = 'ARR candidates with ' + k1(S.arr_block_acres) + ' acres of block land, including ' + pc(S.arr_high_acres / C.arr_high_acres) + ' of the county\u2019s high-priority planting land';
  $('s-nb').textContent = n0(NB.small_parcels);
  $('s-nb-t').textContent = 'smaller parcels (40 to 150 acres) that touch a candidate and could join its project, adding ' + k1(NB.small_forest_ac) + ' forest and ' + k1(NB.small_block_ac) + ' block acres';

  var rules = [
    ['All candidates', 'Mapped area 150 acres or more; not tax-exempt (types E*); under half inside a refuge or FWS interest'],
    ['IFM', 'At least 100 acres of current forest, and forest at least half the parcel'],
    ['ARR', 'At least 40 acres of high or medium priority eligible farmland inside a 40+ acre block'],
    ['Ranking', 'IFM by forest acres; ARR by high-priority acres, then block acres']
  ];
  $('rule-tbl').innerHTML = '<thead><tr><th>View</th><th>Rule</th></tr></thead><tbody>' + rules.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody>';
  $('qa-tbl').innerHTML = '<thead><tr><th>Check</th><th style="text-align:right">Parcels</th></tr></thead><tbody>' + D.checks.map(function (r) { return '<tr><td>' + r.check + '</td><td style="text-align:right">' + n0(r.count) + '</td></tr>'; }).join('') + '</tbody>';

  var feats = D.candidates.features;
  var qa = {}; D.checks.forEach(function (r) { qa[r.check] = r.count; });
  var cut = feats.filter(function (f) { return f.properties.ifm_rank != null && f.properties.recent_loss_ac >= 0.25 * f.properties.gis_acres; });
  var ifmTop = feats.filter(function (f) { return f.properties.ifm_rank != null; }).length;
  $('t1').innerHTML = '<b>About one parcel in twenty is a candidate.</b> Of ' + n0(D.parcels_total) + ' parcels, ' + n0(S.parcels_150ac) + ' are 150 acres or more and ' + n0(S.private_or_taxable) + ' are taxable and mostly outside refuges. ' + n0(D.steps['IFM or ARR candidate']) + ' pass the IFM or ARR screen (' + n0(S.both) + ' pass both). The IFM candidates hold ' + pc(S.ifm_forest_acres / C.forest_acres) + ' of the county\u2019s forest and the ARR candidates ' + pc(S.arr_block_acres / C.arr_block_acres) + ' of its eligible block land, so a land team could reach most of the opportunity with a few hundred calls.';
  $('t2').innerHTML = '<b>The two project types sit in different places.</b> IFM candidates form a near-continuous belt of large forest tracts along the Mississippi River bottoms in the east. ARR candidates are scattered across the farmland of the west and south, where wet, flood-prone fields sit among productive ones. Some IFM candidates were cut recently: ' + cut.length + ' of ' + ifmTop + ' have Global Forest Change loss on a quarter or more of their area since 2016. That changes the conversation, since a young stand holds little carbon now.';
  $('t3').innerHTML = '<b>The source data need care before anyone calls.</b> The checks found ' + n0(qa['duplicate parcel IDs']) + ' duplicate parcel IDs, ' + n0(qa['overlaps over 1 acre between parcels of 40+ ac']) + ' overlaps of more than an acre between large parcels, ' + n0(qa['invalid geometries']) + ' invalid shapes, and ' + n0(qa['parcels 40+ ac whose mapped area differs from tax area by over 20%']) + ' large parcels whose mapped acres differ from their tax acres by more than 20%. None of these stops a screen, but each would mislead an acreage quote to a landowner.';

  // list
  var rows = feats.map(function (f, i) { f.properties._i = i; return f.properties; });
  rows.sort(function (a, b) { return (a.ifm_rank || 9999) - (b.ifm_rank || 9999) || (a.arr_rank || 9999) - (b.arr_rank || 9999); });
  var kind = 'all';
  function drawList() {
    var r = rows.filter(function (p) { return kind === 'all' || p.kind === kind; });
    $('list-count').textContent = '(' + r.length + ')';
    var h = '<thead><tr><th>Rank</th><th>Type</th><th>Section</th><th style="text-align:right">Acres</th><th style="text-align:right">Forest</th><th style="text-align:right">ARR high</th><th style="text-align:right">Block</th><th style="text-align:right">Recent loss</th></tr></thead><tbody>';
    r.forEach(function (p) {
      var rk = p.ifm_rank != null ? 'IFM ' + p.ifm_rank : '';
      if (p.arr_rank != null) rk += (rk ? ' / ' : '') + 'ARR ' + p.arr_rank;
      h += '<tr data-i="' + p._i + '"><td><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:' + COL[p.kind] + ';margin-right:6px"></i>' + rk + '</td><td>' + p.parceltype + '</td><td>' + p.section_str + '</td><td style="text-align:right">' + n0(p.gis_acres) + '</td><td style="text-align:right">' + n0(p.forest_ac) + '</td><td style="text-align:right">' + n0(p.arr_high_ac) + '</td><td style="text-align:right">' + n0(p.arr_block_ac) + '</td><td style="text-align:right">' + n0(p.recent_loss_ac) + '</td></tr>';
    });
    $('list-tbl').innerHTML = h + '</tbody>';
  }

  // map
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 17, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.img.addTo(map);
  var byI = {};
  var lay = L.geoJSON(D.candidates, {
    style: function (f) { return { color: '#fff', weight: 0.8, fillColor: COL[f.properties.kind], fillOpacity: 0.75 }; },
    onEachFeature: function (f, l) {
      var p = f.properties; byI[p._i] = l;
      l.bindPopup('<b>' + p.kind + '</b>' + (p.ifm_rank != null ? '<br>IFM rank ' + p.ifm_rank : '') + (p.arr_rank != null ? '<br>ARR rank ' + p.arr_rank : '') +
        '<br>Section ' + p.section_str + ' (type ' + p.parceltype + ')<br>' + n0(p.gis_acres) + ' acres mapped, ' + n0(p.taxarea) + ' tax acres' +
        '<br>Forest ' + n0(p.forest_ac) + ' ac; ARR high ' + n0(p.arr_high_ac) + ', medium ' + n0(p.arr_med_ac) + ' ac<br>Recent loss ' + n0(p.recent_loss_ac) + ' ac');
    }
  }).addTo(map);
  map.fitBounds(lay.getBounds(), { padding: [6, 6] });
  drawList();
  $('ksel').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); });
    kind = b.dataset.k; drawList();
    lay.eachLayer(function (l) { var show = kind === 'all' || l.feature.properties.kind === kind; l.setStyle({ fillOpacity: show ? 0.75 : 0, opacity: show ? 1 : 0 }); });
  });
  $('list-tbl').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-i]'); if (!tr) return;
    [].forEach.call(this.querySelectorAll('tr'), function (r) { r.classList.toggle('sel', r === tr); });
    var l = byI[tr.dataset.i]; map.fitBounds(l.getBounds(), { maxZoom: 15 }); l.openPopup();
  });
  $('bsel').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === bt); });
    map.removeLayer(cur); cur = base[bt.dataset.k].addTo(map); cur.bringToBack();
  });
})();
