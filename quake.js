/* ChinarNet Earthquake Watch (#/quakes): ten years of earthquakes in and around Jammu, Kashmir and Ladakh, and the latest ones.
   Data: the USGS earthquake catalogue (public, no key), read straight from the visitor's browser and kept for a few hours.
   The page explains where the quakes come from (the Indian plate pushing into Asia), what the numbers show and what is changing.
   Faults on the map are a simplified sketch drawn by ChinarNet from published geological maps: positions are approximate.
   The main script hands over its helpers with Quake.make({...}). */
const Quake = { make(H) {
  const { esc, ago, agoLong, toast } = H;
  const BOX = { minlatitude: 30, maxlatitude: 38, minlongitude: 68.5, maxlongitude: 81 };
  const API = 'https://earthquake.usgs.gov/fdsnws/event/1/query';
  const url = o => API + '?' + new URLSearchParams(Object.assign({ format: 'csv', orderby: 'time', eventtype: 'earthquake' }, BOX, o));
  const ML = 'https://unpkg.com/maplibre-gl@5.24.2/dist/';
  const ML_SRI = { js: 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF', css: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' };
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const TERR = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
  const OFM = 'https://tiles.openfreemap.org';
  const T3 = 'https://unpkg.com/three@0.149.0/build/three.min.js', T3_SRI = 'sha384-RRHfJ6w1mTlKUBMYT/hvnRiOzEB/vyRV3DrQOseb6oYfvaZSfdd0byS4bHps0k2R';
  let t3P = null, SB = null, under = 0, UL = null;
  const loadThree = () => window.THREE ? Promise.resolve(window.THREE) : t3P || (t3P = new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = T3; s.integrity = T3_SRI; s.crossOrigin = 'anonymous';
    s.onload = () => ok(window.THREE); s.onerror = () => { t3P = null; fail(new Error('three')) }; document.head.appendChild(s) }));
  const YEARS = 10, DAY = 864e5, YR = 365.25 * DAY;
  const SXR = [74.797, 34.083];
  // colours: depth uses the first three categorical slots (validated together on dark); magnitude bands a blue ramp
  const DC = { s: '#e76624', i: '#338ced', d: '#00a888' };
  const DN = { s: 'Shallow, 0–70 km', i: 'Intermediate, 70–300 km', d: 'Deep, over 300 km' };
  const MB = ['#1757ac', '#338ced', '#9dc8f7'], MBN = ['Magnitude 4–4.9', '5–5.9', '6 and above'];
  const AGE = ['#9dc8f7', '#519ced', '#2370cd', '#1757ac'], AGEN = ['Last day', 'Last week', 'Last month', 'Older'];
  const INK2 = '#9c9c9c', GRID = '#303030';

  /* ---------- the zones: rough boxes for the region's main earthquake sources ---------- */
  const ZONES = [
    ['hk', 'Hindu Kush deep zone', r => r.lo < 72.2 && r.la > 35.4 && r.la < 37.4 && r.d >= 70],
    ['pamir', 'Pamir', r => r.la >= 37],
    ['afg', 'Hindu Kush and Afghanistan, shallow', r => r.lo < 72.2],
    ['kash', 'Kashmir and Pir Panjal', r => r.la >= 33.2 && r.la < 35 && r.lo < 75.8],
    ['north', 'Nanga Parbat and west Karakoram', r => r.la >= 35 && r.lo < 75.8],
    ['ladakh', 'Ladakh and Karakoram', r => r.lo >= 75.8 && r.la >= 32.6],
    ['front', 'Jammu and the Himalayan front', r => r.la < 33.2 && r.lo >= 73.5],
    ['potwar', 'Salt Range and Potwar', () => true]
  ];
  const zoneOf = r => { for (const [k, , f] of ZONES) if (f(r)) return k; return 'potwar' };
  const ZN = Object.fromEntries(ZONES.map(([k, n]) => [k, n]));
  const dcl = d => d < 70 ? 's' : d < 300 ? 'i' : 'd';

  /* ---------- faults: a simplified sketch (approximate), [name, kind, [[lon, lat], ...]] ---------- */
  const FAULTS = [
    ['Himalayan Frontal Thrust', 'thrust', [[72.0, 32.7], [73.2, 33.0], [73.9, 32.95], [74.5, 32.75], [75.2, 32.5], [75.7, 32.2], [76.4, 31.75], [77.3, 31.1], [78.2, 30.5], [79.0, 30.05]]],
    ['Main Boundary Thrust', 'thrust', [[73.3, 34.85], [73.47, 34.35], [73.75, 33.8], [74.3, 33.3], [74.75, 33.1], [75.3, 32.9], [75.9, 32.6], [76.5, 32.15], [77.2, 31.6], [78.0, 31.05], [79.0, 30.45]]],
    ['Balakot–Bagh fault (2005)', 'thrust', [[73.25, 34.65], [73.5, 34.3], [73.75, 33.95]]],
    ['Main Mantle Thrust', 'suture', [[71.4, 34.6], [72.4, 34.85], [73.4, 35.05], [74.0, 35.6]]],
    ['Shyok suture (Main Karakoram Thrust)', 'suture', [[72.3, 36.0], [73.5, 36.1], [74.6, 35.9], [75.6, 35.4], [76.6, 35.1], [77.5, 34.7], [78.3, 34.2]]],
    ['Indus suture', 'suture', [[75.8, 34.6], [76.4, 34.45], [77.2, 34.2], [77.8, 33.95], [78.4, 33.5], [79.0, 33.0], [79.8, 32.5]]],
    ['Karakoram fault', 'strike', [[76.6, 35.9], [77.3, 35.5], [77.9, 34.9], [78.4, 34.3], [78.8, 33.7], [79.3, 33.1], [79.9, 32.5], [80.5, 32.0]]],
    ['Chaman fault', 'strike', [[67.3, 31.0], [68.2, 32.3], [69.0, 33.5], [69.3, 34.5]]]
  ];
  const CITIES = [['Srinagar', 74.797, 34.083], ['Jammu', 74.857, 32.726], ['Leh', 77.585, 34.164], ['Kargil', 76.126, 34.557], ['Kabul', 69.17, 34.53], ['Delhi', 77.21, 28.61]];

  /* ---------- state ---------- */
  let el = null, rows = [], big = [], loaded = false, loading = null, M = null, mready = false, loadP = null;
  let per = '10y', minM = 4, by = 'depth', dens = 0, faults = 1, lastFetch = 0, liveT = 0;
  const PER = [['30d', 'Last 30 days', 30 * DAY], ['1y', 'Last year', YR], ['5y', '5 years', 5 * YR], ['10y', '10 years', YEARS * YR]];
  const fmtN = n => Number(n).toLocaleString('en-IN');
  const fmtT = t => { const d = new Date(t + 5.5 * 36e5); return `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} IST` };
  const fmtD = t => { const d = new Date(t + 5.5 * 36e5); return `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
  const km = (lo, la) => { const R = 6371, r = Math.PI / 180, a = Math.sin((la - SXR[1]) * r / 2) ** 2 + Math.cos(la * r) * Math.cos(SXR[1] * r) * Math.sin((lo - SXR[0]) * r / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(a))) };
  const mcol = m => m >= 6 ? MB[2] : m >= 5 ? MB[1] : MB[0];
  const ageI = t => { const a = Date.now() - t; return a < DAY ? 0 : a < 7 * DAY ? 1 : a < 30 * DAY ? 2 : 3 };
  const $q = s => el.querySelector(s);

  /* ---------- data ---------- */
  function parseCSV(txt) {
    const out = [], L = txt.split('\n'); if (L.length < 2) return out;
    const H_ = L[0].split(','), ix = k => H_.indexOf(k), it = ix('time'), ila = ix('latitude'), ilo = ix('longitude'), id_ = ix('depth'), im = ix('mag'), iid = ix('id'), ipl = ix('place'), ity = ix('type');
    for (let i = 1; i < L.length; i++) {
      const line = L[i]; if (!line) continue;
      const f = []; let cur = '', q = false;
      for (let j = 0; j < line.length; j++) { const c = line[j]; if (c === '"') q = !q; else if (c === ',' && !q) { f.push(cur); cur = '' } else cur += c }
      f.push(cur);
      if (ity >= 0 && f[ity] && f[ity] !== 'earthquake') continue;
      const m = parseFloat(f[im]); if (!isFinite(m)) continue;
      out.push({ t: Date.parse(f[it]), la: +f[ila], lo: +f[ilo], d: Math.max(0, +f[id_] || 0), m, p: (f[ipl] || '').replace(/(\p{L})\?(?=\p{L})/gu, '$1ā'), id: f[iid] });
    }
    return out;
  }
  const pack = r => [r.t, r.la, r.lo, r.d, r.m, r.p, r.id], unpack = a => ({ t: a[0], la: a[1], lo: a[2], d: a[3], m: a[4], p: a[5], id: a[6] });
  function finish(list) {
    const cut = Date.now() - YEARS * YR, seen = new Set();
    rows = list.filter(r => r.t >= cut && !seen.has(r.id) && seen.add(r.id)).sort((a, b) => b.t - a.t);
    for (const r of rows) { r.z = zoneOf(r); r.c = dcl(r.d) }
  }
  async function load(force) {
    if (loading) return loading;
    loading = (async () => {
      let cache = null; try { cache = JSON.parse(localStorage.getItem('cn-eq10')) } catch (e) { }
      const fresh = cache && cache.rows && Date.now() - cache.at < 3 * 36e5;
      if (cache && cache.rows && !loaded) { finish(cache.rows.map(unpack)); loaded = true; render() }
      if (!fresh || force) {
        // only what is new since the last copy; the whole ten years the first time
        const since = cache && cache.rows && cache.rows.length ? new Date(Math.max(...cache.rows.map(a => a[0])) - 2 * DAY) : new Date(Date.now() - YEARS * YR);
        try {
          const r = await fetch(url({ starttime: since.toISOString().slice(0, 19), minmagnitude: 2.5, limit: 20000 }));
          if (!r.ok) throw new Error('USGS ' + r.status);
          const add = parseCSV(await r.text());
          const all = (cache && cache.rows ? cache.rows.map(unpack) : []).filter(x => !add.some(a => a.id === x.id)).concat(add);
          finish(all); loaded = true; lastFetch = Date.now();
          try { localStorage.setItem('cn-eq10', JSON.stringify({ at: Date.now(), rows: rows.map(pack) })) } catch (e) { }
          render();
        } catch (e) { if (!loaded) { el.classList.add('eq-fail'); el.classList.remove('eq-loading') } else toast('Could not reach the earthquake service just now.') }
      }
      // the big ones since 1900, for the history list (kept a month)
      let bc = null; try { bc = JSON.parse(localStorage.getItem('cn-eqbig')) } catch (e) { }
      if (bc && bc.rows && Date.now() - bc.at < 30 * DAY) big = bc.rows.map(unpack);
      else try {
        const r = await fetch(url({ starttime: '1900-01-01', minmagnitude: 6.3 }));
        if (r.ok) { big = parseCSV(await r.text()); try { localStorage.setItem('cn-eqbig', JSON.stringify({ at: Date.now(), rows: big.map(pack) })) } catch (e) { } }
      } catch (e) { }
      renderLists();
    })().finally(() => { loading = null });
    return loading;
  }

  /* ---------- numbers ---------- */
  const inPer = () => { const span = PER.find(p => p[0] === per)[2], cut = Date.now() - span; return rows.filter(r => r.t >= cut && r.m >= minM) };
  // magnitude of completeness (most common magnitude, +0.2) and the b-value (Aki's maximum likelihood)
  function gr(list) {
    if (list.length < 40) return null;
    const bins = {}; for (const r of list) { const k = Math.round(r.m * 10); bins[k] = (bins[k] || 0) + 1 }
    const mode = +Object.entries(bins).sort((a, b) => b[1] - a[1])[0][0] / 10, mc = Math.round((mode + .2) * 10) / 10;
    const above = list.filter(r => r.m >= mc - 1e-9); if (above.length < 30) return null;
    const mean = above.reduce((a, r) => a + r.m, 0) / above.length, b = Math.LOG10E / (mean - (mc - .05));
    const a = Math.log10(above.length) + b * mc;
    return { mc, b, a, n: above.length };
  }
  const energy = m => Math.pow(10, 1.5 * m + 4.8);            // joules
  const kt = j => j / 4.184e12;                               // kilotonnes of TNT

  /* ---------- build ---------- */
  // the data panel: one view at a time, picked from the tab row or the arrows
  const DK = [['year', 'Each year'], ['mon', 'Last 24 months'], ['gr', 'Size vs how often'], ['dep', 'Depth'], ['x', 'Slice through the earth'], ['zones', 'Sources'], ['en', 'Energy'], ['chg', 'What is changing'], ['why', 'Why it shakes here'], ['lists', 'Latest and strongest'], ['safe', 'If the ground shakes']];
  let dk = 'year';
  function setDk(k, focus) {
    dk = k; const i = DK.findIndex(d => d[0] === k);
    for (const b of el.querySelectorAll('.dk-tabs [data-dk]')) { const on = b.dataset.dk === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) { const r = b.parentNode; if (b.offsetLeft < r.scrollLeft || b.offsetLeft + b.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollLeft = b.offsetLeft - 16; if (focus) b.focus({ preventScroll: true }) } }
    for (const p of el.querySelectorAll('.dk-pane')) p.hidden = p.dataset.pane !== k;
    $q('[data-dk="prev"] span').textContent = DK[(i + DK.length - 1) % DK.length][1];
    $q('[data-dk="next"] span').textContent = DK[(i + 1) % DK.length][1];
  }
  function build() {
    el = document.getElementById('eqroot'); if (!el) return false;
    el.innerHTML = `
      <header class="eq-hero">
        <div><p class="eq-kick"><i class="eq-dot" aria-hidden="true"></i>EARTHQUAKE WATCH</p>
        <h1>Earthquakes in J&amp;K, Ladakh and the region</h1>
        <p class="eq-sub">Ten years of recorded earthquakes, the latest ones, and what they say about the ground under us. Data from the US Geological Survey, checked every few minutes while this page is open.</p></div>
        <div class="eq-live" id="eqlive" aria-live="polite"></div>
      </header>
      <div class="eq-filt" role="group" aria-label="Filters">
        <div class="eq-seg" role="radiogroup" aria-label="Period">${PER.map(([k, n]) => `<button type="button" data-eq="per" data-v="${k}" aria-pressed="${per === k}">${n}</button>`).join('')}</div>
        <div class="eq-seg" role="radiogroup" aria-label="Smallest magnitude">${[4, 4.5, 5, 6].map(v => `<button type="button" data-eq="mag" data-v="${v}" aria-pressed="${minM === v}">M ${v}+</button>`).join('')}</div>
        <div class="eq-seg" role="radiogroup" aria-label="Colour by">${[['depth', 'Colour: depth'], ['age', 'Colour: age']].map(([k, n]) => `<button type="button" data-eq="by" data-v="${k}" aria-pressed="${by === k}">${n}</button>`).join('')}</div>
        <label class="eq-chk"><input type="checkbox" data-eq="faults" ${faults ? 'checked' : ''}> Faults</label>
        <label class="eq-chk"><input type="checkbox" data-eq="dens" ${dens ? 'checked' : ''}> Hot spots</label>
        <label class="eq-chk eq-und"><input type="checkbox" data-eq="under"> Underground</label>
      </div>
      <div class="eq-mapw"><div class="eq-map" id="eqmap" aria-label="Map of earthquakes"></div><div class="eq-lg" id="eqlg"></div><div class="eq-mload">Loading map</div></div>
      <section class="dk" id="eqdeck" aria-label="Earthquake data">
        <div class="dk-head"><p class="eq-kick"><i class="eq-dot" aria-hidden="true"></i>THE DATA</p><p class="dk-hint">Pick a view. The filters above the map change these too.</p></div>
        <div class="eq-tiles" id="eqtiles"></div>
        <div class="dk-tabs" role="tablist" aria-label="Earthquake data views">${DK.map(([k, n], i) => `<button type="button" role="tab" data-dk="${k}" aria-selected="${i === 0}">${n}</button>`).join('')}</div>
        <div class="dk-stage">
          <div class="dk-pane" data-pane="year"><h2 class="eq-h">Earthquakes each year <small>10 years, by size</small></h2><div id="eqyear"></div></div>
          <div class="dk-pane" data-pane="mon" hidden><h2 class="eq-h">Last 24 months <small>each month</small></h2><div id="eqmon"></div></div>
          <div class="dk-pane" data-pane="gr" hidden><h2 class="eq-h">How often each size happens <small>magnitude and frequency</small></h2><div id="eqgr"></div></div>
          <div class="dk-pane" data-pane="dep" hidden><h2 class="eq-h">How deep they start <small>the focus, in km below the surface</small></h2><div id="eqdep"></div></div>
          <div class="dk-pane" data-pane="x" hidden><h2 class="eq-h">Slice through the earth, west to east <small>each dot is a quake: where it started, by longitude and depth</small></h2><div id="eqx"></div></div>
          <div class="dk-pane" data-pane="zones" hidden><h2 class="eq-h">Where they happen <small>the region's earthquake sources</small></h2><div id="eqzones"></div></div>
          <div class="dk-pane" data-pane="en" hidden><h2 class="eq-h">Energy released each year <small>in kilotonnes of TNT</small></h2><div id="eqen"></div></div>
          <div class="dk-pane" data-pane="chg" hidden><h2 class="eq-h">What is changing <small>last 3 years against the 7 before</small></h2><div class="eq-chg" id="eqchg"></div></div>
          <div class="dk-pane" data-pane="why" hidden><h2 class="eq-h">Why the ground shakes here</h2><div class="eq-why" id="eqwhy"></div></div>
          <div class="dk-pane" data-pane="lists" hidden><div class="eq-lists"><div><h2 class="eq-h">Latest</h2><div id="eqlatest"></div></div><div><h2 class="eq-h">Strongest <small id="eqstrongp"></small></h2><div id="eqstrong"></div></div><div><h2 class="eq-h">Big ones since 1900 <small>M 6.3+</small></h2><div id="eqbig"></div></div></div><p class="eq-note">Tap a quake to see it on the map.</p></div>
          <div class="dk-pane" data-pane="safe" hidden><h2 class="eq-h">If the ground shakes</h2><div class="eq-safe">
        <div><b>Drop, cover, hold on</b><p>Get under a strong table or bed and hold on. Stay away from windows, shelves and heavy things that can fall.</p></div>
        <div><b>Outside, find open ground</b><p>Move away from buildings, walls, electric wires and slopes. Do not run inside or out while it shakes.</p></div>
        <div><b>After the shaking</b><p>Expect aftershocks. In the hills, watch for landslides and falling rocks. Check gas and electricity before using them.</p></div>
        <div><b>Emergency</b><p>Call <b>112</b> for police, fire and ambulance, or <b>1077</b> for the district disaster control room.</p></div></div></div>
        </div>
        <div class="dk-nav"><button type="button" data-dk="prev" aria-label="Previous view">← <span></span></button><button type="button" data-dk="next" aria-label="Next view"><span></span> →</button></div>
      </section>
      <section class="sb" id="sbroot" aria-label="Build safe"></section>
      <p class="eq-src">Source: <a href="https://earthquake.usgs.gov/earthquakes/search/" target="_blank" rel="noopener">US Geological Survey earthquake catalogue</a> (public domain), for the area 30–38°N, 68.5–81°E. The catalogue is complete from about magnitude 4–4.5 in this region: smaller quakes are only partly recorded, so trends use magnitude 4.5 and above. India's National Center for Seismology (<a href="https://seismo.gov.in" target="_blank" rel="noopener">seismo.gov.in</a>) also reports smaller local quakes. Faults are a simplified sketch drawn by ChinarNet from published geological maps; positions are approximate. Zones are rough boxes. Nobody can predict earthquakes; these numbers describe the past.</p>
      <div class="eq-tip" id="eqtip" role="tooltip" hidden></div>`;
    el.classList.add('eq-loading');
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    // one tooltip for every chart: marks carry their text in data-t
    const tip = $q('#eqtip');
    el.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('[data-t]'); if (!t || !el.contains(t)) { tip.hidden = true; return }
      tip.innerHTML = t.dataset.t; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY - h - 10; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y < 8) y = e.clientY + 16; tip.style.left = x + 'px'; tip.style.top = y + 'px' });
    el.addEventListener('pointerleave', () => { tip.hidden = true });
    $q('.dk-tabs').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const i = DK.findIndex(x => x[0] === dk); setDk(DK[(i + d + DK.length) % DK.length][0], true) });
    setDk(dk);
    return true;
  }

  /* ---------- charts (plain SVG) ---------- */
  const nice = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p };
  // a bar whose top end is rounded (4px) and whose bottom sits square on the baseline
  const bar = (x, y, w, h, r, fill, t) => { if (h <= 0) return ''; r = Math.min(r, w / 2, h); return `<path d="M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z" fill="${fill}"${t ? ` data-t="${esc(t)}"` : ''}/>` };
  function stacked(cols, o) {
    const W = o.w || 640, Hh = o.h || 220, L = 40, R = 8, T = 10, B = 26, iw = W - L - R, ih = Hh - T - B;
    const max = nice(Math.max(1, ...cols.map(c => c.segs.reduce((a, s) => a + s.v, 0)))), n = cols.length, bw = Math.max(3, iw / n * .68), gap = iw / n;
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = max / 4 * i, y = T + ih - ih * v / max; g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="${GRID}" stroke-width="1"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" class="ax">${fmtN(+v.toFixed(o.dec || 0))}</text>` }
    cols.forEach((c, i) => {
      const x = L + gap * i + (gap - bw) / 2; let y = T + ih;
      const tot = c.segs.reduce((a, s) => a + s.v, 0), last = c.segs.map(s => s.v > 0).lastIndexOf(true);
      c.segs.forEach((s, j) => { if (!s.v) return; const h = ih * s.v / max; y -= h;
        g += j === last ? bar(x, y, bw, h - (j ? 0 : 0), 4, s.c) : `<rect x="${x}" y="${y}" width="${bw}" height="${Math.max(0, h)}" fill="${s.c}"/>`;
        if (j !== last) g += `<rect x="${x}" y="${y - 1}" width="${bw}" height="2" fill="var(--eqs)"/>` });
      g += `<rect x="${L + gap * i}" y="${T}" width="${gap}" height="${ih}" fill="transparent" data-t="${esc(`<b>${c.label}</b>${c.segs.map(s => `<br><i style="background:${s.c}"></i>${s.n}: ${fmtN(o.fmt ? o.fmt(s.v) : s.v)}`).join('')}${c.segs.length > 1 ? `<br>Total: ${fmtN(o.fmt ? o.fmt(tot) : tot)}` : ''}`)}"/>`;
      if (c.tick) g += `<text x="${L + gap * i + gap / 2}" y="${Hh - 8}" text-anchor="middle" class="ax">${esc(c.tick)}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${Hh}" class="eq-svg" role="img" aria-label="${esc(o.label || '')}">${g}<line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" stroke="#555" stroke-width="1"/></svg>`;
  }
  const legend = items => `<div class="eq-key">${items.map(([c, n]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`;
  function yearChart() {
    const y0 = new Date(Date.now() - (YEARS - 1) * YR).getUTCFullYear(), y1 = new Date().getUTCFullYear(), cols = [], tbl = [];
    for (let y = y0; y <= y1; y++) {
      const L_ = rows.filter(r => new Date(r.t).getUTCFullYear() === y && r.m >= minM);
      const s = [L_.filter(r => r.m < 5).length, L_.filter(r => r.m >= 5 && r.m < 6).length, L_.filter(r => r.m >= 6).length];
      cols.push({ label: String(y) + (y === y1 ? ' (so far)' : y === y0 ? ' (part)' : ''), tick: "'" + String(y).slice(2), segs: s.map((v, i) => ({ v, c: MB[i], n: MBN[i] })) });
      tbl.push([y, ...s]);
    }
    $q('#eqyear').innerHTML = legend(MB.map((c, i) => [c, MBN[i]]).filter((_, i) => minM < 6 || i === 2).filter((_, i) => !(minM >= 5 && i === 0))) + stacked(cols, { label: 'Earthquakes each year by magnitude', h: 230 })
      + `<details class="eq-tbl"><summary>Show as a table</summary><table><thead><tr><th>Year</th><th>M ${minM}–4.9</th><th>M 5–5.9</th><th>M 6+</th></tr></thead><tbody>${tbl.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
  }
  function monthChart() {
    const cols = [], now = new Date();
    for (let i = 23; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)), e = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      const L_ = rows.filter(r => r.t >= d && r.t < e && r.m >= minM), nm = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
      cols.push({ label: nm + (i === 0 ? ' (so far)' : ''), tick: i % 3 === 0 ? d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }) : '', segs: [{ v: L_.length, c: MB[1], n: 'Earthquakes' }] });
    }
    const avg = rows.filter(r => r.m >= minM).length / (YEARS * 12);
    $q('#eqmon').innerHTML = stacked(cols, { label: 'Earthquakes each month, last 24 months', h: 210 }) + `<p class="eq-note">The 10-year average is ${avg.toFixed(1)} a month (M ${minM}+). A tall month usually means one big quake and its aftershocks.</p>`;
  }
  function grChart(list) {
    const box = $q('#eqgr'), G = gr(list);
    if (!list.length) { box.innerHTML = '<p class="eq-note">No earthquakes for this choice.</p>'; return }
    const W = 640, Hh = 230, L = 44, R = 10, T = 10, B = 30, iw = W - L - R, ih = Hh - T - B;
    const m0 = Math.floor(Math.min(...list.map(r => r.m)) * 2) / 2, m1 = Math.ceil(Math.max(...list.map(r => r.m)) * 2) / 2 + .01;
    const ms = []; for (let m = m0; m <= m1; m = Math.round((m + .1) * 10) / 10) ms.push(m);
    const pts = ms.map(m => [m, list.filter(r => r.m >= m - 1e-9).length]).filter(p => p[1] > 0);
    const lmax = Math.ceil(Math.log10(pts[0][1])), x = m => L + iw * (m - m0) / (m1 - m0), y = n => T + ih - ih * Math.log10(n) / lmax;
    let g = '';
    for (let k = 0; k <= lmax; k++) g += `<line x1="${L}" x2="${W - R}" y1="${y(10 ** k)}" y2="${y(10 ** k)}" stroke="${GRID}"/><text x="${L - 6}" y="${y(10 ** k) + 4}" text-anchor="end" class="ax">${fmtN(10 ** k)}</text>`;
    for (let m = Math.ceil(m0); m <= m1; m++) g += `<text x="${x(m)}" y="${Hh - 10}" text-anchor="middle" class="ax">M ${m}</text>`;
    if (G) { const xa = Math.max(m0, G.mc), xb = m1, f = m => Math.pow(10, G.a - G.b * m); g += `<line x1="${x(xa)}" y1="${y(Math.max(1, f(xa)))}" x2="${x(xb)}" y2="${y(Math.max(1, f(xb)))}" stroke="#e76624" stroke-width="2" stroke-dasharray="6 4"/>` }
    for (const [m, n] of pts) g += `<circle cx="${x(m)}" cy="${y(n)}" r="4.5" fill="#338ced" stroke="var(--eqs)" stroke-width="2"/><circle cx="${x(m)}" cy="${y(n)}" r="11" fill="transparent" data-t="${esc(`<b>${fmtN(n)}</b> earthquakes of magnitude ${m.toFixed(1)} or more`)}"/>`;
    const yrs = (PER.find(p => p[0] === per)[2]) / YR;
    const every = m => { if (!G) return ''; const r = Math.pow(10, G.a - G.b * m) / yrs; return r >= 1 ? `about ${r < 10 ? r.toFixed(1) : Math.round(r)} a year` : `about one every ${Math.round(1 / r)} years` };
    box.innerHTML = legend([['#338ced', 'Recorded: number at or above each size'], ['#e76624', 'Fitted line']]) + `<svg viewBox="0 0 ${W} ${Hh}" class="eq-svg" role="img" aria-label="Magnitude and frequency, log scale">${g}<line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" stroke="#555"/></svg>`
      + (G ? `<p class="eq-note">Each step up in size is about ${Math.pow(10, G.b).toFixed(0)} times rarer (b-value ${G.b.toFixed(2)}). Worldwide it is usually about 10 times (b close to 1); this region's steeper drop partly comes from how USGS measures mid-size quakes here, so big ones may be more common than the line suggests. From this period's pattern, across the whole region: magnitude 6+ ${every(6)}, magnitude 7+ ${every(7)}. An average, not a forecast.</p>` : '<p class="eq-note">Too few earthquakes in this choice to fit a line.</p>');
  }
  function depthChart(list) {
    const bins = [], step = 20; for (let d = 0; d < 300; d += step) bins.push([d, d + step]); bins.push([300, 700]);
    const n = bins.map(([a, b]) => list.filter(r => r.d >= a && r.d < b).length), max = nice(Math.max(1, ...n));
    const W = 440, rowH = 17, T = 4, L = 70, R = 40, Hh = T + bins.length * rowH + 4, iw = W - L - R;
    let g = '';
    bins.forEach(([a, b], i) => { const y = T + i * rowH, w = iw * n[i] / max, c = DC[dcl(a)];
      g += `<text x="${L - 8}" y="${y + rowH - 3.5}" text-anchor="end" class="ax">${b >= 700 ? '300+ km' : `${a}–${b} km`}</text>`;
      if (n[i]) g += `<path d="M${L},${y + 1.5}H${L + Math.max(w - 4, 0)}Q${L + w},${y + 1.5} ${L + w},${y + 5.5}V${y + rowH - 5.5}Q${L + w},${y + rowH - 1.5} ${L + Math.max(w - 4, 0)},${y + rowH - 1.5}H${L}Z" fill="${c}"/><text x="${L + w + 6}" y="${y + rowH - 3.5}" class="ax">${fmtN(n[i])}</text>`;
      g += `<rect x="0" y="${y}" width="${W}" height="${rowH}" fill="transparent" data-t="${esc(`<b>${fmtN(n[i])}</b> earthquakes started ${b >= 700 ? 'deeper than 300' : `${a}–${b}`} km down`)}"/>` });
    const sh = list.filter(r => r.c === 's').length, it = list.filter(r => r.c === 'i').length;
    $q('#eqdep').innerHTML = legend(['s', 'i', 'd'].map(k => [DC[k], DN[k]])) + `<svg viewBox="0 0 ${W} ${Hh}" class="eq-svg" role="img" aria-label="Number of earthquakes by depth">${g}</svg>`
      + `<p class="eq-note">${list.length ? `${Math.round(sh / list.length * 100)}% shallow, ${Math.round(it / list.length * 100)}% intermediate. Shallow quakes do the most damage near their centre; intermediate ones are felt over a much wider area.` : ''}</p>`;
  }
  function xsection(list) {
    const W = 1200, Hh = 300, L = 54, R = 12, T = 14, B = 30, iw = W - L - R, ih = Hh - T - B, D = 300;
    const x = lo => L + iw * (lo - BOX.minlongitude) / (BOX.maxlongitude - BOX.minlongitude), y = d => T + ih * Math.min(d, D) / D;
    let g = '';
    for (let d = 0; d <= D; d += 50) g += `<line x1="${L}" x2="${W - R}" y1="${y(d)}" y2="${y(d)}" stroke="${GRID}"/><text x="${L - 6}" y="${y(d) + 4}" text-anchor="end" class="ax">${d} km</text>`;
    for (let lo = 70; lo <= 80; lo += 2) g += `<text x="${x(lo)}" y="${Hh - 10}" text-anchor="middle" class="ax">${lo}°E</text>`;
    for (const [n, lo] of [['Hindu Kush', 70.9], ['Kashmir', 74.8], ['Ladakh', 77.6]]) g += `<text x="${x(lo)}" y="${T + 2}" text-anchor="middle" class="ax hl" dy="-2">${n} ▾</text>`;
    const L_ = list.slice().sort((a, b) => a.m - b.m);
    for (const r of L_) g += `<circle cx="${x(r.lo).toFixed(1)}" cy="${y(r.d).toFixed(1)}" r="${Math.max(2.5, (r.m - 3.5) * 2.6).toFixed(1)}" fill="${DC[r.c]}" fill-opacity=".7" stroke="var(--eqs)" stroke-width="1" data-t="${esc(`<b>M ${r.m.toFixed(1)}</b> · ${Math.round(r.d)} km deep<br>${r.p}<br>${fmtT(r.t)}`)}"/>`;
    $q('#eqx').innerHTML = legend(['s', 'i', 'd'].map(k => [DC[k], DN[k]])) + `<svg viewBox="0 0 ${W} ${Hh}" class="eq-svg" role="img" aria-label="Earthquakes by longitude and depth">${g}<line x1="${L}" x2="${W - R}" y1="${T}" y2="${T}" stroke="#777"/><text x="${W - R}" y="${T - 2}" text-anchor="end" class="ax">surface</text></svg>`
      + `<p class="eq-note">The column of dots under the Hindu Kush, reaching 200 km and more, is a slab of plate sinking into the mantle. Under Kashmir and Ladakh nearly everything starts in the top 40 km of the crust. Bigger dot, bigger quake.</p>`;
  }
  function zonesTable(list) {
    const Z = ZONES.map(([k, n]) => { const L_ = list.filter(r => r.z === k); return { k, n, c: L_.length, m5: L_.filter(r => r.m >= 5).length, mx: L_.length ? Math.max(...L_.map(r => r.m)) : null, dep: L_.length ? L_.map(r => r.d).sort((a, b) => a - b)[L_.length >> 1] : null } }).filter(z => z.c).sort((a, b) => b.c - a.c);
    const tot = list.length || 1, max = Math.max(1, ...Z.map(z => z.c));
    $q('#eqzones').innerHTML = `<table class="eq-zt"><thead><tr><th>Source</th><th>Quakes</th><th></th><th>M 5+</th><th>Strongest</th><th>Typical depth</th></tr></thead><tbody>${Z.map(z => `<tr><td>${esc(z.n)}</td><td>${fmtN(z.c)}</td><td class="bar"><i style="width:${(z.c / max * 100).toFixed(1)}%" data-t="${esc(`${Math.round(z.c / tot * 100)}% of all quakes in this choice`)}"></i></td><td>${z.m5}</td><td>M ${z.mx.toFixed(1)}</td><td>${Math.round(z.dep)} km</td></tr>`).join('')}</tbody></table>
      <p class="eq-note">Typical depth is the middle value. Zones are rough boxes on the map, not official divisions.</p>`;
  }
  function energyChart() {
    const y0 = new Date(Date.now() - (YEARS - 1) * YR).getUTCFullYear(), y1 = new Date().getUTCFullYear(), cols = [];
    let top = null;
    for (let y = y0; y <= y1; y++) {
      const L_ = rows.filter(r => new Date(r.t).getUTCFullYear() === y), e = kt(L_.reduce((a, r) => a + energy(r.m), 0)), b = L_.slice().sort((a, b) => b.m - a.m)[0];
      cols.push({ label: String(y) + (b ? ` · biggest M ${b.m.toFixed(1)}` : ''), tick: "'" + String(y).slice(2), segs: [{ v: Math.round(e), c: '#e76624', n: 'Energy, kilotonnes of TNT' }] });
      if (!top || e > top.e) top = { y, e, b };
    }
    $q('#eqen').innerHTML = stacked(cols, { label: 'Energy released each year', h: 210 }) + (top && top.b ? `<p class="eq-note">One big quake outweighs thousands of small ones: each step of 1 in magnitude releases about 32 times more energy. ${top.y} was the biggest year, mostly from the M ${top.b.m.toFixed(1)} near ${esc(top.b.p.replace(/^\d+ km [NSEW]{1,3} of /, ''))}.</p>` : '');
  }

  /* ---------- tiles, live card, lists ---------- */
  function tiles(list) {
    const yrs = PER.find(p => p[0] === per)[2] / YR, s = list.slice().sort((a, b) => b.m - a.m)[0], deep = list.slice().sort((a, b) => b.d - a.d)[0];
    const near = list.filter(r => km(r.lo, r.la) <= 150), G = gr(list);
    const T = [['Earthquakes', fmtN(list.length), `M ${minM}+ in ${PER.find(p => p[0] === per)[1].toLowerCase()}`], ['Magnitude 5+', fmtN(list.filter(r => r.m >= 5).length), `${(list.filter(r => r.m >= 5).length / yrs).toFixed(1)} a year`],
      ['Strongest', s ? `M ${s.m.toFixed(1)}` : '–', s ? fmtD(s.t) : ''], ['Within 150 km of Srinagar', fmtN(near.length), near.length ? `strongest M ${Math.max(...near.map(r => r.m)).toFixed(1)}` : 'none'],
      ['Deepest', deep ? `${Math.round(deep.d)} km` : '–', deep ? `M ${deep.m.toFixed(1)}` : ''], ['b-value', G ? G.b.toFixed(2) : '–', G ? 'world average about 1' : 'too few quakes']];
    $q('#eqtiles').innerHTML = T.map(([n, v, s_]) => `<div class="eq-tile"><small>${esc(n)}</small><b>${esc(v)}</b><em>${esc(s_)}</em></div>`).join('');
  }
  function live() {
    const box = $q('#eqlive'); if (!rows.length) { box.innerHTML = ''; return }
    const now = Date.now(), r = rows[0], c = t => rows.filter(x => now - x.t < t).length;
    box.innerHTML = `<button type="button" class="eq-last" data-eq="fly" data-id="${esc(r.id)}"><small>Latest${now - r.t < DAY ? ' · <span class="new">NEW</span>' : ''}</small><b>M ${r.m.toFixed(1)}</b><span>${esc(r.p)}</span><em>${esc(agoLong(new Date(r.t).toISOString()))} · ${Math.round(r.d)} km deep · ${fmtN(km(r.lo, r.la))} km from Srinagar</em></button>
      <div class="eq-cnt"><div><small>24 hours</small><b>${c(DAY)}</b></div><div><small>7 days</small><b>${c(7 * DAY)}</b></div><div><small>30 days</small><b>${c(30 * DAY)}</b></div></div>
      <p class="eq-upd">Checked ${lastFetch ? esc(ago(new Date(lastFetch).toISOString())) + ' ago' : 'from the saved copy'} · M 2.5+ as recorded by USGS</p>`;
  }
  const item = r => `<button type="button" class="eq-row" data-eq="fly" data-id="${esc(r.id)}"><b class="m" style="--c:${mcol(r.m)}">${r.m.toFixed(1)}</b><span><b>${esc(r.p || 'Unnamed place')}</b><small>${esc(fmtT(r.t))} · ${Math.round(r.d)} km deep · ${fmtN(km(r.lo, r.la))} km from Srinagar</small></span></button>`;
  function renderLists() {
    if (!el) return;
    $q('#eqlatest').innerHTML = rows.slice(0, 12).map(item).join('') || '<p class="eq-note">Loading…</p>';
    const list = inPer(); $q('#eqstrongp').textContent = PER.find(p => p[0] === per)[1].toLowerCase();
    $q('#eqstrong').innerHTML = list.slice().sort((a, b) => b.m - a.m).slice(0, 12).map(item).join('') || '<p class="eq-note">None for this choice.</p>';
    $q('#eqbig').innerHTML = big.length ? big.slice().sort((a, b) => b.t - a.t).slice(0, 40).map(r => `<div class="eq-row h"><b class="m" style="--c:${mcol(r.m)}">${r.m.toFixed(1)}</b><span><b>${esc(r.p || 'Unnamed place')}</b><small>${esc(fmtD(r.t))} · ${Math.round(r.d)} km deep</small></span></div>`).join('') : '<p class="eq-note">Loading…</p>';
  }

  /* ---------- why, and what is changing (worked out from the data) ---------- */
  function why() {
    const M4 = rows.filter(r => r.m >= 4.5), n = M4.length || 1, hk = M4.filter(r => r.z === 'hk').length, kash = rows.filter(r => r.z === 'kash'), kashSh = kash.filter(r => r.c === 's').length;
    const lad = rows.filter(r => r.z === 'ladakh');
    const C = [
      ['plate', 'India is pushing into Asia', `The Indian plate moves north about 4–5 cm a year and is crashing into Asia. That squeeze built the Himalaya, the Karakoram and the Hindu Kush, and it is still going on. The rocks bend and store the strain until a fault slips all at once: that sudden slip is an earthquake. Across the Kashmir Himalaya, roughly 1–2 cm of the squeeze is taken up each year.`],
      ['hk', 'Most quakes here start under the Hindu Kush', `${Math.round(hk / n * 100)}% of the magnitude 4.5+ quakes in these ten years came from one small area under north-east Afghanistan, 70–250 km deep. A slab of old plate is sinking almost straight down into the mantle there, and it cracks as it sinks. Because they start so deep, these quakes are felt across a huge area, from Kabul to Srinagar and Delhi, but usually do less damage at any one place.`],
      ['thrust', 'Shallow faults do the damage', `The Himalayan front is cut by thrust faults, where one slab of rock is pushed up over another: the Main Boundary Thrust, the Himalayan Frontal Thrust and others shown on the map. Quakes on them start in the top 10–20 km, right under towns. In 2005 the Balakot–Bagh fault produced the magnitude 7.6 Kashmir earthquake at about 15 km depth; more than 80,000 people died. ${kash.length ? `Of the ${fmtN(kash.length)} recorded quakes in the Kashmir and Pir Panjal box, ${Math.round(kashSh / kash.length * 100)}% were shallow.` : ''}`],
      ['kf', 'Ladakh: the Karakoram fault', `Behind the Himalaya, India's push also squeezes Tibet sideways. The Karakoram fault, running from the Nubra side past Pangong, lets the land slide past itself sideways by a few millimetres a year. ${lad.length ? `${fmtN(lad.length)} quakes were recorded in the Ladakh and Karakoram box in ten years;` : ''} most are moderate, but such faults can store strain for centuries.`],
      ['gap', 'The Kashmir valley\'s long quiet', `Srinagar has felt great earthquakes before: in 1555 (estimated magnitude 7.5 or more) and in 1885 near Baramulla. A long quiet stretch on a fault does not mean it is safe: it can mean strain is still building. Scientists studying the Kashmir Himalaya say it can produce a very large earthquake, but nobody can say when. Most of the valley is in Zone V, the highest risk zone in India's building code, so strong buildings matter more than anything else.`],
      ['ups', 'Why the counts go up and down', 'A big quake is followed by hundreds of aftershocks, which makes one month or one year look busy. Better instruments also record more small quakes than before, which can look like a rise that is not real. That is why the trends below use only magnitude 4.5 and above, which the catalogue records reliably here.']
    ];
    $q('#eqwhy').innerHTML = C.map(([k, t, p]) => `<article class="eq-w w-${k}"><h3>${esc(t)}</h3><p>${esc(p)}</p></article>`).join('');
  }
  function changing() {
    const now = Date.now(), cut = now - 3 * YR, M45 = rows.filter(r => r.m >= 4.5);
    const rec = M45.filter(r => r.t >= cut), old = M45.filter(r => r.t < cut), oldYrs = (YEARS - 3);
    if (old.length < 30 || rec.length < 10) { $q('#eqchg').innerHTML = '<p class="eq-note">Not enough data yet.</p>'; return }
    const pc = (a, b) => b ? Math.round((a - b) / b * 100) : 0, rate = (L_, y) => L_.length / y;
    const out = [];
    const r1 = rate(rec, 3), r0 = rate(old, oldYrs), d1 = pc(r1, r0);
    out.push(['Rate', `${r1.toFixed(0)} a year`, `Magnitude 4.5+ quakes in the last 3 years, against ${r0.toFixed(0)} a year in the 7 years before: ${Math.abs(d1) < 10 ? 'about the same' : d1 > 0 ? `${d1}% more` : `${-d1}% fewer`}.`, Math.abs(d1) < 10 ? 'flat' : d1 > 0 ? 'up' : 'down']);
    const b1 = rec.filter(r => r.m >= 5).length / 3, b0 = old.filter(r => r.m >= 5).length / oldYrs, d2 = pc(b1, b0);
    out.push(['Bigger ones', `${b1.toFixed(1)} a year`, `Magnitude 5+ in the last 3 years, against ${b0.toFixed(1)} a year before: ${Math.abs(d2) < 15 ? 'about the same' : d2 > 0 ? `${d2}% more` : `${-d2}% fewer`}. With so few, a single sequence can swing this.`, Math.abs(d2) < 15 ? 'flat' : d2 > 0 ? 'up' : 'down']);
    const s1 = rec.filter(r => r.c === 's').length / rec.length, s0 = old.filter(r => r.c === 's').length / old.length;
    out.push(['Depth mix', `${Math.round(s1 * 100)}% shallow`, `Share of shallow quakes (top 70 km) in the last 3 years, against ${Math.round(s0 * 100)}% before. ${Math.abs(s1 - s0) < .05 ? 'No real change.' : s1 > s0 ? 'More of the activity is in the crust, where quakes do more damage.' : 'More of it is in the deep Hindu Kush slab.'}`, Math.abs(s1 - s0) < .05 ? 'flat' : s1 > s0 ? 'up' : 'down']);
    const zc = ZONES.map(([k, n]) => { const a = rec.filter(r => r.z === k).length / 3, b = old.filter(r => r.z === k).length / oldYrs; return { n, a, b, d: b >= 1 ? (a - b) / b : 0, tot: rec.filter(r => r.z === k).length + old.filter(r => r.z === k).length } }).filter(z => z.tot >= 12);
    const up = zc.slice().sort((a, b) => b.d - a.d)[0], dn = zc.slice().sort((a, b) => a.d - b.d)[0];
    if (up && up.d > .2) out.push(['Busier', esc(up.n), `${up.a.toFixed(1)} a year lately, against ${up.b.toFixed(1)} before (magnitude 4.5+).`, 'up']);
    if (dn && dn.d < -.2) out.push(['Quieter', esc(dn.n), `${dn.a.toFixed(1)} a year lately, against ${dn.b.toFixed(1)} before (magnitude 4.5+).`, 'down']);
    const g1 = gr(rows.filter(r => r.t >= cut)), g0 = gr(rows.filter(r => r.t < cut));
    if (g1 && g0) out.push(['b-value', `${g1.b.toFixed(2)} now`, `Against ${g0.b.toFixed(2)} before. A lower value means bigger quakes make up more of the mix, which some scientists link to rising stress; others say it varies by chance. Treat it as a hint, not a warning.`, Math.abs(g1.b - g0.b) < .08 ? 'flat' : g1.b < g0.b ? 'up' : 'down']);
    const m30 = rows.filter(r => now - r.t < 30 * DAY && r.m >= 4).length, avg = rows.filter(r => r.m >= 4).length / (YEARS * 12);
    out.push(['This month', `${m30} quakes`, `Magnitude 4+ in the last 30 days, against an average of ${avg.toFixed(0)} a month over ten years.`, m30 > avg * 1.5 ? 'up' : m30 < avg * .6 ? 'down' : 'flat']);
    $q('#eqchg').innerHTML = out.map(([k, v, t, dir]) => `<div class="eq-c ${dir}"><small>${esc(k)}</small><b>${v}</b><p>${esc(t)}</p></div>`).join('') + '<p class="eq-note">Worked out from the catalogue each time the page loads. The last 3 years are compared with the 7 years before, using magnitude 4.5 and above.</p>';
  }

  /* ---------- map ---------- */
  function loadML() {
    if (window.maplibregl) return Promise.resolve();
    if (loadP) return loadP;
    loadP = new Promise((ok, fail) => {
      const old = document.querySelector('script[src*="maplibre-gl@5.24.2"]');
      if (old) { old.addEventListener('load', ok); old.addEventListener('error', fail); setTimeout(() => window.maplibregl ? ok() : 0, 50); return }
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = ML + 'maplibre-gl.css'; css.integrity = ML_SRI.css; css.crossOrigin = 'anonymous'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = ML + 'maplibre-gl.js'; js.integrity = ML_SRI.js; js.crossOrigin = 'anonymous'; js.onload = ok; js.onerror = () => { loadP = null; fail(new Error('map')) }; document.head.appendChild(js);
    });
    return loadP;
  }
  const fc = f => ({ type: 'FeatureCollection', features: f });
  async function initMap() {
    if (M) return;
    try { await loadML() } catch (e) { $q('.eq-mload').textContent = 'The map could not load.'; return }
    if (M) return;
    const phone = innerWidth < 768;
    M = new maplibregl.Map({ container: $q('#eqmap'), center: phone ? [74.6, 34.0] : [74.8, 34.1], zoom: phone ? 4.6 : 5.6, minZoom: 3.5, maxZoom: 12, maxPitch: 78, attributionControl: { compact: true }, cooperativeGestures: phone,
      style: { version: 8, glyphs: OFM + '/fonts/{fontstack}/{range}.pbf',
        sources: { img: { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' }, hs: { type: 'raster-dem', tiles: [TERR], encoding: 'terrarium', tileSize: 256, maxzoom: 10, attribution: 'Terrain: Mapzen, AWS Open Data' },
          eq: { type: 'geojson', data: fc([]) }, flt: { type: 'geojson', data: fc(FAULTS.map(([n, k, c]) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c }, properties: { n, k } }))) },
          city: { type: 'geojson', data: fc(CITIES.map(([n, lo, la]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lo, la] }, properties: { n } }))) },
          arrow: { type: 'geojson', data: fc([{ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: [[[76.2, 29.4], [76.9, 30.6]], [[76.45, 30.25], [76.9, 30.6], [76.95, 30.15]]] }, properties: {} }]) },
          arrowl: { type: 'geojson', data: fc([{ type: 'Feature', geometry: { type: 'Point', coordinates: [76.2, 29.25] }, properties: { n: 'INDIAN PLATE · moving north about 4–5 cm a year' } }]) } },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#05090d' } },
          { id: 'img', type: 'raster', source: 'img', paint: { 'raster-saturation': -.55, 'raster-brightness-max': .62, 'raster-contrast': .1 } },
          { id: 'hs', type: 'hillshade', source: 'hs', paint: { 'hillshade-exaggeration': .35, 'hillshade-shadow-color': '#000814', 'hillshade-highlight-color': 'rgba(255,255,255,.05)' } },
          { id: 'heat', type: 'heatmap', source: 'eq', layout: { visibility: 'none' }, paint: { 'heatmap-weight': ['interpolate', ['linear'], ['get', 'm'], 4, .3, 6, 1.5], 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 14, 8, 34], 'heatmap-opacity': .75,
            'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', .2, '#0e3d7e', .45, '#2370cd', .7, '#84b9f3', 1, '#ffffff'] } },
          { id: 'flt', type: 'line', source: 'flt', filter: ['==', ['get', 'k'], 'thrust'], layout: { 'line-cap': 'round' }, paint: { 'line-color': 'rgba(255,214,150,.9)', 'line-width': 2 } },
          { id: 'flt-s', type: 'line', source: 'flt', filter: ['==', ['get', 'k'], 'strike'], paint: { 'line-color': 'rgba(255,214,150,.9)', 'line-width': 1.8, 'line-dasharray': [5, 3] } },
          { id: 'flt-u', type: 'line', source: 'flt', filter: ['==', ['get', 'k'], 'suture'], paint: { 'line-color': 'rgba(255,214,150,.9)', 'line-width': 1.8, 'line-dasharray': [1, 2.5] } },
          { id: 'flt-t', type: 'symbol', source: 'flt', layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 10.5, 'text-offset': [0, -.9], 'symbol-spacing': 400 }, paint: { 'text-color': '#ffe2b0', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.2 } },
          { id: 'arrow', type: 'line', source: 'arrow', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 3, 'line-opacity': .85 } },
          { id: 'arrow-t', type: 'symbol', source: 'arrowl', layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-anchor': 'top', 'text-letter-spacing': .06 }, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.4 } },
          { id: 'eq', type: 'circle', source: 'eq', paint: { 'circle-color': ['get', 'col'], 'circle-opacity': ['get', 'op'], 'circle-stroke-color': '#05090d', 'circle-stroke-width': 1,
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['interpolate', ['linear'], ['get', 'm'], 4, 2, 5, 4, 6, 7, 7.5, 13], 9, ['interpolate', ['linear'], ['get', 'm'], 4, 4, 5, 7, 6, 12, 7.5, 22]] } },
          { id: 'eq-new', type: 'circle', source: 'eq', filter: ['<', ['get', 'age'], 7], paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.6, 'circle-radius': 14 } },
          { id: 'city', type: 'circle', source: 'city', paint: { 'circle-radius': 3.5, 'circle-color': '#fff', 'circle-stroke-color': '#000', 'circle-stroke-width': 1 } },
          { id: 'city-t', type: 'symbol', source: 'city', layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 11.5, 'text-anchor': 'left', 'text-offset': [.7, 0], 'text-transform': 'uppercase', 'text-letter-spacing': .1 }, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,.9)', 'text-halo-width': 1.4 } }
        ] } });
    M.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    M.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    M.once('style.load', () => { mready = true; el.classList.add('eq-mapok'); drawMap(); pulse() });
    M.on('mouseenter', 'eq', () => { M.getCanvas().style.cursor = 'pointer' }); M.on('mouseleave', 'eq', () => { M.getCanvas().style.cursor = '' });
    M.on('click', 'eq', e => { const p = e.features[0].properties; pop(e.features[0].geometry.coordinates, p) });
    for (const l of ['flt', 'flt-s', 'flt-u']) M.on('click', l, e => { const p = e.features[0].properties; new maplibregl.Popup({ className: 'eq-pop', maxWidth: '260px' }).setLngLat(e.lngLat).setHTML(`<b>${esc(p.n)}</b><br><small>${p.k === 'thrust' ? 'Thrust fault: rock pushed up over rock' : p.k === 'strike' ? 'Strike-slip fault: the sides slide past each other' : 'Suture: where two old plates were welded together'}. Position approximate.</small>`).addTo(M) });
  }
  /* ---------- underground: a see-through slice of the earth under the map (three.js inside MapLibre) ----------
     Shapes are simplified sketches of published models: the Indian plate's top dips gently north under the Himalaya
     (the Main Himalayan Thrust) and more steeply under the Karakoram; under the Hindu Kush a slab hangs almost vertically. */
  const O = [74.5, 33.8], EXD = 1.5, KX = 111.32 * Math.cos(O[1] * Math.PI / 180), KY = 110.57;
  const loc = (lo, la, dkm) => [(lo - O[0]) * KX, (la - O[1]) * KY, -dkm * EXD];
  const hftLat = lo => { const c = FAULTS[0][2]; if (lo <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (lo <= c[i][0]) { const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (lo - a[0]) / (b[0] - a[0]) } return c[c.length - 1][1] };
  const plateTop = (lo, la) => { const dn = (la - hftLat(lo)) * KY; return dn < 0 ? 6 : 6 + .09 * Math.min(dn, 160) + .32 * Math.max(0, dn - 160) };
  function makeUnder(T) {
    const L = { id: 'under', type: 'custom', renderingMode: '3d' };
    const scene = new T.Scene(), cam = new T.Camera(), mc = maplibregl.MercatorCoordinate.fromLngLat(O, 0), s = mc.meterInMercatorCoordinateUnits() * 1000;
    const base = new T.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new T.Vector3(s, -s, s));
    scene.add(new T.AmbientLight('#ffffff', .75)); const dl = new T.DirectionalLight('#ffffff', .6); dl.position.set(-.4, -.6, 1); scene.add(dl);
    // the Indian plate: a sheet from the plains, dipping north (east of 72.4°E)
    const NX = 60, NY = 40, lo0 = 72.4, lo1 = 81, la0 = 30, la1 = 37.6, pg = new T.BufferGeometry(), pos = [], idx = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const lo = lo0 + (lo1 - lo0) * i / NX, la = la0 + (la1 - la0) * j / NY; pos.push(...loc(lo, la, plateTop(lo, la))) }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d) }
    pg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); pg.setIndex(idx); pg.computeVertexNormals();
    scene.add(new T.Mesh(pg, new T.MeshLambertMaterial({ color: '#b5703a', transparent: true, opacity: .38, side: T.DoubleSide, depthWrite: false })));
    scene.add(new T.LineSegments(new T.WireframeGeometry(pg), new T.LineBasicMaterial({ color: '#e7a86a', transparent: true, opacity: .16 })));
    // a thick slab under it (the plate is ~100 km thick): its lower face, fainter
    const pg2 = pg.clone(), p2 = pg2.attributes.position; for (let k = 0; k < p2.count; k++) p2.setZ(k, p2.getZ(k) - 90 * EXD); p2.needsUpdate = true;
    scene.add(new T.Mesh(pg2, new T.MeshLambertMaterial({ color: '#7a4a26', transparent: true, opacity: .14, side: T.DoubleSide, depthWrite: false })));
    // the Hindu Kush slab: hanging almost straight down, 60–260 km
    const hk = [[69.6, 35.9], [70.3, 36.2], [70.9, 36.45], [71.5, 36.6], [72.0, 36.75]], hg = new T.BufferGeometry(), hp = [], hi = [], HZ = 12;
    hk.forEach(([lo, la]) => { for (let k = 0; k <= HZ; k++) { const d = 40 + 230 * k / HZ; hp.push(...loc(lo, la + .0035 * (d - 40) / 10, d)) } });
    for (let a = 0; a < hk.length - 1; a++) for (let k = 0; k < HZ; k++) { const p = a * (HZ + 1) + k, q = p + HZ + 1; hi.push(p, q, p + 1, p + 1, q, q + 1) }
    hg.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals();
    scene.add(new T.Mesh(hg, new T.MeshLambertMaterial({ color: '#1fb38f', transparent: true, opacity: .42, side: T.DoubleSide, depthWrite: false })));
    scene.add(new T.LineSegments(new T.WireframeGeometry(hg), new T.LineBasicMaterial({ color: '#6ff0cf', transparent: true, opacity: .25 })));
    // depth lines every 50 km on two walls of the box
    const gp = [], gw = [[68.5, 30], [81, 30]], gn = [[68.5, 30], [68.5, 38]];
    for (let d = 0; d <= 300; d += 50) for (const w of [gw, gn]) gp.push(...loc(w[0][0], w[0][1], d), ...loc(w[1][0], w[1][1], d));
    for (let lo = 70; lo <= 80; lo += 2) gp.push(...loc(lo, 30, 0), ...loc(lo, 30, 300));
    for (let la = 31; la <= 37; la += 2) gp.push(...loc(68.5, la, 0), ...loc(68.5, la, 300));
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3));
    scene.add(new T.LineSegments(gg, new T.LineBasicMaterial({ color: '#9dc8f7', transparent: true, opacity: .35 })));
    const labs = [], lbox = document.createElement('div'); lbox.className = 'eq-ul'; $q('.eq-mapw').appendChild(lbox); L.lbox = lbox;
    const label = (txt, at, sz, col) => { const d = document.createElement('span'); d.textContent = txt; d.style.color = col || '#fff'; if (sz >= 34) d.className = 'big'; lbox.appendChild(d); labs.push([d, new T.Vector3(...at)]) };
    const v3 = new T.Vector3();
    for (let d = 50; d <= 300; d += 50) label(d + ' km', loc(68.6, 30.05, d), 26, '#cfe3ff');
    label('INDIAN PLATE', loc(77.4, 32.4, plateTop(77.4, 32.4) + 25), 40, '#ffd0a0'); label('HINDU KUSH SLAB', loc(70.2, 36.0, 200), 40, '#9ff5dd');
    label('PLATE SLIDES NORTH UNDER ASIA →', loc(75.6, 30.6, 40), 34, '#ffffff');
    // the quakes themselves, at the depth where they started
    const sg = new T.SphereGeometry(1, 10, 8), smat = new T.MeshLambertMaterial({ vertexColors: false }); let im = null, lines = null;
    L.quakes = list => {
      if (im) { scene.remove(im); im.dispose && im.dispose() } if (lines) { scene.remove(lines); lines.geometry.dispose() }
      im = new T.InstancedMesh(sg, smat, Math.max(1, list.length)); const mt = new T.Matrix4(), col = new T.Color(), lp = [];
      list.forEach((r, i) => { const p = loc(r.lo, r.la, r.d), rad = 2.2 + Math.max(0, r.m - 4) * 4.2; mt.makeScale(rad, rad, rad).setPosition(...p); im.setMatrixAt(i, mt); im.setColorAt(i, col.set(DC[r.c]));
        if (r.m >= 5.5) lp.push(...loc(r.lo, r.la, 0), ...p) });
      im.count = list.length; scene.add(im);
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); lines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .3 })); scene.add(lines);
      if (M) M.triggerRepaint();
    };
    L.onAdd = (map, gl) => { L.r = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); L.r.autoClear = false };
    L.render = (gl, args) => { cam.projectionMatrix = new T.Matrix4().fromArray(args.defaultProjectionData.mainMatrix).multiply(base);
      const cv = M.getCanvas(), w = cv.clientWidth, h = cv.clientHeight;
      for (const [d, p] of labs) { v3.copy(p).applyMatrix4(cam.projectionMatrix); const ok = v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1; d.style.display = ok ? '' : 'none'; if (ok) d.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(0)}px,${((1 - v3.y) / 2 * h).toFixed(0)}px)` } L.r.resetState(); L.r.render(scene, cam) };
    return L;
  }
  async function setUnder(v) {
    under = v ? 1 : 0; if (!M || !mready) return;
    if (under && !UL) { try { UL = makeUnder(await loadThree()); M.addLayer(UL, 'city') } catch (e) { toast('The underground view could not load.'); under = 0; $q('[data-eq="under"]').checked = false; return } }
    if (UL) M.setLayoutProperty('under', 'visibility', under ? 'visible' : 'none');
    if (UL) UL.lbox.hidden = !under;
    M.setPaintProperty('img', 'raster-opacity', under ? .38 : 1); M.setPaintProperty('hs', 'hillshade-exaggeration', under ? .15 : .35);
    M.setPaintProperty('eq', 'circle-opacity', under ? .25 : ['get', 'op']);
    M.easeTo(under ? { pitch: 66, bearing: -28, zoom: innerWidth < 768 ? 4.3 : 5.15, center: [74.2, 33.6], duration: 1600 } : { pitch: 0, bearing: 0, duration: 1200 });
    drawMap();
  }
  function pop(c, p) { new maplibregl.Popup({ className:'eq-pop', maxWidth: '280px' }).setLngLat(c).setHTML(`<b>Magnitude ${(+p.m).toFixed(1)}</b><br>${esc(p.p)}<br><small>${esc(fmtT(+p.t))} · ${Math.round(+p.d)} km deep (${esc(DN[p.c].split(',')[0].toLowerCase())})<br>${fmtN(km(c[0], c[1]))} km from Srinagar · ${esc(ZN[p.z] || '')}</small><br><a href="https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(p.id)}" target="_blank" rel="noopener">USGS details</a>`).addTo(M) }
  function drawMap() {
    if (!M || !mready) return;
    const list = inPer().slice().sort((a, b) => a.m - b.m), now = Date.now();
    M.getSource('eq').setData(fc(list.map(r => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lo, r.la] },
      properties: { m: r.m, d: r.d, t: r.t, p: r.p, id: r.id, z: r.z, c: r.c, age: (now - r.t) / DAY, col: by === 'age' ? AGE[ageI(r.t)] : DC[r.c], op: by === 'age' ? [1, .95, .85, .55][ageI(r.t)] : .82 } }))));
    M.setLayoutProperty('heat', 'visibility', dens ? 'visible' : 'none');
    for (const l of ['flt', 'flt-s', 'flt-u', 'flt-t']) M.setLayoutProperty(l, 'visibility', faults ? 'visible' : 'none');
    if (UL) UL.quakes(list);
    $q('#eqlg').innerHTML = (by === 'age' ? AGE.map((c, i) => [c, AGEN[i]]) : ['s', 'i', 'd'].map(k => [DC[k], DN[k]])).map(([c, n]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')
      + '<span><i class="ring"></i>Last 7 days</span><span class="sz">Bigger dot, bigger quake</span>' + (faults ? '<span><i class="ln"></i>Thrust</span><span><i class="ln dash"></i>Sideways</span><span><i class="ln dot"></i>Suture</span>' : '') + (under ? '<span class="sz">Underground: the Indian plate (brown), the sinking Hindu Kush slab (green), depth lines every 50 km. Simplified shapes; depth drawn 1.5 times deeper for clarity. Drag with right mouse or two fingers to tilt.</span>' : '');
  }
  let raf = 0;
  function pulse() {
    if (raf || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last = 0;
    const f = t => { raf = 0; if (H.view !== 'quakes' || !M || !mready) return; if (t - last > 80) { last = t; const ph = (t % 2000) / 2000; M.setPaintProperty('eq-new', 'circle-radius', 8 + ph * 20); M.setPaintProperty('eq-new', 'circle-stroke-opacity', 1 - ph) } raf = requestAnimationFrame(f) };
    raf = requestAnimationFrame(f);
  }

  /* ---------- render ---------- */
  function render() {
    if (!el || !rows.length) return;
    el.classList.remove('eq-loading', 'eq-fail');
    const list = inPer();
    live(); tiles(list); yearChart(); monthChart(); grChart(list); depthChart(list); xsection(list); zonesTable(list); energyChart(); why(); changing(); renderLists(); drawMap();
  }
  function onClick(e) {
    const t = e.target.closest('[data-dk]');
    if (t) { const i = DK.findIndex(x => x[0] === dk), v = t.dataset.dk; setDk(v === 'prev' ? DK[(i + DK.length - 1) % DK.length][0] : v === 'next' ? DK[(i + 1) % DK.length][0] : v); return }
    const b = e.target.closest('[data-eq]'); if (!b || b.tagName === 'INPUT') return;
    const k = b.dataset.eq;
    if (k === 'per' || k === 'mag' || k === 'by') {
      if (k === 'per') per = b.dataset.v; else if (k === 'mag') minM = +b.dataset.v; else by = b.dataset.v;
      for (const x of el.querySelectorAll(`[data-eq="${k}"]`)) x.setAttribute('aria-pressed', String(x === b));
      render();
    } else if (k === 'fly') {
      const r = rows.find(x => x.id === b.dataset.id) || big.find(x => x.id === b.dataset.id); if (!r || !M) return;
      $q('.eq-mapw').scrollIntoView({ behavior: 'smooth', block: 'center' });
      M.flyTo({ center: [r.lo, r.la], zoom: 7.5, duration: 1400 });
      setTimeout(() => pop([r.lo, r.la], { m: r.m, p: r.p, t: r.t, d: r.d, c: r.c, z: r.z, id: r.id }), 1200);
    }
  }
  function onChange(e) {
    const t = e.target; if (t.dataset.eq === 'faults') faults = t.checked ? 1 : 0; else if (t.dataset.eq === 'dens') dens = t.checked ? 1 : 0; else if (t.dataset.eq === 'under') { setUnder(t.checked); return } else return;
    drawMap();
  }
  async function mount() {
    if (!el && !build()) return;
    if (!el.isConnected) return;
    initMap().then(() => { if (M) { M.resize(); pulse() } });
    if (typeof SafeBuild !== 'undefined') { SB = SB || SafeBuild.make({ esc, loadThree, get view() { return H.view } }); SB.mount($q('#sbroot')) }
    if (!loaded || Date.now() - lastFetch > 10 * 60e3) load(); else render();
    // while the page is open: new quakes every 5 minutes
    clearInterval(liveT); liveT = setInterval(() => { if (H.view === 'quakes') load(true); else clearInterval(liveT) }, 5 * 60e3);
  }
  return { mount };
} };
