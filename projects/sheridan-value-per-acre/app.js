(function () {
  'use strict';
  var D = window.VPA;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  var rend = L.canvas({ padding: 0.3 });

  var RAMP = ['#e9f2fc', '#c7ddf7', '#9cc3ee', '#6aa4e6', '#3d86de', '#1f64b8', '#123f78'];
  var VBRK = [1e3, 1e4, 1e5, 3e5, 1e6, 3e6];
  var VLAB = ['under $1k', '$1k to 10k', '$10k to 100k', '$100k to 300k', '$300k to 1M', '$1M to 3M', '$3M or more'];
  var HBRK = [5e6, 1e7, 2e7, 3e7];
  var HCOL = ['#e9f2fc', '#9cc3ee', '#3d86de', '#1f64b8', '#123f78'];
  var HLAB = ['under $5M', '$5M to 10M', '$10M to 20M', '$20M to 30M', '$30M or more'];
  var TCOL = { 'Homes': '#257de0', 'Business': '#f47230', 'Vacant lots': '#6a4ce2', 'Farm and ranch': '#00b894', 'Exempt': '#8a9099', 'Unclassified': '#d9d9d9' };
  var GROUP = { 'Residential': 'Homes', 'Commercial': 'Business', 'Industrial': 'Business', 'Agricultural': 'Farm and ranch', 'Res Vacant Land': 'Vacant lots',
    'Com Vacant Land': 'Vacant lots', 'Ind Vacant Land': 'Vacant lots', 'Exempt': 'Exempt' };
  var NOVAL = '#d9d9d9';
  function cls(v, brk) { for (var i = 0; i < brk.length; i++) if (v < brk[i]) return i; return brk.length; }
  function money(v) {
    if (v == null) return 'n/a';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + ' billion';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + ' million';
    return '$' + Math.round(v).toLocaleString('en-US');
  }

  function ms(v) { if (v == null) return 'n/a'; if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; return '$' + Math.round(v).toLocaleString('en-US'); }
  var cLat = [], cLng = [];
  var parcels = D.parcels.map(function (p) {
    var poly = L.polygon(p[0], { renderer: rend, color: '#ffffff', weight: 0.3, fillOpacity: 0.85 });
    poly.p = p;
    if (p[3] === 'City of Sheridan') { var cc = poly.getBounds().getCenter(); cLat.push(cc.lat); cLng.push(cc.lng); }
    poly.bindTooltip(function () {
      return '<b>' + p[2] + '</b> · ' + p[3] + '<br>Parcel ' + p[1] + (p[7] > 1 ? ' (' + p[7] + ' accounts on one footprint)' : '') +
        '<br>Assessed value: ' + money(p[4]) + '<br>Area: ' + p[5].toLocaleString('en-US') + ' acres<br>Value per acre: ' + (p[4] > 0 ? money(p[6]) : 'no assessed value');
    }, { sticky: true });
    return poly;
  });
  var hexes = D.hexes.map(function (h) {
    var poly = L.polygon(h[0], { renderer: rend, color: '#ffffff', weight: 1, fillOpacity: 0.8 });
    poly.h = h;
    poly.bindTooltip(function () {
      return '<b>' + money(h[3]) + ' per street mile</b><br>Property value: ' + money(h[1]) + '<br>Streets: ' + h[2].toFixed(2) + ' miles';
    }, { sticky: true });
    return poly;
  });
  function q(a, f) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(f * (a.length - 1))]; }
  var cityB = L.latLngBounds([q(cLat, 0.02), q(cLng, 0.02)], [q(cLat, 0.98), q(cLng, 0.98)]);
  var pLayer = L.layerGroup(parcels), hLayer = L.layerGroup(hexes);

  var mode = 'vpa';
  function update() {
    if (mode === 'street') {
      map.removeLayer(pLayer); hLayer.addTo(map);
      hexes.forEach(function (x) { x.setStyle({ fillColor: HCOL[cls(x.h[3], HBRK)] }); });
      $('legend').innerHTML = HLAB.map(function (l, i) { return '<span><i class="dot" style="background:' + HCOL[i] + ';border-radius:2px"></i>' + l + '</span>'; }).join('');
      $('layer-title').textContent = 'Property value per mile of street, City of Sheridan (400 m hexagons)';
    } else {
      map.removeLayer(hLayer); pLayer.addTo(map);
      parcels.forEach(function (x) {
        var p = x.p, c;
        if (mode === 'vpa') c = p[4] > 0 ? RAMP[cls(p[6], VBRK)] : NOVAL;
        else c = TCOL[GROUP[p[2]] || 'Unclassified'];
        x.setStyle({ fillColor: c });
      });
      if (mode === 'vpa') {
        $('legend').innerHTML = VLAB.map(function (l, i) { return '<span><i class="dot" style="background:' + RAMP[i] + ';border-radius:2px;outline:1px solid #c8ccd1"></i>' + l + '</span>'; }).join('') +
          '<span><i class="dot" style="background:' + NOVAL + ';border-radius:2px"></i>No assessed value</span>';
        $('layer-title').textContent = 'Assessed value per acre, tax year 2026';
      } else {
        $('legend').innerHTML = Object.keys(TCOL).map(function (k) { return '<span><i class="dot" style="background:' + TCOL[k] + ';border-radius:2px"></i>' + (k === 'Unclassified' ? 'Public or unclassified' : k) + '</span>'; }).join('');
        $('layer-title').textContent = 'Property type from the assessor';
      }
    }
    Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (bt) { bt.classList.toggle('on', bt.getAttribute('data-k') === mode); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (bt) { bt.onclick = function () { mode = bt.getAttribute('data-k'); update(); }; });
  $('zoom-city').onclick = function () { map.fitBounds(cityB.pad(0.05)); };
  $('zoom-county').onclick = function () { map.fitBounds(pLayer.getLayers().reduce(function (b, x) { return b.extend(x.getBounds()); }, L.latLngBounds([]))); };
  map.fitBounds(cityB.pad(0.05));
  update();

  function table(id, cols, rows) {
    var el = $(id), key = null, asc = true;
    function draw() {
      var r = rows.slice();
      if (key !== null) r.sort(function (a, b) { var x = a[key], y = b[key]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      el.innerHTML = '<thead><tr>' + cols.map(function (c, i) { return '<th data-i="' + i + '" style="cursor:pointer;' + (c.num ? 'text-align:right' : '') + '">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.map(function (row) { return '<tr>' + cols.map(function (c) { return '<td' + (c.num ? ' style="text-align:right"' : '') + '>' + c.f(row) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
      Array.prototype.forEach.call(el.querySelectorAll('th'), function (th) { th.onclick = function () { var k = cols[+th.getAttribute('data-i')].k; if (key === k) asc = !asc; else { key = k; asc = false; } draw(); }; });
    }
    draw();
  }
  var pct = function (v) { return v == null ? 'n/a' : v.toFixed(1) + '%'; };
  table('share-tbl', [
    { t: 'Kind of property', k: 'group', f: function (r) { return r.group === 'Unclassified' ? 'Public or unclassified' : r.group; } },
    { t: 'Properties', k: 'properties', num: 1, f: function (r) { return Math.round(r.properties).toLocaleString('en-US'); } },
    { t: 'Acres', k: 'acres', num: 1, f: function (r) { return Math.round(r.acres).toLocaleString('en-US'); } },
    { t: 'Value', k: 'value', num: 1, f: function (r) { return money(r.value); } },
    { t: 'Share of land', k: 'pct_land', num: 1, f: function (r) { return pct(r.pct_land); } },
    { t: 'Share of value', k: 'pct_value', num: 1, f: function (r) { return pct(r.pct_value); } },
    { t: 'Value per acre', k: 'value_per_acre', num: 1, f: function (r) { return money(r.value_per_acre); } }
  ], D.share);
  table('town-tbl', [
    { t: 'Place', k: 'place', f: function (r) { return r.place; } },
    { t: 'Properties', k: 'properties', num: 1, f: function (r) { return Math.round(r.properties).toLocaleString('en-US'); } },
    { t: 'Acres', k: 'acres', num: 1, f: function (r) { return Math.round(r.acres).toLocaleString('en-US'); } },
    { t: 'Value', k: 'value', num: 1, f: function (r) { return ms(r.value); } },
    { t: 'Value per acre', k: 'value_per_acre', num: 1, f: function (r) { return ms(r.value_per_acre); } }
  ], D.towns);
  table('com-tbl', [
    { t: 'Lot size (acres)', k: 'size_band', f: function (r) { return r.size_band; } },
    { t: 'Properties', k: 'n', num: 1, f: function (r) { return r.n; } },
    { t: 'Median value per acre', k: 'median_vpa', num: 1, f: function (r) { return ms(r.median_vpa); } },
    { t: 'Total acres', k: 'acres', num: 1, f: function (r) { return r.acres.toFixed(1); } },
    { t: 'Total value', k: 'value', num: 1, f: function (r) { return ms(r.value); } },
    { t: 'Buildings share of value', k: 'median_imp_share', num: 1, f: function (r) { return pct(r.median_imp_share); } }
  ], D.commercial);
})();
