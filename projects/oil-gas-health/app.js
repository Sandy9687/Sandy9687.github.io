// Oil and gas wells and health dashboard.
// Data files are written by oil_gas_health.ipynb (Section 15) into web/.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fmt = (v) => (v == null || isNaN(v) ? '–' : Math.round(v).toLocaleString('en-US'));
  const pct = (v, d = 1) => (v == null || isNaN(v) ? '–' : (100 * v).toFixed(d) + '%');
  const num = (v, d = 2) => (v == null || isNaN(v) ? '–' : Number(v).toFixed(d));

  // Sequential ramp, one hue, light to dark. Gray for "none".
  const RAMP = ['#EEF1F3', '#F6DCC8', '#EBB28F', '#D98457', '#B8582D', '#7A3416'];
  const MEASURES = {
    d:  { label: 'Active wells per sq mi', breaks: [0.01, 0.5, 2, 5, 10], fmt: (v) => num(v, 2), tl: ['None', 'Under 0.5', '0.5 to 2', '2 to 5', '5 to 10', '10 or more'] },
    sn: { label: 'Share of residents within 1 km of an active well', breaks: [0.0001, 0.05, 0.15, 0.3, 0.5], fmt: (v) => pct(v), tl: ['None', 'Under 5%', '5 to 15%', '15 to 30%', '30 to 50%', '50% or more'] },
    pn: { label: 'People within 1 km of an active well', breaks: [1, 500, 2000, 10000, 50000], fmt: fmt, tl: ['None', '1 to 499', '500 to 1,999', '2,000 to 9,999', '10,000 to 49,999', '50,000 or more'] },
    wa: { label: 'Active wells', breaks: [1, 50, 250, 1000, 5000], fmt: fmt, tl: ['None', '1 to 49', '50 to 249', '250 to 999', '1,000 to 4,999', '5,000 or more'] },
    asthma: { label: 'Adults with current asthma (%)', health: true },
    copd: { label: 'Adults with COPD (%)', health: true },
    chd: { label: 'Adults with coronary heart disease (%)', health: true },
    stroke: { label: 'Adults who have had a stroke (%)', health: true },
    cancer: { label: 'Adults with cancer, not skin (%)', health: true },
    smoking: { label: 'Adults who smoke (%)', health: true },
  };

  const S = { states: [], counties: null, tracts: {}, state: 'all', measure: 'd', sel: null, countyCache: {} };

  // ---------- map ----------
  const map = L.map('map', { preferCanvas: true, minZoom: 3, maxZoom: 16, zoomSnap: 0.25 }).setView([38.5, -98], 4);
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16, attribution: 'Basemap: USGS The National Map',
  }).addTo(map);
  map.getPane('tilePane').style.filter = 'grayscale(1) opacity(0.6)';
  const renderer = L.canvas({ padding: 0.3 });
  let areaLayer = null, outlineLayer = null, blockLayer = L.layerGroup().addTo(map);
  let lastClose = false;
  map.on('zoomend', () => { const close = map.getZoom() >= 9; if (areaLayer && close !== lastClose) { lastClose = close; areaLayer.setStyle(areaLayer.options.style); } });

  function breaksFor(m, feats) {
    const def = MEASURES[m];
    if (!def.health) return def.breaks;
    const v = feats.map((f) => f.properties[m]).filter((x) => x != null).sort((a, b) => a - b);
    const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
    return [-Infinity, q(0.2), q(0.4), q(0.6), q(0.8)];
  }
  function classOf(v, br) {
    if (v == null || isNaN(v)) return -1;
    let k = 0;
    for (let i = 0; i < br.length; i++) if (v >= br[i]) k = i + 1;
    return k;
  }

  function drawLegend(br) {
    const def = MEASURES[S.measure];
    let labels = def.tl;
    if (def.health) labels = ['', `Under ${num(br[1], 1)}`, `${num(br[1], 1)} to ${num(br[2], 1)}`, `${num(br[2], 1)} to ${num(br[3], 1)}`, `${num(br[3], 1)} to ${num(br[4], 1)}`, `${num(br[4], 1)} or more`];
    let h = `<span style="font-weight:600;color:var(--text);">${def.label}</span>`;
    for (let i = def.health ? 1 : 0; i < RAMP.length; i++) h += `<span><i class="sw" style="background:${RAMP[i]}"></i>${labels[i]}</span>`;
    h += `<span><i class="dot" style="width:9px;height:9px;background:#14303C;"></i>Active well</span>`;
    h += `<span><i class="dot" style="width:12px;height:12px;background:#2F7F8C;opacity:.75;"></i>Census block near a well (size: residents)</span>`;
    $('legend').innerHTML = h;
  }

  function areaFeatures() {
    if (S.state === 'all') return S.counties.features;
    return S.tracts[S.state].features;
  }

  function drawAreas() {
    if (areaLayer) map.removeLayer(areaLayer);
    if (outlineLayer) { map.removeLayer(outlineLayer); outlineLayer = null; }
    const feats = areaFeatures();
    const br = breaksFor(S.measure, feats);
    areaLayer = L.geoJSON({ type: 'FeatureCollection', features: feats }, {
      renderer,
      style: (f) => {
        const k = classOf(f.properties[S.measure], br);
        return { fillColor: k < 0 ? '#FFFFFF' : RAMP[k], fillOpacity: k < 0 ? 0.2 : (map.getZoom() >= 9 ? 0.4 : 0.78), color: '#FFFFFF', weight: S.state === 'all' ? 0.4 : 0.25 };
      },
      onEachFeature: (f, lyr) => {
        lyr.bindTooltip(() => tip(f.properties), { sticky: true, className: 'og-tip' });
        lyr.on('click', () => select(f.properties, lyr));
      },
    }).addTo(map);
    if (S.state !== 'all') {
      const cf = S.counties.features.filter((f) => f.properties.st === S.state);
      outlineLayer = L.geoJSON({ type: 'FeatureCollection', features: cf }, { renderer, interactive: false, style: { fill: false, color: '#14303C', weight: 0.9, opacity: 0.6 } }).addTo(map);
    }
    drawLegend(br);
    $('map-label').textContent = (S.state === 'all' ? 'Counties' : 'Census tracts') + ': ' + MEASURES[S.measure].label.toLowerCase();
  }

  function tip(p) {
    const name = p.c ? `${p.n}, ${p.c}` : p.n;
    let h = `<b>${name}</b> (${p.st})<br>Active wells: ${fmt(p.wa)}<br>Active wells per sq mi: ${num(p.d)}<br>People within 1 km: ${fmt(p.pn)} of ${fmt(p.p)} (${pct(p.sn)})`;
    if (p.asthma != null) h += `<br>Asthma ${num(p.asthma, 1)}% · COPD ${num(p.copd, 1)}% · Heart disease ${num(p.chd, 1)}%`;
    return h;
  }

  // ---------- selection and blocks ----------
  function select(p, lyr) {
    S.sel = p;
    const name = p.c ? `${p.n}, ${p.c}, ${p.st}` : (p.id.length === 2 ? p.name : `${p.n} County, ${p.st}`);
    $('d-name').textContent = name;
    const items = [
      ['Active wells', fmt(p.wa)], ['Wells ever recorded', fmt(p.wt)], ['Active wells per sq mi', num(p.d)],
      ['Residents (2020)', fmt(p.p)], ['Residents within 1 km of an active well', fmt(p.pn)], ['Share of residents', pct(p.sn)],
    ];
    if (p.asthma != null) {
      items.push(['Asthma, adults', num(p.asthma, 1) + '%'], ['COPD, adults', num(p.copd, 1) + '%'], ['Coronary heart disease', num(p.chd, 1) + '%'],
        ['Stroke', num(p.stroke, 1) + '%'], ['Cancer (not skin)', num(p.cancer, 1) + '%'], ['Smoking', num(p.smoking, 1) + '%']);
    }
    $('d-body').innerHTML = items.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
    if (lyr && lyr.getBounds) map.fitBounds(lyr.getBounds(), { maxZoom: 11 });
    const county = p.id.length >= 5 ? p.id.slice(0, 5) : null;
    if (county) loadBlocks(county);
    document.querySelectorAll('.bar-row').forEach((b) => b.classList.toggle('sel', b.dataset.id === p.id));
  }

  async function loadBlocks(county) {
    blockLayer.clearLayers();
    let d = S.countyCache[county];
    if (d === undefined) {
      try {
        const r = await fetch(`web/county/${county}.json`);
        d = r.ok ? await r.json() : null;
      } catch (e) { d = null; }
      S.countyCache[county] = d;
    }
    if (!d) { $('block-note').textContent = 'No active wells or nearby blocks in this county.'; return; }
    d.w.forEach(([x, y]) => L.circleMarker([y, x], { renderer, radius: 2.2, weight: 0, fillColor: '#14303C', fillOpacity: 0.85, interactive: false }).addTo(blockLayer));
    d.b.forEach(([x, y], i) => {
      const pop = d.bp[i];
      L.circleMarker([y, x], { renderer, radius: Math.max(3, Math.min(14, Math.sqrt(pop) * 0.7)), weight: 1, color: '#FFFFFF', fillColor: '#2F7F8C', fillOpacity: 0.7 })
        .bindTooltip(`<b>Block ${d.bid[i]}</b><br>Residents: ${fmt(pop)}<br>Active wells within 1 km: ${fmt(d.bw[i])}`, { className: 'og-tip' })
        .addTo(blockLayer);
    });
    const people = d.bp.reduce((a, b) => a + b, 0);
    $('block-note').textContent = `Showing ${fmt(d.w.length)} active wells and ${fmt(d.b.length)} populated census blocks (${fmt(people)} residents) within 1 km of one, for county ${county}.`;
  }

  // ---------- ranking bars and table ----------
  function rankingRows() {
    const m = MEASURES[S.measure].health ? 'sn' : S.measure;
    if (S.state === 'all') return { m, rows: S.states.map((s) => ({ ...s, n: s.name })), label: 'States' };
    return { m, rows: S.counties.features.map((f) => f.properties).filter((p) => p.st === S.state), label: 'Counties in ' + S.states.find((s) => s.id === S.state).name };
  }
  function drawBars() {
    const { m, rows, label } = rankingRows();
    rows.sort((a, b) => (b[m] || 0) - (a[m] || 0));
    const max = Math.max(...rows.map((r) => r[m] || 0)) || 1;
    $('bars-label').textContent = `${label}, ranked by ${MEASURES[m].label.toLowerCase()}`;
    $('bars').innerHTML = rows.map((r) => `<button class="bar-row" role="listitem" data-id="${r.id}"><span class="nm">${r.n}</span><span class="bar-track"><span class="bar-fill" style="width:${(100 * (r[m] || 0)) / max}%"></span></span><span class="v">${MEASURES[m].fmt(r[m])}</span></button>`).join('');
    $('bars').querySelectorAll('.bar-row').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.id;
      if (id.length === 2) { $('state').value = id; setState(id); return; }
      let target = null;
      areaLayer.eachLayer((l) => { if (l.feature.properties.id === id) target = l; });
      const cf = S.counties.features.find((f) => f.properties.id === id);
      if (cf) select(cf.properties, L.geoJSON(cf));
      else if (target) select(target.feature.properties, target);
    }));
  }
  function drawTable() {
    let rows = S.counties.features.map((f) => f.properties);
    if (S.state !== 'all') rows = rows.filter((p) => p.st === S.state);
    rows.sort((a, b) => b.pn - a.pn);
    $('tbl-title').textContent = S.state === 'all' ? 'Counties, sorted by people within 1 km of an active well (top 300)' : 'Counties in ' + S.states.find((s) => s.id === S.state).name + ', sorted by people within 1 km of an active well';
    $('tbl').querySelector('tbody').innerHTML = rows.slice(0, 300).map((p) => `<tr><td>${p.n}</td><td>${p.st}</td><td>${fmt(p.wa)}</td><td>${fmt(p.wt)}</td><td>${num(p.d)}</td><td>${fmt(p.p)}</td><td>${fmt(p.pn)}</td><td>${pct(p.sn)}</td></tr>`).join('');
  }
  function drawKpis() {
    const rows = S.state === 'all' ? S.states : S.states.filter((s) => s.id === S.state);
    const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
    $('k-active').textContent = fmt(sum('wa'));
    $('k-all').textContent = fmt(sum('wt'));
    $('k-near').textContent = fmt(sum('pn'));
    $('k-share').textContent = pct(sum('pn') / sum('p'));
  }

  // ---------- health chart (static, from health.json) ----------
  function drawHealth(h) {
    const outcomes = ['Current asthma', 'COPD', 'Coronary heart disease', 'Stroke', 'Cancer (not skin)'];
    const W = 760, rowH = 44, top = 14, left = 190, right = 24, H = top + rowH * outcomes.length + 34;
    const recs = h.assoc;
    const lo = Math.min(0, ...recs.map((r) => r.ci_low)), hi = Math.max(0, ...recs.map((r) => r.ci_high));
    const pad = (hi - lo) * 0.08, x0 = lo - pad, x1 = hi + pad;
    const X = (v) => left + ((v - x0) / (x1 - x0)) * (W - left - right);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Health association results">`;
    s += `<line x1="${X(0)}" x2="${X(0)}" y1="${top - 6}" y2="${H - 30}" stroke="#7C93A0" stroke-dasharray="4 3"/>`;
    outcomes.forEach((o, i) => {
      const yc = top + rowH * i + rowH / 2;
      s += `<text x="0" y="${yc + 4}" font-size="13" fill="#1F2B33">${o}</text>`;
      [['Unadjusted', '#7C93A0', -8], ['Adjusted', '#116E7C', 8]].forEach(([m, c, off]) => {
        const r = recs.find((q) => q.outcome === o && q.model === m);
        if (!r) return;
        s += `<line x1="${X(r.ci_low)}" x2="${X(r.ci_high)}" y1="${yc + off}" y2="${yc + off}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
        s += `<circle cx="${X(r.coef)}" cy="${yc + off}" r="5" fill="${c}" stroke="#fff" stroke-width="2"><title>${o}, ${m.toLowerCase()}: ${r.coef.toFixed(3)} (95% CI ${r.ci_low.toFixed(3)} to ${r.ci_high.toFixed(3)})</title></circle>`;
      });
    });
    const raw = (x1 - x0) / 5, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw);
    for (let v = Math.ceil(x0 / step) * step; v <= x1 + 1e-9; v += step) {
      const lab = Math.abs(v) < 1e-9 ? '0' : v.toFixed(step < 0.1 ? 2 : 1);
      s += `<text x="${X(v)}" y="${H - 14}" font-size="11" fill="#5B6B75" text-anchor="middle">${lab}</text>`;
    }
    s += `<text x="${(left + W - right) / 2}" y="${H}" font-size="11.5" fill="#5B6B75" text-anchor="middle">Percentage points of adults</text></svg>`;
    $('assoc').innerHTML = s;
  }

  // ---------- controls ----------
  function fillMeasures() {
    const opts = Object.entries(MEASURES).filter(([, d]) => S.state !== 'all' || !d.health);
    $('measure').innerHTML = opts.map(([k, d]) => `<option value="${k}">${d.label}${d.health ? ' (tracts)' : ''}</option>`).join('');
    if (!opts.some(([k]) => k === S.measure)) S.measure = 'd';
    $('measure').value = S.measure;
  }
  async function setState(st) {
    S.state = st;
    blockLayer.clearLayers();
    $('block-note').textContent = 'Zoom in and click a county or tract to load its census blocks and active wells.';
    if (st !== 'all' && !S.tracts[st]) {
      $('status').textContent = 'Loading census tracts…';
      S.tracts[st] = await (await fetch(`web/tracts/${st}.geojson`)).json();
    }
    fillMeasures();
    drawAreas(); drawBars(); drawTable(); drawKpis();
    if (st === 'all') map.fitBounds(areaLayer.getBounds(), { animate: false });
    else {
      map.fitBounds(L.geoJSON({ type: 'FeatureCollection', features: S.counties.features.filter((f) => f.properties.st === st) }).getBounds(), { animate: false });
      const s = S.states.find((x) => x.id === st);
      select({ ...s, n: s.name });
    }
    $('status').textContent = '';
  }

  async function init() {
    try {
      const [st, co, h] = await Promise.all(['web/states.json', 'web/counties.geojson', 'web/health.json'].map((u) => fetch(u).then((r) => r.json())));
      S.states = st; S.counties = co;
      $('state').innerHTML += st.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
      $('state').addEventListener('change', (e) => setState(e.target.value));
      $('measure').addEventListener('change', (e) => { S.measure = e.target.value; drawAreas(); drawBars(); });
      drawHealth(h);
      // Deep links: #OH or #OH/39151 opens a state, and optionally a county with its blocks.
      const [hs, hc] = decodeURIComponent(location.hash.slice(1)).split('/');
      const start = st.some((s) => s.id === hs) ? hs : 'all';
      $('state').value = start;
      await setState(start);
      if (hc) {
        const cf = S.counties.features.find((f) => f.properties.id === hc);
        if (cf) select(cf.properties, L.geoJSON(cf));
      }
    } catch (e) {
      $('status').textContent = 'Could not load the data files. ' + e.message;
      $('status').classList.add('err');
    }
  }
  init();
})();
