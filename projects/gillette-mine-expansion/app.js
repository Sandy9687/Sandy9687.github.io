(function () {
  'use strict';
  var D = window.GM;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var pct = function (a, b) { var v = Math.round(100 * (b / a - 1)); return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v) + '%'; };
  var R = function (v) { return '<td style="text-align:right">' + v + '</td>'; };
  var Y = D.years, B = D.basin, first = B[0], last = B[B.length - 1];
  var key = function (s) { return String(s || '').toLowerCase().replace(/mine|coal/g, '').trim().split(/\s+/)[0]; };
  var prod = {};
  D.production.forEach(function (r) { var k = key(r.CURRENT_MINE_NAME); prod[k] = prod[k] || Y.map(function () { return 0; }); Y.forEach(function (y, i) { prod[k][i] += r[y] || 0; }); });

  // headline numbers
  var sum = function (a, b, f) { var s = 0; B.forEach(function (r) { if (r.year >= a && r.year <= b) s += r[f] || 0; }); return s; };
  var op1 = sum(2018, 2020, 'new_ac'), gr1 = sum(2018, 2020, 'reclaimed_ac'), op2 = sum(2022, 2024, 'new_ac'), gr2 = sum(2022, 2024, 'reclaimed_ac');
  $('s-mt').textContent = pct(first.mt, last.mt);
  $('s-mt-t').textContent = 'coal output of the Campbell and Converse county mines, ' + n0(first.mt) + ' to ' + n0(last.mt) + ' million tons from ' + first.year + ' to ' + last.year + ' (MSHA)';
  $('s-bare').textContent = pct(first.bare_ac, last.bare_ac);
  $('s-bare-t').textContent = 'bare ground in the nine mine areas over the same years, ' + n0(first.bare_ac) + ' to ' + n0(last.bare_ac) + ' acres';
  $('s-tpa').textContent = pct(first.tons_per_bare_ac, last.tons_per_bare_ac);
  $('s-tpa-t').textContent = 'coal mined per acre of open ground, ' + n0(first.tons_per_bare_ac) + ' to ' + n0(last.tons_per_bare_ac) + ' tons';
  $('s-flow').textContent = n0(gr2) + ' ac';
  $('s-flow-t').textContent = 'turned green in 2022 to 2024, against ' + n0(op2) + ' acres newly opened. In 2018 to 2020 it was the other way: ' + n0(op1) + ' opened, ' + n0(gr1) + ' turned green';

  // map
  var b = D.bounds, bb = [[b[0], b[1]], [b[2], b[3]]];
  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 });
  var base = {
    img: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' })
  };
  var cur = base.img.addTo(map);
  document.querySelectorAll('#bsel button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#bsel button').forEach(function (x) { x.classList.toggle('on', x === btn); });
      map.removeLayer(cur); cur = base[btn.dataset.k].addTo(map); cur.bringToBack();
    });
  });
  var ov = null, yi = Y.length - 1, showOv = true;
  function setYear(i) {
    yi = i; $('yr').value = i; $('yr-l').textContent = Y[i];
    $('map-label').textContent = 'Bare ground, summer ' + Y[i] + ' (mid-May to mid-July)';
    if (ov) map.removeLayer(ov);
    ov = L.imageOverlay('data/bare_' + Y[i] + '.webp', bb, { opacity: 0.9, interactive: false });
    if (showOv) ov.addTo(map);
    if (sel) showMine(sel);
  }
  document.querySelectorAll('#osel button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#osel button').forEach(function (x) { x.classList.toggle('on', x === btn); });
      showOv = btn.dataset.k === 'on'; if (showOv) ov.addTo(map); else map.removeLayer(ov);
    });
  });
  $('yr').max = Y.length - 1;
  $('yr').addEventListener('input', function () { setYear(+this.value); });
  var timer = null;
  $('play').addEventListener('click', function () {
    if (timer) { clearInterval(timer); timer = null; this.textContent = '\u25B6 Play'; return; }
    this.textContent = '\u275A\u275A Pause';
    if (yi === Y.length - 1) setYear(0);
    var btn = this;
    timer = setInterval(function () { if (yi >= Y.length - 1) { clearInterval(timer); timer = null; btn.textContent = '\u25B6 Play'; return; } setYear(yi + 1); }, 1400);
  });

  var feats = {}, sel = null;
  var layer = L.geoJSON(D.complexes, {
    style: { color: '#f28c28', weight: 1.5, fill: true, fillOpacity: 0 },
    onEachFeature: function (f, l) {
      feats[f.properties.name] = l;
      l.on('click', function () { showMine(f.properties.name); });
      l.bindTooltip(f.properties.name, { sticky: true });
    }
  }).addTo(map);
  map.fitBounds(layer.getBounds(), { padding: [10, 10] });

  // small multiples for the selected mine: bare acres and coal, each on its own scale
  function bars(vals, color, unit, title) {
    var W = 320, H = 130, pl = 6, pb = 18, pt = 30, bw = (W - pl * 2) / vals.length, mx = Math.max.apply(null, vals) || 1, s = '';
    s += '<text x="0" y="11" font-size="11.5" fill="#5b6470">' + title + '</text>';
    vals.forEach(function (v, i) {
      var h = (H - pb - pt) * v / mx, x = pl + i * bw + 2, y = H - pb - h, on = i === yi;
      s += '<rect x="' + x + '" y="' + y + '" width="' + (bw - 4) + '" height="' + Math.max(h, 0) + '" rx="2" fill="' + color + '" opacity="' + (on ? 1 : 0.55) + '"><title>' + Y[i] + ': ' + unit(v) + '</title></rect>';
      s += '<text x="' + (x + (bw - 4) / 2) + '" y="' + (H - 5) + '" font-size="10" text-anchor="middle" fill="#5b6470">' + String(Y[i]).slice(2) + '</text>';
      if (on || i === 0) s += '<text x="' + (x + (bw - 4) / 2) + '" y="' + (y - 3) + '" font-size="10" text-anchor="middle" fill="#1b1f24">' + unit(v) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img">' + s + '</svg>';
  }
  function showMine(name) {
    sel = name;
    var f = D.complexes.features.filter(function (x) { return x.properties.name === name; })[0];
    if (!f) return;
    var p = f.properties, mt = prod[key(name)];
    Object.keys(feats).forEach(function (k) { feats[k].setStyle({ weight: k === name ? 3 : 1.5, color: k === name ? '#d9480f' : '#f28c28' }); });
    $('m-title').textContent = name;
    $('m-sub').textContent = n0(p.footprint_ac) + ' acres bare at least three summers. ' + Y[yi] + ': ' + n0(p.bare[yi]) + ' acres bare' + (mt ? ', ' + mt[yi].toFixed(1) + ' million tons of coal.' : '.') + (p.name_source.indexOf('MSHA') === 0 ? ' Named from the nearest MSHA mine point.' : '');
    $('m-chart').innerHTML = bars(p.bare, '#5b6470', function (v) { return n0(v / 100) / 10 + 'k'; }, 'Bare acres') +
      (mt ? bars(mt, '#2c5d8f', function (v) { return v.toFixed(0); }, 'Coal, million tons') : '<p class="note">No MSHA production matched.</p>');
  }

  // tables
  var mt = D.mines.slice().sort(function (a, b) { return b.mt_2024 - a.mt_2024; });
  $('mine-tbl').innerHTML = '<thead><tr><th>Mine</th><th style="text-align:right">Bare acres 2017</th><th style="text-align:right">2024</th><th style="text-align:right">Change</th><th style="text-align:right">Coal 2017</th><th style="text-align:right">2024</th><th style="text-align:right">Change</th></tr></thead><tbody>' +
    mt.map(function (r) { return '<tr data-n="' + r.name + '" style="cursor:pointer"><td>' + r.name.replace(/ Mine$/, '') + '</td>' + R(n0(r.bare_2017)) + R(n0(r.bare_2024)) + R(pct(r.bare_2017, r.bare_2024)) + R(r.mt_2017.toFixed(1)) + R(r.mt_2024.toFixed(1)) + R(pct(r.mt_2017, r.mt_2024)) + '</tr>'; }).join('') + '</tbody>';
  document.querySelectorAll('#mine-tbl tr[data-n]').forEach(function (tr) {
    tr.addEventListener('click', function () { var n = tr.dataset.n; showMine(n); if (feats[n]) map.fitBounds(feats[n].getBounds(), { maxZoom: 12 }); $('map').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  });
  $('yr-tbl').innerHTML = '<thead><tr><th>Summer</th><th style="text-align:right">Bare acres</th><th style="text-align:right">Opened</th><th style="text-align:right">Turned green</th><th style="text-align:right">Map noise</th><th style="text-align:right">Coal, Mt</th></tr></thead><tbody>' +
    B.map(function (r, i) { return '<tr><td>' + r.year + '</td>' + R(n0(r.bare_ac)) + R(i ? n0(r.new_ac) : '') + R(i ? n0(r.reclaimed_ac) : '') + R(i ? n0(r.noise_at_mine_size_ac) : '') + R(r.mt.toFixed(0)) + '</tr>'; }).join('') + '</tbody>';

  // what the data shows
  var big = mt.slice(0, 3).map(function (r) { return r.name.replace(/ Mine$/, '') + ' (coal ' + pct(r.mt_2017, r.mt_2024) + ', bare land ' + pct(r.bare_2017, r.bare_2024) + ')'; }).join(', ');
  $('t1').innerHTML = '<b>Output fell, open land did not.</b> The basin mined ' + n0(first.mt) + ' million tons in ' + first.year + ' and ' + n0(last.mt) + ' million in ' + last.year + '. Bare ground in the nine mine areas was ' + n0(first.bare_ac) + ' acres at the start and ' + n0(last.bare_ac) + ' at the end, so each acre of open ground yielded about ' + pct(first.tons_per_bare_ac, last.tons_per_bare_ac).replace('\u2212', '') + ' less coal. The three largest mines show it most clearly: ' + big + '.';
  $('t2').innerHTML = '<b>The balance has shifted toward reclamation.</b> From 2018 to 2020 the mines opened ' + n0(op1) + ' acres of green ground and ' + n0(gr1) + ' acres of bare ground turned green. From 2022 to 2024 that reversed: ' + n0(op2) + ' acres opened and ' + n0(gr2) + ' turned green. Bare acres have not fallen much yet because new pit ground and land still being reclaimed both count as bare.';
  $('t3').innerHTML = '<b>One mine shrank on the ground.</b> Coal Creek, whose output fell ' + pct(mt.filter(function (r) { return /Coal Creek/.test(r.name); })[0].mt_2017, mt.filter(function (r) { return /Coal Creek/.test(r.name); })[0].mt_2024).replace('\u2212', '') + ', is the only mine whose bare ground roughly halved. Across mines, bare acres and output are correlated (r = ' + D.r_mine_years.toFixed(2) + '), but that mostly reflects size: bigger mines keep more ground open.';

  setYear(Y.length - 1);
  showMine(mt[0].name);
})();
