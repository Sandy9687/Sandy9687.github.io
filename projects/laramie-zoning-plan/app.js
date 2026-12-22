(function () {
  'use strict';
  var D = window.ZP;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };

  var COLORS = {
    c: { 'Zoning allows any use': '#c8c8c8', 'Agrees': '#00b894', 'Clear conflict': '#f47230', 'Planned unit development': '#6a4ce2', 'No zoning code': '#eeeeee' },
    z: { 'Land Use (any use by right)': '#c8c8c8', 'Residential': '#257de0', 'Business': '#f47230', 'Mixed use': '#f9b98f', 'Industrial': '#6a4ce2',
         'Public': '#00b894', 'Planned unit development': '#5b6470', 'No zoning code': '#eeeeee' },
    f: { 'Agriculture or rural': '#e3dcc2', 'Rural and transition residential': '#9cc3ee', 'Urban residential': '#257de0',
         'Commercial and mixed-use centers': '#f47230', 'Employment and industrial': '#6a4ce2', 'Open space and public': '#00b894' }
  };
  var LABEL = { c: 'Zoning against the plan', z: 'Zoning district group', f: 'Future land use group' };
  var mode = 'c';
  function key(p, m) { return m === 'c' ? p.c : m === 'z' ? (D.zgroup[p.z] || 'No zoning code') : D.fgroup[p.f]; }

  var map = L.map('map', { preferCanvas: true, zoomSnap: 0.25, scrollWheelZoom: false });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'USGS The National Map' }).addTo(map);
  var renderer = L.canvas({ padding: 0.3 });
  var outline = L.polygon(D.plan_outline, { color: '#1f2328', weight: 1.2, fill: false, interactive: false }).addTo(map);
  var polys = D.parcels.map(function (p) {
    var poly = L.polygon(p.g, { renderer: renderer, weight: 0.4, color: '#ffffff', fillOpacity: 0.8 });
    poly.on('click', function () { show(p); });
    poly.addTo(map);
    return poly;
  });
  map.fitBounds(outline.getBounds().pad(0.02));

  function paint() {
    var cols = COLORS[mode];
    D.parcels.forEach(function (p, i) { polys[i].setStyle({ fillColor: cols[key(p, mode)] || '#eeeeee' }); });
    var present = {};
    D.parcels.forEach(function (p) { present[key(p, mode)] = 1; });
    $('legend').innerHTML = Object.keys(cols).filter(function (k) { return present[k]; }).map(function (k) {
      return '<span><i class="dot" style="background:' + cols[k] + ';border-radius:2px"></i>' + k + '</span>';
    }).join('');
    $('map-label').textContent = LABEL[mode] + ', unincorporated parcels in the plan area (click a parcel)';
  }
  Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll('#mode button'), function (x) { x.classList.remove('on'); });
      b.classList.add('on'); mode = b.getAttribute('data-k'); paint();
    };
  });
  function show(p) {
    $('parcel-info').innerHTML = '<b>Parcel ' + p.pin + '</b> · ' + p.a.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' acres · ' +
      (p.b ? p.b + ' mapped structure' + (p.b > 1 ? 's' : '') : 'no mapped structure') + '<br>Zoning: <b>' + (p.z ? p.z + ', ' + (D.zone_names[p.z] || '') : 'none') +
      '</b><br>Future land use: <b>' + p.f + ', ' + (D.flu_name[p.f] || '') + '</b><br>Result: <b>' + p.c + '</b>';
  }
  paint();

  function table(id, cols, rows) {
    var el = $(id), k = null, asc = true;
    function draw() {
      var r = rows.slice();
      if (k !== null) r.sort(function (a, b) { var x = a[k], y = b[k]; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
      el.innerHTML = '<thead><tr>' + cols.map(function (c, i) { return '<th data-i="' + i + '" style="cursor:pointer;' + (c.num ? 'text-align:right' : '') + '">' + c.t + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.map(function (row) { return '<tr>' + cols.map(function (c) { return '<td' + (c.num ? ' style="text-align:right"' : '') + '>' + c.f(row) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
      Array.prototype.forEach.call(el.querySelectorAll('th'), function (th) {
        th.onclick = function () { var kk = cols[+th.getAttribute('data-i')].k; if (k === kk) asc = !asc; else { k = kk; asc = false; } draw(); };
      });
    }
    draw();
  }
  var dot = function (col) { return '<i class="dot" style="background:' + col + ';border-radius:2px;display:inline-block;width:10px;height:10px;margin-right:6px"></i>'; };

  table('ct-tbl', [
    { t: 'Result', k: 'consistency', f: function (r) { return dot(COLORS.c[r.consistency]) + r.consistency; } },
    { t: 'Parcels', k: 'parcels', num: 1, f: function (r) { return n0(r.parcels); } },
    { t: 'Share of parcels', k: 'share_parcels', num: 1, f: function (r) { return r.share_parcels.toFixed(1) + '%'; } },
    { t: 'Acres', k: 'acres', num: 1, f: function (r) { return n0(r.acres); } },
    { t: 'Share of acres', k: 'share_acres', num: 1, f: function (r) { return r.share_acres.toFixed(1) + '%'; } }
  ], D.ct);

  table('conf-tbl', [
    { t: 'Zoned', k: 'zone_code', f: function (r) { return r.zone_code + ' <span class="muted">' + (D.zone_names[r.zone_code] || '') + '</span>'; } },
    { t: 'Plan says', k: 'flup_code', f: function (r) { return r.flup_code + ' <span class="muted">' + (D.flu_name[r.flup_code] || '') + '</span>'; } },
    { t: 'Parcels', k: 'parcels', num: 1, f: function (r) { return n0(r.parcels); } },
    { t: 'Acres', k: 'acres', num: 1, f: function (r) { return r.acres.toFixed(1); } }
  ], D.conf.slice().sort(function (a, b) { return b.acres - a.acres; }));

  table('zt-tbl', [
    { t: 'District', k: 'zone_code', f: function (r) { return (r.zone_code || 'none') + ' <span class="muted">' + (r.name || '') + '</span>'; } },
    { t: 'Parcels', k: 'parcels', num: 1, f: function (r) { return n0(r.parcels); } },
    { t: 'Acres', k: 'acres', num: 1, f: function (r) { return n0(r.acres); } },
    { t: 'Share of acres', k: 'share_acres', num: 1, f: function (r) { return r.share_acres < 0.1 ? '<0.1%' : r.share_acres.toFixed(1) + '%'; } }
  ], D.zt);

  table('vac-tbl', [
    { t: 'Plan group', k: 'fgroup', f: function (r) { return dot(COLORS.f[r.fgroup]) + r.fgroup; } },
    { t: 'Acres with a structure', k: 'built_acres', num: 1, f: function (r) { return n0(r.built_acres); } },
    { t: 'Acres with none', k: 'vacant_acres', num: 1, f: function (r) { return n0(r.vacant_acres); } },
    { t: 'Share with none', k: 'vacant_share', num: 1, f: function (r) { return r.vacant_share.toFixed(0) + '%'; } }
  ], D.vac);
})();
