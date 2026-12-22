(function () {
  'use strict';
  var D = window.AH;
  var $ = function (id) { return document.getElementById(id); };
  var n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var pc = function (v) { return Math.round(100 * v) + '%'; };
  var R = function (v) { return '<td style="text-align:right">' + v + '</td>'; };
  var NV = {}; D.naive.forEach(function (r) { NV[r.layer] = r; });
  var names = Object.keys(D.reports);
  var par = names.filter(function (k) { return /parcel/i.test(k); })[0], sub = names.filter(function (k) { return /subdivision/i.test(k); })[0];
  var P = D.reports[par], np = NV[par];
  var nTests = (D.tests.match(/(\d+) passed/) || [0, 0])[1];

  $('s-miss').textContent = pc(np.share_missing);
  $('s-miss-t').textContent = 'of Laramie County\u2019s ' + n0(np.server_count) + ' parcels missing from a plain request, which stopped at ' + n0(np.plain_request) + '. The tool returned all of them';
  $('s-drop').textContent = P.fields_dropped.length;
  $('s-drop-t').textContent = 'personal fields dropped from the parcel layer by default: owner names, mailing addresses, legal descriptions, editor user names';
  $('s-resume').textContent = D.resume.pages + ' requests';
  $('s-resume-t').textContent = 'to rerun the ' + Math.round(P.seconds) + '-second parcel download from the page cache';
  $('s-tests').textContent = nTests + ' tests';
  $('s-tests-t').textContent = 'pass offline against a fake server: failures, no paging, duplicates, withheld shapes, polygon holes';

  var h = '<thead><tr><th>Layer</th><th style="text-align:right">Server count</th><th style="text-align:right">Plain request</th><th style="text-align:right">Harvested</th><th>Method</th><th style="text-align:right">Requests</th><th style="text-align:right">Seconds</th><th>Complete</th><th>Flags</th></tr></thead><tbody>';
  names.forEach(function (k) {
    var r = D.reports[k], nv = NV[k], fl = [];
    if (r.fields_dropped.length) fl.push(r.fields_dropped.length + ' personal fields dropped');
    if (r.invalid_geometries) fl.push(r.invalid_geometries + ' invalid shapes');
    if (r.geometry_withheld) fl.push('shapes withheld by the service');
    h += '<tr><td>' + k + '</td>' + R(n0(r.server_count)) + R(n0(nv.plain_request)) + R(n0(r.downloaded)) + '<td>' + r.method + '</td>' + R(r.pages) + R(r.seconds.toFixed(1)) + '<td>' + (r.complete ? 'Yes' : 'No') + '</td><td>' + (fl.join('; ') || '\u2013') + '</td></tr>';
  });
  $('rep-tbl').innerHTML = h + '</tbody>';
  $('drop-list').textContent = P.fields_dropped.join(', ');

  var S = D.reports[sub], ns = NV[sub];
  $('t1').innerHTML = '<b>A plain request quietly loses most of a large layer.</b> Both county services cap answers at 1,000 records. One plain query returned ' + n0(np.plain_request) + ' of ' + n0(np.server_count) + ' parcels and ' + n0(ns.plain_request) + ' of ' + n0(ns.server_count) + ' subdivisions; the only hint was a flag in the response. The tool read both completely, and its record counts match the servers\u2019 own.';
  $('t2').innerHTML = '<b>Some services hold back shapes, and the tool says so.</b> The county\u2019s subdivision map service answers every query with attributes and empty geometry. The tool flags this as a warning and its command line exits with code 1, so a scheduled job stops instead of saving a layer with no shapes. I found this while working on <a href="../laramie-subdivision-growth/index.html" style="color:var(--teal);">the subdivision growth project</a>.';
  $('t3').innerHTML = '<b>It keeps personal data out of project files by default.</b> On the parcel layer it dropped ' + P.fields_dropped.length + ' fields and kept ' + P.fields_kept.length + ' others, including zoning, acreage and subdivision codes. It also reported ' + P.invalid_geometries + ' invalid parcel shapes for the user to repair.';
})();
