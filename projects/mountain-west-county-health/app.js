// Mountain West county health explorer. Data: data/data.js (window.CHR), built by county_health.ipynb.
(function () {
  const D = window.CHR;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const F = D.counties.features;
  const P = F.map((f) => f.properties);
  const MM = Object.fromEntries(D.measures.map((m) => [m.key, m]));
  const fmt = (k, v) => v == null ? 'no data' : k === 'income' ? '$' + Math.round(v).toLocaleString('en-US') : v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
  const STATE_NAMES = { AZ: 'Arizona', CO: 'Colorado', ID: 'Idaho', MT: 'Montana', NV: 'Nevada', NM: 'New Mexico', UT: 'Utah', WY: 'Wyoming' };
  const STATE_FIPS = { AZ: '04', CO: '08', ID: '16', MT: '30', NV: '32', NM: '35', UT: '49', WY: '56' };

  // controls
  const opt = (m) => `<option value="${m.key}">${esc(m.label)} (${esc(m.unit)})</option>`;
  $('out').innerHTML = D.measures.filter((m) => m.group === 'outcome').map(opt).join('');
  $('fac').innerHTML = D.measures.filter((m) => m.group === 'factor').map(opt).join('');
  $('out').value = 'premature_death'; $('fac').value = 'child_poverty';
  Object.keys(STATE_NAMES).forEach((s) => { const o = document.createElement('option'); o.value = s; o.textContent = STATE_NAMES[s]; $('state').appendChild(o); });
  let sel = null;
  const inState = (i) => !$('state').value || P[i].state === $('state').value;

  // colors: light to dark toward the worse end; neutral ramp for measures with no better or worse end
  const WORSE = ['#fde6d8', '#f8c09f', '#f4945f', '#e0662c', '#a8461a'];
  const NEUTRAL = ['#e3edf9', '#b7d2f2', '#84b3ea', '#4d8fdc', '#1f63b8'];
  function classes(k) {
    const v = F.map((_, i) => D.values[k][i]).filter((x, i) => x != null && inState(i)).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((q) => v[Math.floor(q * (v.length - 1))]);
  }
  function colorer(k) {
    const br = classes(k), m = MM[k];
    const ramp = m.worse === null ? NEUTRAL : WORSE;
    return { br, ramp, col: (v) => { if (v == null) return '#d9d9d9'; let c = br.findIndex((b) => v <= b); if (c < 0) c = 4; return m.worse === false ? ramp[4 - c] : ramp[c]; } };
  }

  // two synced maps
  const mk = (id) => {
    const m = L.map(id, { zoomSnap: 0.25, attributionControl: id === 'map2' });
    L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Relief: USGS The National Map · Data: County Health Rankings 2025', maxZoom: 11, opacity: 0.5 }).addTo(m);
    return m;
  };
  const m1 = mk('map1'), m2 = mk('map2');
  let syncing = false;
  const sync = (a, b) => a.on('move', () => { if (syncing) return; syncing = true; b.setView(a.getCenter(), a.getZoom(), { animate: false }); syncing = false; });
  sync(m1, m2); sync(m2, m1);
  const mkLayer = (m) => L.geoJSON(D.counties, {
    style: { weight: 0.5, color: '#ffffff', fillOpacity: 0.9 },
    onEachFeature: (f, l) => {
      l.on('click', () => select(F.indexOf(f)));
      l.on('mouseover', () => hover(F.indexOf(f), true));
      l.on('mouseout', () => hover(F.indexOf(f), false));
    },
  }).addTo(m);
  const g1 = mkLayer(m1), g2 = mkLayer(m2);
  m1.fitBounds(g1.getBounds(), { padding: [4, 4] });
  const layerAt = (g, i) => { let r = null; g.eachLayer((l) => { if (F.indexOf(l.feature) === i) r = l; }); return r; };
  function hover(i, on) {
    [g1, g2].forEach((g) => { const l = layerAt(g, i); if (l) l.setStyle(on ? { weight: 2, color: '#191919' } : styleFor(g, i)); });
  }
  let c1, c2;
  function styleFor(g, i) {
    const k = g === g1 ? $('out').value : $('fac').value, c = g === g1 ? c1 : c2;
    const out = !inState(i);
    return { fillColor: out ? '#ffffff' : c.col(D.values[k][i]), fillOpacity: out ? 0.3 : 0.9, weight: i === sel ? 2.5 : 0.5, color: i === sel ? '#191919' : '#ffffff' };
  }
  function legend(id, k, c) {
    const m = MM[k];
    const lab = [`up to ${fmt(k, c.br[0])}`, `to ${fmt(k, c.br[1])}`, `to ${fmt(k, c.br[2])}`, `to ${fmt(k, c.br[3])}`, `over ${fmt(k, c.br[3])}`];
    const cols = m.worse === false ? c.ramp.slice().reverse() : c.ramp;
    $(id).innerHTML = lab.map((t, j) => `<span><i style="background:${cols[j]}"></i>${t}</span>`).join('') + `<span><i style="background:#d9d9d9"></i>no data</span>`;
  }

  function render() {
    const ko = $('out').value, kf = $('fac').value;
    c1 = colorer(ko); c2 = colorer(kf);
    g1.eachLayer((l) => { const i = F.indexOf(l.feature); l.setStyle(styleFor(g1, i)); l.unbindTooltip(); l.bindTooltip(`<b>${esc(P[i].county)}, ${P[i].state}</b><br>${esc(MM[ko].label)}: ${fmt(ko, D.values[ko][i])}`, { sticky: true }); });
    g2.eachLayer((l) => { const i = F.indexOf(l.feature); l.setStyle(styleFor(g2, i)); l.unbindTooltip(); l.bindTooltip(`<b>${esc(P[i].county)}, ${P[i].state}</b><br>${esc(MM[kf].label)}: ${fmt(kf, D.values[kf][i])}`, { sticky: true }); });
    $('l-out').textContent = `${MM[ko].label}, ${MM[ko].unit}`;
    $('l-fac').textContent = `${MM[kf].label}, ${MM[kf].unit}`;
    legend('lg1', ko, c1); legend('lg2', kf, c2);
    scatter(ko, kf);
    detail();
  }

  // scatter with Spearman correlation of the counties in view
  function ranks(a) { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = new Array(a.length); let i = 0; while (i < s.length) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; }
  function pearson(x, y) { const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); }
  function scatter(ko, kf) {
    const pts = F.map((_, i) => ({ i, x: D.values[kf][i], y: D.values[ko][i] })).filter((p) => p.x != null && p.y != null && inState(p.i));
    const W = 520, H = 340, pd = { l: 60, r: 12, t: 12, b: 40 };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const sx = (v) => pd.l + (v - x0) / (x1 - x0 || 1) * (W - pd.l - pd.r), sy = (v) => H - pd.b - (v - y0) / (y1 - y0 || 1) * (H - pd.t - pd.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Scatter plot of ${esc(MM[kf].label)} against ${esc(MM[ko].label)}">`;
    [0, 0.5, 1].forEach((q) => { const yv = y0 + q * (y1 - y0), xv = x0 + q * (x1 - x0);
      s += `<line x1="${pd.l}" x2="${W - pd.r}" y1="${sy(yv)}" y2="${sy(yv)}" stroke="#e6e6e6"/><text x="${pd.l - 6}" y="${sy(yv) + 4}" text-anchor="end" font-size="10.5" fill="#666">${fmt(ko, yv)}</text>`;
      s += `<text x="${sx(xv)}" y="${H - pd.b + 16}" text-anchor="middle" font-size="10.5" fill="#666">${fmt(kf, xv)}</text>`; });
    s += `<text x="${(pd.l + W - pd.r) / 2}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#191919">${esc(MM[kf].label)}</text>`;
    s += `<text transform="translate(12 ${(pd.t + H - pd.b) / 2}) rotate(-90)" text-anchor="middle" font-size="11" fill="#191919">${esc(MM[ko].label)}</text>`;
    pts.forEach((p) => { const on = p.i === sel; s += `<circle data-i="${p.i}" cx="${sx(p.x)}" cy="${sy(p.y)}" r="${on ? 6 : 4}" fill="${P[p.i].state === 'WY' ? '#257de0' : '#9c9c9c'}" fill-opacity="${on ? 1 : 0.7}" stroke="${on ? '#191919' : '#ffffff'}" stroke-width="${on ? 2 : 0.8}" style="cursor:pointer"><title>${esc(P[p.i].county)}, ${P[p.i].state}: ${fmt(kf, p.x)}, ${fmt(ko, p.y)}</title></circle>`; });
    $('scatter').innerHTML = s + '</svg>';
    $('scatter').querySelectorAll('circle').forEach((c) => c.addEventListener('click', () => select(+c.dataset.i)));
    const r = pts.length > 3 ? pearson(ranks(xs), ranks(ys)) : NaN;
    $('r-note').innerHTML = `<span class="big-r">${isNaN(r) ? '–' : (r > 0 ? '+' : '') + r.toFixed(2)}</span> Spearman rank correlation across ${pts.length} counties in view. Blue dots are Wyoming counties. A strong correlation is an association, not proof of cause.`;
  }

  // county detail and trends
  const TRENDS = Object.keys(D.trends);
  let tk = TRENDS.includes('premature_death') ? 'premature_death' : TRENDS[0];
  $('trend-ctl').innerHTML = `<label for="tk">Trend</label><select id="tk">${TRENDS.map((k) => `<option value="${k}"${k === tk ? ' selected' : ''}>${esc(MM[k].label)}</option>`).join('')}</select>`;
  $('tk').addEventListener('change', (e) => { tk = e.target.value; detail(); });
  function select(i) { sel = sel === i ? null : i; render(); }
  function detail() {
    if (sel == null) { $('d-label').textContent = 'County detail'; $('detail').innerHTML = 'Click a county on either map or a dot in the scatter plot.'; $('trend').innerHTML = ''; return; }
    const p = P[sel], ko = $('out').value, kf = $('fac').value;
    $('d-label').textContent = `${p.county}, ${STATE_NAMES[p.state]}`;
    const pop = D.population[sel];
    $('detail').innerHTML = `<p style="margin:0 0 6px;">Population ${pop ? pop.toLocaleString('en-US') : 'n/a'} · ${fmt('rural', D.values.rural[sel])}% rural</p>` +
      `<p style="margin:0;">${esc(MM[ko].label)}: <b>${fmt(ko, D.values[ko][sel])}</b> ${esc(MM[ko].unit)}<br>${esc(MM[kf].label)}: <b>${fmt(kf, D.values[kf][sel])}</b> ${esc(MM[kf].unit)}</p>`;
    const geo = F[sel].properties.GEOID, st = STATE_FIPS[p.state] + '000';
    const a = (D.trends[tk] || {})[geo] || [], b = (D.trends[tk] || {})[st] || [];
    if (!a.length) { $('trend').innerHTML = '<p class="note">No trend data for this county and measure.</p>'; return; }
    const all = a.concat(b), W = 520, H = 220, pd = { l: 58, r: 84, t: 10, b: 26 };
    const xs = all.map((d) => d[0]), ys = all.map((d) => d[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(0, Math.min(...ys)), y1 = Math.max(...ys) * 1.08;
    const sx = (v) => pd.l + (v - x0) / (x1 - x0 || 1) * (W - pd.l - pd.r), sy = (v) => H - pd.b - (v - y0) / (y1 - y0 || 1) * (H - pd.t - pd.b);
    const line = (d, c, w, dash) => `<polyline fill="none" stroke="${c}" stroke-width="${w}" ${dash ? 'stroke-dasharray="5 4"' : ''} points="${d.map((q) => `${sx(q[0])},${sy(q[1])}`).join(' ')}"/>`;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend of ${esc(MM[tk].label)}">`;
    [0, 0.5, 1].forEach((q) => { const yv = y0 + q * (y1 - y0); s += `<line x1="${pd.l}" x2="${W - pd.r}" y1="${sy(yv)}" y2="${sy(yv)}" stroke="#e6e6e6"/><text x="${pd.l - 6}" y="${sy(yv) + 4}" text-anchor="end" font-size="10.5" fill="#666">${fmt(tk, yv)}</text>`; });
    [x0, Math.round((x0 + x1) / 2), x1].forEach((x) => { s += `<text x="${sx(x)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#666">${x}</text>`; });
    if (b.length) { s += line(b, '#9c9c9c', 2, true); const lb = b[b.length - 1]; s += `<text x="${sx(lb[0]) + 6}" y="${sy(lb[1]) + 4}" font-size="10.5" fill="#666">${p.state} state</text>`; }
    s += line(a, '#257de0', 2.5, false); const la = a[a.length - 1];
    s += `<circle cx="${sx(la[0])}" cy="${sy(la[1])}" r="4" fill="#257de0"/><text x="${sx(la[0]) + 6}" y="${sy(la[1]) - 6}" font-size="10.5" fill="#191919">${esc(p.county.replace(/ County$/, ''))}</text>`;
    $('trend').innerHTML = s + '</svg>' + `<p class="note">${esc(MM[tk].label)}, ${esc(MM[tk].unit)}, County Health Rankings trends file.</p>`;
  }

  ['out', 'fac'].forEach((id) => $(id).addEventListener('change', render));
  $('state').addEventListener('change', () => {
    sel = null; render();
    const s = $('state').value;
    if (s) m1.fitBounds(L.geoJSON({ type: 'FeatureCollection', features: F.filter((f) => f.properties.state === s) }).getBounds(), { padding: [6, 6] });
    else m1.fitBounds(g1.getBounds(), { padding: [4, 4] });
  });
  render();
  if (location.hash === '#demo') select(P.findIndex((p) => p.county === 'Fremont County' && p.state === 'WY'));
})();
