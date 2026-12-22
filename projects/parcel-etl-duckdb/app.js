(function () {
  'use strict';
  var D = window.ETL;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };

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

  // quality checks: one row per check, one column per county
  var checks = [
    ['parcels', 'Parcels loaded'],
    ['invalid_geometry', 'Invalid geometry (repaired)'],
    ['missing_pin', 'Missing parcel number'],
    ['duplicate_pin_features', 'Features sharing a parcel number'],
    ['acreage_mismatch', 'Mapped area off deeded acres by >10% and >1 acre'],
    ['missing_address', 'Missing site address'],
    ['overlapping_pairs', 'Overlapping pairs (>100 m²)']
  ];
  var by = {}; D.qa.forEach(function (r) { by[r.county] = r; });
  var qrows = checks.map(function (c) {
    var s = by.Sheridan[c[0]], l = by.Laramie[c[0]];
    return { check: c[1], s: s, l: l, sp: s / by.Sheridan.parcels * 100, lp: l / by.Laramie.parcels * 100, first: c[0] === 'parcels' };
  });
  var pct = function (v, row) { return row.first ? '' : ' <span style="color:var(--muted,#5b6470)">(' + (v < 0.1 && v > 0 ? '<0.1' : v.toFixed(1)) + '%)</span>'; };
  table('qa-tbl', [
    { t: 'Check', k: 'check', f: function (r) { return r.check; } },
    { t: 'Sheridan County', k: 's', num: 1, f: function (r) { return n0(r.s) + pct(r.sp, r); } },
    { t: 'Laramie County', k: 'l', num: 1, f: function (r) { return n0(r.l) + pct(r.lp, r); } }
  ], qrows);

  table('size-tbl', [
    { t: 'County', k: 'county', f: function (r) { return r.county; } },
    { t: 'GeoJSON (MB)', k: 'geojson_mb', num: 1, f: function (r) { return r.geojson_mb.toFixed(1); } },
    { t: 'GeoParquet (MB)', k: 'geoparquet_mb', num: 1, f: function (r) { return r.geoparquet_mb.toFixed(1); } },
    { t: 'Smaller by', k: 'size_ratio', num: 1, f: function (r) { return r.size_ratio.toFixed(1) + '×'; } },
    { t: 'Read GeoJSON (s)', k: 'read_geojson_s', num: 1, f: function (r) { return r.read_geojson_s.toFixed(2); } },
    { t: 'Read GeoParquet (s)', k: 'read_geoparquet_s', num: 1, f: function (r) { return r.read_geoparquet_s.toFixed(2); } },
    { t: 'Faster by', k: 'speedup', num: 1, f: function (r) { return Math.round(r.speedup) + '×'; } }
  ], D.sizes);

  var b = D.bench[0];
  table('bench-tbl', [
    { t: 'Method', k: 'm', f: function (r) { return r.m; } },
    { t: 'Join DuckDB used', k: 'j', f: function (r) { return r.j; } },
    { t: 'Pairs found', k: 'p', num: 1, f: function (r) { return n0(r.p); } },
    { t: 'Time (s)', k: 's', num: 1, f: function (r) { return r.s < 1 ? r.s.toFixed(2) : r.s.toFixed(1); } }
  ], [
    { m: 'DuckDB SQL, plain ST_DWithin join', j: 'Nested loop (every pair)', p: b.pairs_duckdb, s: b.duckdb_naive_s },
    { m: 'DuckDB SQL, bounding boxes first', j: 'Inequality join (IEJoin)', p: b.pairs_duckdb, s: b.duckdb_bbox_s },
    { m: 'GeoPandas spatial index (dwithin)', j: 'n/a', p: b.pairs_geopandas, s: b.geopandas_s }
  ]);

  table('class-tbl', [
    { t: 'County', k: 'county', f: function (r) { return r.county; } },
    { t: 'Common class', k: 'class', f: function (r) { return r['class']; } },
    { t: 'Parcels', k: 'parcels', num: 1, f: function (r) { return n0(r.parcels); } },
    { t: 'Mapped acres', k: 'acres', num: 1, f: function (r) { return n0(r.acres); } }
  ], D.summary);

  table('place-tbl', [
    { t: 'County', k: 'county', f: function (r) { return r.county; } },
    { t: 'Census place', k: 'place', f: function (r) { return r.place; } },
    { t: 'Parcels', k: 'parcels', num: 1, f: function (r) { return n0(r.parcels); } },
    { t: 'Mapped acres', k: 'acres', num: 1, f: function (r) { return n0(r.acres); } }
  ], D.places);
})();
