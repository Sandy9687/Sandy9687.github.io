(function () {
  'use strict';
  var D = window.FL;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var m1 = function (v) { return '$' + (v / 1e6).toFixed(1) + 'M'; };

  var map = L.map('map', { preferCanvas: true, zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'USGS The National Map' }).addTo(map);
  var z500 = L.polygon(D.zones['0.2% annual chance'], { color: '#9cc3ee', weight: 0.5, fillColor: '#c7ddf7', fillOpacity: 0.6, interactive: false }).addTo(map);
  var z100 = L.polygon(D.zones['1% annual chance'], { color: '#1f64b8', weight: 0.5, fillColor: '#3d86de', fillOpacity: 0.55, interactive: false }).addTo(map);
  var g100 = L.layerGroup(), g500 = L.layerGroup();
  D.pts.forEach(function (p) {
    var one = p[2] === 1;
    var mk = L.circleMarker([p[0], p[1]], { radius: one ? 4.5 : 3.5, color: '#ffffff', weight: 1, fillColor: one ? '#f47230' : '#1f2328', fillOpacity: 1 });
    mk.bindTooltip('<b>' + (one ? 'In the 1% annual chance floodplain' : 'In the 0.2% annual chance zone') + '</b><br>' + (p[3] || 'Unclassified') + ' structure, ' + n0(p[6]) + ' sq ft' +
      '<br>Account type: ' + (p[4] || 'none') + '<br>Tax district: ' + (p[5] || 'none'));
    mk.addTo(one ? g100 : g500);
  });
  g500.addTo(map); g100.addTo(map);
  map.fitBounds(z100.getBounds().pad(0.02));

  Array.prototype.forEach.call(document.querySelectorAll('#show button'), function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll('#show button'), function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      var k = b.getAttribute('data-k');
      [g100, g500].forEach(function (g) { map.removeLayer(g); });
      if (k !== '500') g100.addTo(map);
      if (k !== '100') g500.addTo(map);
    };
  });

  function table(id, cols, rows) {
    var el = $(id), key = null, asc = true;
    function draw() {
      var r = rows.slice();
      if (key !== null) r.sort(function (a, b) { var x = a[key], y = b[key]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      el.innerHTML = '<thead><tr>' + cols.map(function (c, i) { return '<th data-i="' + i + '" style="cursor:pointer;' + (c.num ? 'text-align:right' : '') + '">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.map(function (row) { return '<tr>' + cols.map(function (c) { return '<td' + (c.num ? ' style="text-align:right"' : '') + '>' + c.f(row) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
      Array.prototype.forEach.call(el.querySelectorAll('th'), function (th) {
        th.onclick = function () { var k = cols[+th.getAttribute('data-i')].k; if (key === k) asc = !asc; else { key = k; asc = false; } draw(); };
      });
    }
    draw();
  }

  table('ways-tbl', [
    { t: 'How a building counts as in the floodplain', k: 'method', f: function (r) { return r.method; } },
    { t: 'Accounts', k: 'accounts', num: 1, f: function (r) { return n0(r.accounts); } },
    { t: 'Building value', k: 'building_value', num: 1, f: function (r) { return m1(r.building_value); } },
    { t: 'Times the building count', k: 'vs_building', num: 1, f: function (r) { return r.vs_building.toFixed(1) + '×'; } }
  ], D.ways);

  table('place-tbl', [
    { t: 'Tax district', k: 'place', f: function (r) { return r.place; } },
    { t: 'Structures, 1%', k: 'structures100', num: 1, f: function (r) { return n0(r.structures100); } },
    { t: 'Value, 1%', k: 'v100', num: 1, f: function (r) { return m1(r.v100); } },
    { t: 'Share of district', k: 'share100', num: 1, f: function (r) { return (r.share100 || 0).toFixed(1) + '%'; } },
    { t: 'Structures, 0.2%', k: 'structures500', num: 1, f: function (r) { return n0(r.structures500); } },
    { t: 'Value, 0.2%', k: 'v500', num: 1, f: function (r) { return m1(r.v500); } }
  ], D.place.filter(function (r) { return r.building_value > 0; }));

  table('type-tbl', [
    { t: 'Account type', k: 'accttype', f: function (r) { return r.accttype; } },
    { t: 'All building value', k: 'building_value', num: 1, f: function (r) { return m1(r.building_value); } },
    { t: 'In the 1% floodplain', k: 'v100', num: 1, f: function (r) { return m1(r.v100); } },
    { t: 'Share', k: 'share100', num: 1, f: function (r) { return (r.share100 || 0).toFixed(1) + '%'; } },
    { t: 'In the 0.2% zone', k: 'v500', num: 1, f: function (r) { return m1(r.v500); } }
  ], D.type.filter(function (r) { return r.building_value > 1e6; }));
})();
