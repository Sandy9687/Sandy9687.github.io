// Wyoming lidar coverage tracker. Data: data/data.js (window.LIDAR), built by lidar_tracker.ipynb.
(function () {
  const D = window.LIDAR;
  const $ = (id) => document.getElementById(id);
  const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---- KPIs and findings -------------------------------------------------
  const S = D.state;
  const oldKm2 = D.newest.features.filter((f) => f.properties.year <= 2019)
    .reduce((a, f) => a + areaKm2(f.geometry), 0);
  const allNewKm2 = D.newest.features.reduce((a, f) => a + areaKm2(f.geometry), 0);
  $('k-ql2').textContent = fmt(S.ql2 / S.km2 * 100, 0) + '%';
  $('k-ql1').textContent = fmt(S.ql1 / S.km2 * 100, 0) + '%';
  $('k-old').textContent = fmt(oldKm2 / allNewKm2 * 100, 0) + '%';
  $('k-wu').textContent = S.work_units;

  const ctys = D.counties.features.map((f) => f.properties);
  const oldest = ctys.filter((c) => c.median_year <= 2019).map((c) => c.name).sort();
  const topQl1 = ctys.slice().sort((a, b) => b.pct_ql1 - a.pct_ql1).slice(0, 3);
  $('findings').innerHTML =
    `All 23 counties are covered by lidar of quality level 2 or better, so in Wyoming the question is no longer where lidar is missing but how old it is. ` +
    `Most of it was flown from 2019 to 2021. The denser QL1 lidar covers ${fmt(S.ql1 / S.km2 * 100, 0)}% of the state, led by ` +
    topQl1.map((c) => `${esc(c.name)} (${fmt(c.pct_ql1, 0)}%)`).join(', ') + `. ` +
    `In ${oldest.length} counties (${oldest.map(esc).join(', ')}) the typical newest lidar dates from 2019 or earlier, which makes them the first candidates for a new collection. ` +
    `USGS index downloaded ${esc(D.wesm_cached)}.`;

  // ---- colors ------------------------------------------------------------
  const YEAR_BINS = [
    { lab: '2019 or earlier', test: (y) => y <= 2019, col: '#d6e6f9' },
    { lab: '2020', test: (y) => y === 2020, col: '#9dc8f7' },
    { lab: '2021', test: (y) => y === 2021, col: '#5ea4ee' },
    { lab: '2022 to 2023', test: (y) => y >= 2022 && y <= 2023, col: '#257de0' },
    { lab: '2024 or later', test: (y) => y >= 2024, col: '#14529c' },
  ];
  const QL = { 'QL 1': '#1b64be', 'QL 2': '#84b9f3', 'Other': '#c8c8c8' };
  const qlLab = (q) => (q === 'Other' ? 'Older (legacy)' : q);
  let colorBy = 'year';
  const fillFor = (p) => colorBy === 'year' ? (YEAR_BINS.find((b) => b.test(p.year)) || YEAR_BINS[0]).col : (QL[p.ql] || '#c8c8c8');

  function drawLegend() {
    const items = colorBy === 'year' ? YEAR_BINS.map((b) => [b.col, b.lab]) : Object.keys(QL).map((k) => [QL[k], qlLab(k)]);
    $('legend').innerHTML = items.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    $('map-label').textContent = colorBy === 'year' ? 'Newest lidar at each place, by year collected' : 'Newest lidar at each place, by quality level';
  }

  // ---- map ---------------------------------------------------------------
  const map = L.map('map', { zoomControl: true, attributionControl: true, zoomSnap: 0.25 }).setView([43.0, -107.55], 6);
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Relief: USGS The National Map · Lidar index: USGS 3DEP WESM', maxZoom: 13, opacity: 0.6,
  }).addTo(map);
  const newestLyr = L.geoJSON(D.newest, {
    style: (f) => ({ fillColor: fillFor(f.properties), fillOpacity: 0.72, color: '#ffffff', weight: 0.6 }),
  }).addTo(map);
  const ctyLyr = L.geoJSON(D.counties, {
    style: { fill: false, color: '#48606E', weight: 1 }, interactive: false,
  }).addTo(map);
  const hiLyr = L.geoJSON(null, { style: { fill: false, color: '#f47230', weight: 2.5 }, interactive: false }).addTo(map);
  map.fitBounds(ctyLyr.getBounds(), { padding: [6, 6] });

  function restyle() { newestLyr.setStyle((f) => ({ fillColor: fillFor(f.properties), fillOpacity: 0.72, color: '#ffffff', weight: 0.6 })); drawLegend(); }
  $('colorby').addEventListener('change', (e) => { colorBy = e.target.value; restyle(); });
  drawLegend();

  // click: every work unit that covers the point
  let marker = null;
  map.on('click', (e) => {
    const pt = [e.latlng.lng, e.latlng.lat];
    const hits = D.workunits.features.filter((f) => inGeom(pt, f.geometry))
      .sort((a, b) => (b.properties.end || '').localeCompare(a.properties.end || ''));
    if (marker) map.removeLayer(marker);
    marker = L.circleMarker(e.latlng, { radius: 6, color: '#ffffff', weight: 2, fillColor: '#191919', fillOpacity: 1 }).addTo(map);
    $('here').innerHTML = hits.length
      ? `<p style="margin:0 0 4px;color:var(--text-dim);">${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}: ${hits.length} work unit${hits.length > 1 ? 's' : ''}</p>` + hits.map(wuCard).join('')
      : 'No lidar work unit covers this point (it may be outside Wyoming).';
    hiLyr.clearLayers(); if (hits.length) hiLyr.addData(hits[0]);
  });
  function wuCard(f) {
    const p = f.properties;
    return `<div class="wu"><b>${esc(p.workunit)}</b><span>${esc(p.start)} to ${esc(p.end)} · ${esc(qlLab(p.ql))} · ${fmt(p.km2)} km² in Wyoming</span>` +
      `<span>1 m DEM spec: ${esc(p.onemeter || 'n/a')}</span>` +
      (p.lpc_link ? `<a href="${esc(p.lpc_link)}" target="_blank" rel="noopener">Point cloud files</a>` : '') +
      (p.metadata_link ? `<a href="${esc(p.metadata_link)}" target="_blank" rel="noopener">Metadata</a>` : '') + `</div>`;
  }

  // ---- county select -----------------------------------------------------
  const ctySel = $('county');
  D.counties.features.slice().sort((a, b) => a.properties.name.localeCompare(b.properties.name))
    .forEach((f) => { const o = document.createElement('option'); o.value = f.properties.name; o.textContent = f.properties.name + ' County'; ctySel.appendChild(o); });
  ctySel.addEventListener('change', () => {
    const f = D.counties.features.find((x) => x.properties.name === ctySel.value);
    if (f) { map.fitBounds(L.geoJSON(f).getBounds(), { padding: [10, 10] }); } else { map.fitBounds(ctyLyr.getBounds(), { padding: [6, 6] }); }
    renderWU();
  });

  // ---- work unit table ---------------------------------------------------
  let sortK = 'end', sortDir = -1;
  const ctyBox = (name) => { const f = D.counties.features.find((x) => x.properties.name === name); return f ? L.geoJSON(f).getBounds() : null; };
  function renderWU() {
    const q = $('q').value.trim().toLowerCase();
    const box = ctySel.value ? ctyBox(ctySel.value) : null;
    let rows = D.workunits.features.filter((f) => {
      const p = f.properties;
      if (q && !(`${p.workunit} ${p.project}`.toLowerCase().includes(q))) return false;
      if (box && !box.intersects(L.geoJSON(f).getBounds())) return false;
      return true;
    });
    rows.sort((a, b) => { const x = a.properties[sortK], y = b.properties[sortK]; return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
    $('wu-count').textContent = `(${rows.length} of ${D.workunits.features.length})`;
    $('wu-tbl').querySelector('tbody').innerHTML = rows.map((f, i) => {
      const p = f.properties;
      return `<tr data-i="${D.workunits.features.indexOf(f)}"><td>${esc(p.workunit)}</td><td>${esc(p.start)}</td><td>${esc(p.end)}</td><td>${esc(qlLab(p.ql))}</td>` +
        `<td>${fmt(p.km2)}</td><td>${esc(p.onemeter || '')}</td><td>${p.lpc_link ? `<a href="${esc(p.lpc_link)}" target="_blank" rel="noopener">Files</a>` : ''}</td></tr>`;
    }).join('');
  }
  $('wu-tbl').querySelectorAll('th[data-k]').forEach((th) => th.addEventListener('click', () => {
    const k = th.dataset.k; sortDir = k === sortK ? -sortDir : 1; sortK = k; renderWU();
  }));
  $('wu-tbl').querySelector('tbody').addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const tr = e.target.closest('tr'); if (!tr) return;
    const f = D.workunits.features[+tr.dataset.i];
    hiLyr.clearLayers(); hiLyr.addData(f); map.fitBounds(hiLyr.getBounds(), { padding: [10, 10] });
    $('here').innerHTML = wuCard(f);
    document.querySelectorAll('#wu-tbl tr.sel').forEach((r) => r.classList.remove('sel')); tr.classList.add('sel');
    $('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('q').addEventListener('input', renderWU);
  renderWU();

  // ---- county table ------------------------------------------------------
  $('cty-tbl').querySelector('tbody').innerHTML = ctys.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) =>
    `<tr><td>${esc(c.name)}</td><td>${fmt(c.pct_ql2_or_better, 1)}%</td><td>${fmt(c.pct_ql1, 1)}%</td><td>${c.newest_year ?? ''}</td><td>${c.median_year ?? ''}</td><td>${c.work_units}</td></tr>`).join('');

  $('print').addEventListener('click', () => window.print());
  if (location.hash === '#demo') map.fire('click', { latlng: L.latLng(43.48, -110.76) });

  // ---- geometry helpers --------------------------------------------------
  function rings(g) { return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; }
  function inRing(pt, r) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function inGeom(pt, g) { return rings(g).some((poly) => inRing(pt, poly[0]) && !poly.slice(1).some((h) => inRing(pt, h))); }
  function areaKm2(g) { // spherical polygon area, good enough for shares
    const R = 6371.0088, rad = Math.PI / 180;
    const ringA = (r) => { let s = 0; for (let i = 0; i < r.length - 1; i++) { s += (r[i + 1][0] - r[i][0]) * rad * (2 + Math.sin(r[i][1] * rad) + Math.sin(r[i + 1][1] * rad)); } return Math.abs(s * R * R / 2); };
    return rings(g).reduce((a, poly) => a + ringA(poly[0]) - poly.slice(1).reduce((b, h) => b + ringA(h), 0), 0);
  }
})();
