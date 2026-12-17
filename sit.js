/* ChinarNet situation room: the big live map at the top of the Weather tab and full screen at #/map.
   Satellite imagery (Esri, NASA GIBS), checked news placed by district and town, weather, roads, earthquakes (USGS),
   air quality and wind (Open-Meteo), and a 3D terrain view (MapLibre, loaded only when asked for).
   The main script hands over its helpers and data with Sit.make({...}). */
const Sit = { make(H) {
  const { esc, safeUrl, ago, agoLong, deg, tCol, wIcon, codeText, ic, clsName, normCat, stInfo, photoOf, HAZ_RE, dayName, clipT, cleanHead, toast, byLink } = H;
  let data = H.data, view = H.view; const sync = () => { data = H.data; view = H.view };
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const ESRI_ATT = 'Imagery &copy; Esri, Maxar, Earthstar Geographics';
  const GIBS_ATT = 'NASA GIBS / EOSDIS';
  const gibs = (l, lv, ext, d) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${l}/default/${d}/GoogleMapsCompatible_Level${lv}/{z}/{y}/{x}.${ext}`;
  const ML = 'https://unpkg.com/maplibre-gl@4.7.1/dist/';
  const ML_SRI = { js: 'sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj', css: 'sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V' };

  /* Places a headline can name: [name, lat, lon, district, other spellings]. Positions are approximate (town centres). */
  const G = [
    ['Srinagar', 34.083, 74.797, 'Srinagar'], ['Lal Chowk', 34.070, 74.809, 'Srinagar'], ['Dal Lake', 34.115, 74.865, 'Srinagar', 'Dal lake'], ['Hazratbal', 34.128, 74.842, 'Srinagar'],
    ['Budgam', 34.020, 74.720, 'Budgam', 'Badgam'], ['Chadoora', 33.947, 74.794, 'Budgam'], ['Beerwah', 34.012, 74.594, 'Budgam'], ['Charar-i-Sharief', 33.861, 74.770, 'Budgam', 'Chrar-i-Sharief'],
    ['Ganderbal', 34.227, 74.774, 'Ganderbal'], ['Kangan', 34.262, 74.902, 'Ganderbal'], ['Sonamarg', 34.304, 75.292, 'Ganderbal'], ['Baltal', 34.253, 75.418, 'Ganderbal'], ['Zojila', 34.280, 75.475, 'Ganderbal', 'Zoji La|Zoji-la'],
    ['Baramulla', 34.198, 74.364, 'Baramulla', 'Baramula'], ['Sopore', 34.300, 74.470, 'Baramulla'], ['Pattan', 34.160, 74.560, 'Baramulla'], ['Uri', 34.080, 74.050, 'Baramulla'], ['Tangmarg', 34.060, 74.425, 'Baramulla'], ['Gulmarg', 34.048, 74.380, 'Baramulla'],
    ['Kupwara', 34.531, 74.255, 'Kupwara'], ['Handwara', 34.400, 74.280, 'Kupwara'], ['Lolab', 34.600, 74.350, 'Kupwara'], ['Tangdhar', 34.440, 73.940, 'Kupwara', 'Karnah'], ['Keran', 34.650, 73.960, 'Kupwara'],
    ['Bandipora', 34.417, 74.643, 'Bandipora', 'Bandipore'], ['Gurez', 34.633, 74.833, 'Bandipora'], ['Hajin', 34.300, 74.620, 'Bandipora'], ['Wular', 34.360, 74.600, 'Bandipora'],
    ['Pulwama', 33.874, 74.899, 'Pulwama'], ['Pampore', 34.016, 74.931, 'Pulwama'], ['Tral', 33.928, 75.115, 'Pulwama'], ['Awantipora', 33.920, 75.010, 'Pulwama', 'Awantipur'],
    ['Shopian', 33.717, 74.834, 'Shopian', 'Shupiyan'], ['Mughal Road', 33.640, 74.550, 'Shopian', 'Peer Ki Gali|Pir Ki Gali'],
    ['Kulgam', 33.645, 75.019, 'Kulgam'],
    ['Anantnag', 33.730, 75.150, 'Anantnag'], ['Bijbehara', 33.793, 75.107, 'Anantnag'], ['Kokernag', 33.585, 75.305, 'Anantnag'], ['Verinag', 33.540, 75.250, 'Anantnag'], ['Dooru', 33.580, 75.230, 'Anantnag', 'Doru'],
    ['Qazigund', 33.590, 75.165, 'Anantnag'], ['Pahalgam', 34.016, 75.318, 'Anantnag'], ['Amarnath', 34.215, 75.501, 'Anantnag'],
    ['Jammu', 32.726, 74.857, 'Jammu'], ['Akhnoor', 32.893, 74.739, 'Jammu'], ['RS Pura', 32.610, 74.730, 'Jammu', 'R\\.\\s?S\\.\\s?Pura|R S Pura'], ['Nagrota', 32.780, 74.910, 'Jammu'],
    ['Samba', 32.562, 75.119, 'Samba'], ['Vijaypur', 32.560, 74.990, 'Samba'],
    ['Kathua', 32.370, 75.520, 'Kathua'], ['Billawar', 32.620, 75.610, 'Kathua'], ['Hiranagar', 32.455, 75.270, 'Kathua'],
    ['Udhampur', 32.916, 75.142, 'Udhampur'], ['Chenani', 33.030, 75.280, 'Udhampur'], ['Ramnagar', 32.810, 75.310, 'Udhampur'], ['Patnitop', 33.085, 75.330, 'Udhampur'],
    ['Reasi', 33.080, 74.830, 'Reasi'], ['Katra', 32.990, 74.930, 'Reasi', 'Vaishno Devi'],
    ['Rajouri', 33.377, 74.312, 'Rajouri', 'Rajauri'], ['Nowshera', 33.150, 74.230, 'Rajouri'], ['Thanamandi', 33.540, 74.380, 'Rajouri'],
    ['Poonch', 33.770, 74.093, 'Poonch'], ['Mendhar', 33.600, 74.130, 'Poonch'], ['Surankote', 33.635, 74.265, 'Poonch'],
    ['Ramban', 33.243, 75.193, 'Ramban'], ['Banihal', 33.433, 75.200, 'Ramban'],
    ['Doda', 33.147, 75.548, 'Doda'], ['Bhaderwah', 32.980, 75.715, 'Doda', 'Bhadarwah'],
    ['Kishtwar', 33.313, 75.767, 'Kishtwar'], ['Sinthan', 33.580, 75.510, 'Kishtwar'], ['Paddar', 33.420, 76.150, 'Kishtwar'],
    ['Leh', 34.164, 77.585, 'Leh'], ['Nubra', 34.580, 77.560, 'Leh', 'Diskit'], ['Khardung La', 34.278, 77.604, 'Leh', 'Khardungla'], ['Pangong', 33.900, 78.500, 'Leh'],
    ['Kargil', 34.557, 76.126, 'Kargil'], ['Drass', 34.430, 75.760, 'Kargil', 'Dras'], ['Zanskar', 33.470, 76.880, 'Kargil', 'Padum']
  ].map(([name, lat, lon, district, alt]) => ({ name, lat, lon, district, re: new RegExp('\\b(' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (alt ? '|' + alt : '') + ')\\b', 'i') }));
  const byName = Object.fromEntries(G.map(p => [p.name, p]));
  const JAMMU = ['Jammu', 'Samba', 'Kathua', 'Udhampur', 'Reasi', 'Ramban', 'Doda', 'Kishtwar', 'Rajouri', 'Poonch'], LADAKH = ['Leh', 'Kargil'];
  const DISTRICTS = [...new Set(G.map(p => p.district))];
  const division = d => LADAKH.includes(d) ? 'Ladakh' : JAMMU.includes(d) ? 'Jammu' : 'Kashmir';

  // the first place a text names; road names like "Srinagar-Leh" say where a road runs, so they count only when nothing else does
  function placeOf(text) {
    const t = String(text || '').replace(/Jammu\s*(and|&|-)\s*Kashmir|\bJ\s*&\s*K\b/gi, ' ');
    const first = s => { let best = null, at = Infinity; for (const p of G) { const m = p.re.exec(s); if (m && (m.index < at || (m.index === at && p.name.length > best.name.length))) { best = p; at = m.index } } return best };
    return first(t.replace(/\b[A-Z][a-z]+(\s*[-–]\s*[A-Z][a-z]+)+\b/g, ' ')) || first(t);
  }

  /* ---------- state ---------- */
  let M = null, el = null, built = false, seen = null, nodes = {}, M3 = null, is3d = false, loading3d = null;
  let roadsGeo = null, quakes = null, aqi = null, wind = null, windAnim = null;
  let S = [];                   // stories with a place: {s, p, k, t}
  let tab = 'news', cat = 'all', inView = false, hrs = 48, detail = null, layersOpen = false, feedOpen = false;
  const DEF = { base: 'sat', news: 1, weather: 1, roads: 1, quakes: 1, labels: 1, wind: 0, aqi: 0, snow: 0, clouds: 0, rain: 0, lst: 0, aod: 0, ndvi: 0, day: 0 };
  let on = Object.assign({}, DEF); try { Object.assign(on, JSON.parse(localStorage.getItem('cn-sit')) || {}) } catch (e) { }
  const save = () => { try { localStorage.setItem('cn-sit', JSON.stringify(on)) } catch (e) { } };

  const BASES = [
    ['sat', 'Satellite HD', 'Sharp photo of the ground (Esri). Not today\'s: put together from the clearest recent pictures.'],
    ['ops', 'Night ops', 'The same photo, dimmed and tinted so the live layers stand out.'],
    ['today', 'Today from space', 'Today\'s picture from NASA\'s NOAA-20 satellite: real clouds and fresh snow. Pick the day below.'],
    ['snowfc', 'Snow and ice', 'NOAA-20 false colour: snow and ice show bright blue-green, clouds white.'],
    ['relief', 'Mountains', 'Height of the land, from NASA\'s ASTER survey: green valleys to brown and white peaks.'],
    ['night', 'Night lights', 'City lights seen from space at night (NASA Black Marble).']
  ];
  const SPACE = [
    ['snow', 'Snow cover', 'NOAA-20, daily'], ['clouds', 'Cloud tops', 'Aqua, daily: higher, colder clouds bring snow and rain'],
    ['rain', 'Rain and snowfall', 'NASA IMERG, daily'], ['lst', 'Ground temperature', 'Aqua, daytime land surface'],
    ['aod', 'Haze and dust', 'Aerosols in the air, daily'], ['ndvi', 'Crop greenness', 'Terra, 8-day']
  ];
  const LIVE = [
    ['news', 'News', 'Checked reports, placed by town and district'], ['weather', 'Weather', 'Every district now (Open-Meteo)'],
    ['roads', 'Roads', 'Highway status from news reports'], ['quakes', 'Earthquakes', 'Last 30 days, magnitude 2.5+ (USGS)'],
    ['aqi', 'Air quality', 'US AQI now (Open-Meteo, CAMS)'], ['wind', 'Wind', 'Live wind flow (Open-Meteo)'], ['labels', 'Place names', 'Towns, when zoomed in']
  ];

  /* ---------- helpers ---------- */
  const $s = sel => el.querySelector(sel);
  const ist = (d = new Date()) => new Date(d.getTime() + 5.5 * 36e5);
  const latestDay = () => (data && data.layers && data.layers.truecolor) || new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const dayAt = (base, off) => { const [y, m, d] = base.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d) - off * 864e5).toISOString().slice(0, 10) };
  const spaceDay = () => dayAt(latestDay(), on.day);
  const catOf = s => normCat(s.cat || 'news');
  const col = k => `var(--c-${k},#4f8cff)`;
  const near = (lat, lon) => { let b = null, bd = Infinity; for (const w of (data && data.weather) || []) { if (w.lat == null) continue; const d = (w.lat - lat) ** 2 + ((w.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; b = w } } return b && Math.sqrt(bd) * 111 < 30 ? b : null };
  const aqiCol = v => v <= 50 ? '#2fbf71' : v <= 100 ? '#e9c400' : v <= 150 ? '#ff8c3a' : v <= 200 ? '#ff4d4d' : v <= 300 ? '#a45ee5' : '#8b1a3a';
  const aqiText = v => v <= 50 ? 'Good' : v <= 100 ? 'Moderate' : v <= 150 ? 'Unhealthy for sensitive groups' : v <= 200 ? 'Unhealthy' : v <= 300 ? 'Very unhealthy' : 'Hazardous';
  const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5', cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
    feed: 'M4 6h16M4 12h16M4 18h10', home: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6 6 18',
    pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    quake: 'M2 12h4l2-6 4 12 3-9 2 3h5', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6'
  };

  /* ---------- build ---------- */
  function build() {
    el = document.createElement('section'); el.className = 'sit'; el.id = 'sit'; el.setAttribute('aria-label', 'Live situation map of Jammu, Kashmir and Ladakh');
    el.innerHTML = `
      <div class="sit-map" id="sitmap" aria-label="Satellite map"></div>
      <div class="sit-3d" id="sit3d" aria-label="3D terrain view"></div>
      <header class="sit-top">
        <div class="sit-brand"><i class="sit-live" aria-hidden="true"></i><b>SITUATION ROOM</b><span>J&amp;K · LADAKH</span></div>
        <div class="sit-stats" id="sitstats"></div>
        <div class="sit-clock" id="sitclock" aria-label="Time in Kashmir"></div>
      </header>
      <nav class="sit-rail" aria-label="Map tools">
        <button type="button" data-sx="layers" aria-label="Map layers" data-tip="Layers">${svg(I.layers)}</button>
        <button type="button" data-sx="3d" aria-label="3D view" data-tip="3D terrain">${svg(I.cube)}<em>3D</em></button>
        <button type="button" data-sx="feed" class="sit-feedbtn" aria-label="Live feed" data-tip="Live feed">${svg(I.feed)}</button>
        <button type="button" data-sx="reset" aria-label="Show all of J&amp;K" data-tip="Whole region">${svg(I.home)}</button>
        <button type="button" data-sx="full" aria-label="Full screen" data-tip="Full screen">${svg(I.full)}</button>
      </nav>
      <div class="sit-panel sit-layers" id="sitlayers" role="region" aria-label="Layers"></div>
      <aside class="sit-panel sit-feed" id="sitfeed" role="region" aria-label="Live feed"></aside>
      <div class="sit-legend" id="sitlegend"></div>
      <div class="sit-ticker" id="sitticker" aria-hidden="true"></div>
      <button class="sit-hint" id="sithint" type="button">Tap to move the map</button>
      <div class="sit-fail">The map could not load. Check your connection.</div>`;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('input', e => { if (e.target.id === 'sitday') { on.day = +e.target.value; $s('#sitdayl').textContent = niceDay(spaceDay()) } });
    built = true;
  }
  function initMap() {
    if (M) return true;
    if (!window.L) { el.classList.add('nomap'); return false }
    M = L.map($s('#sitmap'), { zoomControl: false, minZoom: 6, maxZoom: 16, maxBounds: [[29.5, 70], [37.8, 81.5]], worldCopyJump: false, zoomSnap: .5 }).setView(innerWidth > 1100 ? [33.85, 75.2] : innerWidth < 768 ? [33.95, 75.0] : [33.9, 75.3], innerWidth > 1100 ? 8 : 7.5);
    L.control.zoom({ position: 'bottomright' }).addTo(M);
    L.control.scale({ position: 'bottomright', imperial: false }).addTo(M);
    M.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    const zc = () => { const z = M.getZoom(), c = M.getContainer().classList; c.toggle('zlo', z < 9); c.toggle('zhi', z >= 9); c.toggle('zmax', z >= 11) };
    M.on('zoomend', () => { zc(); drawNews(); drawLabels() }); zc();
    M.on('moveend', () => { if (inView && tab === 'news' && !detail) renderPanel() });
    M.on('movestart', () => windClear()); M.on('moveend', () => windStart());
    nodes.news = L.layerGroup(); nodes.weather = L.layerGroup(); nodes.roads = L.layerGroup(); nodes.quakes = L.layerGroup(); nodes.aqi = L.layerGroup(); nodes.labels = L.layerGroup(); nodes.space = {};
    if (matchMedia('(pointer:coarse)').matches) touchLock(true);
    return true;
  }
  // on phones, the map inside the scrolling Weather page waits for a tap so a swipe still scrolls the page
  function touchLock(lock) {
    if (!M) return;
    const full = el.classList.contains('full') || view === 'map';
    if (lock && !full && matchMedia('(pointer:coarse)').matches) { M.dragging.disable(); el.classList.add('locked') }
    else { M.dragging.enable(); el.classList.remove('locked') }
  }

  /* ---------- layers ---------- */
  let baseLayer = null, baseKey = '';
  function setBase() {
    const d = spaceDay(), key = on.base + (['today', 'snowfc'].includes(on.base) ? d : '');
    if (key === baseKey) return; baseKey = key;
    if (baseLayer) M.removeLayer(baseLayer);
    const b = on.base;
    baseLayer = b === 'today' ? L.tileLayer(gibs('VIIRS_NOAA20_CorrectedReflectance_TrueColor', 9, 'jpg', d), { maxNativeZoom: 9, maxZoom: 16, attribution: GIBS_ATT + ' (NOAA-20 VIIRS)', zIndex: 1 })
      : b === 'snowfc' ? L.tileLayer(gibs('VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1', 9, 'jpg', d), { maxNativeZoom: 9, maxZoom: 16, attribution: GIBS_ATT + ' (NOAA-20 VIIRS)', zIndex: 1 })
      : b === 'relief' ? L.tileLayer(gibs('ASTER_GDEM_Color_Shaded_Relief', 12, 'jpg', '2000-03-01'), { maxNativeZoom: 12, maxZoom: 16, attribution: GIBS_ATT + ' (ASTER GDEM)', zIndex: 1 })
      : b === 'night' ? L.tileLayer(gibs('VIIRS_Black_Marble', 8, 'png', '2016-01-01'), { maxNativeZoom: 8, maxZoom: 16, attribution: GIBS_ATT + ' (Black Marble)', zIndex: 1 })
      : L.tileLayer(ESRI, { maxZoom: 18, attribution: ESRI_ATT, zIndex: 1, className: b === 'ops' ? 'sit-ops' : '' });
    baseLayer.addTo(M);
    el.dataset.base = b;
  }
  const SPACE_DEF = {
    snow: ['VIIRS_NOAA20_NDSI_Snow_Cover', 8, 'png', () => dayAt((data.layers && data.layers.snow) || latestDay(), on.day), .85],
    clouds: ['MODIS_Aqua_Cloud_Top_Temp_Day', 6, 'png', spaceDay, .7],
    rain: ['IMERG_Precipitation_Rate', 6, 'png', spaceDay, .8],
    lst: ['MODIS_Aqua_Land_Surface_Temp_Day', 7, 'png', spaceDay, .7],
    aod: ['MODIS_Combined_Value_Added_AOD', 6, 'png', spaceDay, .7],
    ndvi: ['MODIS_Terra_NDVI_8Day', 9, 'png', () => (data.layers && data.layers.ndvi) || null, .75]
  };
  function setSpace() {
    let z = 5;
    for (const k in SPACE_DEF) {
      const [ly, lv, ext, dt, op] = SPACE_DEF[k], d = dt(), cur = nodes.space[k];
      if (cur && (cur._d !== d || !on[k])) { M.removeLayer(cur); nodes.space[k] = null }
      if (on[k] && d && !nodes.space[k]) { const t = L.tileLayer(gibs(ly, lv, ext, d), { maxNativeZoom: lv, maxZoom: 16, opacity: op, attribution: GIBS_ATT, zIndex: z }); t._d = d; nodes.space[k] = t.addTo(M) }
      z++;
    }
  }
  function applyLayers() {
    if (!M || !data) return;
    setBase(); setSpace();
    for (const k of ['news', 'weather', 'roads', 'quakes', 'aqi', 'labels']) on[k] ? nodes[k].addTo(M) : M.removeLayer(nodes[k]);
    if (on.quakes && !quakes) loadQuakes();
    if (on.aqi && !aqi) loadAqi();
    if (on.wind) { if (!wind) loadWind(); else windStart() } else windStop();
    legend(); if (layersOpen) renderLayers(); save();
    if (is3d) sync3d();
  }
  const niceDay = d => { const t = new Date().toISOString().slice(0, 10); return d === t ? 'Today' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) };
  function renderLayers() {
    const box = $s('#sitlayers'); box.classList.toggle('on', layersOpen);
    if (!layersOpen) return;
    const row = (k, n, d, type) => `<label class="sit-opt"><input type="${type}" name="${type === 'radio' ? 'sitbase' : k}" value="${k}" data-lay="${k}" ${type === 'radio' ? (on.base === k ? 'checked' : '') : (on[k] ? 'checked' : '')}><span><b>${esc(n)}</b><small>${esc(d)}</small></span></label>`;
    box.innerHTML = `<div class="sit-ph"><b>Layers</b><button type="button" data-sx="layers" aria-label="Close layers">${svg(I.x)}</button></div>
      <div class="sit-sc"><p class="sit-h">Base map</p>${BASES.map(([k, n, d]) => row(k, n, d, 'radio')).join('')}
      <p class="sit-h">From space</p>
      <div class="sit-day"><button type="button" data-sx="dayprev" aria-label="Earlier day">${svg(I.left)}</button><input type="range" id="sitday" min="0" max="9" step="1" value="${on.day}" style="direction:rtl" aria-label="Satellite day"><button type="button" data-sx="daynext" aria-label="Later day">${svg(I.right)}</button><span id="sitdayl">${esc(niceDay(spaceDay()))}</span></div>
      ${SPACE.map(([k, n, d]) => row(k, n, d, 'checkbox')).join('')}
      <p class="sit-h">Live</p>${LIVE.map(([k, n, d]) => row(k, n, d, 'checkbox')).join('')}
      <div class="sit-lg2"></div>
      <p class="sit-src">Sources: Esri World Imagery · NASA GIBS (NOAA-20, Aqua, Terra, IMERG, ASTER, Black Marble) · Open-Meteo · USGS · news checked by ChinarNet. Satellite pictures pass over once or twice a day; cloud can hide the ground.</p></div>`;
    legend();
  }
  function legend() {
    const L_ = [];
    if (on.news) L_.push(`<div class="row">${['news', 'weather', 'roads', 'agri', 'education', 'employment', 'life'].map(k => `<span class="sw" style="--c:${col(k)}">${esc(clsName(k))}</span>`).join('')}</div>`);
    if (on.roads) L_.push(`<div class="row">${Object.values(stInfo).map(([n, c]) => `<span class="sw ln" style="--c:${c}">${esc(n)}</span>`).join('')}</div>`);
    if (on.snow) L_.push(`<div class="row">Snow: light <span class="grad" style="background:linear-gradient(90deg,#f0f080,#f0d282,#f0a884,#f08484,#ff0000)"></span> full cover</div>`);
    if (on.ndvi) L_.push(`<div class="row">Bare <span class="grad" style="background:linear-gradient(90deg,#a5653a,#e8d77a,#7bbf4a,#0c6b23)"></span> green crops</div>`);
    if (on.rain) L_.push('<div class="row">Rain and snowfall: coloured where it is falling; brighter is heavier</div>');
    if (on.clouds) L_.push('<div class="row">Cloud tops: the colder the top, the higher the cloud</div>');
    if (on.lst) L_.push('<div class="row">Ground temperature: blue is coldest, red warmest</div>');
    if (on.aod) L_.push('<div class="row">Haze and dust: yellow to red is thicker</div>');
    if (on.aqi) L_.push(`<div class="row">AQI ${[[25, 'Good'], [75, 'Moderate'], [125, 'Sensitive'], [175, 'Unhealthy'], [250, 'Very'], [350, 'Hazardous']].map(([v, n]) => `<span class="sw" style="--c:${aqiCol(v)}">${n}</span>`).join('')}</div>`);
    if (on.wind) L_.push('<div class="row">Wind: <span class="sw" style="--c:#9fdcff">calm</span><span class="sw" style="--c:#4fe3ff">breeze</span><span class="sw" style="--c:#f2b84b">strong</span><span class="sw" style="--c:#ff7a45">gale</span></div>');
    if (on.quakes) L_.push('<div class="row"><span class="sw" style="--c:#ff4d4d">Quake, last day</span><span class="sw" style="--c:#ff8c3a">last week</span><span class="sw" style="--c:#f2b84b">last month</span></div>');
    const box = $s('#sitlegend'); box.innerHTML = L_.join(''); box.style.display = L_.length ? '' : 'none';
    const l2 = $s('.sit-lg2'); if (l2) l2.innerHTML = '<p class="sit-h">Key</p>' + L_.join('');
  }

  /* ---------- news ---------- */
  function indexStories() {
    S = [];
    for (const s of data.stories || []) {
      if (s.sensitive) continue;
      const lede = (s.sources || []).map(x => x.lede).find(Boolean) || '';
      const p = placeOf(cleanHead(s.title)) || placeOf(lede);
      S.push({ s, p, k: catOf(s), t: new Date(s.latest).getTime() });
    }
    S.sort((a, b) => b.t - a.t);
  }
  const filtered = (needPlace) => {
    const now = Date.now(), B = inView && M ? M.getBounds() : null;
    return S.filter(x => now - x.t < hrs * 36e5 && (cat === 'all' || x.k === cat) && (!needPlace || x.p) && (!B || (x.p && B.contains([x.p.lat, x.p.lon]))));
  };
  function drawNews() {
    if (!M || !data) return;
    nodes.news.clearLayers();
    const z = M.getZoom(), L_ = filtered(true), now = Date.now(), groups = new Map();
    const keyOf = x => z < 9 ? x.p.district : x.p.name;
    for (const x of L_) { const k = keyOf(x); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x) }
    for (const [k, xs] of groups) {
      const P = z < 9 ? byName[k] : xs[0].p, fresh = xs.some(x => now - x.t < 3 * 36e5);
      const top = xs.slice().sort((a, b) => (b.s.score || 0) - (a.s.score || 0))[0];
      if (z >= 11 && xs.length > 1) {
        const c = M.latLngToLayerPoint([P.lat, P.lon]), r = 30 + xs.length * 3;
        xs.forEach((x, i) => {
          const a = i / xs.length * Math.PI * 2 - Math.PI / 2, ll = M.layerPointToLatLng(c.add([Math.cos(a) * r, Math.sin(a) * r]));
          storyPin(x, ll, now);
        });
        L.marker([P.lat, P.lon], { interactive: false, icon: L.divIcon({ className: 'sit-di', iconSize: null, html: `<span class="sn-hub">${esc(P.name)}</span>` }) }).addTo(nodes.news);
      } else if (z >= 11) storyPin(xs[0], [P.lat, P.lon], now);
      else {
        const m = L.marker([P.lat, P.lon], { title: `${P.name}: ${xs.length} report${xs.length > 1 ? 's' : ''}`, keyboard: true, riseOnHover: true, zIndexOffset: xs.length * 10,
          icon: L.divIcon({ className: 'sit-di', iconSize: null, html: `<div class="sn agg${fresh ? ' fresh' : ''}" style="--c:${col(top.k)}">${ic(top.k)}<b>${xs.length}</b><em>${esc(P.name)}</em></div>` }) });
        m.on('click', () => openPlace(P.name, z < 9 ? 'district' : 'place'));
        m.addTo(nodes.news);
      }
    }
  }
  function storyPin(x, ll, now) {
    const m = L.marker(ll, { title: cleanHead(x.s.title), keyboard: true, riseOnHover: true,
      icon: L.divIcon({ className: 'sit-di', iconSize: null, html: `<div class="sn one${now - x.t < 3 * 36e5 ? ' fresh' : ''}${x.s.label === 'unverified' ? ' unv' : ''}" style="--c:${col(x.k)}">${ic(x.k)}</div>` }) });
    m.bindTooltip(`<b>${esc(clipT(cleanHead(x.s.title), 90))}</b><br><small>${esc(x.p.name)} · ${esc(ago(x.s.latest))}</small>`, { direction: 'top', offset: [0, -14], className: 'sit-tip' });
    m.on('click', () => openStory(S.indexOf(x)));
    m.addTo(nodes.news);
  }

  /* ---------- weather, roads, labels ---------- */
  const minor = new Set(['Budgam', 'Ganderbal', 'Pulwama', 'Shopian', 'Kulgam', 'Samba', 'Reasi', 'Bandipora', 'Banihal', 'Doda']);
  function drawWeather() {
    nodes.weather.clearLayers();
    for (const w of data.weather.filter(w => w.lat != null)) {
      const m = L.marker([w.lat, w.lon], { title: w.place, keyboard: true, riseOnHover: true, icon: L.divIcon({ className: 'pin-wrap', iconSize: null, html: `<div class="pin${minor.has(w.place) ? ' minor' : ''}" style="--t:${tCol(w.temp)}">${wIcon(w.code, w.day)}<b>${deg(w.temp)}</b><em>${esc(w.place)}</em></div>` }) });
      m.on('click', () => openPlace(w.place, byName[w.place] && byName[w.place].district === w.place ? 'district' : 'place'));
      m.addTo(nodes.weather);
    }
  }
  function drawRoads() {
    nodes.roads.clearLayers(); if (!roadsGeo) return;
    for (const f of roadsGeo.features) {
      const id = f.properties.id, r = data.roads.find(x => x.id === id) || { status: 'unknown', name: f.properties.name }, [label, c] = stInfo[r.status] || stInfo.unknown;
      const ll = f.geometry.coordinates.map(p => [p[1], p[0]]);
      L.polyline(ll, { color: c, weight: 10, opacity: .3, className: 'road-glow', interactive: false }).addTo(nodes.roads);
      L.polyline(ll, { color: c, weight: 4, opacity: .95, className: r.status === 'closed' ? '' : 'road-flow' })
        .bindPopup(`<b>${esc(r.name)}</b><br><span style="color:${c}">● ${esc(label)}</span> · about ${esc(f.properties.km)} km${r.headline ? `<br><a href="${esc(safeUrl(r.link))}" target="_blank" rel="noopener">${esc(r.headline)}</a><br><small>${esc(r.source)} · ${esc(agoLong(r.when))}</small>` : ''}`)
        .addTo(nodes.roads);
    }
  }
  function drawLabels() {
    if (!M) return; nodes.labels.clearLayers(); if (M.getZoom() < 9.5) return;
    const W = new Set((data.weather || []).map(w => w.place));
    for (const p of G) if (!W.has(p.name)) L.marker([p.lat, p.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'sit-di', iconSize: null, html: `<span class="slbl">${esc(p.name)}</span>` }) }).addTo(nodes.labels);
  }

  /* ---------- earthquakes (USGS), air quality and wind (Open-Meteo) ---------- */
  function loadQuakes() {
    quakes = [];
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson').then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return;
      quakes = j.features.filter(f => { const [x, y] = f.geometry.coordinates; return x > 71.5 && x < 80.8 && y > 31 && y < 37.6 })
        .map(f => ({ mag: f.properties.mag, place: f.properties.place, t: f.properties.time, url: f.properties.url, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], depth: f.geometry.coordinates[2] }))
        .sort((a, b) => b.t - a.t);
      drawQuakes(); stats(); if (tab === 'alerts' && !detail) renderPanel();
    }).catch(() => { });
  }
  function drawQuakes() {
    nodes.quakes.clearLayers();
    for (const q of quakes || []) {
      const age = Date.now() - q.t, c = age < 864e5 ? '#ff4d4d' : age < 7 * 864e5 ? '#ff8c3a' : '#f2b84b';
      L.circleMarker([q.lat, q.lon], { radius: 3 + q.mag * 2.2, color: c, weight: 2, fillColor: c, fillOpacity: .25, className: age < 864e5 ? 'sit-qnew' : '' })
        .bindPopup(`<b>Magnitude ${q.mag.toFixed(1)} earthquake</b><br>${esc(q.place || '')}<br><small>${esc(agoLong(new Date(q.t).toISOString()))} · ${Math.round(q.depth)} km deep</small><br><a href="${esc(safeUrl(q.url))}" target="_blank" rel="noopener">USGS details</a>`)
        .addTo(nodes.quakes);
    }
  }
  function loadAqi() {
    aqi = {}; const W = data.weather.filter(w => w.lat != null);
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${W.map(w => w.lat).join(',')}&longitude=${W.map(w => w.lon).join(',')}&current=us_aqi,pm2_5,pm10`).then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return; const A = Array.isArray(j) ? j : [j];
      A.forEach((x, i) => { if (x && x.current && W[i]) aqi[W[i].place] = x.current });
      drawAqi(); if (detail) renderPanel();
    }).catch(() => { });
  }
  function drawAqi() {
    nodes.aqi.clearLayers();
    for (const w of data.weather) {
      const a = aqi && aqi[w.place]; if (!a || a.us_aqi == null) continue;
      L.marker([w.lat, w.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'sit-di', iconSize: null, html: `<span class="saqi${minor.has(w.place) ? ' minor' : ''}" style="--c:${aqiCol(a.us_aqi)}">AQI ${Math.round(a.us_aqi)}</span>` }) }).addTo(nodes.aqi);
    }
  }
  // a 1-degree grid of current wind over the region, drawn as moving streaks
  function loadWind() {
    wind = { pts: [] }; const la = [], lo = [];
    for (let y = 37; y >= 31; y--) for (let x = 72; x <= 81; x++) { la.push(y); lo.push(x) }
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la.join(',')}&longitude=${lo.join(',')}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=ms`).then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return; const A = Array.isArray(j) ? j : [j];
      wind = { lat0: 37, lon0: 72, nx: 10, ny: 7, u: [], v: [] };
      A.forEach(x => { const s = x.current.wind_speed_10m, d = x.current.wind_direction_10m * Math.PI / 180; wind.u.push(-s * Math.sin(d)); wind.v.push(-s * Math.cos(d)) });
      windStart();
    }).catch(() => { });
  }
  function windAt(lat, lon) {
    const w = wind; if (!w || !w.u || !w.u.length) return null;
    const fx = lon - w.lon0, fy = w.lat0 - lat; if (fx < 0 || fy < 0 || fx > w.nx - 1 || fy > w.ny - 1) return null;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, w.nx - 1), y1 = Math.min(y0 + 1, w.ny - 1), tx = fx - x0, ty = fy - y0;
    const g = (a, x, y) => a[y * w.nx + x], lerp = a => (g(a, x0, y0) * (1 - tx) + g(a, x1, y0) * tx) * (1 - ty) + (g(a, x0, y1) * (1 - tx) + g(a, x1, y1) * tx) * ty;
    return [lerp(w.u), lerp(w.v)];
  }
  let cv = null, parts = [];
  function windClear() { if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height) }
  function windStop() { cancelAnimationFrame(windAnim); windAnim = null; windClear(); if (cv) cv.style.display = 'none' }
  function windStart() {
    if (!M || !on.wind || !wind || !wind.u || !wind.u.length || is3d) return;
    cancelAnimationFrame(windAnim);
    const box = M.getContainer(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'sit-wind'; box.appendChild(cv) }
    cv.style.display = ''; cv.width = box.clientWidth * dpr; cv.height = box.clientHeight * dpr; cv.style.width = box.clientWidth + 'px'; cv.style.height = box.clientHeight + 'px';
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineCap = 'round';
    const W = box.clientWidth, H = box.clientHeight, N = Math.round(Math.min(1400, W * H / 600));
    const spawn = p => { p.x = Math.random() * W; p.y = Math.random() * H; p.age = Math.random() * 80 | 0; return p };
    parts = Array.from({ length: N }, () => spawn({}));
    const k = .55 * Math.pow(1.25, M.getZoom() - 7);
    const colOf = s => s < 2 ? 'rgba(159,220,255,.75)' : s < 5 ? 'rgba(79,227,255,.85)' : s < 9 ? 'rgba(242,184,75,.9)' : 'rgba(255,122,69,.95)';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = () => {
      if (!on.wind || !el.isConnected || document.hidden) { windAnim = requestAnimationFrame(step); return }
      ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = 'rgba(0,0,0,.93)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 1.7;
      for (const p of parts) {
        const ll = M.containerPointToLatLng([p.x, p.y]), uv = windAt(ll.lat, ll.lng);
        if (!uv || p.age++ > 90) { spawn(p); p.age = 0; continue }
        const nx = p.x + uv[0] * k, ny = p.y - uv[1] * k, s = Math.hypot(uv[0], uv[1]);
        ctx.strokeStyle = colOf(s); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke();
        p.x = nx; p.y = ny; if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) spawn(p);
      }
      windAnim = reduce ? null : requestAnimationFrame(step);
    };
    if (reduce) { for (let i = 0; i < 40; i++) step() } else step();
  }

  /* ---------- panel: feed, alerts, places, detail ---------- */
  function counts() { const m = {}; for (const x of filtered(false)) m[x.k] = (m[x.k] || 0) + 1; return m }
  const row = (x) => `<button type="button" class="sf-row" data-sx="story" data-i="${S.indexOf(x)}" style="--c:${col(x.k)}">
      <span class="sf-ic">${ic(x.k)}</span><span class="sf-b"><span class="sf-m"><time>${esc(ago(x.s.latest))}</time>${x.p ? `<i>${svg(I.pin)}${esc(x.p.name)}</i>` : '<i class="wide">J&amp;K-wide</i>'}${x.s.label === 'official' ? '<em class="off">Official</em>' : x.s.label === 'corroborated' ? `<em>${(x.s.sources || []).length} sources</em>` : '<em class="unv">Unconfirmed</em>'}</span>
      <b>${esc(clipT(cleanHead(x.s.title), 140))}</b></span></button>`;
  function renderPanel() {
    const box = $s('#sitfeed'); if (!data) return;
    box.classList.toggle('open', feedOpen);
    if (detail) { box.innerHTML = detail.type === 'story' ? storyHTML(detail.i) : placeHTML(detail.name, detail.kind); return }
    const L_ = filtered(false), C = counts(), mapped = L_.filter(x => x.p).length;
    const head = `<div class="sit-ph sf-head"><button type="button" class="sf-grab" data-sx="feed" aria-label="Open or close the live feed"><i></i></button>
      <div class="sf-tabs" role="tablist">${[['news', 'Live feed'], ['alerts', 'Alerts'], ['places', 'Districts']].map(([k, n]) => `<button type="button" role="tab" data-sx="tab" data-t="${k}" aria-selected="${tab === k}">${n}${k === 'news' ? ` <i>${L_.length}</i>` : k === 'alerts' ? ` <i>${alertsList().length}</i>` : ''}</button>`).join('')}</div></div>`;
    let body = '';
    if (tab === 'news') {
      body = `<div class="sf-filt"><div class="sf-cats">${['all', ...Object.keys(C)].map(k => `<button type="button" data-sx="cat" data-c="${k}" aria-pressed="${cat === k}" style="--c:${k === 'all' ? '#f2b84b' : col(k)}">${k === 'all' ? 'All' : esc(clsName(k))}${k !== 'all' ? ` <i>${C[k]}</i>` : ''}</button>`).join('')}</div>
        <div class="sf-opts"><label><input type="checkbox" data-sx="inview" ${inView ? 'checked' : ''}> Only what's on the map</label>
        <select data-sx="hrs" aria-label="How far back">${[[6, 'Last 6 hours'], [24, 'Last day'], [48, 'Last 2 days'], [96, 'Last 4 days']].map(([h, n]) => `<option value="${h}" ${hrs === h ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <p class="sf-note">${mapped} of ${L_.length} placed on the map · tap one to fly there</p></div>
        <div class="sf-list">${L_.length ? L_.slice(0, 120).map(row).join('') : '<p class="sf-empty">Nothing here for this filter. Try a longer time or another section.</p>'}</div>`;
    } else if (tab === 'alerts') {
      const A = alertsList();
      body = `<div class="sf-list">${A.length ? A.join('') : '<p class="sf-empty">No alerts right now.</p>'}</div>`;
    } else {
      const now = Date.now(), byD = {};
      for (const x of S) if (x.p && now - x.t < hrs * 36e5) byD[x.p.district] = (byD[x.p.district] || 0) + 1;
      body = `<div class="sf-list">${['Kashmir', 'Jammu', 'Ladakh'].map(dv => `<p class="sit-h">${dv}</p>${DISTRICTS.filter(d => division(d) === dv).map(d => { const w = data.weather.find(x => x.place === d); return `<button type="button" class="sf-dist" data-sx="place" data-n="${esc(d)}" data-kind="district"><b>${esc(d)}</b>${w ? `<span style="color:${tCol(w.temp)}">${wIcon(w.code, w.day)}${deg(w.temp)}</span>` : '<span></span>'}<i>${byD[d] || 0} report${byD[d] === 1 ? '' : 's'}</i></button>` }).join('')}`).join('')}</div>`;
    }
    box.innerHTML = head + body;
  }
  function alertsList() {
    if (!data) return [];
    const out = (data.alerts || []).map(a => `<div class="sf-al lv-${esc(a.level)}"><span class="sf-ic" style="--c:${a.level === 'high' ? '#ff4d4d' : '#f5a524'}">${ic('alerts')}</span><p>${esc(a.text)}</p></div>`);
    for (const q of (quakes || []).filter(q => Date.now() - q.t < 7 * 864e5)) out.push(`<button type="button" class="sf-al" data-sx="quake" data-lat="${q.lat}" data-lon="${q.lon}"><span class="sf-ic" style="--c:#ff8c3a">${svg(I.quake)}</span><p><b>Magnitude ${q.mag.toFixed(1)} earthquake</b><br>${esc(q.place || '')} · ${esc(agoLong(new Date(q.t).toISOString()))}</p></button>`);
    const H = S.filter(x => Date.now() - x.t < 72 * 36e5 && x.s.label !== 'unverified' && HAZ_RE.test(x.s.title)).slice(0, 10);
    for (const x of H) out.push(row(x));
    return out;
  }
  function placeHTML(name, kind) {
    const P = byName[name] || (data.weather.find(w => w.place === name) && Object.assign({}, data.weather.find(w => w.place === name), { name, district: name }));
    if (!P) return '';
    const w = data.weather.find(x => x.place === name) || near(P.lat, P.lon), a = aqi && w && aqi[w.place];
    const now = Date.now(), list = S.filter(x => x.p && (kind === 'district' ? x.p.district === P.district : x.p.name === name) && now - x.t < 96 * 36e5);
    const ge = `https://earth.google.com/web/@${P.lat},${P.lon},1800a,22000d,35y,0h,60t,0r`;
    return `<div class="sit-ph"><button type="button" data-sx="back" aria-label="Back to the feed">${svg(I.back)}</button><span class="sd-k">${kind === 'district' ? 'District' : 'Place'} · ${esc(division(P.district || name))}</span><button type="button" data-sx="close" aria-label="Close">${svg(I.x)}</button></div>
      <div class="sf-list sd">
      <h3 class="sd-t">${esc(name)}</h3>${kind !== 'district' && P.district && P.district !== name ? `<button type="button" class="sd-up" data-sx="place" data-n="${esc(P.district)}" data-kind="district">${esc(P.district)} district</button>` : ''}
      ${w ? `<div class="sd-wx" style="--t:${tCol(w.temp)}">${wIcon(w.code, w.day)}<div><b>${deg(w.temp)}</b><span>${esc(codeText(w.code))}${w.place !== name ? ` · at ${esc(w.place)}` : ''}</span></div>
        <dl><div><dt>Feels</dt><dd>${w.feels != null ? deg(w.feels) : '–'}</dd></div><div><dt>Wind</dt><dd>${Math.round(w.wind)} km/h</dd></div><div><dt>Humidity</dt><dd>${w.humidity != null ? Math.round(w.humidity) + '%' : '–'}</dd></div>${a && a.us_aqi != null ? `<div><dt>Air</dt><dd style="color:${aqiCol(a.us_aqi)}">${Math.round(a.us_aqi)} · ${esc(aqiText(a.us_aqi))}</dd></div>` : ''}</dl></div>
        <div class="sd-days">${w.days.map((x, i) => `<div><span>${esc(dayName(x.date, i).slice(0, 3))}</span>${wIcon(x.code, 1)}<b>${deg(x.max)}</b><small>${deg(x.min)}</small>${x.snow >= .5 ? `<em>${Math.round(x.snow)} cm</em>` : x.rain >= 1 ? `<em class="rn">${Math.round(x.rain)} mm</em>` : ''}</div>`).join('')}</div>` : ''}
      <div class="sd-go"><a href="${esc(ge)}" target="_blank" rel="noopener">${svg(I.globe)}Google Earth</a><a href="https://zoom.earth/maps/satellite/#view=${P.lat},${P.lon},9z" target="_blank" rel="noopener">${svg(I.globe)}Live satellite</a><button type="button" data-sx="3dhere" data-lat="${P.lat}" data-lon="${P.lon}">${svg(I.cube)}3D here</button></div>
      <p class="sit-h">${list.length ? `${list.length} report${list.length > 1 ? 's' : ''} in the last 4 days` : 'No reports placed here in the last 4 days'}</p>
      ${list.slice(0, 40).map(row).join('')}</div>`;
  }
  function storyHTML(i) {
    const x = S[i]; if (!x) return ''; const s = x.s, ph = photoOf(s), ld = (s.sources || []).map(y => y.lede).find(Boolean);
    byLink[s.link] = s;
    return `<div class="sit-ph"><button type="button" data-sx="back" aria-label="Back to the feed">${svg(I.back)}</button><span class="sd-k" style="color:${col(x.k)}">${esc(clsName(x.k))}</span><button type="button" data-sx="close" aria-label="Close">${svg(I.x)}</button></div>
      <div class="sf-list sd">
      ${ph && ph.url ? `<div class="sd-ph"><img src="${esc(ph.url)}" alt="" loading="lazy" referrerpolicy="no-referrer"><small>${esc(ph.credit || '')}</small></div>` : ''}
      <h3 class="sd-t sm">${esc(cleanHead(s.title))}</h3>
      <p class="sd-m">${x.p ? `<button type="button" data-sx="place" data-n="${esc(x.p.name)}" data-kind="place">${svg(I.pin)}${esc(x.p.name)}</button> · ` : 'J&amp;K-wide · '}${esc(agoLong(s.latest))} · ${s.label === 'official' ? 'Official source' : `${(s.sources || []).length} source${(s.sources || []).length > 1 ? 's' : ''}`}</p>
      ${ld ? `<p class="sd-l">${esc(clipT(ld, 320))}</p>` : ''}
      <div class="sd-src">${(s.sources || []).slice(0, 6).map(y => `<a href="${esc(safeUrl(y.link || s.link))}" target="_blank" rel="noopener">${esc(y.name || 'Source')}</a>`).join('')}</div>
      <button type="button" class="sd-read" data-open="${esc(s.link)}">Read the full post</button></div>`;
  }
  // fly so the target lands in the middle of the part of the map not covered by the panels
  function fly(lat, lon, z) {
    const f = $s('#sitfeed'), phone = innerWidth < 768;
    const p = phone ? { l: 0, r: 0, b: feedOpen ? f.offsetHeight : 54 } : { l: 60, r: f.offsetWidth + 12, b: 32 };
    if (is3d && M3) return M3.flyTo({ center: [lon, lat], zoom: z - .6, pitch: 62, duration: 1600, padding: { left: p.l, right: p.r, bottom: p.b, top: 50 } });
    M.flyTo(M.unproject(M.project([lat, lon], z).add([(p.r - p.l) / 2, (p.b - 50) / 2]), z), z, { duration: .9 });
  }
  function openPlace(name, kind) {
    detail = { type: 'place', name, kind: kind || 'place' }; feedOpen = true; renderPanel();
    const P = byName[name] || data.weather.find(w => w.place === name);
    if (P && M) fly(P.lat, P.lon, Math.max(is3d ? 0 : M.getZoom(), kind === 'district' ? 9.5 : 11));
  }
  function openStory(i) {
    const x = S[i]; if (!x) return; detail = { type: 'story', i }; feedOpen = true; renderPanel();
    if (x.p && M) fly(x.p.lat, x.p.lon, Math.max(is3d ? 0 : M.getZoom(), 11));
  }

  /* ---------- status bar, clock, ticker ---------- */
  function stats() {
    if (!data) return;
    const W = data.weather.filter(w => w.temp != null), cold = W.slice().sort((a, b) => a.temp - b.temp)[0], closed = data.roads.filter(r => r.status === 'closed').length;
    const q7 = (quakes || []).filter(q => Date.now() - q.t < 7 * 864e5).length, mapped = S.filter(x => x.p && Date.now() - x.t < 48 * 36e5).length;
    const st = [['Reports mapped', mapped, ''], ['Alerts', (data.alerts || []).length, (data.alerts || []).some(a => a.level === 'high') ? 'hi' : ''], ['Roads closed', closed, closed ? 'hi' : ''],
      ['Coldest', cold ? `${cold.place} ${deg(cold.temp)}` : '–', 'cold'], ['Quakes 7d', quakes ? q7 : '…', q7 ? 'wa' : ''], ['Updated', ago(data.updated), '']];
    $s('#sitstats').innerHTML = st.map(([n, v, c]) => `<span class="${c}"><small>${esc(n)}</small><b>${esc(String(v))}</b></span>`).join('');
  }
  let clockT = 0;
  function clock() { const d = ist(); const c = $s('#sitclock'); if (c) c.innerHTML = `<b>${d.toISOString().slice(11, 19)}</b><small>IST · ${d.toISOString().slice(0, 10)}</small>` }
  function ticker() {
    const T = [...(data.alerts || []).map(a => ['alert', a.text]), ...S.filter(x => x.s.label !== 'unverified').slice(0, 14).map(x => [x.k, (x.p ? x.p.name.toUpperCase() + ' · ' : '') + cleanHead(x.s.title)])];
    const h = T.map(([k, t]) => `<span style="--c:${k === 'alert' ? '#ff4d4d' : col(k)}"><i></i>${esc(t)}</span>`).join('');
    $s('#sitticker').innerHTML = `<div class="tk-in">${h}${h}</div>`;
  }

  /* ---------- 3D terrain (MapLibre, loaded on demand) ---------- */
  function load3d() {
    if (window.maplibregl) return Promise.resolve();
    if (loading3d) return loading3d;
    loading3d = new Promise((ok, fail) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = ML + 'maplibre-gl.css'; css.integrity = ML_SRI.css; css.crossOrigin = 'anonymous'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = ML + 'maplibre-gl.js'; js.integrity = ML_SRI.js; js.crossOrigin = 'anonymous'; js.onload = ok; js.onerror = () => { loading3d = null; fail(new Error('3D could not load')) }; document.head.appendChild(js);
    });
    return loading3d;
  }
  function style3d() {
    const b = on.base, d = spaceDay();
    const tiles = b === 'today' ? gibs('VIIRS_NOAA20_CorrectedReflectance_TrueColor', 9, 'jpg', d) : b === 'snowfc' ? gibs('VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1', 9, 'jpg', d)
      : b === 'relief' ? gibs('ASTER_GDEM_Color_Shaded_Relief', 12, 'jpg', '2000-03-01') : b === 'night' ? gibs('VIIRS_Black_Marble', 8, 'png', '2016-01-01') : ESRI;
    const mz = b === 'today' || b === 'snowfc' ? 9 : b === 'relief' ? 12 : b === 'night' ? 8 : 18;
    return {
      version: 8,
      sources: {
        img: { type: 'raster', tiles: [tiles], tileSize: 256, maxzoom: mz, attribution: b === 'sat' || b === 'ops' ? ESRI_ATT : GIBS_ATT },
        dem: { type: 'raster-dem', tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Terrain: Mapzen, AWS Open Data' },
        shade: { type: 'raster-dem', tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 12 }
      },
      layers: [{ id: 'img', type: 'raster', source: 'img', paint: b === 'ops' ? { 'raster-saturation': -.8, 'raster-brightness-max': .55, 'raster-hue-rotate': 190 } : {} },
        { id: 'shade', type: 'hillshade', source: 'shade', paint: { 'hillshade-exaggeration': .25, 'hillshade-shadow-color': '#000814', 'hillshade-highlight-color': 'rgba(255,255,255,0)' } }],
      terrain: { source: 'dem', exaggeration: 1.6 }
    };
  }
  let marks3d = [];
  function sync3d() {
    if (!M3) return;
    M3.setStyle(style3d());
    marks3d.forEach(m => m.remove()); marks3d = [];
    const add = (html, lat, lon, fn) => { const e = document.createElement('div'); e.className = 'sit-di'; e.innerHTML = html; if (fn) { e.style.cursor = 'pointer'; e.addEventListener('click', ev => { ev.stopPropagation(); fn() }) } marks3d.push(new maplibregl.Marker({ element: e }).setLngLat([lon, lat]).addTo(M3)) };
    if (on.weather) for (const w of data.weather.filter(w => w.lat != null)) add(`<div class="pin" style="--t:${tCol(w.temp)}">${wIcon(w.code, w.day)}<b>${deg(w.temp)}</b><em>${esc(w.place)}</em></div>`, w.lat, w.lon, () => openPlace(w.place, byName[w.place] && byName[w.place].district === w.place ? 'district' : 'place'));
    if (on.news) {
      const g = new Map(); for (const x of filtered(true)) { if (!g.has(x.p.name)) g.set(x.p.name, []); g.get(x.p.name).push(x) }
      for (const [n, xs] of g) add(`<div class="sn agg" style="--c:${col(xs[0].k)}">${ic(xs[0].k)}<b>${xs.length}</b><em>${esc(n)}</em></div>`, xs[0].p.lat + .012, xs[0].p.lon + .012, () => openPlace(n, 'place'));
    }
  }
  async function enter3d(center, zoom) {
    const btn = $s('[data-sx="3d"]'); btn.classList.add('busy');
    try { await load3d() } catch (e) { btn.classList.remove('busy'); toast('3D view could not load. Check your connection.'); return }
    btn.classList.remove('busy');
    is3d = true; el.classList.add('is3d'); windStop();
    const c = center || M.getCenter(), z = zoom != null ? zoom : Math.max(M.getZoom() - .6, 7.2);
    if (!M3) {
      M3 = new maplibregl.Map({ container: $s('#sit3d'), style: style3d(), center: [c.lng != null ? c.lng : c[1], c.lat != null ? c.lat : c[0]], zoom: z, pitch: 0, bearing: 0, maxPitch: 78, attributionControl: { compact: true }, maxBounds: [[66, 27], [86, 40]] });
      M3.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
      el.classList.add('loading3d'); M3.once('idle', () => el.classList.remove('loading3d'));
      M3.once('load', () => { sync3d(); M3.easeTo({ pitch: 64, bearing: -18, zoom: z + .4, duration: 2200 }) });
    } else {
      M3.resize(); M3.jumpTo({ center: [c.lng != null ? c.lng : c[1], c.lat != null ? c.lat : c[0]], zoom: z }); sync3d(); M3.easeTo({ pitch: 64, bearing: -18, duration: 1600 });
    }
    $s('[data-sx="3d"]').setAttribute('aria-pressed', 'true');
  }
  function exit3d() {
    if (M3) { const c = M3.getCenter(); M.setView([c.lat, c.lng], Math.min(Math.max(M3.getZoom() + .6, 6), 16), { animate: false }) }
    is3d = false; el.classList.remove('is3d'); $s('[data-sx="3d"]').setAttribute('aria-pressed', 'false');
    setTimeout(() => { M.invalidateSize(); windStart() }, 30);
  }

  /* ---------- events ---------- */
  function onClick(e) {
    sync();
    const b = e.target.closest('[data-sx]'); if (!b || !el.contains(b)) return;
    const a = b.dataset.sx;
    if (a === 'inview' || a === 'hrs') return;
    e.stopPropagation();
    if (a === 'layers') { layersOpen = !layersOpen; renderLayers(); if (layersOpen && innerWidth < 768) { feedOpen = false; renderPanel() } }
    else if (a === 'feed') { feedOpen = !feedOpen; if (feedOpen && innerWidth < 768) { layersOpen = false; renderLayers() } renderPanel() }
    else if (a === '3d') is3d ? exit3d() : enter3d();
    else if (a === '3dhere') enter3d([+b.dataset.lat, +b.dataset.lon], 10.2);
    else if (a === 'reset') { if (is3d && M3) M3.flyTo({ center: [75.6, 33.9], zoom: 6.6, pitch: 55, bearing: -10 }); else M.flyTo(innerWidth > 1100 ? [33.85, 75.2] : [33.9, 75.3], innerWidth > 1100 ? 8 : 7.5, { duration: .9 }) }
    else if (a === 'full') location.hash = view === 'map' ? '#/weather' : '#/map'
    else if (a === 'tab') { tab = b.dataset.t; detail = null; renderPanel() }
    else if (a === 'cat') { cat = b.dataset.c; renderPanel(); drawNews(); if (is3d) sync3d() }
    else if (a === 'story') openStory(+b.dataset.i);
    else if (a === 'place') openPlace(b.dataset.n, b.dataset.kind);
    else if (a === 'back') { detail = null; renderPanel() }
    else if (a === 'close') { detail = null; if (innerWidth < 768) feedOpen = false; renderPanel() }
    else if (a === 'quake') { const ll = [+b.dataset.lat, +b.dataset.lon]; if (!on.quakes) { on.quakes = 1; applyLayers() } is3d && M3 ? M3.flyTo({ center: [ll[1], ll[0]], zoom: 8.5, pitch: 60 }) : M.flyTo(ll, 8.5) }
    else if (a === 'dayprev' || a === 'daynext') { on.day = Math.max(0, Math.min(9, on.day + (a === 'dayprev' ? 1 : -1))); applyLayers() }
  }
  function onChange(e) {
    sync();
    const t = e.target;
    if (t.dataset.lay) { if (t.type === 'radio') on.base = t.value; else on[t.dataset.lay] = t.checked ? 1 : 0; applyLayers(); return }
    if (t.id === 'sitday') { on.day = +t.value; applyLayers(); return }
    if (t.dataset.sx === 'inview') { inView = t.checked; renderPanel(); drawNews() }
    if (t.dataset.sx === 'hrs') { hrs = +t.value; renderPanel(); drawNews(); if (is3d) sync3d() }
  }

  /* ---------- public ---------- */
  function mount(where) {
    sync();
    if (!built) build();
    const host = document.getElementById(where === 'map' ? 'sithost-map' : 'sithost-wx');
    if (!host) return;
    if (el.parentNode !== host) host.appendChild(el);
    el.classList.toggle('full', where === 'map');
    $s('[data-sx="full"]').setAttribute('aria-label', where === 'map' ? 'Leave full screen' : 'Full screen');
    if (!initMap()) return;
    $s('#sithint').onclick = () => touchLock(false);
    touchLock(true);
    if (data && seen !== data) { seen = data; indexStories(); drawWeather(); drawNews(); drawLabels(); drawRoads(); if (aqi) loadAqi(); stats(); ticker(); renderPanel(); applyLayers() }
    if (!roadsGeo) fetch('roads.geojson').then(r => r.ok ? r.json() : null).then(g => { if (g) { roadsGeo = g; if (data) drawRoads() } }).catch(() => { });
    renderLayers(); renderPanel();
    setTimeout(() => { M.invalidateSize(); if (M3 && is3d) M3.resize(); windStart() }, 60);
    clearInterval(clockT); clock(); clockT = setInterval(() => { if (el.isConnected && el.offsetParent) clock() }, 1000);
  }
  // a weather card or other [data-place] link: show the place on this map
  function place(name) {
    sync();
    if (view !== 'weather' && view !== 'map') { location.hash = '#/weather'; setTimeout(() => place(name), 400); return }
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    openPlace(name, byName[name] && byName[name].district === name ? 'district' : 'place');
  }
  return { mount, place, placeOf };
} };
