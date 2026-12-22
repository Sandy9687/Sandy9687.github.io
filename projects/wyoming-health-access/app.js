(function () {
  'use strict';
  var D = window.HEALTH;
  var $ = function (id) { return document.getElementById(id); };
  var TIME = [[15, '#d3e3f7', 'under 15 min'], [30, '#9cc3ee', '15 to 30 min'], [60, '#257de0', '30 to 60 min'], [1e9, '#174f91', 'over 60 min']];
  var BEDS = [[1, '#fde3d1', 'under 1'], [2, '#f9c9a3', '1 to 2'], [3, '#f6a26b', '2 to 3'], [1e9, '#d9581a', '3 or more']];
  var MODES = {
    er: { col: 't_er', bands: TIME, title: 'Mean drive time to the nearest emergency department', fmt: function (v) { return v.toFixed(0) + ' min'; } },
    pc: { col: 't_pc', bands: TIME, title: 'Mean drive time to the nearest primary care site', fmt: function (v) { return v.toFixed(0) + ' min'; } },
    beds: { col: 'beds_per_1000', bands: BEDS, title: 'Hospital beds per 1,000 people within reach', fmt: function (v) { return v.toFixed(1); } }
  };
  var mode = 'er';
  function band(b, v) { for (var i = 0; i < b.length; i++) if (v < b[i][0]) return b[i]; return b[b.length - 1]; }

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });

  var bg = L.geoJSON(D.bgs, {
    style: function () { return { weight: 0.4, color: '#ffffff', fillOpacity: 0.72 }; },
    onEachFeature: function (f, l) {
      var p = f.properties;
      if (p.pop == null) return;
      l.bindTooltip('<b>' + p.county + ' County</b>, block group ' + p.GEOID.slice(5) + '<br>' + p.pop.toLocaleString() + ' people' +
        '<br>Emergency department: ' + p.t_er.toFixed(0) + ' min on average; ' + p.er_over30.toFixed(0) + '% of people over 30 min' +
        '<br>Primary care: ' + p.t_pc.toFixed(0) + ' min on average' +
        '<br>Beds within reach: ' + p.beds_per_1000.toFixed(1) + ' per 1,000', { sticky: true });
    }
  }).addTo(map);

  var clinics = L.layerGroup();
  D.clinics.forEach(function (c) {
    L.circleMarker([c[0], c[1]], { radius: 3.5, color: '#ffffff', weight: 1, fillColor: '#00b894', fillOpacity: 1 })
      .bindTooltip('<b>' + c[2] + '</b><br>' + c[3] + ', ' + c[4] + ' · ' + c[5]).addTo(clinics);
  });
  $('show-clinics').onchange = function () { if (this.checked) clinics.addTo(map); else map.removeLayer(clinics); hosp.eachLayer(function (l) { l.bringToFront(); }); };

  var hosp = L.layerGroup().addTo(map);
  D.hospitals.forEach(function (h) {
    var cah = h.k === 'Critical access hospital';
    L.circleMarker([h.lat, h.lon], { radius: Math.max(4, Math.sqrt(h.beds) * 1.1), color: h.er ? '#ffffff' : '#1f2328', weight: h.er ? 1.5 : 2, fillColor: h.er ? (cah ? '#f47230' : '#6a4ce2') : '#ffffff', fillOpacity: 1 })
      .bindTooltip('<b>' + h.n + '</b><br>' + h.c + ', ' + h.s + ' · ' + h.k + '<br>' + (h.beds ? h.beds + ' beds' : 'bed count not listed') + (h.er ? ', emergency department' : ', no emergency department')).addTo(hosp);
  });

  function legend() {
    var m = MODES[mode], h = '';
    m.bands.forEach(function (b) { h += '<span><i style="background:' + b[1] + '"></i>' + b[2] + '</span>'; });
    h += '<span><i class="dot" style="background:#6a4ce2"></i>Acute care hospital</span><span><i class="dot" style="background:#f47230"></i>Critical access hospital</span><span><i class="dot" style="background:#fff;border:2px solid #1f2328"></i>No emergency department</span><span><i class="dot" style="background:#00b894"></i>Clinic</span>';
    $('legend').innerHTML = h;
    $('map-title').textContent = m.title;
  }
  function update() {
    var m = MODES[mode];
    bg.eachLayer(function (l) {
      var v = l.feature.properties[m.col];
      l.setStyle(v == null ? { fillOpacity: 0 } : { fillColor: band(m.bands, v)[1], fillOpacity: 0.72 });
    });
    legend();
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { mode = b.getAttribute('data-m'); update(); }; });

  // county table
  var cols = [['county', 'County', 0], ['pop', 'People (2020)', 1], ['er_over30', 'Over 30 min to an ER', 1], ['hosp_over60', 'Over 60 min to a hospital', 1], ['pc_over30', 'Over 30 min to primary care', 1], ['beds', 'Beds per 1,000 within reach', 1]];
  var sortK = 'er_over30', asc = false;
  function table() {
    var rows = D.counties.slice().sort(function (a, b) { var x = a[sortK], y = b[sortK]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
    var h = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[1] + (c[0] === sortK ? (asc ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td>' + r.county + '</td><td style="text-align:right">' + Math.round(r.pop).toLocaleString() + '</td><td style="text-align:right">' + r.er_over30.toFixed(0) + '%</td><td style="text-align:right">' + r.hosp_over60.toFixed(0) + '%</td><td style="text-align:right">' + r.pc_over30.toFixed(0) + '%</td><td style="text-align:right">' + r.beds.toFixed(1) + '</td></tr>';
    });
    $('cty-tbl').innerHTML = h + '</tbody>';
    Array.prototype.forEach.call(document.querySelectorAll('#cty-tbl th'), function (th) {
      th.onclick = function () { var k = th.getAttribute('data-k'); if (k === sortK) asc = !asc; else { sortK = k; asc = k === 'county'; } table(); };
    });
  }
  table();
  update();
})();
