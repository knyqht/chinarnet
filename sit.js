/* ChinarNet Situation Room: the full-screen live map at #/map (its own tab).
   One 3D map (MapLibre): high-resolution satellite (Esri) or daily NASA pictures, 3D mountains (AWS terrain),
   3D buildings, streets, villages and peaks (OpenFreeMap / OpenStreetMap), checked news placed by town and district,
   weather and snow forecast for every district, highway status, earthquakes (USGS), air quality and wind (Open-Meteo).
   Place names are map labels that make room for each other, so they never pile up.
   Panels fold to a small tab at the screen edge: the mouse over the tab slides the panel out, a click keeps it open.
   The main script hands over its helpers and data with Sit.make({...}). */
const Sit = { make(H) {
  const { esc, safeUrl, ago, agoLong, deg, tCol, wIcon, codeText, ic, clsName, normCat, stInfo, photoOf, HAZ_RE, dayName, clipT, cleanHead, toast, byLink } = H;
  let data = H.data, view = H.view; const sync = () => { data = H.data; view = H.view };
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const ESRI_ATT = 'Imagery &copy; Esri, Maxar, Earthstar Geographics';
  const GIBS_ATT = 'NASA GIBS / EOSDIS';
  const OFM = 'https://tiles.openfreemap.org';
  const OFM_ATT = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  const TERR = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
  const gibs = (l, lv, ext, d) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${l}/default/${d}/GoogleMapsCompatible_Level${lv}/{z}/{y}/{x}.${ext}`;
  const ML = 'https://unpkg.com/maplibre-gl@5.24.2/dist/';
  const ML_SRI = { js: 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF', css: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' };
  const FB = ['Noto Sans Bold'], FR = ['Noto Sans Regular'];
  // mountains are drawn 1.45 times taller when zoomed out; close up, true height, so the camera never ends up inside a hillside
  const exOf = z => z < 10.5 ? 1.45 : z < 12 ? 1.2 : 1;
  let exNow = 0;
  const setTerr = z => { if (!M || !ready) return; const x = on.terrain ? exOf(z != null ? z : M.getZoom()) : 0; if (x === exNow) return; exNow = x; try { M.setTerrain(x ? { source: 'dem', exaggeration: x } : null) } catch (e) { } };
  const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];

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
  const kindOf = n => byName[n] && byName[n].district === n ? 'district' : 'place';

  // the first place a text names; road names like "Srinagar-Leh" say where a road runs, so they count only when nothing else does
  function placeOf(text) {
    const t = String(text || '').replace(/Jammu\s*(and|&|-)\s*Kashmir|\bJ\s*&\s*K\b/gi, ' ');
    const first = s => { let best = null, at = Infinity; for (const p of G) { const m = p.re.exec(s); if (m && (m.index < at || (m.index === at && p.name.length > best.name.length))) { best = p; at = m.index } } return best };
    return first(t.replace(/\b[A-Z][a-z]+(\s*[-–]\s*[A-Z][a-z]+)+\b/g, ' ')) || first(t);
  }

  /* ---------- state ---------- */
  let M = null, el = null, built = false, seen = null, ready = false, loading = null, pending = null, orbit = false;
  let roadsGeo = null, quakes = null, aqi = null, wind = null, windAnim = null;
  let S = [];                   // stories: {s, p, k, t}
  let tab = 'an', cat = 'all', inView = false, hrs = 48, detail = null;
  const phone = () => innerWidth < 768;
  const DEF = { base: 'sat', d3: 1, terrain: 1, bld: 1, labels: 1, osm: 1, news: 1, weather: 1, snowf: 1, roads: 1, quakes: 1, heat: 0, aqi: 0, wind: 0,
    snow: 0, clouds: 0, rain: 0, lst: 0, aod: 0, ndvi: 0, day: 0, pin: { intel: 1, layers: 0, legend: 0 } };
  let on = Object.assign({}, DEF, { pin: Object.assign({}, DEF.pin) });
  try { const s = JSON.parse(localStorage.getItem('cn-sit2')); if (s) { Object.assign(on, s); on.pin = Object.assign({}, DEF.pin, s.pin || {}) } else if (innerWidth < 768) on.pin = { intel: 0, layers: 0, legend: 0 } } catch (e) { }
  const save = () => { try { localStorage.setItem('cn-sit2', JSON.stringify(on)) } catch (e) { } };

  const BASES = [
    ['sat', 'Satellite HD', 'Sharp photo of the ground (Esri), down to single houses. Put together from the clearest recent pictures.', 'linear-gradient(135deg,#3d5a3a,#8a8f6a 45%,#d9dde0)'],
    ['ops', 'Night ops', 'The same photo, dimmed and tinted so the live layers stand out.', 'linear-gradient(135deg,#071420,#14394f 55%,#2a6a7a)'],
    ['holo', 'Hologram', 'A dark drawn map: rivers, roads and buildings glowing over the mountains.', 'linear-gradient(135deg,#02070b,#06324a 50%,#4fe3ff)'],
    ['today', 'Today from space', 'Today\'s picture from NASA\'s NOAA-20 satellite: real clouds and fresh snow. Pick the day under From space.', 'linear-gradient(135deg,#2c4a6a,#c7d4de 50%,#f4f7fa)'],
    ['snowfc', 'Snow and ice', 'NOAA-20 false colour: snow and ice show bright blue-green, clouds white.', 'linear-gradient(135deg,#7a3b1d,#1fbfbf 55%,#e8fbff)'],
    ['relief', 'Mountains', 'Height of the land, from NASA\'s ASTER survey: green valleys to brown and white peaks.', 'linear-gradient(135deg,#2f6b3a,#b49a5a 55%,#f4f1ea)'],
    ['night', 'Night lights', 'City lights seen from space at night (NASA Black Marble).', 'radial-gradient(circle at 60% 40%,#ffd27a 0,#a06a1a 12%,#050608 40%)']
  ];
  const DETAIL = [['d3', '3D view', 'Tilt the map to see mountains and buildings in depth'], ['terrain', '3D mountains', 'Real height of the land (AWS terrain)'], ['bld', '3D buildings', 'Every mapped building, by height (OpenStreetMap)'],
    ['labels', 'Place names', 'Districts and towns; names make room for each other'], ['osm', 'Streets, villages, peaks', 'Roads, village names, lakes and mountain tops (OpenStreetMap)']];
  const LIVE = [
    ['news', 'News', 'Checked reports, placed by town and district'], ['weather', 'Temperature now', 'Every district (Open-Meteo)'], ['snowf', 'Snow forecast', 'Snow expected in the next 2 days'],
    ['heat', 'Temperature glow', 'Colours the land by how cold or warm it is now'], ['roads', 'Highways', 'Status from news reports'], ['quakes', 'Earthquakes', 'Last 30 days, magnitude 2.5+ (USGS)'],
    ['aqi', 'Air quality', 'US AQI now (Open-Meteo, CAMS)'], ['wind', 'Wind', 'Live wind flow (Open-Meteo)']
  ];
  const SPACE = [
    ['snow', 'Snow cover', 'NOAA-20, daily'], ['clouds', 'Cloud tops', 'Aqua, daily: higher, colder clouds bring snow and rain'],
    ['rain', 'Rain and snowfall', 'NASA IMERG, daily'], ['lst', 'Ground temperature', 'Aqua, daytime land surface'],
    ['aod', 'Haze and dust', 'Aerosols in the air, daily'], ['ndvi', 'Crop greenness', 'Terra, 8-day']
  ];

  /* ---------- helpers ---------- */
  const $s = sel => el.querySelector(sel);
  const ist = (d = new Date()) => new Date(d.getTime() + 5.5 * 36e5);
  const latestDay = () => (data && data.layers && data.layers.truecolor) || new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const dayAt = (base, off) => { const [y, m, d] = base.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d) - off * 864e5).toISOString().slice(0, 10) };
  const spaceDay = () => dayAt(latestDay(), on.day);
  const catOf = s => normCat(s.cat || 'news');
  const col = k => `var(--c-${k},#4f8cff)`;
  const CC = {}; const realCol = k => CC[k] || (CC[k] = getComputedStyle(document.documentElement).getPropertyValue('--c-' + k).trim() || '#4f8cff');
  const near = (lat, lon) => { let b = null, bd = Infinity; for (const w of (data && data.weather) || []) { if (w.lat == null) continue; const d = (w.lat - lat) ** 2 + ((w.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; b = w } } return b && Math.sqrt(bd) * 111 < 30 ? b : null };
  const aqiCol = v => v <= 50 ? '#2fbf71' : v <= 100 ? '#e9c400' : v <= 150 ? '#ff8c3a' : v <= 200 ? '#ff4d4d' : v <= 300 ? '#a45ee5' : '#8b1a3a';
  const aqiText = v => v <= 50 ? 'Good' : v <= 100 ? 'Moderate' : v <= 150 ? 'Unhealthy for sensitive groups' : v <= 200 ? 'Unhealthy' : v <= 300 ? 'Very unhealthy' : 'Hazardous';
  const snow48 = w => ((w.days && w.days[0] && w.days[0].snow) || 0) + ((w.days && w.days[1] && w.days[1].snow) || 0);
  const TC = ['#7cc4ff', '#2bb7e6', '#1fbf9a', '#e9a400', '#ff7a45'];
  const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5', cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
    home: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6 6 18',
    pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    quake: 'M2 12h4l2-6 4 12 3-9 2 3h5', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6',
    bld: 'M4 21V9l6-3v15M10 21V3l10 4v14M3 21h18M13 9h4M13 13h4M13 17h4', mount: 'M2 20 9 8l4 6 3-4 6 10zM7.5 10.5 9 12l1.5-1.5',
    tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01', wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8',
    orbit: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 12c0-2.5 4-4.5 9-4.5s9 2 9 4.5-4 4.5-9 4.5c-2 0-3.8-.3-5.3-.9M7 19l-1-3 3-1',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', key: 'M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11', feed: 'M4 6h16M4 12h16M4 18h10'
  };
  const fc = f => ({ type: 'FeatureCollection', features: f });
  const pt = (lon, lat, p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: p });
  const srcSet = (id, g) => { const s = M && ready && M.getSource(id); if (s) s.setData(g) };
  const vis = (id, b) => { if (M && M.getLayer(id)) M.setLayoutProperty(id, 'visibility', b ? 'visible' : 'none') };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- build ---------- */
  const tb = (k, icn, n) => `<button type="button" data-sx="tb" data-k="${k}" aria-label="${n}" data-tip="${n}">${svg(icn)}<span>${n}</span></button>`;
  const dock = (k, side, icn, n, inner) => `<div class="dock dock-${side}" data-dock="${k}"><button type="button" class="dock-tab" data-sx="pin" data-d="${k}" aria-label="${n}" aria-pressed="false" data-tip="${n}">${svg(icn)}<i aria-hidden="true"></i></button><div class="dock-body" role="region" aria-label="${n}">${inner}</div></div>`;
  function build() {
    el = document.createElement('section'); el.className = 'sit loading'; el.id = 'sit'; el.setAttribute('aria-label', 'Live situation map of Jammu, Kashmir and Ladakh');
    el.innerHTML = `
      <div class="sit-map" id="sitmap" aria-label="Map"></div>
      <canvas class="sit-wind" aria-hidden="true"></canvas>
      <div class="sit-vig" aria-hidden="true"></div>
      <header class="sit-top">
        <div class="sit-brand"><i class="sit-live" aria-hidden="true"></i><b>SITUATION ROOM</b><span>J&amp;K · LADAKH</span></div>
        <div class="sit-stats" id="sitstats"></div>
        <div class="sit-clock" id="sitclock" aria-label="Time in Kashmir"></div>
      </header>
      <div class="sit-bar" role="toolbar" aria-label="Map options">
        ${tb('layers', I.layers, 'Layers')}<i class="sep"></i>${tb('d3', I.cube, '3D')}${tb('terrain', I.mount, 'Terrain')}${tb('bld', I.bld, 'Buildings')}${tb('labels', I.tag, 'Names')}${tb('wind', I.wind, 'Wind')}<i class="sep"></i>${tb('orbit', I.orbit, 'Orbit')}${tb('reset', I.home, 'Whole region')}${tb('fs', I.full, 'Full screen')}
      </div>
      ${dock('layers', 'l', I.layers, 'Layers', '<div class="dock-in" id="sitlayers"></div>')}
      ${dock('intel', 'r', I.chart, 'Analytics and live feed', '<div class="dock-in" id="sitfeed"></div>')}
      ${dock('legend', 'b', I.key, 'Map key', '<div class="dock-in" id="sitlegend"></div>')}
      <div class="sit-coord" id="sitcoord" aria-hidden="true"></div>
      <div class="sit-ticker" id="sitticker" aria-hidden="true"></div>
      <div class="sit-load"><i></i><span>Loading the live map</span></div>
      <div class="sit-fail">The map could not load. Check your connection and refresh.</div>`;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('input', e => { if (e.target.id === 'sitday') { on.day = +e.target.value; const l = $s('#sitdayl'); if (l) l.textContent = niceDay(spaceDay()) } });
    // a panel slides out while the mouse is over its tab or itself, and stays when its tab is clicked
    for (const d of el.querySelectorAll('.dock')) {
      let t = 0;
      d.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(t); d.classList.add('peek') });
      d.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; t = setTimeout(() => d.classList.remove('peek'), 380) });
    }
    built = true;
  }
  function applyDocks() {
    for (const d of el.querySelectorAll('.dock')) {
      const k = d.dataset.dock, p = !!on.pin[k];
      d.classList.toggle('pinned', p);
      const b = d.querySelector('.dock-tab'); b.setAttribute('aria-pressed', String(p));
    }
  }
  function openDock(k) {
    const d = $s(`[data-dock="${k}"]`); if (!d) return;
    if (phone()) { for (const x of ['intel', 'layers']) if (x !== k) on.pin[x] = 0; on.pin[k] = 1; applyDocks(); save() } else d.classList.add('peek');
  }
  function unpeek() { for (const d of el.querySelectorAll('.dock.peek')) d.classList.remove('peek') }

  /* ---------- map ---------- */
  function loadML() {
    if (window.maplibregl) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((ok, fail) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = ML + 'maplibre-gl.css'; css.integrity = ML_SRI.css; css.crossOrigin = 'anonymous'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = ML + 'maplibre-gl.js'; js.integrity = ML_SRI.js; js.crossOrigin = 'anonymous'; js.onload = ok; js.onerror = () => { loading = null; fail(new Error('map could not load')) }; document.head.appendChild(js);
    });
    return loading;
  }
  const HOME = () => ({ center: phone() ? [75.0, 33.95] : [75.05, 33.98], zoom: phone() ? 7.2 : 8.05, pitch: on.d3 ? (phone() ? 42 : 54) : 0, bearing: on.d3 ? -12 : 0 });
  function style() {
    return {
      version: 8,
      glyphs: OFM + '/fonts/{fontstack}/{range}.pbf',
      sources: {
        omt: { type: 'vector', url: OFM + '/planet', attribution: OFM_ATT },
        dem: { type: 'raster-dem', tiles: [TERR], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Terrain: Mapzen, AWS Open Data' },
        hs: { type: 'raster-dem', tiles: [TERR], encoding: 'terrarium', tileSize: 256, maxzoom: 12 },
        plc: { type: 'geojson', data: fc([]) }, wx: { type: 'geojson', data: fc([]) }, hwy: { type: 'geojson', data: fc([]), lineMetrics: true },
        qk: { type: 'geojson', data: fc([]) }, aqi: { type: 'geojson', data: fc([]) },
        news: { type: 'geojson', data: fc([]), cluster: true, clusterRadius: 44, clusterMaxZoom: 12, clusterProperties: { fr: ['+', ['get', 'fr']] } }
      },
      sky: { 'sky-color': '#071827', 'horizon-color': '#1f4a6e', 'fog-color': '#0a1826', 'sky-horizon-blend': .6, 'horizon-fog-blend': .55, 'fog-ground-blend': .35, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 5, 1, 12, .4] },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#03080c' } },
        // drawn "Hologram" map (only with that base)
        { id: 'v-land', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'ice', '#16384a', 'wood', '#071a14', 'grass', '#08171a', 'rock', '#0d1a24', '#06121a'], 'fill-opacity': .9 } },
        { id: 'v-water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#05304a', 'fill-outline-color': '#4fe3ff' } },
        { id: 'v-wway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#1d7fae', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .5, 14, 2.5] } },
        { id: 'hs', type: 'hillshade', source: 'hs', paint: { 'hillshade-exaggeration': .3, 'hillshade-shadow-color': '#000814', 'hillshade-highlight-color': 'rgba(255,255,255,.04)', 'hillshade-accent-color': '#000814' } },
        { id: 'v-road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]], minzoom: 7,
          paint: { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], '#4fe3ff', '#2a8fb0'], 'line-opacity': .75, 'line-blur': .6, 'line-width': ['interpolate', ['linear'], ['zoom'], 7, .5, 12, 1.6, 16, 5] } },
        { id: 'a-space', type: 'background', layout: { visibility: 'none' }, paint: { 'background-color': '#000' } },
        { id: 'heat', type: 'circle', source: 'wx', paint: { 'circle-color': ['get', 'c'], 'circle-blur': 1, 'circle-opacity': .3, 'circle-pitch-alignment': 'map', 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 5, 18, 8, 90, 11, 600] } },
        { id: 'osm-road', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 10.5, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]],
          paint: { 'line-color': 'rgba(255,236,196,.6)', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, .4, 14, 1.4, 17, 4] } },
        { id: 'bld', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
          paint: { 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, ['coalesce', ['get', 'render_height'], 6]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .85, 'fill-extrusion-vertical-gradient': true,
            'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#dfe7ee', 15, '#f4dca8', 40, '#f2b84b'] } },
        { id: 'hwy-glow', type: 'line', source: 'hwy', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 6, 12, 16], 'line-blur': 6, 'line-opacity': .4 } },
        { id: 'hwy', type: 'line', source: 'hwy', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2.2, 12, 5] } },
        { id: 'hwy-flow', type: 'line', source: 'hwy', filter: ['!=', ['get', 'st'], 'closed'], layout: { 'line-cap': 'butt' }, paint: { 'line-color': 'rgba(255,255,255,.85)', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 12, 2.2], 'line-dasharray': [0, 4, 3] } },
        { id: 'snowf', type: 'circle', source: 'wx', filter: ['>', ['get', 's'], 0], paint: { 'circle-color': '#bfefff', 'circle-blur': .85, 'circle-opacity': .45, 'circle-pitch-alignment': 'map',
          'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 5, ['*', 3, ['^', ['min', ['get', 's'], 60], .5]], 9, ['*', 14, ['^', ['min', ['get', 's'], 60], .5]], 12, ['*', 60, ['^', ['min', ['get', 's'], 60], .5]]] } },
        { id: 'qk-halo', type: 'circle', source: 'qk', filter: ['==', ['get', 'nw'], 1], paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': 2, 'circle-radius': ['+', ['*', ['get', 'm'], 2.2], 6] } },
        { id: 'qk', type: 'circle', source: 'qk', paint: { 'circle-color': ['get', 'c'], 'circle-opacity': .3, 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': 1.6, 'circle-radius': ['+', ['*', ['get', 'm'], 2.2], 3] } },
        { id: 'osm-water', type: 'symbol', source: 'omt', 'source-layer': 'water_name', minzoom: 9.5, layout: { 'text-field': NAME, 'text-font': FR, 'text-size': 11, 'text-letter-spacing': .08 }, paint: { 'text-color': '#a8e2ff', 'text-halo-color': 'rgba(0,10,20,.85)', 'text-halo-width': 1.2 } },
        { id: 'osm-peak', type: 'symbol', source: 'omt', 'source-layer': 'mountain_peak', minzoom: 9.5, filter: ['has', 'ele'],
          layout: { 'text-field': ['concat', NAME, '\n', ['to-string', ['get', 'ele']], ' m'], 'text-font': FR, 'text-size': 10, 'text-anchor': 'top', 'text-offset': [0, .3], 'symbol-sort-key': ['-', 0, ['get', 'ele']] },
          paint: { 'text-color': '#f0e6d2', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.2 } },
        { id: 'osm-place', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 10.5, filter: ['all', ['in', ['get', 'class'], ['literal', ['village', 'suburb', 'neighbourhood', 'hamlet', 'quarter']]], ['!', ['in', ['get', 'name'], ['literal', G.map(p => p.name)]]]],
          layout: { 'text-field': NAME, 'text-font': FR, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 15, 12.5], 'text-max-width': 8 }, paint: { 'text-color': '#e8eef4', 'text-halo-color': 'rgba(0,0,0,.8)', 'text-halo-width': 1.2 } },
        { id: 'osm-roadname', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FR, 'text-size': 10.5 }, paint: { 'text-color': '#fff6e0', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.2 } },
        { id: 'plc', type: 'symbol', source: 'plc', minzoom: 9, filter: ['==', ['get', 'd'], 0],
          layout: { 'text-field': ['get', 'n'], 'text-font': FB, 'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 13, 12.5], 'text-transform': 'uppercase', 'text-letter-spacing': .12, 'symbol-sort-key': ['get', 'r'],
            'text-anchor': 'top', 'text-offset': ['case', ['==', ['get', 'r'], 1], ['literal', [0, 1.7]], ['literal', [0, .2]]] },
          paint: { 'text-color': '#dfe8f0', 'text-halo-color': 'rgba(0,6,12,.9)', 'text-halo-width': 1.3, 'text-halo-blur': .4 } },
        { id: 'plc-d', type: 'symbol', source: 'plc', filter: ['==', ['get', 'd'], 1],
          layout: { 'text-field': ['get', 'n'], 'text-font': FB, 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 9.5, 9, 12, 13, 14], 'text-transform': 'uppercase', 'text-letter-spacing': .2,
            'text-anchor': 'top', 'text-offset': [0, 1.7], 'symbol-sort-key': ['get', 'r'] },
          paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,6,12,.92)', 'text-halo-width': 1.5, 'text-halo-blur': .4 } },
        { id: 'snowf-t', type: 'symbol', source: 'wx', minzoom: 7, filter: ['>=', ['get', 's'], 1],
          layout: { 'text-field': ['concat', '❄ ', ['to-string', ['get', 's']], ' cm'], 'text-font': FB, 'text-size': 10.5, 'text-offset': [2.6, 0], 'text-anchor': 'left', 'text-optional': true, 'symbol-sort-key': ['-', 0, ['get', 's']] },
          paint: { 'text-color': '#c8f2ff', 'text-halo-color': 'rgba(0,10,20,.9)', 'text-halo-width': 1.3 } },
        { id: 'aqi', type: 'symbol', source: 'aqi', minzoom: 6.5, layout: { 'text-field': ['concat', 'AQI ', ['to-string', ['get', 'v']]], 'text-font': FB, 'text-size': 10, 'text-offset': [0, -1.9], 'text-anchor': 'bottom' },
          paint: { 'text-color': ['get', 'c'], 'text-halo-color': 'rgba(0,0,0,.9)', 'text-halo-width': 1.4 } },
        { id: 'wx', type: 'symbol', source: 'wx',
          layout: { 'icon-image': ['concat', 'pill-', ['to-string', ['get', 'ci']]], 'icon-text-fit': 'both', 'icon-text-fit-padding': [2, 7, 2, 7], 'text-field': ['get', 'l'], 'text-font': FB, 'text-size': 11.5,
            'symbol-sort-key': ['get', 'r'], 'icon-padding': 1 },
          paint: { 'text-color': '#041018' } },
        { id: 'news-glow', type: 'circle', source: 'news', filter: ['has', 'point_count'], paint: { 'circle-color': '#f2b84b', 'circle-blur': .9, 'circle-opacity': .35, 'circle-radius': ['step', ['get', 'point_count'], 22, 5, 28, 15, 36] } },
        { id: 'news-cl', type: 'circle', source: 'news', filter: ['has', 'point_count'], paint: { 'circle-color': 'rgba(5,10,15,.88)', 'circle-stroke-color': '#f2b84b', 'circle-stroke-width': 1.6, 'circle-radius': ['step', ['get', 'point_count'], 13, 5, 16, 15, 20] } },
        { id: 'news-ring', type: 'circle', source: 'news', filter: ['any', ['>', ['coalesce', ['get', 'fr'], 0], 0]], paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': ['coalesce', ['get', 'c'], '#f2b84b'], 'circle-stroke-width': 1.6, 'circle-radius': 12 } },
        { id: 'news-n', type: 'symbol', source: 'news', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': FB, 'text-size': 12, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#f8d58a' } },
        { id: 'news-pt', type: 'circle', source: 'news', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': ['get', 'c'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 5.5, 13, 8], 'circle-stroke-color': '#fff', 'circle-stroke-width': ['case', ['==', ['get', 'u'], 1], 1, 1.8], 'circle-stroke-opacity': .95 } }
      ]
    };
  }
  // the temperature chips: a pill per temperature colour, stretched around the text
  function addImages() {
    const mk = (fill, edge) => { const w = 48, h = 28, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = fill; x.strokeStyle = edge; x.lineWidth = 2;
      x.beginPath(); if (x.roundRect) x.roundRect(2, 2, w - 4, h - 4, 12); else x.rect(2, 2, w - 4, h - 4); x.fill(); x.stroke(); return x.getImageData(0, 0, w, h) };
    TC.forEach((c, i) => M.addImage('pill-' + i, mk(c, 'rgba(255,255,255,.85)'), { pixelRatio: 2, stretchX: [[14, 34]], stretchY: [[13, 15]], content: [10, 5, 38, 23] }));
  }
  let initP = null;
  const initMap = () => initP || (initP = makeMap().then(ok => { if (!ok) initP = null; return ok }));
  async function makeMap() {
    if (M) return true;
    try { await loadML() } catch (e) { el.classList.add('nomap'); el.classList.remove('loading'); return false }
    const h = HOME();
    M = new maplibregl.Map({ container: $s('#sitmap'), style: style(), center: h.center, zoom: h.zoom, pitch: h.pitch, bearing: h.bearing, maxPitch: 80, minZoom: 4.5, maxZoom: 18.5,
      maxBounds: [[66, 26], [86, 41]], attributionControl: { compact: true }, fadeDuration: 250, dragRotate: true, touchPitch: true });
    M.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    M.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 90 }), 'bottom-right');
    M.once('style.load', () => {
      ready = true; addImages(); hooks();
      el.classList.remove('loading'); sync(); refresh(true);
      if (!reduce && on.d3) M.easeTo({ bearing: -18, pitch: h.pitch + 4, duration: 3200 });
    });
    M.on('error', e => { if (e && e.error) console.warn('map:', e.error.message || e.error) });
    M.on('mousemove', e => coord(e.lngLat));
    M.on('moveend', () => { coord(); if (inView && tab === 'news' && !detail) renderPanel(); windStart() });
    M.on('movestart', windClear);
    M.on('zoomend', () => setTimeout(() => setTerr(), 0));
    const stopOrbit = () => { if (orbit) { orbit = false; bar() } };
    M.on('mousedown', stopOrbit); M.on('touchstart', stopOrbit); M.on('wheel', stopOrbit);
    M.on('pitchend', () => { const d = M.getPitch() > 8 ? 1 : 0; if (d !== on.d3) { on.d3 = d; bar(); save() } });
    return true;
  }
  function hooks() {
    const hand = id => { M.on('mouseenter', id, () => { M.getCanvas().style.cursor = 'pointer' }); M.on('mouseleave', id, () => { M.getCanvas().style.cursor = '' }) };
    ['news-cl', 'news-pt', 'wx', 'plc', 'plc-d', 'hwy', 'qk'].forEach(hand);
    M.on('click', 'news-cl', e => { const f = e.features[0]; M.getSource('news').getClusterExpansionZoom(f.properties.cluster_id).then(z => M.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + .4, 16), duration: 800 })).catch(() => { }) });
    M.on('click', 'news-pt', e => openStory(+e.features[0].properties.i));
    for (const id of ['wx', 'plc', 'plc-d']) M.on('click', id, e => { const p = e.features[0].properties; openPlace(p.n || p.p, kindOf(p.n || p.p)) });
    M.on('click', 'hwy', e => { const p = e.features[0].properties; popup(e.lngLat, `<b>${esc(p.name)}</b><br><span style="color:${p.c}">● ${esc(p.label)}</span>${p.km ? ` · about ${esc(p.km)} km` : ''}${p.head ? `<br><a href="${esc(safeUrl(p.link))}" target="_blank" rel="noopener">${esc(p.head)}</a><br><small>${esc(p.src || '')} · ${esc(agoLong(p.when))}</small>` : ''}`) });
    M.on('click', 'qk', e => { const p = e.features[0].properties; popup(e.lngLat, `<b>Magnitude ${(+p.m).toFixed(1)} earthquake</b><br>${esc(p.place || '')}<br><small>${esc(agoLong(new Date(+p.t).toISOString()))} · ${Math.round(+p.depth)} km deep</small><br><a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">USGS details</a>`) });
    let hov = null;
    M.on('mousemove', 'news-pt', e => { const p = e.features[0].properties, x = S[+p.i]; if (!x) return; if (!hov) hov = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'sit-pop tip', offset: 12, maxWidth: '270px' });
      hov.setLngLat(e.features[0].geometry.coordinates).setHTML(`<b>${esc(clipT(cleanHead(x.s.title), 100))}</b><small>${esc(x.p ? x.p.name : '')} · ${esc(ago(x.s.latest))}</small>`).addTo(M) });
    M.on('mouseleave', 'news-pt', () => { if (hov) hov.remove() });
    M.on('click', e => { const L_ = ['news-cl', 'news-pt', 'wx', 'plc', 'plc-d', 'hwy', 'qk'].filter(l => M.getLayer(l)); if (!M.queryRenderedFeatures(e.point, { layers: L_ }).length) unpeek() });
  }
  function popup(ll, html) { new maplibregl.Popup({ className: 'sit-pop', offset: 10, maxWidth: '290px' }).setLngLat(ll).setHTML(html).addTo(M) }

  /* ---------- layers ---------- */
  // a raster layer whose pictures change with the day: replaced when its address changes
  function setRaster(id, url, mz, att, paint, before) {
    const cur = M.getSource(id);
    if (cur && cur._u === url) { if (paint) for (const k in paint) M.setPaintProperty(id, k, paint[k]); return }
    if (M.getLayer(id)) M.removeLayer(id);
    if (cur) M.removeSource(id);
    if (!url) return;
    M.addSource(id, { type: 'raster', tiles: [url], tileSize: 256, maxzoom: mz, attribution: att });
    M.getSource(id)._u = url;
    M.addLayer({ id, type: 'raster', source: id, paint: Object.assign({ 'raster-fade-duration': 250 }, paint || {}) }, before);
  }
  function setBase() {
    const b = on.base, d = spaceDay();
    const src = b === 'today' ? [gibs('VIIRS_NOAA20_CorrectedReflectance_TrueColor', 9, 'jpg', d), 9, GIBS_ATT + ' (NOAA-20 VIIRS)']
      : b === 'snowfc' ? [gibs('VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1', 9, 'jpg', d), 9, GIBS_ATT + ' (NOAA-20 VIIRS)']
      : b === 'relief' ? [gibs('ASTER_GDEM_Color_Shaded_Relief', 12, 'jpg', '2000-03-01'), 12, GIBS_ATT + ' (ASTER GDEM)']
      : b === 'night' ? [gibs('VIIRS_Black_Marble', 8, 'png', '2016-01-01'), 8, GIBS_ATT + ' (Black Marble)']
      : b === 'holo' ? [null] : [ESRI, 18, ESRI_ATT];
    const paint = b === 'ops' ? { 'raster-saturation': -.8, 'raster-contrast': .25, 'raster-brightness-max': .55, 'raster-hue-rotate': 190 }
      : b === 'sat' ? { 'raster-saturation': .12, 'raster-contrast': .08, 'raster-brightness-max': 1, 'raster-hue-rotate': 0 } : null;
    setRaster('base', src[0], src[1], src[2], paint, 'v-land');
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
    for (const k in SPACE_DEF) { const [ly, lv, ext, dt, op] = SPACE_DEF[k], d = dt(); setRaster('sp-' + k, on[k] && d ? gibs(ly, lv, ext, d) : null, lv, GIBS_ATT, { 'raster-opacity': op }, 'a-space') }
  }
  function applyLayers() {
    save(); bar(); legend(); renderLayers();
    if (!M || !ready || !data) return;
    setBase(); setSpace();
    const holo = on.base === 'holo';
    ['v-land', 'v-water', 'v-wway', 'v-road'].forEach(i => vis(i, holo));
    vis('hs', on.base !== 'relief' && on.base !== 'night');
    M.setPaintProperty('hs', 'hillshade-exaggeration', holo ? .55 : on.base === 'ops' ? .4 : .22);
    M.setPaintProperty('hs', 'hillshade-highlight-color', holo ? 'rgba(79,227,255,.22)' : 'rgba(255,255,255,.04)');
    vis('osm-road', on.osm && !holo);
    ['osm-water', 'osm-peak', 'osm-place', 'osm-roadname'].forEach(i => vis(i, on.osm && on.labels));
    vis('bld', on.bld);
    M.setPaintProperty('bld', 'fill-extrusion-color', holo || on.base === 'ops'
      ? ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#0f4a63', 20, '#2fb8d8', 50, '#a8f4ff']
      : ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#dfe7ee', 15, '#f4dca8', 40, '#f2b84b']);
    ['hwy-glow', 'hwy', 'hwy-flow'].forEach(i => vis(i, on.roads));
    ['snowf', 'snowf-t'].forEach(i => vis(i, on.snowf));
    vis('heat', on.heat);
    ['qk-halo', 'qk'].forEach(i => vis(i, on.quakes));
    vis('aqi', on.aqi);
    ['plc', 'plc-d'].forEach(i => vis(i, on.labels));
    vis('wx', on.weather);
    ['news-glow', 'news-cl', 'news-ring', 'news-n', 'news-pt'].forEach(i => vis(i, on.news));
    setTerr();
    if (on.quakes && !quakes) loadQuakes();
    if (on.aqi && !aqi) loadAqi();
    if (on.wind) { if (!wind) loadWind(); else windStart() } else windStop();
    anim();
  }
  const niceDay = d => { const t = new Date().toISOString().slice(0, 10); return d === t ? 'Today' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) };
  function bar() {
    if (!el) return;
    for (const b of el.querySelectorAll('.sit-bar [data-k]')) {
      const k = b.dataset.k, p = k === 'orbit' ? orbit : k === 'layers' ? !!on.pin.layers : k === 'fs' ? !!document.fullscreenElement : ['reset'].includes(k) ? null : !!on[k];
      if (p === null) b.removeAttribute('aria-pressed'); else b.setAttribute('aria-pressed', String(p));
    }
  }
  function renderLayers() {
    const box = $s('#sitlayers'); if (!box) return;
    const sw = (k, n, d) => `<label class="sit-sw"><input type="checkbox" data-lay="${k}" ${on[k] ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${esc(n)}</b><small>${esc(d)}</small></span></label>`;
    box.innerHTML = `<div class="sit-ph"><b>Layers</b><button type="button" data-sx="pin" data-d="layers" aria-label="Close layers">${svg(I.x)}</button></div>
      <div class="sit-sc">
      <p class="sit-h">Base map</p>
      <div class="sit-bases">${BASES.map(([k, n, d, g]) => `<label class="sit-base" title="${esc(d)}"><input type="radio" name="sitbase" value="${k}" data-lay="base" ${on.base === k ? 'checked' : ''}><span class="th" style="background:${g}"></span><b>${esc(n)}</b></label>`).join('')}</div>
      <p class="sit-bd">${esc((BASES.find(b => b[0] === on.base) || BASES[0])[2])}</p>
      <p class="sit-h">Map detail</p>${DETAIL.map(([k, n, d]) => sw(k, n, d)).join('')}
      <p class="sit-h">Live</p>${LIVE.map(([k, n, d]) => sw(k, n, d)).join('')}
      <p class="sit-h">From space</p>
      <div class="sit-day"><button type="button" data-sx="dayprev" aria-label="Earlier day">${svg(I.left)}</button><input type="range" id="sitday" min="0" max="9" step="1" value="${on.day}" style="direction:rtl" aria-label="Satellite day"><button type="button" data-sx="daynext" aria-label="Later day">${svg(I.right)}</button><span id="sitdayl">${esc(niceDay(spaceDay()))}</span></div>
      ${SPACE.map(([k, n, d]) => sw(k, n, d)).join('')}
      <div class="sit-lg2"></div>
      <p class="sit-src">Sources: Esri World Imagery · NASA GIBS (NOAA-20, Aqua, Terra, IMERG, ASTER, Black Marble) · OpenFreeMap and OpenStreetMap (streets, buildings, villages, peaks) · AWS terrain · Open-Meteo · USGS · news checked by ChinarNet. Satellite pictures pass over once or twice a day; cloud can hide the ground.</p></div>`;
    legend();
  }
  function legend() {
    const L_ = [];
    if (on.weather || on.heat) L_.push(`<div class="row"><span class="lk">Temperature</span>${[['−10° or less', 0], ['0°', 1], ['10°', 2], ['22°', 3], ['warmer', 4]].map(([n, i]) => `<span class="sw" style="--c:${TC[i]}">${n}</span>`).join('')}</div>`);
    if (on.news) L_.push(`<div class="row"><span class="lk">News</span>${['news', 'weather', 'roads', 'agri', 'education', 'employment', 'life'].map(k => `<span class="sw" style="--c:${col(k)}">${esc(clsName(k))}</span>`).join('')}<span class="sw ring" style="--c:#f2b84b">Last 3 hours</span></div>`);
    if (on.snowf) L_.push('<div class="row"><span class="lk">Snow</span><span class="sw" style="--c:#bfefff">Expected in 2 days: the bigger the glow, the more snow</span></div>');
    if (on.roads) L_.push(`<div class="row"><span class="lk">Highways</span>${Object.values(stInfo).map(([n, c]) => `<span class="sw ln" style="--c:${c}">${esc(n)}</span>`).join('')}</div>`);
    if (on.quakes) L_.push('<div class="row"><span class="lk">Quakes</span><span class="sw" style="--c:#ff4d4d">Last day</span><span class="sw" style="--c:#ff8c3a">Last week</span><span class="sw" style="--c:#f2b84b">Last month</span></div>');
    if (on.aqi) L_.push(`<div class="row"><span class="lk">Air</span>${[[25, 'Good'], [75, 'Moderate'], [125, 'Sensitive'], [175, 'Unhealthy'], [250, 'Very'], [350, 'Hazardous']].map(([v, n]) => `<span class="sw" style="--c:${aqiCol(v)}">${n}</span>`).join('')}</div>`);
    if (on.wind) L_.push('<div class="row"><span class="lk">Wind</span><span class="sw" style="--c:#9fdcff">Calm</span><span class="sw" style="--c:#4fe3ff">Breeze</span><span class="sw" style="--c:#f2b84b">Strong</span><span class="sw" style="--c:#ff7a45">Gale</span></div>');
    if (on.snow) L_.push('<div class="row"><span class="lk">Snow cover</span>light <span class="grad" style="background:linear-gradient(90deg,#f0f080,#f0d282,#f0a884,#f08484,#ff0000)"></span> full</div>');
    if (on.ndvi) L_.push('<div class="row"><span class="lk">Crops</span>bare <span class="grad" style="background:linear-gradient(90deg,#a5653a,#e8d77a,#7bbf4a,#0c6b23)"></span> green</div>');
    if (on.rain) L_.push('<div class="row"><span class="lk">Rain</span>coloured where it is falling; brighter is heavier</div>');
    if (on.clouds) L_.push('<div class="row"><span class="lk">Clouds</span>the colder the top, the higher the cloud</div>');
    if (on.lst) L_.push('<div class="row"><span class="lk">Ground</span>blue is coldest, red warmest</div>');
    if (on.aod) L_.push('<div class="row"><span class="lk">Haze</span>yellow to red is thicker</div>');
    const box = $s('#sitlegend'); if (box) box.innerHTML = `<div class="sit-ph"><b>Map key</b><button type="button" data-sx="pin" data-d="legend" aria-label="Close the key">${svg(I.x)}</button></div><div class="lg-in">${L_.join('') || '<p class="sf-empty">Turn on a layer to see its key.</p>'}</div>`;
    const l2 = $s('.sit-lg2'); if (l2) l2.innerHTML = '<p class="sit-h">Key</p>' + L_.join('');
  }

  /* ---------- data on the map ---------- */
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
    return S.filter(x => now - x.t < hrs * 36e5 && (cat === 'all' || x.k === cat) && (!needPlace || x.p) && (!B || (x.p && B.contains([x.p.lon, x.p.lat]))));
  };
  function drawNews() {
    const now = Date.now(), at = {};
    srcSet('news', fc(filtered(true).map(x => {
      // reports from the same town spread out in a small ring, so each can be tapped when zoomed in
      const n = at[x.p.name] = (at[x.p.name] || 0) + 1, a = n * 2.4, r = n > 1 ? .0035 * Math.sqrt(n) : 0;
      return pt(x.p.lon + Math.cos(a) * r / Math.cos(x.p.lat * Math.PI / 180), x.p.lat + Math.sin(a) * r, { i: S.indexOf(x), k: x.k, c: realCol(x.k), fr: now - x.t < 3 * 36e5 ? 1 : 0, u: x.s.label === 'unverified' ? 1 : 0 });
    })));
  }
  function drawPlaces() {
    const TOP = ['Srinagar', 'Jammu', 'Leh', 'Kargil'], W = new Set((data.weather || []).filter(w => w.lat != null).map(w => w.place)), f = G.map(p => pt(p.lon, p.lat, { n: p.name, d: p.district === p.name ? 1 : 0, r: TOP.includes(p.name) ? -1 : p.district === p.name ? 0 : W.has(p.name) ? 1 : 2 }));
    for (const w of data.weather || []) if (w.lat != null && !byName[w.place]) f.push(pt(w.lon, w.lat, { n: w.place, d: 0, r: 1 }));
    srcSet('plc', fc(f));
  }
  function drawWeather() {
    srcSet('wx', fc((data.weather || []).filter(w => w.lat != null && w.temp != null).map(w => {
      const c = tCol(w.temp), ci = Math.max(0, TC.indexOf(c));
      return pt(w.lon, w.lat, { p: w.place, l: deg(w.temp), c, ci, s: Math.round(snow48(w)), r: byName[w.place] && byName[w.place].district === w.place ? 0 : 1 });
    })));
  }
  function drawRoads() {
    if (!roadsGeo || !data) return;
    srcSet('hwy', fc(roadsGeo.features.map(f => {
      const r = (data.roads || []).find(x => x.id === f.properties.id) || { status: 'unknown', name: f.properties.name }, [label, c] = stInfo[r.status] || stInfo.unknown;
      return { type: 'Feature', geometry: f.geometry, properties: { name: r.name || f.properties.name, st: r.status, c, label, km: f.properties.km || '', head: r.headline || '', link: r.link || '', src: r.source || '', when: r.when || '' } };
    })));
  }
  function loadQuakes() {
    quakes = [];
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson').then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return;
      quakes = j.features.filter(f => { const [x, y] = f.geometry.coordinates; return x > 71.5 && x < 80.8 && y > 31 && y < 37.6 })
        .map(f => ({ mag: f.properties.mag, place: f.properties.place, t: f.properties.time, url: f.properties.url, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], depth: f.geometry.coordinates[2] }))
        .sort((a, b) => b.t - a.t);
      drawQuakes(); stats(); if (!detail && (tab === 'alerts' || tab === 'an')) renderPanel();
    }).catch(() => { });
  }
  function drawQuakes() {
    srcSet('qk', fc((quakes || []).map(q => { const age = Date.now() - q.t; return pt(q.lon, q.lat, { m: q.mag, c: age < 864e5 ? '#ff4d4d' : age < 7 * 864e5 ? '#ff8c3a' : '#f2b84b', nw: age < 864e5 ? 1 : 0, place: q.place, t: q.t, url: q.url, depth: q.depth }) })));
  }
  function loadAqi() {
    aqi = {}; const W = data.weather.filter(w => w.lat != null);
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${W.map(w => w.lat).join(',')}&longitude=${W.map(w => w.lon).join(',')}&current=us_aqi,pm2_5,pm10`).then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return; const A = Array.isArray(j) ? j : [j];
      A.forEach((x, i) => { if (x && x.current && W[i]) aqi[W[i].place] = x.current });
      drawAqi(); if (detail || tab === 'an') renderPanel();
    }).catch(() => { });
  }
  function drawAqi() {
    srcSet('aqi', fc((data.weather || []).filter(w => w.lat != null && aqi && aqi[w.place] && aqi[w.place].us_aqi != null).map(w => { const v = Math.round(aqi[w.place].us_aqi); return pt(w.lon, w.lat, { v, c: aqiCol(v) }) })));
  }

  /* ---------- motion: highway flow, fresh-report rings, new-quake rings, orbit ---------- */
  const DASH = [[0, 4, 3], [.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, .5], [3, 4, 0], [0, .5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, .5]];
  let raf = 0, last = 0, dash = 0;
  function anim() {
    if (raf || !M || !ready) return;
    const f = t => {
      raf = 0; sync();
      if (view !== 'map' || !el.isConnected) return;
      if (!document.hidden) {
        if (orbit) M.setBearing(M.getBearing() + .07);
        if (!reduce && t - last > 75) {
          last = t; const ph = (t % 2000) / 2000;
          if (on.roads) { dash = (dash + 1) % DASH.length; M.setPaintProperty('hwy-flow', 'line-dasharray', DASH[dash]) }
          if (on.news) { M.setPaintProperty('news-ring', 'circle-radius', 9 + ph * 18); M.setPaintProperty('news-ring', 'circle-stroke-opacity', (1 - ph) * .9) }
          if (on.quakes) { M.setPaintProperty('qk-halo', 'circle-radius', ['+', ['*', ['get', 'm'], 2.2], 4 + ph * 22]); M.setPaintProperty('qk-halo', 'circle-stroke-opacity', (1 - ph) * .9) }
        }
      }
      if (orbit || (!reduce && (on.roads || on.news || on.quakes))) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  }

  /* ---------- wind: a 1-degree grid of current wind, drawn as moving streaks ---------- */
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
  let parts = [];
  const cvs = () => $s('.sit-wind');
  function windClear() { const c = cvs(); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height) }
  function windStop() { cancelAnimationFrame(windAnim); windAnim = null; windClear(); const c = cvs(); if (c) c.style.display = 'none' }
  function windStart() {
    if (!M || !on.wind || !wind || !wind.u || !wind.u.length) return;
    cancelAnimationFrame(windAnim);
    const cv = cvs(), box = $s('#sitmap'), dpr = Math.min(devicePixelRatio || 1, 2), W = box.clientWidth, Hh = box.clientHeight;
    cv.style.display = ''; cv.width = W * dpr; cv.height = Hh * dpr;
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round';
    const N = Math.round(Math.min(phone() ? 500 : 1000, W * Hh / 900)), top = M.getPitch() > 50 ? Hh * .28 : 0;
    const spawn = p => { p.x = Math.random() * W; p.y = top + Math.random() * (Hh - top); p.age = Math.random() * 80 | 0; return p };
    parts = Array.from({ length: N }, () => spawn({}));
    const k = .0032 * Math.pow(.62, M.getZoom() - 7);
    const colOf = s => s < 2 ? 'rgba(159,220,255,.75)' : s < 5 ? 'rgba(79,227,255,.85)' : s < 9 ? 'rgba(242,184,75,.9)' : 'rgba(255,122,69,.95)';
    const step = () => {
      sync();
      if (!on.wind || view !== 'map') { windAnim = null; return }
      if (document.hidden) { windAnim = requestAnimationFrame(step); return }
      ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = 'rgba(0,0,0,.92)'; ctx.fillRect(0, 0, W, Hh); ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 1.6;
      for (const p of parts) {
        const ll = M.unproject([p.x, p.y]), uv = windAt(ll.lat, ll.lng);
        if (!uv || p.age++ > 90) { spawn(p); p.age = 0; continue }
        const q = M.project([ll.lng + uv[0] * k / Math.cos(ll.lat * Math.PI / 180), ll.lat + uv[1] * k]);
        ctx.strokeStyle = colOf(Math.hypot(uv[0], uv[1])); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        p.x = q.x; p.y = q.y; if (p.x < 0 || p.y < top || p.x > W || p.y > Hh) spawn(p);
      }
      windAnim = reduce ? null : requestAnimationFrame(step);
    };
    if (reduce) { for (let i = 0; i < 40; i++) step() } else step();
  }

  /* ---------- panel: analytics, feed, alerts, districts, detail ---------- */
  function counts() { const m = {}; for (const x of filtered(false)) m[x.k] = (m[x.k] || 0) + 1; return m }
  const row = (x) => `<button type="button" class="sf-row" data-sx="story" data-i="${S.indexOf(x)}" style="--c:${col(x.k)}">
      <span class="sf-ic">${ic(x.k)}</span><span class="sf-b"><span class="sf-m"><time>${esc(ago(x.s.latest))}</time>${x.p ? `<i>${svg(I.pin)}${esc(x.p.name)}</i>` : '<i class="wide">J&amp;K-wide</i>'}${x.s.label === 'official' ? '<em class="off">Official</em>' : x.s.label === 'corroborated' ? `<em>${(x.s.sources || []).length} sources</em>` : '<em class="unv">Unconfirmed</em>'}</span>
      <b>${esc(clipT(cleanHead(x.s.title), 140))}</b></span></button>`;
  const TABS = [['an', 'Analytics'], ['news', 'Live feed'], ['alerts', 'Alerts'], ['places', 'Districts']];
  function renderPanel() {
    const box = $s('#sitfeed'); if (!box || !data) return;
    if (detail) { box.innerHTML = detail.type === 'story' ? storyHTML(detail.i) : placeHTML(detail.name, detail.kind); return }
    const L_ = filtered(false), C = counts(), mapped = L_.filter(x => x.p).length;
    const head = `<div class="sit-ph sf-head"><div class="sf-tabs" role="tablist">${TABS.map(([k, n]) => `<button type="button" role="tab" data-sx="tab" data-t="${k}" aria-selected="${tab === k}">${n}${k === 'news' ? ` <i>${L_.length}</i>` : k === 'alerts' ? ` <i>${alertsList().length}</i>` : ''}</button>`).join('')}</div><button type="button" class="sf-x" data-sx="pin" data-d="intel" aria-label="Close the panel">${svg(I.x)}</button></div>`;
    let body = '';
    if (tab === 'an') body = `<div class="sf-list an">${anHTML()}</div>`;
    else if (tab === 'news') {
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
  // the numbers behind the map, each row flies to its place
  function anHTML() {
    const now = Date.now(), W = (data.weather || []).filter(w => w.temp != null && w.lat != null);
    const tiles = [];
    const mapped = S.filter(x => x.p && now - x.t < 48 * 36e5), closed = (data.roads || []).filter(r => r.status === 'closed').length;
    const cold = W.slice().sort((a, b) => a.temp - b.temp)[0], warm = W.slice().sort((a, b) => b.temp - a.temp)[0];
    const q30 = quakes || [], q7 = q30.filter(q => now - q.t < 7 * 864e5).length;
    tiles.push(['Reports · 48 h', mapped.length, '#f2b84b'], ['Alerts', (data.alerts || []).length, (data.alerts || []).some(a => a.level === 'high') ? '#ff6b6b' : '#e7edf3'], ['Roads closed', closed, closed ? '#ff6b6b' : '#5fe09a'],
      ['Coldest', cold ? `${deg(cold.temp)}` : '–', TC[0], cold && cold.place], ['Warmest', warm ? `${deg(warm.temp)}` : '–', TC[3], warm && warm.place], ['Quakes · 7 d', quakes ? q7 : '…', q7 ? '#ff9d4d' : '#e7edf3']);
    let h = `<div class="an-tiles">${tiles.map(([n, v, c, s]) => `<div class="an-tile"><small>${esc(n)}</small><b style="color:${c}">${esc(String(v))}</b>${s ? `<em>${esc(s)}</em>` : ''}</div>`).join('')}</div>`;
    // temperature: today's low to high, with the dot at now
    if (W.length) {
      const lo = Math.floor(Math.min(...W.map(w => Math.min(w.temp, w.days && w.days[0] ? w.days[0].min : w.temp)))), hi = Math.ceil(Math.max(...W.map(w => Math.max(w.temp, w.days && w.days[0] ? w.days[0].max : w.temp)))), sp = Math.max(1, hi - lo), x = v => ((v - lo) / sp * 100).toFixed(1);
      h += `<p class="sit-h">Temperature now <span>today's low to high</span></p>` + W.slice().sort((a, b) => a.temp - b.temp).map(w => { const d0 = (w.days && w.days[0]) || { min: w.temp, max: w.temp };
        return `<button type="button" class="an-row" data-sx="place" data-n="${esc(w.place)}" data-kind="${kindOf(w.place)}"><span>${esc(w.place)}</span><i class="an-bar"><s style="left:${x(d0.min)}%;width:${Math.max(1, x(d0.max) - x(d0.min))}%;background:linear-gradient(90deg,${tCol(d0.min)},${tCol(d0.max)})"></s><u style="left:${x(w.temp)}%;background:${tCol(w.temp)}"></u></i><b style="color:${tCol(w.temp)}">${deg(w.temp)}</b></button>` }).join('');
    }
    const sn = W.map(w => [w, snow48(w)]).filter(([, s]) => s >= .5).sort((a, b) => b[1] - a[1]);
    h += `<p class="sit-h">Snow expected <span>next 2 days</span></p>` + (sn.length ? sn.slice(0, 10).map(([w, s]) => `<button type="button" class="an-row" data-sx="place" data-n="${esc(w.place)}" data-kind="${kindOf(w.place)}"><span>${esc(w.place)}</span><i class="an-bar"><s style="left:0;width:${(s / sn[0][1] * 100).toFixed(1)}%;background:linear-gradient(90deg,#4fa8d8,#d8f6ff)"></s></i><b style="color:#c8f2ff">${Math.round(s)} cm</b></button>`).join('') : '<p class="an-none">No snow expected anywhere in the next 2 days.</p>');
    const byD = {}; for (const x of mapped) byD[x.p.district] = (byD[x.p.district] || 0) + 1;
    const D = Object.entries(byD).sort((a, b) => b[1] - a[1]);
    h += `<p class="sit-h">Reports by district <span>48 hours</span></p>` + (D.length ? D.slice(0, 10).map(([d, n]) => `<button type="button" class="an-row" data-sx="place" data-n="${esc(d)}" data-kind="district"><span>${esc(d)}</span><i class="an-bar"><s style="left:0;width:${(n / D[0][1] * 100).toFixed(1)}%;background:linear-gradient(90deg,#a8781e,#f2b84b)"></s></i><b>${n}</b></button>`).join('') : '<p class="an-none">No reports placed in the last 2 days.</p>');
    const C = {}; for (const x of S.filter(x => now - x.t < 48 * 36e5)) C[x.k] = (C[x.k] || 0) + 1;
    const tot = Object.values(C).reduce((a, b) => a + b, 0);
    if (tot) h += `<p class="sit-h">Reports by section <span>48 hours</span></p><div class="an-stack">${Object.entries(C).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<i style="flex:${n};background:${col(k)}" title="${esc(clsName(k))}: ${n}"></i>`).join('')}</div><div class="an-keys">${Object.entries(C).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<button type="button" data-sx="catgo" data-c="${k}" style="--c:${col(k)}">${esc(clsName(k))} <b>${n}</b></button>`).join('')}</div>`;
    if ((data.roads || []).length) h += `<p class="sit-h">Highways</p>` + data.roads.map(r => { const [n, c] = stInfo[r.status] || stInfo.unknown; return `<div class="an-road" style="--c:${c}"><i></i><span>${esc(r.name)}</span><b>${esc(n)}</b></div>` }).join('');
    if (aqi && Object.keys(aqi).length) { const A = Object.entries(aqi).filter(([, a]) => a.us_aqi != null).sort((a, b) => b[1].us_aqi - a[1].us_aqi).slice(0, 6);
      h += `<p class="sit-h">Air quality <span>worst now</span></p>` + A.map(([p, a]) => `<button type="button" class="an-row" data-sx="place" data-n="${esc(p)}" data-kind="${kindOf(p)}"><span>${esc(p)}</span><i class="an-bar"><s style="left:0;width:${Math.min(100, a.us_aqi / 3).toFixed(1)}%;background:${aqiCol(a.us_aqi)}"></s></i><b style="color:${aqiCol(a.us_aqi)}">${Math.round(a.us_aqi)}</b></button>`).join('') }
    if (q30.length) { const big = q30.slice().sort((a, b) => b.mag - a.mag)[0];
      h += `<p class="sit-h">Earthquakes <span>30 days</span></p><div class="an-q"><div><small>Count</small><b>${q30.length}</b></div><div><small>Strongest</small><b>M ${big.mag.toFixed(1)}</b></div><div><small>Latest</small><b>${esc(ago(new Date(q30[0].t).toISOString()))}</b></div></div>
        <button type="button" class="an-row q" data-sx="quake" data-lat="${big.lat}" data-lon="${big.lon}"><span>${esc(big.place || 'Strongest quake')}</span></button>` }
    h += `<p class="sit-src">Weather by Open-Meteo, updated ${esc(ago(data.updated))}. Reports are ChinarNet's checked news, placed by the town or district they name.</p>`;
    return h;
  }
  function alertsList() {
    if (!data) return [];
    const out = (data.alerts || []).map(a => `<div class="sf-al lv-${esc(a.level)}"><span class="sf-ic" style="--c:${a.level === 'high' ? '#ff4d4d' : '#f5a524'}">${ic('alerts')}</span><p>${esc(a.text)}</p></div>`);
    for (const q of (quakes || []).filter(q => Date.now() - q.t < 7 * 864e5)) out.push(`<button type="button" class="sf-al" data-sx="quake" data-lat="${q.lat}" data-lon="${q.lon}"><span class="sf-ic" style="--c:#ff8c3a">${svg(I.quake)}</span><p><b>Magnitude ${q.mag.toFixed(1)} earthquake</b><br>${esc(q.place || '')} · ${esc(agoLong(new Date(q.t).toISOString()))}</p></button>`);
    const Hz = S.filter(x => Date.now() - x.t < 72 * 36e5 && x.s.label !== 'unverified' && HAZ_RE.test(x.s.title)).slice(0, 10);
    for (const x of Hz) out.push(row(x));
    return out;
  }
  function placeHTML(name, kind) {
    const P = byName[name] || (data.weather.find(w => w.place === name) && Object.assign({}, data.weather.find(w => w.place === name), { name, district: name }));
    if (!P) return '';
    const w = data.weather.find(x => x.place === name) || near(P.lat, P.lon), a = aqi && w && aqi[w.place];
    const now = Date.now(), list = S.filter(x => x.p && (kind === 'district' ? x.p.district === P.district : x.p.name === name) && now - x.t < 96 * 36e5);
    const ge = `https://earth.google.com/web/@${P.lat},${P.lon},1800a,22000d,35y,0h,60t,0r`;
    return `<div class="sit-ph"><button type="button" data-sx="back" aria-label="Back">${svg(I.back)}</button><span class="sd-k">${kind === 'district' ? 'District' : 'Place'} · ${esc(division(P.district || name))}</span><button type="button" data-sx="close" aria-label="Close">${svg(I.x)}</button></div>
      <div class="sf-list sd">
      <h3 class="sd-t">${esc(name)}</h3>${kind !== 'district' && P.district && P.district !== name ? `<button type="button" class="sd-up" data-sx="place" data-n="${esc(P.district)}" data-kind="district">${esc(P.district)} district</button>` : ''}
      <p class="sd-co">${P.lat.toFixed(3)}°N ${P.lon.toFixed(3)}°E</p>
      ${w ? `<div class="sd-wx" style="--t:${tCol(w.temp)}">${wIcon(w.code, w.day)}<div><b>${deg(w.temp)}</b><span>${esc(codeText(w.code))}${w.place !== name ? ` · at ${esc(w.place)}` : ''}</span></div>
        <dl><div><dt>Feels</dt><dd>${w.feels != null ? deg(w.feels) : '–'}</dd></div><div><dt>Wind</dt><dd>${Math.round(w.wind)} km/h</dd></div><div><dt>Humidity</dt><dd>${w.humidity != null ? Math.round(w.humidity) + '%' : '–'}</dd></div>${a && a.us_aqi != null ? `<div><dt>Air</dt><dd style="color:${aqiCol(a.us_aqi)}">${Math.round(a.us_aqi)} · ${esc(aqiText(a.us_aqi))}</dd></div>` : ''}</dl></div>
        <div class="sd-days">${w.days.map((x, i) => `<div><span>${esc(dayName(x.date, i).slice(0, 3))}</span>${wIcon(x.code, 1)}<b>${deg(x.max)}</b><small>${deg(x.min)}</small>${x.snow >= .5 ? `<em>${Math.round(x.snow)} cm</em>` : x.rain >= 1 ? `<em class="rn">${Math.round(x.rain)} mm</em>` : ''}</div>`).join('')}</div>` : ''}
      <div class="sd-go"><button type="button" data-sx="3dhere" data-lat="${P.lat}" data-lon="${P.lon}">${svg(I.cube)}Fly in 3D</button><a href="${esc(ge)}" target="_blank" rel="noopener">${svg(I.globe)}Google Earth</a><a href="https://zoom.earth/maps/satellite/#view=${P.lat},${P.lon},9z" target="_blank" rel="noopener">${svg(I.globe)}Live satellite</a></div>
      <p class="sit-h">${list.length ? `${list.length} report${list.length > 1 ? 's' : ''} in the last 4 days` : 'No reports placed here in the last 4 days'}</p>
      ${list.slice(0, 40).map(row).join('')}</div>`;
  }
  function storyHTML(i) {
    const x = S[i]; if (!x) return ''; const s = x.s, ph = photoOf(s), ld = (s.sources || []).map(y => y.lede).find(Boolean);
    byLink[s.link] = s;
    return `<div class="sit-ph"><button type="button" data-sx="back" aria-label="Back">${svg(I.back)}</button><span class="sd-k" style="color:${col(x.k)}">${esc(clsName(x.k))}</span><button type="button" data-sx="close" aria-label="Close">${svg(I.x)}</button></div>
      <div class="sf-list sd">
      ${ph && ph.url ? `<div class="sd-ph"><img src="${esc(ph.url)}" alt="" loading="lazy" referrerpolicy="no-referrer"><small>${esc(ph.credit || '')}</small></div>` : ''}
      <h3 class="sd-t sm">${esc(cleanHead(s.title))}</h3>
      <p class="sd-m">${x.p ? `<button type="button" data-sx="place" data-n="${esc(x.p.name)}" data-kind="place">${svg(I.pin)}${esc(x.p.name)}</button> · ` : 'J&amp;K-wide · '}${esc(agoLong(s.latest))} · ${s.label === 'official' ? 'Official source' : `${(s.sources || []).length} source${(s.sources || []).length > 1 ? 's' : ''}`}</p>
      ${ld ? `<p class="sd-l">${esc(clipT(ld, 320))}</p>` : ''}
      <div class="sd-src">${(s.sources || []).slice(0, 6).map(y => `<a href="${esc(safeUrl(y.link || s.link))}" target="_blank" rel="noopener">${esc(y.name || 'Source')}</a>`).join('')}</div>
      <button type="button" class="sd-read" data-open="${esc(s.link)}">Read the full post</button></div>`;
  }
  // fly so the target lands in the middle of the part of the map the open panels leave free
  function pad() {
    if (phone()) { const f = $s('[data-dock="intel"]'); return { left: 0, right: 0, top: 60, bottom: f && f.classList.contains('pinned') ? innerHeight * .5 : 70 } }
    const r = $s('[data-dock="intel"]'), l = $s('[data-dock="layers"]'), open = d => d && (d.classList.contains('pinned') || d.classList.contains('peek'));
    return { left: open(l) ? 340 : 60, right: open(r) ? 420 : 60, top: 70, bottom: 90 };
  }
  function fly(lat, lon, z, pitch) {
    if (!M) return;
    setTerr(Math.max(z, M.getZoom()));
    M.flyTo({ center: [lon, lat], zoom: z, pitch: pitch != null ? pitch : on.d3 ? 58 : 0, bearing: on.d3 ? M.getBearing() : 0, padding: pad(), duration: reduce ? 0 : 1900, essential: true });
  }
  function openPlace(name, kind) {
    detail = { type: 'place', name, kind: kind || 'place' }; renderPanel(); openDock('intel');
    const P = byName[name] || data.weather.find(w => w.place === name);
    if (P && M) fly(P.lat, P.lon, Math.max(M.getZoom(), kind === 'district' ? 9.6 : 11.5));
  }
  function openStory(i) {
    const x = S[i]; if (!x) return; detail = { type: 'story', i }; renderPanel(); openDock('intel');
    if (x.p && M) fly(x.p.lat, x.p.lon, Math.max(M.getZoom(), 11.5));
  }

  /* ---------- status bar, clock, ticker, pointer readout ---------- */
  function stats() {
    if (!data) return;
    const W = data.weather.filter(w => w.temp != null), cold = W.slice().sort((a, b) => a.temp - b.temp)[0], closed = data.roads.filter(r => r.status === 'closed').length;
    const q7 = (quakes || []).filter(q => Date.now() - q.t < 7 * 864e5).length, mapped = S.filter(x => x.p && Date.now() - x.t < 48 * 36e5).length;
    const sn = W.filter(w => snow48(w) >= 1).length;
    const st = [['Reports mapped', mapped, ''], ['Alerts', (data.alerts || []).length, (data.alerts || []).some(a => a.level === 'high') ? 'hi' : ''], ['Roads closed', closed, closed ? 'hi' : ''],
      ['Coldest', cold ? `${cold.place} ${deg(cold.temp)}` : '–', 'cold'], ['Snow due', sn ? `${sn} place${sn > 1 ? 's' : ''}` : 'None', sn ? 'cold' : ''], ['Quakes 7d', quakes ? q7 : '…', q7 ? 'wa' : ''], ['Updated', ago(data.updated), '']];
    $s('#sitstats').innerHTML = st.map(([n, v, c]) => `<span class="${c}"><small>${esc(n)}</small><b>${esc(String(v))}</b></span>`).join('');
  }
  let clockT = 0;
  function clock() { const d = ist(); const c = $s('#sitclock'); if (c) c.innerHTML = `<b>${d.toISOString().slice(11, 19)}</b><small>IST · ${d.toISOString().slice(0, 10)}</small>` }
  function ticker() {
    const T = [...(data.alerts || []).map(a => ['alert', a.text]), ...S.filter(x => x.s.label !== 'unverified').slice(0, 14).map(x => [x.k, (x.p ? x.p.name.toUpperCase() + ' · ' : '') + cleanHead(x.s.title)])];
    const h = T.map(([k, t]) => `<span style="--c:${k === 'alert' ? '#ff4d4d' : col(k)}"><i></i>${esc(t)}</span>`).join('');
    $s('#sitticker').innerHTML = `<div class="tk-in">${h}${h}</div>`;
  }
  let lastLL = null;
  function coord(ll) {
    if (!M) return; if (ll) lastLL = ll; const p = lastLL || M.getCenter();
    let e = null; try { if (on.terrain && M.getTerrain()) e = M.queryTerrainElevation(p) } catch (x) { }
    $s('#sitcoord').innerHTML = `<span>${p.lat.toFixed(4)}°N ${p.lng.toFixed(4)}°E</span>${e != null && e > 1 && exNow ? `<span>${Math.round(e / exNow).toLocaleString('en-IN')} m</span>` : ''}<span>Z ${M.getZoom().toFixed(1)}</span><span>Tilt ${Math.round(M.getPitch())}°</span><span>${Math.round((M.getBearing() + 360) % 360)}° ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((M.getBearing() + 360) % 360) / 45) % 8]}</span>`;
  }

  /* ---------- events ---------- */
  function onClick(e) {
    sync();
    const b = e.target.closest('[data-sx]'); if (!b || !el.contains(b)) return;
    const a = b.dataset.sx;
    if (a === 'inview' || a === 'hrs') return;
    e.stopPropagation();
    if (a === 'pin') { const k = b.dataset.d, d = $s(`[data-dock="${k}"]`); on.pin[k] = on.pin[k] ? 0 : 1; if (!on.pin[k] && d) d.classList.remove('peek');
      if (on.pin[k] && phone()) for (const x of ['intel', 'layers', 'legend']) if (x !== k) on.pin[x] = 0;
      applyDocks(); bar(); save() }
    else if (a === 'tb') tool(b.dataset.k);
    else if (a === '3dhere') { if (!on.d3) { on.d3 = 1; on.terrain = 1; applyLayers() } fly(+b.dataset.lat, +b.dataset.lon, 12.4, 68) }
    else if (a === 'tab') { tab = b.dataset.t; detail = null; renderPanel() }
    else if (a === 'cat') { cat = b.dataset.c; renderPanel(); drawNews() }
    else if (a === 'catgo') { cat = b.dataset.c; tab = 'news'; detail = null; renderPanel(); drawNews() }
    else if (a === 'story') openStory(+b.dataset.i);
    else if (a === 'place') openPlace(b.dataset.n, b.dataset.kind);
    else if (a === 'back') { detail = null; renderPanel() }
    else if (a === 'close') { detail = null; renderPanel(); if (phone()) { on.pin.intel = 0; applyDocks(); save() } }
    else if (a === 'quake') { if (!on.quakes) { on.quakes = 1; applyLayers() } fly(+b.dataset.lat, +b.dataset.lon, 8.5) }
    else if (a === 'dayprev' || a === 'daynext') { on.day = Math.max(0, Math.min(9, on.day + (a === 'dayprev' ? 1 : -1))); applyLayers() }
  }
  function tool(k) {
    if (k === 'layers') { on.pin.layers = on.pin.layers ? 0 : 1; if (on.pin.layers && phone()) { on.pin.intel = 0; on.pin.legend = 0 } applyDocks(); bar(); save(); return }
    if (k === 'reset') { orbit = false; if (M) M.flyTo(Object.assign(HOME(), { padding: { left: 0, right: 0, top: 0, bottom: 0 }, duration: reduce ? 0 : 1600 })); bar(); return }
    if (k === 'fs') { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); else if (el.requestFullscreen) el.requestFullscreen().catch(() => toast('Full screen is not available here.')); return }
    if (k === 'orbit') { orbit = !orbit; if (orbit && M && M.getPitch() < 30) M.easeTo({ pitch: 60, duration: 900 }); bar(); anim(); return }
    on[k] = on[k] ? 0 : 1;
    if (k === 'd3' && M) { if (on.d3) on.terrain = 1; M.easeTo({ pitch: on.d3 ? (phone() ? 50 : 60) : 0, bearing: on.d3 ? (M.getBearing() || -15) : 0, duration: reduce ? 0 : 1200 }) }
    applyLayers();
  }
  function onChange(e) {
    sync();
    const t = e.target;
    if (t.dataset.lay === 'd3') { on.d3 = t.checked ? 0 : 1; tool('d3'); return }
    if (t.dataset.lay) { if (t.type === 'radio') on.base = t.value; else on[t.dataset.lay] = t.checked ? 1 : 0; applyLayers(); return }
    if (t.id === 'sitday') { on.day = +t.value; applyLayers(); return }
    if (t.dataset.sx === 'inview') { inView = t.checked; renderPanel(); drawNews() }
    if (t.dataset.sx === 'hrs') { hrs = +t.value; renderPanel(); drawNews() }
  }
  document.addEventListener('fullscreenchange', () => { bar(); if (M) setTimeout(() => M.resize(), 80) });

  /* ---------- public ---------- */
  function refresh(force) {
    sync();
    if (!data || !el) return;
    if (force || seen !== data) {
      seen = data; indexStories(); stats(); ticker();
      if (ready) { drawPlaces(); drawWeather(); drawNews(); drawRoads(); drawQuakes(); if (aqi) loadAqi() }
    }
    applyLayers(); renderPanel();
    if (pending && ready) { const n = pending; pending = null; openPlace(n, kindOf(n)) }
  }
  let liveT = 0, qT = 0;
  async function mount(where) {
    sync();
    if (where !== 'map') return;
    if (!built) build();
    const host = document.getElementById('sithost-map');
    if (!host) return;
    if (el.parentNode !== host) host.appendChild(el);
    applyDocks(); renderLayers(); bar();
    if (data) refresh(false);
    if (!roadsGeo) fetch('roads.geojson').then(r => r.ok ? r.json() : null).then(g => { if (g) { roadsGeo = g; drawRoads() } }).catch(() => { });
    clearInterval(clockT); clock(); clockT = setInterval(() => { if (el.isConnected && el.offsetParent) clock() }, 1000);
    // live: new data from the main script shows within half a minute; earthquakes every 10 minutes
    clearInterval(liveT); liveT = setInterval(() => { sync(); if (view === 'map' && data && data !== seen) refresh(false) }, 30e3);
    clearInterval(qT); qT = setInterval(() => { sync(); if (view === 'map' && on.quakes) loadQuakes() }, 10 * 60e3);
    if (!(await initMap())) return;
    if (ready) { M.resize(); anim(); windStart(); coord() }
  }
  // a weather card or other [data-place] link: open the map at that place
  function place(name) {
    sync();
    pending = name;
    if (view !== 'map') { location.hash = '#/map'; return }
    if (ready && data) refresh(false);
  }
  return { mount, place, placeOf };
} };
