(function () {
  'use strict';
  var D = window.NOTICE;
  var $ = function (id) { return document.getElementById(id); };
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true, maxZoom: 19 });
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 16, attribution: 'USGS The National Map' }).addTo(map);
  var rend = L.canvas({ padding: 0.3, tolerance: 2 });

  var BASE = { color: '#ffffff', weight: 0.6, fillColor: '#ffffff', fillOpacity: 0.12 };
  var OUTSIDE = { color: '#c8ccd1', weight: 0.5, fillColor: '#ffffff', fillOpacity: 0.05 };
  var SUBJ = { color: '#123f78', weight: 2, fillColor: '#257de0', fillOpacity: 0.85 };
  var NEAR = { color: '#ffffff', weight: 0.8, fillColor: '#f47230', fillOpacity: 0.75 };
  var dist = D.dist_ft, current = null;

  var polys = D.foot.map(function (f, i) {
    var p = L.polygon(f[0], L.extend({ renderer: rend }, f[5] ? BASE : OUTSIDE));
    p.i = i;
    p.bindTooltip(function () {
      return '<b>' + (f[3] || 'No site address') + '</b><br>Parcel ' + f[1] + ' · ' + f[2] + (f[4] > 1 ? '<br>' + f[4] + ' accounts on this footprint' : '') +
        (f[5] ? '<br>Click for its notice list' : '<br>Outside the city limits');
    }, { sticky: true });
    if (f[5]) p.on('click', function () { select(i, false); });
    p.addTo(map);
    return p;
  });

  function neighbors(i) {
    var a = D.nb[i] || [], out = [];
    for (var k = 0; k < a.length; k += 2) if (a[k + 1] <= dist) out.push({ j: a[k], ft: a[k + 1] });
    out.sort(function (x, y) { return x.ft - y.ft; });
    return out;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function select(i, zoom) {
    if (current !== null) {
      polys[current].setStyle(D.foot[current][5] ? BASE : OUTSIDE);
      (D.nb[current] || []).forEach(function (v, k) { if (k % 2 === 0) polys[v].setStyle(D.foot[v][5] ? BASE : OUTSIDE); });
    }
    current = i;
    var f = D.foot[i], list = neighbors(i);
    polys[i].setStyle(SUBJ).bringToFront();
    var b = polys[i].getBounds();
    list.forEach(function (n) { polys[n.j].setStyle(NEAR); b.extend(polys[n.j].getBounds()); });
    if (zoom) map.fitBounds(b.pad(0.15));
    var notices = list.reduce(function (s, n) { return s + D.foot[n.j][4]; }, 0);
    var outside = list.filter(function (n) { return !D.foot[n.j][5]; }).length;
    $('subject').innerHTML = '<b>' + esc(f[3] || 'No site address') + '</b> · parcel ' + esc(f[1]) + ' · ' + esc(f[2]) +
      '<br><b>' + notices + '</b> notices to mail for <b>' + list.length + '</b> parcels within ' + dist + ' ft of the boundary' +
      (outside ? ' (' + outside + ' outside the city limits)' : '') +
      (dist === D.dist_ft && f[7] ? '. A 300 ft circle around the center would miss ' + f[7] + ' of them.' : '.');
    var h = '<thead><tr><th>Parcel (PIN)</th><th>Site address</th><th>Type</th><th style="text-align:right">Accounts</th><th style="text-align:right">Distance (ft)</th></tr></thead><tbody>';
    list.forEach(function (n) {
      var g = D.foot[n.j];
      h += '<tr><td>' + esc(g[1]) + '</td><td>' + esc(g[3] || '(none)') + '</td><td>' + esc(g[2]) + '</td><td style="text-align:right">' + g[4] + '</td><td style="text-align:right">' + n.ft + '</td></tr>';
    });
    $('list-tbl').innerHTML = h + '</tbody>';
    $('csv').disabled = false;
  }

  $('csv').onclick = function () {
    if (current === null) return;
    var rows = [['subject_pin', 'pin', 'site_address', 'type', 'accounts', 'distance_ft']];
    neighbors(current).forEach(function (n) { var g = D.foot[n.j]; rows.push([D.foot[current][1], g[1], g[3], g[2], g[4], n.ft]); });
    var csv = rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'notice_list_' + D.foot[current][1] + '_' + dist + 'ft.csv';
    document.body.appendChild(a); a.click(); a.remove();
  };

  Array.prototype.forEach.call(document.querySelectorAll('#dist button'), function (bt) {
    bt.onclick = function () {
      dist = +bt.getAttribute('data-k');
      Array.prototype.forEach.call(document.querySelectorAll('#dist button'), function (x) { x.classList.toggle('on', x === bt); });
      if (current !== null) select(current, false);
    };
  });

  var index = D.foot.map(function (f, i) { return { i: i, key: (f[1] + ' ' + (f[3] || '')).toUpperCase(), city: f[5] }; }).filter(function (x) { return x.city; });
  $('search').addEventListener('input', function () {
    var q = this.value.trim().toUpperCase(), box = $('hits');
    if (q.length < 3) { box.innerHTML = ''; return; }
    var hits = index.filter(function (x) { return x.key.indexOf(q) >= 0; }).slice(0, 8);
    box.innerHTML = hits.map(function (x) { var f = D.foot[x.i]; return '<button data-i="' + x.i + '">' + esc(f[3] || 'No site address') + ' · ' + esc(f[1]) + '</button>'; }).join('') || '<span class="note">No match</span>';
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) { b.onclick = function () { select(+b.getAttribute('data-i'), true); box.innerHTML = ''; }; });
  });

  var ex = 0;
  D.foot.forEach(function (f, i) { if (f[1] === D.example && f[5]) ex = i; });
  select(ex, true);
})();
