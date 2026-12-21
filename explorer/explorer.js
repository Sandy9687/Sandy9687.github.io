(function () {
  var YEAR = 2023;
  var VARS = [
    'B01003_001E', 'B19013_001E',
    'B17001_001E', 'B17001_002E',
    'B25044_001E', 'B25044_003E', 'B25044_010E',
    'B01001_001E',
    'B01001_020E', 'B01001_021E', 'B01001_022E', 'B01001_023E', 'B01001_024E', 'B01001_025E',
    'B01001_044E', 'B01001_045E', 'B01001_046E', 'B01001_047E', 'B01001_048E', 'B01001_049E'
  ];
  // The Census API now requires a key, which cannot be published in a static site, so the same
  // API response is saved by build_acs_snapshot.ipynb and loaded from this file. VARS lists the columns it holds.
  var URL = 'data/acs5_' + YEAR + '_wy_counties.json';

  var INDICATORS = {
    composite: { label: 'Composite vulnerability index (0 to 100)', short: 'Score', ramp: 'ember', fmt: function (v) { return v.toFixed(0); },
      desc: 'Average rank across poverty, age 65 and over, no vehicle, and low income. Higher means more measures are worse than in most counties.' },
    pov: { label: 'Poverty rate (%)', short: 'Poverty %', ramp: 'teal', fmt: function (v) { return v.toFixed(1) + '%'; },
      desc: 'Share of people for whom poverty status is determined who live below the federal poverty line.' },
    old: { label: 'Population aged 65 and over (%)', short: 'Age 65+ %', ramp: 'teal', fmt: function (v) { return v.toFixed(1) + '%'; },
      desc: 'Older residents can face more risk in evacuations, heat, and smoke.' },
    nov: { label: 'Households with no vehicle (%)', short: 'No vehicle %', ramp: 'teal', fmt: function (v) { return v.toFixed(1) + '%'; },
      desc: 'Owner and renter households with no vehicle available, which limits options when leaving an area quickly.' },
    inc: { label: 'Median household income ($)', short: 'Income', ramp: 'teal', fmt: function (v) { return '$' + Math.round(v).toLocaleString(); },
      desc: 'On this layer, darker means higher income. The composite index treats lower income as more vulnerable.' },
    pop: { label: 'Total population', short: 'Population', ramp: 'teal', fmt: function (v) { return Math.round(v).toLocaleString(); },
      desc: 'Estimated resident population.' }
  };
  var RAMPS = {
    teal: ['#E6F2F2', '#B3D9D9', '#6FB7B7', '#2F8F96', '#116E7C'],
    ember: ['#FBEDE3', '#F3C9AC', '#E9A07A', '#D9662F', '#A9440F']
  };
  var NODATA = '#d9dde0';

  var statusEl = document.getElementById('status');
  var select = document.getElementById('indicator');
  var descEl = document.getElementById('desc');
  var legendEl = document.getElementById('legend');
  var cardEl = document.getElementById('county-card');
  var rankBody = document.getElementById('rank-body');
  var rankHead = document.getElementById('rank-head');

  var map = L.map('map', { zoomSnap: 0.25, attributionControl: true, scrollWheelZoom: false });
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('Census Bureau ACS 5-year ' + (YEAR - 4) + '–' + YEAR);

  var layer = null, values = {}, selected = null, breaks = [];

  function num(x) { var n = parseFloat(x); return (isFinite(n) && n > -1000000) ? n : null; }

  function parseCensus(rows) {
    var head = rows[0], out = {};
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], o = {};
      head.forEach(function (h, j) { o[h] = r[j]; });
      var g = function (k) { return num(o[k]); };
      var pop = g('B01003_001E'), inc = g('B19013_001E');
      var povT = g('B17001_001E'), povN = g('B17001_002E');
      var hhT = g('B25044_001E'), hhO = g('B25044_003E'), hhR = g('B25044_010E');
      var ageT = g('B01001_001E');
      var oldN = 0, oldOk = true;
      ['020', '021', '022', '023', '024', '025', '044', '045', '046', '047', '048', '049'].forEach(function (s) {
        var v = g('B01001_' + s + 'E'); if (v === null) oldOk = false; else oldN += v;
      });
      var fips = o.state + o.county;
      out[fips] = {
        fips: fips,
        name: (o.NAME || '').replace(/, Wyoming$/, ''),
        pop: pop,
        inc: inc,
        pov: (povT && povN !== null) ? povN / povT * 100 : null,
        old: (ageT && oldOk) ? oldN / ageT * 100 : null,
        nov: (hhT && hhO !== null && hhR !== null) ? (hhO + hhR) / hhT * 100 : null
      };
    }
    return out;
  }

  function percentRank(arr, v) {
    var below = 0, equal = 0;
    arr.forEach(function (x) { if (x < v) below++; else if (x === v) equal++; });
    return (below + (equal - 1) / 2) / (arr.length - 1) * 100;
  }

  function addComposite(data) {
    var keys = Object.keys(data);
    var parts = { pov: false, old: false, nov: false, inc: true };
    var pool = {};
    Object.keys(parts).forEach(function (k) {
      pool[k] = keys.map(function (f) { return data[f][k]; }).filter(function (v) { return v !== null; });
    });
    keys.forEach(function (f) {
      var sum = 0, n = 0;
      Object.keys(parts).forEach(function (k) {
        var v = data[f][k];
        if (v === null) return;
        var p = percentRank(pool[k], v);
        sum += parts[k] ? 100 - p : p;
        n++;
      });
      data[f].composite = n === 4 ? sum / n : null;
    });
  }

  function quantileBreaks(vals, k) {
    var s = vals.slice().sort(function (a, b) { return a - b; });
    var b = [];
    for (var i = 1; i < k; i++) {
      var pos = (s.length - 1) * i / k, lo = Math.floor(pos), hi = Math.ceil(pos);
      b.push(s[lo] + (s[hi] - s[lo]) * (pos - lo));
    }
    return b;
  }

  function classOf(v, br) {
    if (v === null || v === undefined) return -1;
    var c = 0;
    for (var i = 0; i < br.length; i++) if (v > br[i]) c = i + 1;
    return c;
  }

  function colorFor(v) {
    var c = classOf(v, breaks);
    if (c < 0) return NODATA;
    return RAMPS[INDICATORS[select.value].ramp][c];
  }

  function styleFeature(f) {
    var d = values[f.properties.fips];
    var v = d ? d[select.value] : null;
    return { fillColor: colorFor(v), weight: selected === f.properties.fips ? 3 : 1, color: selected === f.properties.fips ? '#152531' : '#ffffff', fillOpacity: 0.95 };
  }

  function renderLegend() {
    var key = select.value, ind = INDICATORS[key];
    var vals = Object.keys(values).map(function (f) { return values[f][key]; }).filter(function (v) { return v !== null; });
    breaks = quantileBreaks(vals, 5);
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var ramp = RAMPS[ind.ramp];
    legendEl.innerHTML = '<div class="legend-bar" aria-hidden="true">' + ramp.map(function (c) { return '<span style="background:' + c + '"></span>'; }).join('') + '</div>' +
      '<div class="legend-labels"><span>' + ind.fmt(min) + '</span><span>' + ind.fmt(max) + '</span></div>' +
      '<p style="font-size:12px;color:var(--text-faint);margin:8px 0 0;">Five classes with equal numbers of counties. Grey means no data.</p>';
    descEl.textContent = ind.desc;
  }

  function renderRank() {
    var key = select.value, ind = INDICATORS[key];
    var rows = Object.keys(values).map(function (f) { return values[f]; }).filter(function (d) { return d[key] !== null; });
    rows.sort(function (a, b) { return b[key] - a[key]; });
    rankHead.textContent = ind.short;
    rankBody.innerHTML = rows.map(function (d, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + d.name + '</td><td>' + ind.fmt(d[key]) + '</td></tr>';
    }).join('');
  }

  function renderCard(fips) {
    var d = values[fips];
    if (!d) return;
    function f(k) { return d[k] === null ? 'No data' : INDICATORS[k].fmt(d[k]); }
    cardEl.innerHTML = '<h3>' + d.name + '</h3><table>' +
      '<tr><td>Composite score</td><td>' + f('composite') + '</td></tr>' +
      '<tr><td>Poverty rate</td><td>' + f('pov') + '</td></tr>' +
      '<tr><td>Aged 65 and over</td><td>' + f('old') + '</td></tr>' +
      '<tr><td>No vehicle</td><td>' + f('nov') + '</td></tr>' +
      '<tr><td>Median income</td><td>' + f('inc') + '</td></tr>' +
      '<tr><td>Population</td><td>' + f('pop') + '</td></tr></table>';
  }

  function refresh() {
    renderLegend();
    renderRank();
    if (layer) layer.setStyle(styleFeature);
  }

  function draw(geo) {
    layer = L.geoJSON(geo, {
      style: styleFeature,
      onEachFeature: function (feat, lyr) {
        var fips = feat.properties.fips;
        lyr.bindTooltip(feat.properties.name + ' County', { sticky: true });
        lyr.on('click', function () { selected = fips; layer.setStyle(styleFeature); renderCard(fips); });
      }
    }).addTo(map);
    map.fitBounds(layer.getBounds(), { padding: [10, 10] });
  }

  function fail(msg) {
    statusEl.className = 'ex-status err';
    statusEl.textContent = msg;
  }

  var geoReq = fetch('data/wy-counties.json').then(function (r) {
    if (!r.ok) throw new Error('boundaries');
    return r.json();
  });
  var dataReq = fetch(URL).then(function (r) {
    if (!r.ok) throw new Error('census');
    return r.json();
  });

  geoReq.then(function (geo) {
    draw(geo);
    return dataReq;
  }).then(function (rows) {
    values = parseCensus(rows);
    addComposite(values);
    statusEl.style.display = 'none';
    refresh();
  }).catch(function (e) {
    if (e && e.message === 'boundaries') fail('The county boundaries could not be loaded. Reload the page to try again.');
    else fail('Census data could not be loaded right now. Check your connection and reload the page.');
  });

  select.addEventListener('change', refresh);
})();
