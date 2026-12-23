(function () {
  'use strict';
  var W = window.WM;
  if (!W) return;
  var $ = function (id) { return document.getElementById(id); };
  var S = W.summary;
  var f2 = function (v) { return v == null || isNaN(v) ? '' : (+v).toFixed(2); };
  var cm = function (v) { return Math.round(v * 100) + ' cm'; };
  var R = function (v) { return '<td style="text-align:right">' + v + '</td>'; };
  var med = function (a) { a = a.filter(function (x) { return x != null && !isNaN(x); }).sort(function (x, y) { return x - y; }); var n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : NaN; };
  var py = S.per_year_median;
  var rnd = function (x) { var f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 ? f + 1 : f); }; // round half to even, as the notebook's figure does

  // headline numbers
  $('w-ice').textContent = cm(S.icesat2_mae_median_m);
  $('w-ice-t').textContent = 'typical ICESat-2 water-level error against the gauge (median of 15 reservoirs), but only about ' + rnd(py['ICESat-2']) + ' passes a year';
  $('w-swot').textContent = cm(S.swot_mae_median_m);
  $('w-swot-t').textContent = 'typical SWOT error on its best quality flag, with about ' + rnd(py['SWOT (good quality)']) + ' usable heights per reservoir a year';
  $('w-lidar').textContent = cm(S.lidar_level_mae_median_m);
  $('w-lidar-t').textContent = 'typical error of a lidar survey plus Sentinel-2 area, at the ' + S.lidar_scored + ' reservoirs where it could be scored';
  $('w-radar').textContent = S.radar_rho_median.toFixed(2);
  $('w-radar-t').textContent = 'median rank correlation of radar area with storage, against ' + S.optical_rho_median.toFixed(2) + ' for Sentinel-2; radar sees the water edge on ' + Math.round(S.radar_contrast_pct_median) + '% of dates April to November';

  // level table
  var lv = W.levels.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  var cell = function (v, n) { return v == null || isNaN(v) ? R('') : R(f2(v) + ' <span style="color:var(--text-faint);font-size:12px">(' + n + ')</span>'); };
  $('lv-tbl').innerHTML = '<thead><tr><th>Reservoir</th><th style="text-align:right">Lidar + Sentinel-2</th><th style="text-align:right">SWOT</th><th style="text-align:right">ICESat-2</th></tr></thead><tbody>' +
    lv.map(function (r) { return '<tr><td>' + r.name + '</td>' + cell(r.lidar_mae_m, r.lidar_n) + cell(r.swot_mae_m, r.swot_n) + cell(r.icesat2_mae_m, r.icesat2_n) + '</tr>'; }).join('') +
    '<tr style="font-weight:600"><td>Median</td>' + R(f2(med(lv.map(function (r) { return r.lidar_mae_m; })))) + R(f2(med(lv.map(function (r) { return r.swot_mae_m; })))) + R(f2(med(lv.map(function (r) { return r.icesat2_mae_m; })))) + '</tr></tbody>';

  // lidar storage table
  var li = W.lidar.filter(function (r) { return r.storage_mae_pct != null; }).sort(function (a, b) { return a.storage_mae_pct - b.storage_mae_pct; });
  $('lidar-tbl').innerHTML = '<thead><tr><th>Reservoir</th><th>Survey flown</th><th style="text-align:right">Images used</th><th style="text-align:right">Lidar curve</th><th style="text-align:right">Gauge curve</th></tr></thead><tbody>' +
    li.map(function (r) { return '<tr><td>' + r.name + '</td><td>' + r.flown.slice(0, 7) + '</td>' + R(r.usable + ' of ' + r.images) + R(r.storage_mae_pct.toFixed(1) + '%') + R(r.gauge_curve_mae_pct.toFixed(1) + '%') + '</tr>'; }).join('') + '</tbody>';

  // radar table
  var ra = W.radar.slice().sort(function (a, b) { return (b.s1_rho_apr_nov || -9) - (a.s1_rho_apr_nov || -9); });
  $('radar-tbl').innerHTML = '<thead><tr><th>Reservoir</th><th style="text-align:right">Sentinel-2</th><th style="text-align:right">Radar</th><th style="text-align:right">Radar sees edge</th></tr></thead><tbody>' +
    ra.map(function (r) { return '<tr><td>' + r.name + '</td>' + R(f2(r.s2_rho)) + R(f2(r.s1_rho_apr_nov)) + R(Math.round(r.s1_contrast_pct_apr_nov) + '%') + '</tr>'; }).join('') + '</tbody>';

  // what the methods show
  var worstIce = lv.filter(function (r) { return r.icesat2_mae_m != null; }).sort(function (a, b) { return b.icesat2_mae_m - a.icesat2_mae_m; })[0];
  var radarBetter = ra.filter(function (r) { return r.s1_rho_apr_nov != null && r.s1_rho_apr_nov > r.s2_rho; }).map(function (r) { return r.name; });
  $('w1').innerHTML = '<b>The two altimeters measure level best.</b> ICESat-2 follows the gauge within ' + cm(S.icesat2_mae_median_m) + ' on a typical reservoir and SWOT within ' + cm(S.swot_mae_median_m) + '. They complement each other: SWOT gives about ' + rnd(py['SWOT (good quality)']) + ' heights a year but only since 2023, ICESat-2 about ' + rnd(py['ICESat-2']) + ' a year back to 2018. ICESat-2\'s worst case is ' + worstIce.name + ' (' + cm(worstIce.icesat2_mae_m) + '), a narrow reservoir where few clean water points fall inside the shore.';
  $('w2').innerHTML = '<b>Lidar turns a satellite image into level and storage, but only above the survey\'s water line.</b> Where it could be scored, a single lidar survey plus Sentinel-2 area gives the level within ' + cm(S.lidar_level_mae_median_m) + ' (median of ' + S.lidar_scored + '), and its storage beats Part 1\'s gauge-trained curve at ' + S.lidar_storage_better + ' of them. At Pathfinder the survey was flown with the lake high, so every lower level reads as the survey level.';
  $('w3').innerHTML = '<b>Radar is not a drop-in replacement for clear-sky imagery here.</b> Wind on Wyoming\'s reservoirs often makes the water as bright as the land. Radar separates them on ' + Math.round(S.radar_contrast_pct_median) + '% of dates from April to November and ' + Math.round(S.radar_contrast_pct_winter_median) + '% in winter, and its area tracks storage less closely (median ' + S.radar_rho_median.toFixed(2) + ' against ' + S.optical_rho_median.toFixed(2) + ')' + (radarBetter.length ? '. It beats Sentinel-2 at ' + radarBetter.join(', ') + '.' : '.');
  $('w4').innerHTML = '<b>For an ungauged reservoir,</b> these tests point to a SWOT or ICESat-2 height series for the level, with a lidar survey flown at low water to turn level into storage. Sentinel-2 adds area between altimeter passes.';
})();
