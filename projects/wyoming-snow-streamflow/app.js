/* Wyoming snowpack and streamflow, live.
   Data: USDA NRCS AWDB REST API (SNOTEL) and USGS Water Data OGC API (streamflow).
   Both APIs allow cross-origin requests, so everything runs in the browser. */
(function () {
  'use strict';

  var AWDB = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/';
  var USGS = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections/';
  var USGS_STATS = 'https://api.waterdata.usgs.gov/statistics/v0/observationNormals';
  var WY_BBOX = '-111.06,40.99,-104.05,45.01';
  var MIN_MEDIAN_IN = 0.1;

  // % of median classes: two hues around a gray "near normal" band
  var CLASSES = [
    { max: 50, color: '#A9440F', label: 'Under 50%' },
    { max: 70, color: '#D9662F', label: '50 to 70%' },
    { max: 90, color: '#F0B48E', label: '70 to 90%' },
    { max: 110, color: '#C9D1D6', label: '90 to 110% (near normal)' },
    { max: 130, color: '#8CC4C4', label: '110 to 130%' },
    { max: 150, color: '#2F8F96', label: '130 to 150%' },
    { max: Infinity, color: '#0B4F59', label: '150% or more' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $('status');

  // ---------- dates (local calendar date of the viewer) ----------
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var today = new Date();
  var weekAgo = new Date(today.getTime() - 7 * 864e5);
  var waterYearStart = new Date(today.getMonth() >= 9 ? today.getFullYear() : today.getFullYear() - 1, 9, 1);

  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url.split('?')[0] + ' returned ' + r.status);
      return r.json();
    });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function classFor(pct) {
    if (pct == null) return null;
    for (var i = 0; i < CLASSES.length; i++) if (pct < CLASSES[i].max) return CLASSES[i];
    return CLASSES[CLASSES.length - 1];
  }
  function titleCase(s) {
    return String(s).toLowerCase().replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); })
      .replace(/\bWy\b/g, 'WY').replace(/\bNr\b/g, 'near').replace(/\bAb\b/g, 'above').replace(/\bBl\b/g, 'below')
      .replace(/\bYnp\b/g, 'YNP').replace(/\bLk\b/g, 'Lake').replace(/\bRes\b/g, 'Reservoir').replace(/\bCr\b/g, 'Creek');
  }

  // ---------- map ----------
  var map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false }).fitBounds([[40.99, -111.06], [45.01, -104.05]]);
  map.attributionControl.setPrefix(false);
  // USGS National Map shaded relief: public domain, no API key
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Relief: USGS The National Map', maxZoom: 13, opacity: 0.55
  }).addTo(map);
  map.attributionControl.addAttribution('Data: USDA NRCS, USGS');
  fetch('../../explorer/data/wy-counties.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (geo) {
    if (geo) L.geoJSON(geo, { interactive: false, style: { color: '#7C93A0', weight: 0.8, fill: false } }).addTo(map).bringToBack();
  }).catch(function () {});
  var snowLayer = L.layerGroup().addTo(map);
  var flowLayer = L.layerGroup().addTo(map);
  $('t-snow').addEventListener('change', function (e) { e.target.checked ? snowLayer.addTo(map) : map.removeLayer(snowLayer); });
  $('t-flow').addEventListener('change', function (e) { e.target.checked ? flowLayer.addTo(map) : map.removeLayer(flowLayer); });

  $('legend').innerHTML = CLASSES.map(function (c) {
    return '<div class="legend-row"><span class="dot" style="background:' + c.color + '"></span>' + c.label + '</div>';
  }).join('') + '<div class="legend-row"><span class="dot" style="background:#fff"></span>No normal for this date</div>';

  // ---------- SNOTEL ----------
  function loadSnow() {
    var meta = getJSON(AWDB + 'stations?stationTriplets=*:WY:SNTL&returnStationElements=false');
    var data = getJSON(AWDB + 'data?stationTriplets=*:WY:SNTL&elements=WTEQ,SNWD&duration=DAILY&beginDate=' +
      iso(weekAgo) + '&endDate=' + iso(today) + '&centralTendencyType=MEDIAN');
    return Promise.all([meta, data]).then(function (res) {
      var info = {};
      res[0].forEach(function (s) { info[s.stationTriplet] = s; });
      var rows = [];
      res[1].forEach(function (st) {
        var s = info[st.stationTriplet];
        if (!s) return;
        var byEl = {};
        (st.data || []).forEach(function (d) { byEl[d.stationElement.elementCode] = d.values || []; });
        var swe = (byEl.WTEQ || []).filter(function (v) { return v.value != null; });
        if (!swe.length) return;
        var last = swe[swe.length - 1];
        var depth = (byEl.SNWD || []).filter(function (v) { return v.value != null && v.date === last.date; })[0];
        var med = last.median;
        rows.push({
          id: st.stationTriplet, name: s.name, county: s.countyName, elev: s.elevation,
          lat: s.latitude, lon: s.longitude, date: last.date, swe: last.value,
          median: med, depth: depth ? depth.value : null,
          pct: (med != null && med >= MIN_MEDIAN_IN) ? last.value / med * 100 : null
        });
      });
      rows.forEach(function (r) {
        var c = classFor(r.pct);
        var mk = L.circleMarker([r.lat, r.lon], {
          radius: 7, weight: 1.5, color: c ? '#ffffff' : '#7C93A0', fillColor: c ? c.color : '#ffffff', fillOpacity: 1
        }).bindTooltip('<b>' + esc(r.name) + '</b><br>' + (r.pct == null ? 'No normal for this date' : Math.round(r.pct) + '% of median') +
          ' · ' + r.swe.toFixed(1) + ' in', { direction: 'top' });
        mk.on('click', function () { showSnow(r); });
        mk.addTo(snowLayer);
      });
      renderSnowTable(rows);
      return rows;
    });
  }

  function renderSnowTable(rows) {
    var sorted = rows.slice().sort(function (a, b) {
      if (a.pct == null) return 1; if (b.pct == null) return -1; return a.pct - b.pct;
    });
    document.querySelector('#snow-table tbody').innerHTML = sorted.map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.county) + '</td><td>' + Math.round(r.elev).toLocaleString() +
        '</td><td>' + r.swe.toFixed(1) + '</td><td>' + (r.median == null ? '–' : r.median.toFixed(1)) + '</td><td>' +
        (r.pct == null ? '–' : Math.round(r.pct) + '%') + '</td><td>' + (r.depth == null ? '–' : r.depth) + '</td><td>' + r.date + '</td></tr>';
    }).join('');
  }

  function showSnow(r) {
    var d = $('detail');
    d.innerHTML = '<p class="panel-label">SNOTEL station</p><h3>' + esc(r.name) + '</h3>' +
      '<p>' + esc(r.county) + ' County · ' + Math.round(r.elev).toLocaleString() + ' ft</p>' +
      '<p><span class="big">' + r.swe.toFixed(1) + ' in</span> snow water on ' + r.date +
      (r.pct == null ? '' : ', ' + Math.round(r.pct) + '% of the median (' + r.median.toFixed(1) + ' in)') + '</p>' +
      '<div class="chart" id="chart"><p>Loading this season…</p></div>';
    getJSON(AWDB + 'data?stationTriplets=' + encodeURIComponent(r.id) + '&elements=WTEQ&duration=DAILY&beginDate=' +
      iso(waterYearStart) + '&endDate=' + iso(today) + '&centralTendencyType=MEDIAN').then(function (res) {
      var vals = (((res[0] || {}).data || [])[0] || {}).values || [];
      var obs = [], med = [];
      vals.forEach(function (v) {
        var x = new Date(v.date + 'T12:00:00');
        if (v.value != null) obs.push({ x: x, y: v.value });
        if (v.median != null) med.push({ x: x, y: v.median });
      });
      drawChart($('chart'), { obs: obs, median: med, unit: 'in', obsLabel: 'This season', medLabel: 'Median for the date' });
    }).catch(function () { $('chart').innerHTML = '<p>The season chart could not be loaded.</p>'; });
  }

  // ---------- USGS streamflow ----------
  function loadFlow() {
    return getJSON(USGS + 'latest-continuous/items?f=json&bbox=' + WY_BBOX + '&parameter_code=00060&time=P3D&limit=1000' +
      '&properties=monitoring_location_id,time,value,qualifier').then(function (fc) {
      var feats = fc.features || [];
      if (!feats.length) return [];
      var ids = feats.map(function (f) { return "'" + f.properties.monitoring_location_id + "'"; });
      var names = getJSON(USGS + 'monitoring-locations/items?f=json&limit=1000&properties=monitoring_location_name,state_code' +
        '&filter-lang=cql-text&filter=' + encodeURIComponent('id IN (' + ids.join(',') + ')'));
      return names.then(function (nfc) {
        var nm = {};
        nfc.features.forEach(function (f) { nm[f.id] = f.properties; });
        var gauges = feats.map(function (f) {
          var p = f.properties, n = nm[p.monitoring_location_id] || {};
          return {
            id: p.monitoring_location_id, name: n.monitoring_location_name ? titleCase(n.monitoring_location_name) : p.monitoring_location_id,
            state: n.state_code, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
            time: p.time, value: p.value == null ? null : parseFloat(p.value), qual: (p.qualifier || []).join(', ')
          };
        }).filter(function (g) { return g.state === '56'; });
        gauges.forEach(function (g) {
          var hasFlow = g.value != null;
          var icon = L.divIcon({
            className: '', iconSize: [14, 14], iconAnchor: [7, 7],
            html: '<div style="width:11px;height:11px;transform:rotate(45deg);margin:1px;' +
              (hasFlow ? 'background:#152531;border:1.5px solid #fff;' : 'background:#fff;border:2px solid #7C93A0;') + '"></div>'
          });
          L.marker([g.lat, g.lon], { icon: icon, keyboard: true, title: g.name })
            .bindTooltip('<b>' + esc(g.name) + '</b><br>' + (hasFlow ? g.value.toLocaleString() + ' cubic feet per second' : 'No flow value (' + esc(g.qual.toLowerCase() || 'not reported') + ')'), { direction: 'top' })
            .on('click', function () { showFlow(g); })
            .addTo(flowLayer);
        });
        return gauges;
      });
    });
  }

  function percentileOf(v, pts) {
    // pts: [{p, v}] sorted by p. Linear interpolation, clamped to the ends of the table.
    if (!pts.length) return null;
    if (v <= pts[0].v) return '<' + pts[0].p;
    if (v >= pts[pts.length - 1].v) return '>' + pts[pts.length - 1].p;
    for (var i = 1; i < pts.length; i++) {
      if (v <= pts[i].v) {
        var a = pts[i - 1], b = pts[i];
        return Math.round(a.p + (b.p - a.p) * (v - a.v) / ((b.v - a.v) || 1));
      }
    }
    return null;
  }

  function showFlow(g) {
    var d = $('detail');
    var when = new Date(g.time);
    d.innerHTML = '<p class="panel-label">USGS stream gauge ' + esc(g.id.replace('USGS-', '')) + '</p><h3>' + esc(g.name) + '</h3>' +
      (g.value == null ? '<p>No current flow value. USGS marks this gauge as <b>' + esc(g.qual.toLowerCase() || 'not reporting') + '</b>, which is common when rivers freeze over in winter.</p>'
        : '<p><span class="big">' + g.value.toLocaleString() + ' ft³/s</span> at ' + when.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '</p>') +
      '<div class="chart" id="chart"><p>Loading the last 30 days…</p></div>' +
      '<p style="margin-top:8px;"><a href="https://waterdata.usgs.gov/monitoring-location/' + esc(g.id.replace('USGS-', '')) + '/" style="color:var(--teal);">Open on USGS Water Data →</a></p>';
    var daily = getJSON(USGS + 'daily/items?f=json&monitoring_location_id=' + g.id + '&parameter_code=00060&statistic_id=00003&time=P30D&limit=100&properties=time,value');
    var stats = getJSON(USGS_STATS + '?monitoring_location_id=' + g.id + '&computation_type=percentile&parameter_code=00060').catch(function () { return null; });
    Promise.all([daily, stats]).then(function (res) {
      var obs = res[0].features.filter(function (f) { return f.properties.value != null; }).map(function (f) {
        return { x: new Date(f.properties.time + 'T12:00:00'), y: parseFloat(f.properties.value) };
      }).sort(function (a, b) { return a.x - b.x; });
      var byDay = {};
      var feat = res[1] && res[1].features && res[1].features[0];
      var series = feat ? (feat.properties.data || []).filter(function (s) { return s.parameter_code === '00060'; })[0] : null;
      (series ? series.values : []).forEach(function (v) {
        byDay[v.time_of_year] = v.percentiles.map(function (p, i) { return { p: +p, v: parseFloat(v.values[i]) }; })
          .filter(function (o) { return isFinite(o.v); }).sort(function (a, b) { return a.p - b.p; });
      });
      function pctile(x, p) { var t = byDay[iso(x).slice(5)] || []; var m = t.filter(function (o) { return o.p === p; })[0]; return m ? m.v : null; }
      var band = [], med = [], days = obs.length ? obs : [];
      days.forEach(function (o) {
        var lo = pctile(o.x, 25), hi = pctile(o.x, 75), m = pctile(o.x, 50);
        if (lo != null && hi != null) band.push({ x: o.x, lo: lo, hi: hi });
        if (m != null) med.push({ x: o.x, y: m });
      });
      if (!obs.length) { $('chart').innerHTML = '<p>No daily flow values in the last 30 days (often because of ice).</p>'; return; }
      drawChart($('chart'), { obs: obs, median: med, band: band, unit: 'ft³/s', obsLabel: 'Daily mean flow', medLabel: 'Median for the date', bandLabel: 'Middle half of past years (25th to 75th percentile)' });
      if (g.value != null) {
        var p = percentileOf(g.value, byDay[iso(today).slice(5)] || []);
        if (p != null) $('chart').insertAdjacentHTML('beforebegin', '<p>Current flow is at about the <b>' + p + 'th percentile</b> of past flows for today\'s date.</p>');
      }
    }).catch(function () { $('chart').innerHTML = '<p>The flow chart could not be loaded.</p>'; });
  }

  // ---------- a small SVG line chart with hover readout ----------
  function drawChart(el, o) {
    var W = 360, H = 170, m = { t: 10, r: 10, b: 24, l: 44 };
    var all = o.obs.concat(o.median || []);
    (o.band || []).forEach(function (b) { all.push({ x: b.x, y: b.lo }, { x: b.x, y: b.hi }); });
    if (!o.obs.length) { el.innerHTML = '<p>No data for this period.</p>'; return; }
    var x0 = Math.min.apply(null, all.map(function (p) { return +p.x; })), x1 = Math.max.apply(null, all.map(function (p) { return +p.x; }));
    var y1 = Math.max.apply(null, all.map(function (p) { return p.y; })) * 1.08 || 1, y0 = 0;
    var sx = function (x) { return m.l + (x - x0) / ((x1 - x0) || 1) * (W - m.l - m.r); };
    var sy = function (y) { return H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b); };
    var path = function (pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + sx(p.x).toFixed(1) + ',' + sy(p.y).toFixed(1); }).join(''); };
    var ticks = [0, y1 / 2, y1].map(function (v) {
      return '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" stroke="#C3DCEA" stroke-width="0.6"/>' +
        '<text x="' + (m.l - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" font-size="10" fill="#48606E">' + (v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)) + '</text>';
    }).join('');
    var fmt = function (d) { return d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
    var xl = '<text x="' + m.l + '" y="' + (H - 6) + '" font-size="10" fill="#48606E">' + fmt(new Date(x0)) + '</text>' +
      '<text x="' + (W - m.r) + '" y="' + (H - 6) + '" text-anchor="end" font-size="10" fill="#48606E">' + fmt(new Date(x1)) + '</text>';
    var band = '';
    if (o.band && o.band.length > 1) {
      band = '<path fill="#DCEBF5" d="' + o.band.map(function (b, i) { return (i ? 'L' : 'M') + sx(b.x) + ',' + sy(b.hi); }).join('') +
        o.band.slice().reverse().map(function (b) { return 'L' + sx(b.x) + ',' + sy(b.lo); }).join('') + 'Z"/>';
    }
    var med = (o.median && o.median.length > 1) ? '<path d="' + path(o.median) + '" fill="none" stroke="#7C93A0" stroke-width="1.5" stroke-dasharray="4 3"/>' : '';
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.obsLabel) + ' compared with normal">' +
      ticks + band + med + '<path d="' + path(o.obs) + '" fill="none" stroke="#116E7C" stroke-width="2"/>' + xl +
      '<line id="hover-line" y1="' + m.t + '" y2="' + (H - m.b) + '" stroke="#152531" stroke-width="0.8" visibility="hidden"/>' +
      '<circle id="hover-dot" r="4" fill="#116E7C" stroke="#fff" stroke-width="2" visibility="hidden"/>' +
      '<rect x="' + m.l + '" y="0" width="' + (W - m.l - m.r) + '" height="' + H + '" fill="transparent" id="hover-hit"/></svg>' +
      '<div class="readout" id="readout">Hover over the chart for values (' + esc(o.unit) + ').</div>' +
      '<div class="chart-key"><span class="k-obs">' + esc(o.obsLabel) + '</span>' + (med ? '<span class="k-med">' + esc(o.medLabel) + '</span>' : '') +
      (band ? '<span class="k-band">' + esc(o.bandLabel) + '</span>' : '') + '</div>';
    var svg = el.querySelector('svg'), hl = el.querySelector('#hover-line'), hd = el.querySelector('#hover-dot'), ro = el.querySelector('#readout');
    function nearest(arr, t) { var best = null; arr.forEach(function (p) { if (!best || Math.abs(p.x - t) < Math.abs(best.x - t)) best = p; }); return best; }
    el.querySelector('#hover-hit').addEventListener('mousemove', function (e) {
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      var loc = pt.matrixTransform(svg.getScreenCTM().inverse());
      var t = x0 + (loc.x - m.l) / (W - m.l - m.r) * (x1 - x0);
      var p = nearest(o.obs, t), q = o.median ? nearest(o.median, +p.x) : null;
      hl.setAttribute('x1', sx(p.x)); hl.setAttribute('x2', sx(p.x)); hl.setAttribute('visibility', 'visible');
      hd.setAttribute('cx', sx(p.x)); hd.setAttribute('cy', sy(p.y)); hd.setAttribute('visibility', 'visible');
      ro.textContent = fmt(p.x) + ': ' + p.y.toLocaleString() + ' ' + o.unit + (q && +q.x === +p.x ? '  ·  median ' + q.y.toLocaleString() + ' ' + o.unit : '');
    });
    el.querySelector('#hover-hit').addEventListener('mouseleave', function () {
      hl.setAttribute('visibility', 'hidden'); hd.setAttribute('visibility', 'hidden');
    });
  }

  // ---------- go ----------
  var snowP = loadSnow(), flowP = loadFlow();
  // Shareable links: #snotel=309:WY:SNTL or #gauge=USGS-06186500 opens that chart
  Promise.allSettled([snowP, flowP]).then(function (r) {
    var h = decodeURIComponent(location.hash.slice(1)).split('=');
    if (h[0] === 'snotel' && r[0].status === 'fulfilled') {
      var s = r[0].value.filter(function (x) { return x.id === h[1]; })[0]; if (s) showSnow(s);
    } else if (h[0] === 'gauge' && r[1].status === 'fulfilled') {
      var g = r[1].value.filter(function (x) { return x.id === h[1]; })[0]; if (g) showFlow(g);
    }
  });
  Promise.allSettled([snowP, flowP]).then(function (r) {
    var errs = [];
    if (r[0].status === 'fulfilled') {
      var rows = r[0].value, pcts = rows.map(function (x) { return x.pct; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
      var mid = pcts.length ? (pcts.length % 2 ? pcts[(pcts.length - 1) / 2] : (pcts[pcts.length / 2 - 1] + pcts[pcts.length / 2]) / 2) : null;
      $('s-snow-med').textContent = mid == null ? 'n/a' : Math.round(mid) + '%';
      $('s-snow-n').textContent = rows.length;
    } else errs.push('NRCS snow data (' + r[0].reason.message + ')');
    if (r[1].status === 'fulfilled') {
      var g = r[1].value;
      $('s-flow-n').textContent = g.filter(function (x) { return x.value != null; }).length;
      $('s-ice-n').textContent = g.filter(function (x) { return x.value == null && /ice/i.test(x.qual); }).length;
    } else errs.push('USGS streamflow (' + r[1].reason.message + ')');
    $('stats').hidden = false;
    if (errs.length) {
      statusEl.className = 'ex-status err';
      statusEl.textContent = 'Some live data could not be loaded: ' + errs.join('; ') + '. The other layer still works. Reload to try again.';
    } else {
      statusEl.textContent = 'Live data loaded ' + today.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '.';
    }
  });
})();
