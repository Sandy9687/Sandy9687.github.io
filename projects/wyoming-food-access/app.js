(function () {
  'use strict';
  var D = window.FOOD;
  var $ = function (id) { return document.getElementById(id); };
  var TIME = [[10, '#d3e3f7', 'under 10 min'], [20, '#9cc3ee', '10 to 20 min'], [30, '#257de0', '20 to 30 min'], [1e9, '#174f91', 'over 30 min']];
  var CHG = [[-5, '#00b894', '5+ min shorter'], [5, '#e6e8eb', 'within 5 min'], [1e9, '#f47230', '5+ min longer']];
  var MODES = {
    f25: { col: 't_full25', bands: TIME, title: 'Mean drive time to the nearest full-service grocery store, 2025' },
    f05: { col: 't_full05', bands: TIME, title: 'Mean drive time to the nearest full-service grocery store, 2005' },
    chg: { col: null, bands: CHG, title: 'Change in mean drive time to a full-service store, 2005 to 2025' },
    g25: { col: 't_groc25', bands: TIME, title: 'Mean drive time to the nearest grocery store of any size, 2025' }
  };
  var mode = 'f25';
  function band(b, v) { for (var i = 0; i < b.length; i++) if (v < b[i][0]) return b[i]; return b[b.length - 1]; }
  function val(p) { return mode === 'chg' ? p.t_full25 - p.t_full05 : p[MODES[mode].col]; }

  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 15, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[40.99, -111.06], [45.01, -104.05]], { padding: [14, 14] });

  var bg = L.geoJSON(D.bgs, {
    style: function () { return { weight: 0.4, color: '#ffffff', fillOpacity: 0.72 }; },
    onEachFeature: function (f, l) {
      var p = f.properties;
      if (p.pop == null) return;
      l.bindTooltip('<b>' + p.county + ' County</b>, block group ' + p.GEOID.slice(5) + '<br>' + p.pop.toLocaleString() + ' people' +
        '<br>Full-service store: ' + p.t_full25.toFixed(0) + ' min on average (' + p.t_full05.toFixed(0) + ' in 2005)' +
        '<br>' + p.over20.toFixed(0) + '% of people more than 20 min away' +
        '<br>Any grocery store: ' + p.t_groc25.toFixed(0) + ' min' +
        '<br>Households with no vehicle: ' + p.noveh.toFixed(0) + '% · below 200% of poverty: ' + p.lowinc.toFixed(0) + '% (ACS estimates)', { sticky: true });
    }
  }).addTo(map);

  var stores = L.layerGroup().addTo(map);
  D.stores.forEach(function (s) {
    var full = ['Supermarket', 'Super Store', 'Large Grocery Store'].indexOf(s[5]) >= 0;
    L.circleMarker([s[0], s[1]], { radius: full ? 5 : 4, color: '#ffffff', weight: 1.2, fillColor: full ? '#6a4ce2' : '#f47230', fillOpacity: 1 })
      .bindTooltip('<b>' + s[2] + '</b><br>' + s[3] + ', ' + s[4] + ' · ' + s[5]).addTo(stores);
  });
  var closed = L.layerGroup();
  D.closed.forEach(function (s) {
    L.circleMarker([s[0], s[1]], { radius: 5, color: '#1f2328', weight: 2, fillColor: '#ffffff', fillOpacity: 1 })
      .bindTooltip('<b>' + s[2] + '</b> (closed ' + s[6] + ')<br>' + s[3] + ' · ' + s[5]).addTo(closed);
  });
  $('show-closed').onchange = function () { if (this.checked) closed.addTo(map); else map.removeLayer(closed); };

  function update() {
    var m = MODES[mode];
    bg.eachLayer(function (l) {
      var p = l.feature.properties;
      l.setStyle(p.pop == null ? { fillOpacity: 0 } : { fillColor: band(m.bands, val(p))[1], fillOpacity: 0.72 });
    });
    var h = '';
    m.bands.forEach(function (b) { h += '<span><i style="background:' + b[1] + '"></i>' + b[2] + '</span>'; });
    h += '<span><i class="dot" style="background:#6a4ce2"></i>Full-service store, 2025</span><span><i class="dot" style="background:#f47230"></i>Medium or small grocery</span><span><i class="dot" style="background:#fff;border:2px solid #1f2328"></i>Full-service store closed since 2005</span>';
    $('legend').innerHTML = h;
    $('map-title').textContent = m.title;
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) { b.onclick = function () { mode = b.getAttribute('data-m'); update(); }; });

  function sortable(id, cols, data, key, asc, cell) {
    function draw() {
      var rows = data.slice().sort(function (a, b) { var x = a[key], y = b[key]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      var h = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[1] + (c[0] === key ? (asc ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
      rows.forEach(function (r) { h += '<tr>' + cols.map(function (c) { return '<td' + (c[2] ? ' style="text-align:right"' : '') + '>' + cell(c[0], r[c[0]]) + '</td>'; }).join('') + '</tr>'; });
      $(id).innerHTML = h + '</tbody>';
      Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' th'), function (th) {
        th.onclick = function () { var k = th.getAttribute('data-k'); if (k === key) asc = !asc; else { key = k; asc = typeof data[0][k] === 'string'; } draw(); };
      });
    }
    draw();
  }
  function fmt(k, v) {
    if (typeof v === 'string') return v;
    if (k === 'pop') return Math.round(v).toLocaleString();
    if (k.indexOf('over') === 0) return v.toFixed(0) + '%';
    if (k === 'mean_25') return v.toFixed(0) + ' min';
    return String(v);
  }
  sortable('cty-tbl', [['county', 'County', 0], ['pop', 'People', 1], ['stores_25', 'Full-service stores', 1], ['mean_25', 'Mean drive', 1], ['over20_05', 'Over 20 min, 2005', 1], ['over20_25', 'Over 20 min, 2025', 1]], D.counties, 'over20_25', false, fmt);
  var changed = D.towns.filter(function (t) { return t.full_2005 !== t.full_2025; });
  sortable('town-tbl', [['NAME', 'Town', 0], ['pop', 'People', 1], ['full_2005', '2005', 1], ['full_2015', '2015', 1], ['full_2025', '2025', 1]], changed, 'pop', false, fmt);
  update();
})();
