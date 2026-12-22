(function () {
  'use strict';
  var D = window.TETON;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  map.fitBounds([[42.6, -112.2], [44.2, -109.9]], { padding: [6, 6] });
  var rend = L.canvas({ padding: 0.3 });

  var MODES = {
    all: { i: 5, label: 'Households paying 30% or more of income on housing', brk: [20, 25, 30, 40], fmt: function (v) { return v.toFixed(0) + '%'; } },
    rent: { i: 3, label: 'Renter households paying 30% or more of income on rent', brk: [25, 35, 45, 55], fmt: function (v) { return v.toFixed(0) + '%'; } },
    own: { i: 4, label: 'Owner households paying 30% or more of income on housing', brk: [15, 20, 25, 35], fmt: function (v) { return v.toFixed(0) + '%'; } },
    value: { i: 6, label: 'Median home value', brk: [300000, 500000, 800000, 1200000], fmt: function (v) { return '$' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1000) + 'k'); } }
  };
  var COLS = ['#d3e3f7', '#9cc3ee', '#257de0', '#174f91', '#0b2d57'];
  var mode = 'all';
  function color(v) { if (v == null) return '#e6e8eb'; var b = MODES[mode].brk; for (var i = 0; i < b.length; i++) if (v < b[i]) return COLS[i]; return COLS[4]; }
  var pct = function (v) { return v == null ? 'n/a' : v.toFixed(0) + '%'; };
  var usd = function (v) { return v == null ? 'n/a' : '$' + Math.round(v).toLocaleString(); };

  var tracts = D.tracts.map(function (t) {
    var p = L.polygon(t[0], { renderer: rend, color: '#ffffff', weight: 0.8, fillOpacity: 0.75 });
    p.t = t;
    p.bindTooltip(function () {
      return '<b>' + t[2] + '</b><br>All households cost-burdened: ' + pct(t[5]) + '<br>Renters: ' + pct(t[3]) + ' of ' + (t[8] || 0).toLocaleString() +
        '<br>Owners: ' + pct(t[4]) + ' of ' + (t[9] || 0).toLocaleString() + '<br>Median home value: ' + (t[6] >= 2000000 ? '$2,000,000 or more' : usd(t[6])) + '<br>Median household income: ' + usd(t[7]);
    }, { sticky: true });
    p.addTo(map);
    return p;
  });

  var fl = L.layerGroup().addTo(map);
  var c = D.center;
  D.flows.slice().sort(function (a, b) { return b[2] - a[2]; }).forEach(function (f) {
    if (/Teton County, WY$/.test(f[5])) return;
    var w = Math.max(1, Math.sqrt(f[2]) / 4);
    if (f[6] <= 250 && f[2] >= 20) L.polyline([[f[0], f[1]], c], { renderer: rend, color: '#f47230', weight: w, opacity: 0.4, interactive: false }).addTo(fl);
    L.circleMarker([f[0], f[1]], { renderer: rend, radius: Math.max(2.5, w * 0.9), color: '#ffffff', weight: 1, fillColor: '#f47230', fillOpacity: 0.95 })
      .bindTooltip('<b>' + f[5] + '</b><br>' + f[2].toLocaleString() + ' jobs in Teton County, WY<br>' + f[3].toLocaleString() + ' paying $1,250/month or less, ' + f[4].toLocaleString() + ' over $3,333<br>' + f[6] + ' km in a straight line').addTo(fl);
  });
  L.circleMarker(c, { radius: 7, color: '#ffffff', weight: 2, fillColor: '#1f2328', fillOpacity: 1 }).bindTooltip('<b>Job center of Teton County</b><br>(weighted by jobs; Jackson)').addTo(map);
  $('show-fl').onchange = function () { if (this.checked) fl.addTo(map); else map.removeLayer(fl); };

  function update() {
    var M = MODES[mode];
    tracts.forEach(function (p) { p.setStyle({ fillColor: color(p.t[M.i]) }); });
    var b = M.brk, labs = ['under ' + M.fmt(b[0]), M.fmt(b[0]) + ' to ' + M.fmt(b[1]), M.fmt(b[1]) + ' to ' + M.fmt(b[2]), M.fmt(b[2]) + ' to ' + M.fmt(b[3]), M.fmt(b[3]) + ' or more'];
    $('legend').innerHTML = labs.map(function (l, i) { return '<span><i class="dot" style="background:' + COLS[i] + ';border-radius:2px"></i>' + l + '</span>'; }).join('') +
      '<span><i class="dot" style="background:#e6e8eb;border-radius:2px"></i>too few households</span><span><i class="dot" style="background:#f47230"></i>Home of commuters (size = jobs)</span>';
    $('layer-title').textContent = M.label + ', by census tract, with where Teton County\'s out-of-county workers live';
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (bt) { bt.classList.toggle('on', bt.getAttribute('data-k') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (bt) { bt.onclick = function () { mode = bt.getAttribute('data-k'); update(); }; });

  function table(id, cols, rows, key, asc) {
    function draw() {
      var r = rows.slice().sort(function (a, b) { var x = a[key], y = b[key]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      var h = '<thead><tr>' + cols.map(function (cc) { return '<th data-k="' + cc[0] + '"' + (cc[2] ? ' style="text-align:right"' : '') + '>' + cc[1] + (cc[0] === key ? (asc ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
      r.forEach(function (o) { h += '<tr>' + cols.map(function (cc) { return '<td' + (cc[2] ? ' style="text-align:right"' : '') + '>' + cc[3](o[cc[0]], o) + '</td>'; }).join('') + '</tr>'; });
      $(id).innerHTML = h + '</tbody>';
      Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' th'), function (th) {
        th.onclick = function () { var k = th.getAttribute('data-k'); if (k === key) asc = !asc; else { key = k; asc = typeof rows[0][k] === 'string'; } draw(); };
      });
    }
    draw();
  }
  var txt = function (v) { return v; }, n0 = function (v) { return v == null ? '' : Math.round(v).toLocaleString(); }, x1 = function (v) { return v == null ? '' : v.toFixed(1) + '×'; };
  table('place-tbl', [['place', 'Place', 0, txt], ['all_burden_pct', 'All', 1, pct], ['renter_burden_pct', 'Renters', 1, pct], ['owner_burden_pct', 'Owners', 1, pct],
    ['median_value', 'Home value', 1, usd], ['price_to_income', 'Value / income', 1, x1]],
    D.places.filter(function (p) { return p.year === 2023; }), 'price_to_income', false);
  var NICE = { 'another state': 'Another state', 'outside a town': 'Outside a town' };
  table('home-tbl', [['town', 'Home', 0, function (v, o) { return v === 'outside a town' && o.county === 'other' ? 'Rural homes, other WY and ID counties' : (NICE[v] || v.replace(/ (city|town|CDP),/, ',')); }], ['county', 'County', 0, function (v) { return v === 'other' ? '' : v; }], ['S000', 'Jobs in Jackson', 1, n0]],
    D.jackson_homes, 'S000', false);
  update();
})();
