// Mountain West disaster aid explorer. Data: data/data.js (window.FEMA), built by fema_aid.ipynb.
(function () {
  const D = window.FEMA;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  const money = (n) => n >= 1e9 ? '$' + num(n / 1e9, 2) + 'B' : n >= 1e6 ? '$' + num(n / 1e6, 1) + 'M' : n >= 1e3 ? '$' + num(n / 1e3, 0) + 'K' : '$' + num(n, 0);
  const C = D.counties.features.map((f) => f.properties);
  const HZ = D.hazards;
  const COVID = HZ.indexOf('COVID-19');
  const STATE_NAMES = { AZ: 'Arizona', CO: 'Colorado', ID: 'Idaho', MT: 'Montana', NV: 'Nevada', NM: 'New Mexico', UT: 'Utah', WY: 'Wyoming' };
  const MEAS = {
    decl: { lab: 'Declarations including the county', f: (r) => r.decl, fmt: (v) => num(v) },
    pa_pp: { lab: 'Public Assistance per person', f: (r) => r.pop ? r.pa / r.pop : 0, fmt: (v) => '$' + num(v, v < 10 ? 2 : 0) },
    pa: { lab: 'Public Assistance, total', f: (r) => r.pa, fmt: money },
    ihp_pp: { lab: 'Household aid per person', f: (r) => r.pop ? r.ihp / r.pop : 0, fmt: (v) => '$' + num(v, v < 10 ? 2 : 0) },
    ihp: { lab: 'Household aid, total', f: (r) => r.ihp, fmt: money },
  };

  // ---- controls ----------------------------------------------------------
  const hz = $('hazard');
  hz.innerHTML = `<option value="nocovid">All hazards except COVID-19</option>` + HZ.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('') + `<option value="all">All, including COVID-19</option>`;
  const yrs = []; for (let y = D.start; y <= D.end; y++) yrs.push(y);
  $('y0').innerHTML = yrs.map((y) => `<option>${y}</option>`).join('');
  $('y1').innerHTML = yrs.map((y) => `<option${y === D.end ? ' selected' : ''}>${y}</option>`).join('');
  Object.keys(STATE_NAMES).forEach((s) => { const o = document.createElement('option'); o.value = s; o.textContent = STATE_NAMES[s]; $('state').appendChild(o); });
  let selCounty = null;

  const hzOk = (h) => { const v = hz.value; return v === 'all' ? true : v === 'nocovid' ? h !== COVID : h === +v; };
  const inYears = (y) => y >= +$('y0').value && y <= +$('y1').value;
  const inState = (ci) => !$('state').value || C[ci].state === $('state').value;

  function aggregate() {
    const agg = C.map((c) => ({ name: c.NAME, state: c.state, pop: c.pop, decl: 0, pa: 0, ihp: 0 }));
    for (const [ci, y, h, d, pa, ihp] of D.rows) {
      if (!hzOk(h) || !inYears(y)) continue;
      agg[ci].decl += d; agg[ci].pa += pa; agg[ci].ihp += ihp;
    }
    return agg;
  }

  // ---- map ---------------------------------------------------------------
  const map = L.map('map', { zoomSnap: 0.25 }).setView([41, -110], 5);
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Relief: USGS The National Map · Data: OpenFEMA, U.S. Census Bureau', maxZoom: 11, opacity: 0.55,
  }).addTo(map);
  const RAMP = ['#d6e6f9', '#9dc8f7', '#5ea4ee', '#257de0', '#14529c'];
  let breaks = [], vals = [];
  const colorFor = (v) => v <= 0 ? '#f4f6f8' : RAMP[Math.max(0, breaks.findIndex((b) => v <= b))] || RAMP[4];
  const lyr = L.geoJSON(D.counties, {
    style: () => ({ weight: 0.6, color: '#ffffff', fillOpacity: 0.85 }),
    onEachFeature: (f, l) => {
      l.on('click', () => { const i = D.counties.features.indexOf(f); selCounty = selCounty === i ? null : i; render(); });
      l.on('mouseover', () => l.setStyle({ weight: 2, color: '#191919' }));
      l.on('mouseout', () => styleOne(l));
    },
  }).addTo(map);
  map.fitBounds(lyr.getBounds(), { padding: [4, 4] });

  function quantileBreaks(arr) {
    const v = arr.filter((x) => x > 0).sort((a, b) => a - b);
    if (!v.length) return [0, 0, 0, 0, 0];
    return [0.2, 0.4, 0.6, 0.8, 1].map((q) => v[Math.min(v.length - 1, Math.floor(q * (v.length - 1)))]);
  }
  function styleAll() { lyr.eachLayer(styleOne); }
  function styleOne(l) {
    {
      const i = D.counties.features.indexOf(l.feature);
      const out = !inState(i);
      l.setStyle({ fillColor: out ? '#ffffff' : colorFor(vals[i]), fillOpacity: out ? 0.35 : 0.85, weight: i === selCounty ? 2.5 : 0.6, color: i === selCounty ? '#f47230' : '#ffffff' });
      l.unbindTooltip(); l.bindTooltip(`<b>${esc(l.feature.properties.NAME)}, ${l.feature.properties.state}</b><br>${MEAS[$('measure').value].fmt(vals[i])}`, { sticky: true });
    }
  }

  // ---- render ------------------------------------------------------------
  let lastAgg = [];
  function render() {
    const m = MEAS[$('measure').value];
    const agg = aggregate(); lastAgg = agg;
    vals = agg.map(m.f);
    breaks = quantileBreaks(vals.filter((_, i) => inState(i)));
    styleAll();
    if ($('state').value) map.fitBounds(L.geoJSON({ type: 'FeatureCollection', features: D.counties.features.filter((f) => f.properties.state === $('state').value) }).getBounds(), { padding: [6, 6] });
    $('map-label').textContent = m.lab + ', ' + $('y0').value + ' to ' + $('y1').value;
    let lo = 0;
    $('legend').innerHTML = `<span><i style="background:#f4f6f8"></i>None</span>` + breaks.map((b, k) => { const s = `<span><i style="background:${RAMP[k]}"></i>${k === 0 ? 'up to ' + m.fmt(b) : 'over ' + m.fmt(lo) + ' to ' + m.fmt(b)}</span>`; lo = b; return s; }).join('');

    // KPIs
    const inView = agg.map((r, i) => ({ ...r, i })).filter((r) => inState(r.i));
    const decls = filteredDeclarations();
    $('k-decl').textContent = num(decls.length);
    $('k-pa').textContent = money(inView.reduce((a, r) => a + r.pa, 0));
    $('k-ihp').textContent = money(inView.reduce((a, r) => a + r.ihp, 0));
    const top = inView.slice().sort((a, b) => m.f(b) - m.f(a))[0];
    $('k-top').textContent = top && m.f(top) > 0 ? `${top.name}, ${top.state}` : '–';
    $('k-top-lab').textContent = top && m.f(top) > 0 ? `highest ${m.lab.toLowerCase()}: ${m.fmt(m.f(top))}` : 'county with the highest value';

    // table
    const rows = inView.sort((a, b) => m.f(b) - m.f(a));
    $('cty-count').textContent = `(${rows.length})`;
    $('tbl').querySelector('tbody').innerHTML = rows.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.state}</td><td>${num(r.pop)}</td><td>${num(r.decl)}</td><td>${money(r.pa)}</td><td>$${num(r.pop ? r.pa / r.pop : 0, 0)}</td><td>${money(r.ihp)}</td><td>$${num(r.pop ? r.ihp / r.pop : 0, 2)}</td></tr>`).join('');

    // declarations list
    $('decl-list').innerHTML = decls.length ? decls.slice(0, 300).map((d) => `<div><b>${esc(d[0])}</b> · ${esc(d[1])} · ${esc(d[3])} · ${esc(titleCase(d[4]))}</div>`).join('') + (decls.length > 300 ? `<div>…and ${decls.length - 300} more</div>` : '') : '<div>No declarations match.</div>';
    drawChart();
  }
  function filteredDeclarations() {
    const st = $('state').value;
    return D.declarations.filter((d) => (!st || d[2] === st) && inYears(+d[1].slice(0, 4)) && hzOk(HZ.indexOf(d[3])));
  }
  const titleCase = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

  // ---- year chart --------------------------------------------------------
  function drawChart() {
    const key = $('measure').value.replace('_pp', '');
    const perPerson = $('measure').value.endsWith('_pp');
    const y0 = +$('y0').value, y1 = +$('y1').value;
    const by = {}; for (let y = y0; y <= y1; y++) by[y] = 0;
    let pop = 0;
    const pick = (ci) => selCounty != null ? ci === selCounty : inState(ci);
    C.forEach((c, i) => { if (pick(i)) pop += c.pop; });
    if (key === 'decl' && selCounty == null) {
      // whole view: count separate declarations, not county designations
      filteredDeclarations().forEach((d) => { by[+d[1].slice(0, 4)] += 1; });
    } else {
      for (const [ci, y, h, d, pa, ihp] of D.rows) {
        if (!pick(ci) || !hzOk(h) || y < y0 || y > y1) continue;
        by[y] += key === 'decl' ? d : key === 'pa' ? pa : ihp;
      }
    }
    const ys = Object.keys(by).map(Number);
    const vs = ys.map((y) => perPerson ? by[y] / pop : by[y]);
    const m = MEAS[$('measure').value];
    const W = 520, H = 300, P = { l: 58, r: 10, t: 10, b: 28 };
    const mx = Math.max(...vs, 1e-9);
    const bw = (W - P.l - P.r) / ys.length;
    const yv = (v) => H - P.b - (v / mx) * (H - P.t - P.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.lab)} by year">`;
    [0, 0.5, 1].forEach((q) => { const yy = yv(mx * q); svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" stroke="#e6e6e6"/><text x="${P.l - 6}" y="${yy + 4}" text-anchor="end" font-size="10.5" fill="#666">${m.fmt(mx * q)}</text>`; });
    ys.forEach((y, k) => {
      const x = P.l + k * bw, h = H - P.b - yv(vs[k]);
      svg += `<rect x="${x + bw * 0.12}" y="${yv(vs[k])}" width="${bw * 0.76}" height="${Math.max(0, h)}" rx="2" fill="#257de0"><title>${y}: ${m.fmt(vs[k])}</title></rect>`;
      if (ys.length <= 14 || y % 5 === 0) svg += `<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#666">${y}</text>`;
    });
    $('chart').innerHTML = svg + '</svg>';
    const where = selCounty != null ? `${C[selCounty].NAME} County, ${C[selCounty].state}` : ($('state').value ? STATE_NAMES[$('state').value] : 'All 8 states');
    $('chart-label').textContent = (key === 'decl' && selCounty == null ? 'Declarations' : m.lab) + ' by year: ' + where;
    $('chart-note').textContent = selCounty != null ? 'Click the county again to go back to the whole view.' : 'Click a county to see its own history.';
  }

  // ---- CSV ---------------------------------------------------------------
  $('csv').addEventListener('click', () => {
    const head = ['county', 'state', 'population', 'declarations', 'public_assistance_usd', 'pa_per_person_usd', 'household_aid_usd', 'household_aid_per_person_usd'];
    const lines = [head.join(',')].concat(lastAgg.filter((r, i) => inState(i)).map((r) =>
      [`"${r.name}"`, r.state, r.pop, r.decl, Math.round(r.pa), (r.pop ? r.pa / r.pop : 0).toFixed(2), Math.round(r.ihp), (r.pop ? r.ihp / r.pop : 0).toFixed(2)].join(',')));
    const hzName = $('hazard').selectedOptions[0].textContent.replace(/[^A-Za-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `fema_aid_${$('state').value || 'mountain-west'}_${hzName}_${$('y0').value}-${$('y1').value}.csv`;
    a.click(); URL.revokeObjectURL(a.href);
  });

  ['measure', 'hazard', 'y0', 'y1', 'state'].forEach((id) => $(id).addEventListener('change', () => {
    if (+$('y0').value > +$('y1').value) $('y1').value = $('y0').value;
    if (id === 'state') selCounty = null;
    render();
  }));

  // ---- findings (computed from the full data, COVID-19 excluded) ---------
  (function findings() {
    const all = C.map((c) => ({ name: c.NAME, state: c.state, pop: c.pop, decl: 0, pa: 0 }));
    for (const [ci, y, h, d, pa] of D.rows) if (h !== COVID) { all[ci].decl += d; all[ci].pa += pa; }
    const byDecl = all.slice().sort((a, b) => b.decl - a.decl).slice(0, 3);
    const byPa = all.slice().sort((a, b) => b.pa / b.pop - a.pa / a.pop).slice(0, 3);
    const nDecl = D.declarations.filter((d) => d[3] !== 'COVID-19').length;
    const nFire = D.declarations.filter((d) => d[3] === 'Fire').length;
    const wy = all.filter((r) => r.state === 'WY');
    $('findings').innerHTML = `Since ${D.start} the eight states had ${num(nDecl)} declarations other than COVID-19, and ${num(nFire)} of them (${num(nFire / nDecl * 100)}%) were for fire, mostly fire management declarations. ` +
      `The counties named most often are ${byDecl.map((r) => `${esc(r.name)}, ${r.state} (${r.decl})`).join('; ')}. ` +
      `Per person, Public Assistance is highest in ${byPa.map((r) => `${esc(r.name)}, ${r.state} ($${num(r.pa / r.pop)})`).join('; ')}; in Mora and San Miguel counties, New Mexico, almost all of it comes from one declaration, DR-4652, for the 2022 wildfires and the flooding and debris flows that followed. ` +
      `Wyoming's 23 counties were included ${num(wy.reduce((a, r) => a + r.decl, 0))} times in all, the fewest of the eight states.`;
  })();

  render();
})();
