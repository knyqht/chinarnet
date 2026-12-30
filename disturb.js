/* ChinarNet disturbance tracker (#/disturb, and the short card on the Weather page).
   The heavy work is done by the robot (scripts/disturb.mjs): it reads the forecast grid, follows the disturbances and writes
   disturb.json and disturb-now.json. This file draws them, writes the plain-words analysis, and shows the live satellite pictures
   (EUMETSAT, every 15 minutes; NASA GIBS), read straight from the visitor's browser.
   No borders are drawn on the map, on purpose. The main script hands over its helpers with Disturb.make({...}). */
const Disturb = { make(H) {
  const { esc, agoLong } = H;
  const HR = 36e5, H6 = 6 * HR, DAY = 24 * HR, IST = 5.5 * HR;
  const ML = 'https://unpkg.com/maplibre-gl@5.24.2/dist/';
  const ML_SRI = { js: 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF', css: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' };
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const OFM = 'https://tiles.openfreemap.org/planet';
  const GIBS = (l, lv, ext, d) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${l}/default/${d}/GoogleMapsCompatible_Level${lv}/{z}/{y}/{x}.${ext}`;
  const KASH = [74.8, 34.08];

  /* ---------- small helpers ---------- */
  const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const ist = t => new Date(t + IST);
  const part = t => { const h = ist(t).getUTCHours(); return h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night' };
  const day = t => { const d = ist(t); return `${DN[d.getUTCDay()]} ${d.getUTCDate()} ${MN[d.getUTCMonth()]}` };
  const sday = t => { const d = ist(t); return `${DN[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MN[d.getUTCMonth()]}` };
  const clock = t => { const d = ist(t); return `${sday(t)}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} IST` };
  // the hours after midnight belong to the night people call by the day before
  const when = t => { const h = ist(t).getUTCHours(); return h < 5 ? `${day(t - 6 * HR)} night` : `${day(t)} ${part(t)}` };
  const isoDay = t => ist(t).toISOString().slice(0, 10);
  const dOf = s => Date.parse(s + 'T06:30:00Z');
  const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) };
  const mm = v => v == null ? '–' : v < 1 ? (v < .1 ? '0' : v.toFixed(1)) : String(Math.round(v));
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const r50 = v => Math.round(v / 50) * 50;

  /* ---------- data ---------- */
  let D = null, N = null, G = null, loadP = null, loadedAt = 0, failed = false;
  const unb = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u };
  function load() {
    if (loadP) return loadP;
    if (D && Date.now() - loadedAt < 10 * 6e4) return Promise.resolve();
    const j = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json() });
    return loadP = Promise.allSettled([j('disturb.json'), j('disturb-now.json')]).then(([a, b]) => {
      if (b.status === 'fulfilled') N = b.value;
      if (a.status === 'fulfilled') { D = a.value; const g = D.grid; G = { ...g, z: unb(g.z), j: unb(g.j), w: unb(g.w), r: unb(g.r) }; loadedAt = Date.now() }
      failed = !D; loadP = null;
    });
  }

  /* ---------- the analysis: numbers into plain words ---------- */
  const PASSES = [['Sinthan Top', 3748], ['Zojila', 3528], ['Mughal Road, Peer Ki Gali', 3485], ['Gulmarg', 2650], ['Pahalgam', 2130], ['Banihal–Qazigund tunnel', 1790], ['Srinagar', 1585]];
  const AREAS = [['the western Mediterranean', 21, 36], ['Greece', 23, 39], ['the eastern Mediterranean', 30, 34], ['Türkiye', 34, 39], ['the Black Sea', 35, 43.5], ['Egypt', 29, 27], ['the Red Sea', 37, 22], ['Syria and Iraq', 41, 34], ['Saudi Arabia', 44, 25], ['the Caucasus', 45, 42], ['the Caspian Sea', 51, 41], ['western Iran', 49, 33], ['the Persian Gulf', 51, 27.5], ['eastern Iran', 58, 32.5], ['Oman and the Arabian Sea', 60, 22], ['Turkmenistan', 59, 39], ['Kazakhstan', 66, 46], ['Uzbekistan', 65, 41], ['Afghanistan', 66, 34], ['Balochistan', 65, 28.5], ['northern Pakistan', 71.5, 33.5], ['Sindh and Rajasthan', 71, 26.5], ['Kashmir and Ladakh', 76, 34.3], ['the Punjab plains', 75, 30.5], ['the Tarim basin', 82, 40], ['north-east Kazakhstan', 80, 46], ['western Tibet', 83, 33], ['Nepal', 84, 28.5], ['the Ganga plains', 80, 26], ['Tibet', 89, 32]];
  const area = (lo, la) => AREAS.reduce((b, a) => { const d = km([lo, la], [a[1], a[2]]); return d < b[1] ? [a[0], d] : b }, ['', 1e9])[0];
  const strength = s => s >= 8 ? 'Strong' : s >= 5 ? 'Moderate' : 'Weak';
  const letter = i => String.fromCharCode(65 + i % 26);
  const tOf = k => G.t0 + k * H6;
  function posAt(T, t) {
    const k = (t - G.t0) / H6, P = T.pts; if (k < P[0][0] || k > P[P.length - 1][0]) return null;
    for (let i = 1; i < P.length; i++) if (k <= P[i][0]) { const a = P[i - 1], b = P[i], f = (k - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f] }
    return [P[0][1], P[0][2], P[0][3]];
  }
  // disturbances still ahead of Kashmir (or over it), the most relevant first
  function queue(now) {
    return D.tracks.map((T, i) => {
      const last = T.pts[T.pts.length - 1]; if (tOf(last[0]) < now) return null;
      const here = posAt(T, now), P = T.pts.filter(p => tOf(p[0]) >= now - HR); if (!P.length) return null;
      const near = P.reduce((b, p) => { const d = km([p[1], p[2]], [72.5, 34]); return d < b.d ? { d, p } : b }, { d: 1e9 });
      const p0 = here || P[0].slice(1); if (p0[0] > 79) return null;                     // already past us
      const open = !here ? tOf(P[0][0]) : null, reach = near.d < 650, cut = near.p === last && last[0] >= G.n - 2 && last[1] < 72;
      return { i, here, open, p0, s: Math.max(...P.map(p => p[3])), near, reach, cut };
    }).filter(Boolean).sort((a, b) => (b.reach - a.reach) || tOf(a.near.p[0]) - tOf(b.near.p[0]));
  }
  const kmN = d => Math.round(d / 50) * 50;
  function snowline(s) {
    const L = (D.freezing || []).filter(([t]) => t >= s.from && t <= s.to).map(x => x[1]); if (!L.length) return null;
    return { lo: Math.max(0, r50(Math.min(...L) - 300)), hi: Math.max(0, r50(Math.max(...L) - 300)) };
  }
  function agree(s) {
    if (!D.models) return null; const a = isoDay(s.from), b = isoDay(s.to), ix = D.models.days.map((d, i) => d >= a && d <= b ? i : -1).filter(i => i >= 0); if (!ix.length) return null;
    const pk = D.models.days.indexOf(isoDay(s.peak));        // a centre counts only if it looks as far as the peak
    const R = D.models.rows.filter(r => pk < 0 || r.mm[pk] != null).map(r => { const v = ix.map(i => r.mm[i]).filter(x => x != null); return v.length ? { n: r.n, mm: v.reduce((x, y) => x + y, 0) } : null }).filter(Boolean);
    return R.length < 3 ? null : { yes: R.filter(r => r.mm >= 2).length, of: R.length, lo: Math.min(...R.map(r => r.mm)), hi: Math.max(...R.map(r => r.mm)) };
  }
  // how much of Srinagar's water falls as snow, from the centres that say so (0 to 1)
  function snowShare(s) {
    if (!D.models) return null; const a = isoDay(s.from), b = isoDay(s.to), L = [];
    for (const r of D.models.rows) { if (!r.snow) continue; let w = 0, n = 0; D.models.days.forEach((d, i) => { if (d >= a && d <= b && r.mm[i] != null) { w += r.mm[i]; n += (r.snow[i] || 0) / .7 } }); if (w >= 1) L.push(Math.min(1, n / w)) }
    return L.length >= 2 ? L.reduce((x, y) => x + y, 0) / L.length : null;
  }
  function confidence(s, ag, now) {
    const lead = (s.from - now) / DAY; let c = s.chance >= 80 ? 2 : s.chance >= 55 ? 1 : 0;
    if (ag && ag.yes / ag.of < .6) c--; if (lead > 5) c--;
    return ['Low', 'Medium', 'High'][Math.max(0, c)];
  }
  const kindOf = (sl, sh) => sh != null && sh >= .75 ? 'Snow' : !sl || sh != null && sh > .2 ? 'Rain and snow' : sl.hi <= 1500 ? 'Snow' : sl.lo >= 3600 ? 'Rain' : 'Rain and mountain snow';
  function verdict(now = Date.now()) {
    const s = D.spells.find(x => x.to > now), end = D.prob.length ? D.prob[D.prob.length - 1][0] : now + 7 * DAY;
    if (!s) {
      const top = D.prob.reduce((b, p) => p[1] > b[1] ? p : b, [0, 0]);
      return { s: null, h: 'No real rain or snow in sight', p: `The many-run forecast shows no wet spell for Kashmir up to ${day(Math.min(end, now + 9 * DAY))}.` + (top[1] >= 15 ? ` The best chance of a brief shower is ${top[1]}%, around ${when(top[0] - H6 / 2)}.` : ''), tag: 'Quiet' };
    }
    const sl = snowline(s), ag = agree(s), c = confidence(s, ag, now), on = s.from <= now, sh = snowShare(s), kind = kindOf(sl, sh);
    const h = on ? `${kind} now, until ${when(s.to)}` : `${kind} ${c === 'Low' ? 'possible' : 'likely'} from ${when(s.from)}`;
    return { s, sl, sh, ag, c, on, kind, h, tag: cap(s.grade), p: `A ${s.grade} wet spell${on ? '' : `, easing by ${when(s.to)}`}. Chance ${s.chance}% at its peak around ${when(s.peak)}. Confidence: ${c.toLowerCase()}.` };
  }
  function analysis(now) {
    const v = verdict(now), out = [], s = v.s, k = Math.max(0, Math.min(G.n - 1, Math.round((now - G.t0) / H6))), O = D.over;
    const cur = O[k], q = queue(now);
    // now
    const next = O[Math.min(G.n - 1, k + 8)];
    out.push(['What is happening now', `The air over Kashmir holds ${cur[0]} mm of moisture and the jet stream above blows at ${cur[1]} km/h. ` +
      (cur[0] < 9 ? 'That is dry air, so passing cloud brings little. ' : cur[0] < 16 ? 'That is enough for light rain or snow if something lifts it. ' : 'That is moist air, ready to give rain or snow. ') +
      (next[0] - cur[0] > 3 ? 'Moisture rises over the next two days.' : next[0] - cur[0] < -3 ? 'It dries out over the next two days.' : 'Little change over the next two days.')]);
    if (s) {
      const T = s.track != null ? D.tracks[s.track] : null, m = ist(s.peak).getUTCMonth(), here = T && posAt(T, now);
      let why = T ? `The cause is disturbance ${letter(s.track)}, a ${strength(T.max).toLowerCase()} trough in the upper air, ${here ? `now over ${area(here[0], here[1])}` : `due to form near ${area(T.pts[0][1], T.pts[0][2])}`} and carried towards us by the jet stream.`
        : m >= 5 && m <= 8 ? 'No strong trough is involved. In this season the monsoon current is the usual cause.' : 'No single strong trough stands out. Moist air pushed up against the mountains does the work.';
      if (T && s.also && s.also.length) why += ` ${list(s.also.map(letter))} ${s.also.length > 1 ? 'follow or join' : 'follows or joins'} it and can stretch the spell.`;
      if (s.seas && s.seas.length) why += ` Followed backwards, the air arriving at the peak came over ${list(s.seas)}, where it could pick up moisture.`;
      else if (s.path) why += ' Followed backwards, the air arriving at the peak came over land, which usually limits the amounts.';
      out.push(['What is coming, and why', why]);
      const g = s.totals.filter(x => x.mid != null), hi = g.reduce((a, b) => b.mid > a.mid ? b : a), nm = Object.fromEntries(D.places.map(p => [p.id, p.name]));
      let how = `Most water is expected at ${nm[hi.id]}: about ${mm(hi.mid)} mm in all, and between ${mm(hi.lo)} and ${mm(hi.hi)} mm in most runs. As fresh snow, 1 mm of water is roughly 1 cm.`;
      if (v.ag) how += ` For Srinagar, ${v.ag.yes} of ${v.ag.of} forecast centres show 2 mm or more; they range from ${mm(v.ag.lo)} to ${mm(v.ag.hi)} mm.`;
      out.push(['How much, and how sure', how]);
    } else out.push(['What is coming', v.p + (q.some(x => x.reach) ? ' A trough does pass close by, but it carries too little moisture or runs off to one side.' : ' No trough on the map is set to come close.')]);
    const W = [], z = D.climate || {};
    if (s && (s.from - now) / DAY > 3) W.push('The spell is more than three days away: timing can still move by half a day or more, and amounts by half.');
    if (s && (v.sh != null ? v.sh > .2 && v.sh < .75 : v.sl && v.sl.lo < 1900 && v.sl.hi > 1500)) W.push('The snow line is close to the valley floor, so a small change in temperature decides between rain and snow in Srinagar.');
    const fall = ((N && N.stations) || []).filter(x => x.dp != null && x.dp <= -3 && !['Srinagar', 'Jammu', 'Leh'].includes(x.name));
    if (fall.length) W.push(`Pressure is falling fast at ${list(fall.map(x => x.name))}, to the west of us: a disturbance is close there.`);
    if (N && N.cyclones && N.cyclones.length) W.push(`${list(N.cyclones.map(c => c.name))} is active. Cyclones can pull moisture towards the Himalaya or away from it.`);
    if (z.nao && z.nao.week2 <= -.7) W.push('The Atlantic pattern turns against us in the second week, which often means fewer or weaker disturbances.');
    if (z.nao && z.nao.week2 >= .7) W.push('The Atlantic pattern stays helpful in the second week, which often keeps disturbances coming.');
    if (W.length) out.push(['What could change it', W.join(' ')]);
    return out;
  }

  /* ---------- the short card on the Weather page ---------- */
  function strip(id) {
    const P = D.places.find(p => p.id === id); if (!P) return ''; const today = isoDay(Date.now());
    return `<div class="dts">${P.days.filter(d => d.d >= today).slice(0, 7).map(d => `<span><small>${d.d === today ? 'Today' : DN[ist(dOf(d.d)).getUTCDay()].slice(0, 3)}</small><i><u style="height:${Math.max(3, d.p1)}%"></u></i><b>${d.p1}%</b></span>`).join('')}</div>`;
  }
  function card(box) {
    load().then(() => {
      if (!D) { box.innerHTML = ''; return }
      const v = verdict(), n = (N && N.warnings || []).filter(w => !w.to || w.to > Date.now()).length;
      // redrawn only when something changed, so an open report stays open and the film does not start over
      const key = [D.at, N && N.at, Math.floor(Date.now() / 6e5)].join(); if (box.dataset.key === key && box.firstChild) return; box.dataset.key = key;
      const was = box.querySelector('.dtc-a'), open = was && was.open ? ' open' : '';
      box.innerHTML = `<h2>Disturbance tracker</h2><div class="dtc"><span class="dtc-t"><small>Next weather for Kashmir</small><b>${esc(v.h)}</b><span>${esc(v.p)}</span>${n ? `<em>${n} official warning${n > 1 ? 's' : ''} in force for J&amp;K and Ladakh</em>` : ''}</span>
        <span class="dtc-s"><small>Chance of rain or snow, Srinagar</small>${strip('valley')}</span>
        <details class="dtc-a"${open}><summary>Analysis report <small>made ${esc(agoLong(new Date(D.at).toISOString()))}, renewed every 6 hours</small></summary>${Date.now() - D.at > 15 * HR ? '<p><b>This analysis is older than usual, so treat it with care.</b></p>' : ''}<div>${analysis(Date.now()).map(([h, p]) => `<section><h3>${esc(h)}</h3><p>${esc(p)}</p></section>`).join('')}</div></details></div>
        <a class="ops ops-sat" href="#/disturb"><span class="ops-sky" aria-hidden="true"><i></i><video muted playsinline preload="none" tabindex="-1"></video></span>
          <span class="ops-tx"><small><i class="ops-led"></i>Satellite view</small><b>Open Live Disturbance Tracker</b><em>Live clouds, forecast map, day by day</em></span><span class="ops-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
          <span class="ops-cr">Film: NASA, from the Space Station, 2025</span></a>`;
      film(box.querySelector('.ops-sat video'));
    }).catch(e => console.error('tracker card', e));
  }
  /* The film behind the button: Hurricane Erin from the International Space Station, 19 Aug 2025 (NASA, free to use), streamed from
     NASA's own server. It plays only while the button is on screen, and not at all for people who save data or prefer no motion:
     they see the drawn Earth that lies under it. */
  let filmIO = null;
  function film(v) {
    if (filmIO) filmIO.disconnect();
    const c = navigator.connection || {};
    if (!v || !window.IntersectionObserver || c.saveData || /2g/.test(c.effectiveType || '') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const NASA = 'https://images-assets.nasa.gov/video/jsc2025m000148-Hurricane_Erin_Seen_From_International_Space_Station/jsc2025m000148-Hurricane_Erin_Seen_From_International_Space_Station~', END = 40;
    v.muted = true;
    v.addEventListener('timeupdate', () => { v.classList.toggle('on', v.currentTime > .1 && v.currentTime < END - .8); if (v.currentTime >= END) v.currentTime = 0 });
    v.addEventListener('error', () => v.classList.remove('on'));
    filmIO = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!v.src) v.src = NASA + (innerWidth < 720 ? 'mobile' : 'preview') + '.mp4'; v.play().catch(() => { }) } else v.pause();
    }, { rootMargin: '80px' });
    filmIO.observe(v.closest('.ops'));
  }

  /* ---------- the page ---------- */
  let el = null, M = null, mready = false, mlP = null, mode = 'sat', sat = 'ir', shade = 'w', lines = 1, k = 0, playT = 0, place = 'valley', marks = [], builtFor = 0;
  const $q = s => el.querySelector(s);
  const SAT = [['ir', 'Cloud tops', 'msg_iodc:ir108', 'Infrared, day and night. The whiter the cloud, the colder and taller it is.'], ['wv', 'Water vapour', 'msg_iodc:wv062', 'Moisture high in the air. Bright bands are moist, dark ones dry: disturbances show up as swirls.'], ['am', 'Air mass', 'msg_iodc:rgb_airmass', 'Green is warm air, blue is cold air, and red or orange is dry air sinking behind a trough.'],
    ['rain', 'Rain measured', 0, 'Rain and snow measured from space in the last hours (NASA GPM IMERG).'], ['snow', 'Snow on the ground', 0, 'Snow cover seen by the NOAA-20 satellite yesterday. Cloud hides parts of it.'], ['sst', 'Sea warmth', 0, 'How much warmer (red) or cooler (blue) the seas are than normal. Warmer seas feed more moisture.']];
  const SHADE = [['w', 'Moisture', 'Moisture in the whole column of air, mm', [[8, '#0a4f4a', 0], [15, '#0c7a6e', .5], [25, '#00a888', .72], [40, '#5fd9c0', .82], [60, '#d6fff5', .9]]],
    ['r', 'Rain and snow', 'Rain and melted snow in 6 hours, mm', [[.3, '#1757ac', 0], [1, '#1757ac', .6], [5, '#338ced', .8], [15, '#9dc8f7', .88], [40, '#ffffff', .95]]],
    ['j', 'Jet stream', 'Wind at about 9 km, km/h', [[90, '#5a3fa0', 0], [130, '#7a55d0', .55], [180, '#a98bf0', .75], [240, '#e3d8ff', .88]]]];
  const satNow = () => Math.floor((Date.now() - 35 * 6e4) / 9e5) * 9e5;
  const satTimes = () => { const e = satNow(); return Array.from({ length: 13 }, (_, i) => e - (12 - i) * 2 * HR) };
  const fcTimes = () => { const a = Math.ceil((Date.now() - 3 * HR) / (3 * HR)) * 3 * HR, e = G.t0 + (G.n - 1) * H6, L = []; for (let t = Math.max(a, G.t0); t <= e; t += 3 * HR) L.push(t); return L };
  const live = () => !!SAT.find(s => s[0] === sat)[2];
  const times = () => mode === 'sat' ? (live() ? satTimes() : [Date.now()]) : fcTimes();

  /* Every section folds. On a computer all start open; on a phone only the map does. Folded, a section shows its first quarter (a warning is never cut in half). */
  const unfolded = new Set(innerWidth > 767 ? ['map', 'warn', 'analysis', 'queue', 'days', 'snow', 'models', 'record', 'climate', 'stations', 'how'] : ['map']);
  const sec = (id, title, body, cls = 'dt-card') => { const o = unfolded.has(id); return `<section class="dt-sec ${cls}${o ? ' open' : ''}" data-sec="${id}"><h2><button type="button" class="dt-fold" data-fold="${id}" aria-expanded="${o}">${title}<i aria-hidden="true"></i></button></h2><div class="dt-peek"><div class="dt-in">${body}</div></div><button type="button" class="dt-more" data-fold="${id}">Show all</button></section>` };
  function fit() {
    el.querySelectorAll('.dt-sec').forEach(s => {
      const p = s.querySelector('.dt-peek'), full = s.querySelector('.dt-in').offsetHeight; if (!full) return;
      const w = s.querySelector('.dt-w'), h = Math.max(72, full * .25, w ? w.offsetHeight + 12 : 0), small = full <= h + 24, o = s.classList.contains('open');
      s.classList.toggle('small', small); p.style.maxHeight = o || small ? '' : Math.round(h) + 'px';
    });
  }
  function fold(id, open = !unfolded.has(id)) {
    const s = $q(`[data-sec="${id}"]`); if (!s) return; open ? unfolded.add(id) : unfolded.delete(id);
    s.classList.toggle('open', open); s.querySelector('.dt-fold').setAttribute('aria-expanded', open); s.querySelector('.dt-peek').scrollTop = 0;
    fit(); if (!open && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: 'start' });
  }
  const goTo = id => { fold(id, true); $q(`[data-sec="${id}"]`).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }) };

  function html() {
    const now = Date.now(), v = verdict(now), old = now - D.at > 15 * HR;
    const W = (N && N.warnings || []).filter(w => !w.to || w.to > now);
    return `<header class="dt-hero"><div><p class="dt-kick"><i class="dt-dot"></i>DISTURBANCE TRACKER</p><h1>${esc(v.h)}</h1><p class="dt-sub">${esc(v.p)}</p>
      <p class="dt-upd">Analysis made ${esc(agoLong(new Date(D.at).toISOString()))}, renewed every 6 hours. Satellite pictures are live.${old ? ' <b>This analysis is older than usual, so treat it with care.</b>' : ''}</p>${W.length ? `<button type="button" class="dt-alert" data-to="warn">${W.length} official warning${W.length > 1 ? 's' : ''} in force. Read ${W.length > 1 ? 'them' : 'it'}</button>` : ''}</div>
      ${v.s ? `<dl class="dt-facts"><div><dt>Strength</dt><dd>${cap(v.s.grade)}</dd></div><div><dt>Confidence</dt><dd>${v.c}</dd></div><div><dt>Snow above</dt><dd>${v.sl ? (v.sl.hi - v.sl.lo > 150 ? `${v.sl.lo.toLocaleString('en-IN')}–${v.sl.hi.toLocaleString('en-IN')} m` : `${v.sl.hi.toLocaleString('en-IN')} m`) : '–'}</dd></div><div><dt>Centres agreeing</dt><dd>${v.ag ? `${v.ag.yes} of ${v.ag.of}` : '–'}</dd></div></dl>` : ''}</header>
    ${sec('map', 'Satellite and forecast map', `<div class="dt-bar"><div class="dt-seg" role="group" aria-label="Map"><button type="button" data-mode="sat">Live satellite</button><button type="button" data-mode="fc">Forecast</button></div><div class="dt-chips" id="dtchips" role="group" aria-label="Layer"></div></div>
      <div class="dt-mapw" id="dtmapw"><div id="dtmap" class="dt-map"></div><p class="dt-mload">Loading the map…</p><div class="dt-lg" id="dtlg"></div><div class="dt-busy" id="dtbusy" hidden>Loading picture…</div></div>
      <div class="dt-time"><button type="button" id="dtplay" aria-label="Play">▶</button><input type="range" id="dtr" min="0" max="1" step="1" aria-label="Time"><output id="dtt"></output></div>
      <p class="dt-note" id="dtcap"></p>`, 'dt-mapcard')}
    ${W.length ? sec('warn', `Official warnings in force (${W.length})`, `<div class="dt-warn">${W.map(w => `<div class="dt-w ${/red/i.test(w.colour) ? 'r' : /orange/i.test(w.colour) ? 'o' : ''}"><b>${esc(w.type)} · ${esc(w.area)}</b><p dir="auto">${esc(w.text)}</p><small>${esc(w.by)}${w.to ? ` · until ${esc(clock(w.to))}` : ''}</small></div>`).join('')}<p class="dt-note">From NDMA SACHET, the Government of India's alert system. Follow these before anything else on this page.</p></div>`) : ''}${!N || !N.warnings || now - N.at > 6 * HR ? '<p class="dt-upd" style="margin-bottom:14px!important"><b>Official warnings could not be read just now. Check the India Meteorological Department or your district administration.</b></p>' : ''}
    <div class="dt-grid">${sec('analysis', 'The analysis', analysis(now).map(([h, p]) => `<h3>${esc(h)}</h3><p>${esc(p)}</p>`).join(''), 'dt-card w2')}
      ${sec('queue', 'Disturbances lined up', `<div id="dtq">${queueHTML(now)}</div>`)}
      ${sec('days', 'Day by day', `<div class="dt-chips" id="dtpl" role="group" aria-label="Place">${D.places.map(p => `<button type="button" data-pl="${p.id}" aria-pressed="${p.id === place}">${esc(p.name)}</button>`).join('')}</div><div id="dtdays"></div>`, 'dt-card w2')}
      ${sec('snow', 'Where it falls as snow', snowHTML(v))}
      ${sec('models', 'Do the forecast centres agree?', modelsHTML(), 'dt-card w2')}
      ${sec('record', 'How often is it right?', recordHTML())}
      ${sec('climate', 'What drives our weather from afar', climateHTML(), 'dt-card w2')}
      ${sec('stations', 'On the ground, west to east', stationsHTML())}</div>
    ${sec('how', 'How this works, and where the data comes from', `<p>Most winter rain and snow in Kashmir comes from western disturbances: troughs of cold, spinning air that start near the Mediterranean and are carried east by the jet stream. They pick up moisture on the way and drop it when they meet the Himalaya. In summer the monsoon adds its own moisture.</p>
      <p>Every 6 hours our robot reads the ECMWF forecast on a grid from Greece to Tibet, finds the peaks of spin in the upper air (500 and 300 hPa), and follows each from one time to the next. It also counts how many of ${D.members || 'about 120'} separate forecast runs give Kashmir rain or snow. Strength of a wet spell is our own scale: weak under 4 mm, moderate under 20, strong under 50, very strong above.</p>
      <p>This is a computer analysis, not an official forecast, and mountains make local amounts uncertain. For decisions on travel and safety, follow the India Meteorological Department and your district administration.</p>
      <p><b>Satellites:</b> EUMETSAT Meteosat over the Indian Ocean; NASA GIBS (GPM IMERG, NOAA-20 VIIRS, MUR sea temperature). <b>Forecasts:</b> ECMWF, NOAA, DWD, Met Office, Environment Canada, JMA and CMA, through Open-Meteo (CC BY 4.0). <b>Warnings:</b> NDMA SACHET, GDACS. <b>Stations:</b> airport reports through NOAA Aviation Weather Center. <b>Climate signals:</b> NOAA Climate Prediction Center and Physical Sciences Laboratory. <b>Map:</b> Esri World Imagery, OpenFreeMap, OpenStreetMap.</p>${D.errors.length || (N && N.errors.length) ? `<p>Not available at the last update: ${esc([...D.errors, ...(N ? N.errors : [])].map(e => e.split(':')[0]).join(', '))}.</p>` : ''}`, 'dt-card dt-how')}`;
  }
  function queueHTML(now) {
    const q = queue(now); if (!q.length) return '<p>No disturbance is on its way at the moment.</p>';
    return q.slice(0, 6).map(x => `<button type="button" class="dt-q${x.reach ? ' on' : ''}" data-track="${x.i}"><i>${letter(x.i)}</i><span><b>${strength(x.s)} · ${x.here ? `over ${esc(area(x.here[0], x.here[1]))}` : `forms ${esc(sday(x.open))} near ${esc(area(x.p0[0], x.p0[1]))}`}</b><small>${x.reach ? `Closest to Kashmir ${esc(when(tOf(x.near.p[0])))}` : x.cut ? `Still about ${kmN(x.near.d).toLocaleString('en-IN')} km away when the forecast ends` : `Stays about ${kmN(x.near.d).toLocaleString('en-IN')} km away`}</small></span></button>`).join('') + '<p class="dt-note">Tap one to see its path on the map.</p>';
  }
  function daysHTML() {
    const P = D.places.find(p => p.id === place), today = isoDay(Date.now()), L = P ? P.days.filter(d => d.d >= today).slice(0, 8) : []; if (!L.length) return '<p>The many-run forecast is not available at the moment.</p>';
    const top = Math.max(10, ...L.map(d => d.hi)), y = v => 100 * Math.sqrt(v / top);
    return `<div class="dt-days">${L.map(d => `<div class="dt-d" title="${esc(sday(dOf(d.d)))}: most likely ${mm(d.mid)} mm, range ${mm(d.lo)} to ${mm(d.hi)} mm"><b>${d.p1}%</b><div class="dt-col"><i class="rg" style="bottom:${y(d.lo)}%;height:${Math.max(1, y(d.hi) - y(d.lo))}%"></i><i class="md" style="bottom:${y(d.mid)}%"></i></div><span>${mm(d.mid)}<small> mm</small></span><em>${mm(d.lo)}–${mm(d.hi)}</em><strong>${d.d === today ? 'Today' : esc(sday(dOf(d.d)).slice(0, 6))}</strong></div>`).join('')}</div>
      <p class="dt-note">Top: chance of at least 1 mm. Bar: the range most runs fall in; line and figure: the middle run. Today counts the whole day.${L.some(d => d.p25 >= 10) ? ` <b>Heavy fall (25 mm or more in a day): ${list(L.filter(d => d.p25 >= 10).map(d => `${d.p25}% on ${esc(sday(dOf(d.d)))}`))}.</b>` : ''}</p>`;
  }
  function snowHTML(v) {
    if (!v.s || !v.sl) return '<p>No wet spell ahead, so there is no snow line to show.</p>';
    return `<p>For the spell from ${esc(when(v.s.from))}, by height of the place:</p><ul class="dt-snow">${PASSES.map(([n, h]) => { const c = n === 'Srinagar' && v.sh != null ? (v.sh >= .75 ? 'Snow' : v.sh <= .2 ? 'Rain' : 'Rain or snow') : h > v.sl.hi + 100 ? 'Snow' : h < v.sl.lo - 300 ? 'Rain' : 'Rain or snow'; return `<li><span>${esc(n)}<small>${h.toLocaleString('en-IN')} m</small></span><b class="${c === 'Snow' ? 's' : c === 'Rain' ? 'n' : 'm'}">${c}</b></li>` }).join('')}</ul><p class="dt-note">Snow line taken as 300 m below the freezing level; Srinagar from the forecast centres. High passes can close at short notice: check with traffic police before you travel.</p>`;
  }
  function modelsHTML() {
    const R = D.models; if (!R) return '<p>The comparison is not available at the moment.</p>'; const today = isoDay(Date.now()), ix = R.days.map((d, i) => d >= today ? i : -1).filter(i => i >= 0);
    const c = v => v == null ? '' : v < .5 ? 'c0' : v < 2 ? 'c1' : v < 10 ? 'c2' : v < 25 ? 'c3' : 'c4';
    return `<div class="dt-scroll"><table class="dt-tab"><thead><tr><th>mm a day, Srinagar</th>${ix.map(i => `<th>${esc(sday(dOf(R.days[i])).slice(0, 6))}</th>`).join('')}</tr></thead><tbody>${R.rows.map(r => `<tr><th>${esc(r.n)}<small>${esc(r.c)}</small></th>${ix.map(i => `<td class="${c(r.mm[i])}">${r.mm[i] == null ? '·' : mm(r.mm[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="dt-note">When most rows light up on the same day, the forecast is firmer. A dot means that centre does not look that far.</p>`;
  }
  function recordHTML() {
    const R = D.record; if (!R || !R.length || !R[0].wet) return '<p>Not enough wet days in the last three months to judge.</p>';
    return `<p>ECMWF for Srinagar over the last ${R[0].days} days, of which ${R[0].wet} were wet (2 mm or more):</p><ul class="dt-rec">${R.map(r => `<li><span>${r.lead} day${r.lead > 1 ? 's' : ''} ahead</span><i><u style="width:${100 * r.hit / r.wet}%"></u></i><b>${r.hit} of ${r.wet}</b><small>${r.said - r.hit} false alarm${r.said - r.hit === 1 ? '' : 's'}</small></li>`).join('')}</ul><p class="dt-note">Checked against the model's own latest runs, not rain gauges, so it is a little flattering.</p>`;
  }
  function climateHTML() {
    const z = D.climate || {}, m = ist(Date.now()).getUTCMonth(), win = m >= 10 || m <= 3, C = [], sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
    const tag = (v, lim) => !win ? ['Winter only', 'x'] : v >= lim ? ['Helps', 'h'] : v <= -lim ? ['Works against', 'a'] : ['Neutral', 'x'];
    if (z.nao) C.push(['North Atlantic (NAO)', `${sg(z.nao.now)} now, ${sg(z.nao.week1)} next week, ${sg(z.nao.week2)} the week after`, tag(z.nao.week1, .5), 'When positive, the jet stream over the Middle East tends to be stronger and to send more disturbances our way in winter.']);
    if (z.ao) C.push(['Arctic (AO)', `${sg(z.ao.now)} now, ${sg(z.ao.week1)} next week, ${sg(z.ao.week2)} the week after`, tag(z.ao.week1, 1), 'Moves much like the NAO. Strongly negative values let Arctic cold spill south and can shift the storm track.']);
    if (z.nino) { const v = z.nino.v; C.push([v >= .5 ? 'El Niño' : v <= -.5 ? 'La Niña' : 'Pacific Ocean (neutral)', `Sea ${sg(v)} °C against normal`, win ? tag(v, .5) : v >= .5 ? ['Works against', 'a'] : v <= -.5 ? ['Helps', 'h'] : ['Neutral', 'x'], win ? 'El Niño winters tend to be wetter in the western Himalaya, La Niña winters drier. It tilts a season, never a single day.' : 'In summer El Niño tends to weaken the monsoon and La Niña to strengthen it.']) }
    if (z.mjo) { const p = z.mjo, w = p.amp < 1; C.push(['Tropical rain pulse (MJO)', w ? `Weak at present (strength ${p.amp})` : `Phase ${p.phase}, strength ${p.amp}`, w || !win ? ['Neutral', 'x'] : p.phase >= 6 ? ['Helps', 'h'] : p.phase === 3 || p.phase === 4 ? ['Works against', 'a'] : ['Neutral', 'x'], 'A belt of rain that circles the tropics in 30 to 60 days. Heavy rain over the eastern Indian Ocean tends to dry out our side of Asia.']) }
    return C.length ? `<div class="dt-cl">${C.map(([n, v, [t, k], p]) => `<div><h3>${esc(n)}<span class="t-${k}">${esc(t)}</span></h3><b>${esc(v)}</b><p>${esc(p)}</p></div>`).join('')}</div><p class="dt-note">These are tendencies found in past years, not forecasts.</p>` : '<p>The climate signals are not available at the moment.</p>';
  }
  const WX = [[/TS/, 'thunderstorm'], [/SN/, 'snow'], [/RA|DZ/, 'rain'], [/FZFG|FG/, 'fog'], [/BR/, 'mist'], [/DU|SA|SS/, 'dust'], [/HZ|FU/, 'haze']], SKY = { CLR: 'clear', SKC: 'clear', CAVOK: 'clear', FEW: 'few clouds', SCT: 'some cloud', BKN: 'cloudy', OVC: 'overcast' };
  function stationsHTML() {
    const L = (N && N.stations || []).filter(s => Date.now() - s.t < 14 * HR); if (!L.length) return '<p>Station reports are not available at the moment.</p>';
    return `<ul class="dt-st">${L.map(s => { const w = WX.find(x => x[0].test(s.wx)); return `<li><span>${esc(s.name)}<small>${esc(cap(w ? w[1] : SKY[s.cover] || 'no cloud report'))} · ${esc(clock(s.t).split(', ')[1])}</small></span><b>${s.temp == null ? '–' : Math.round(s.temp) + '°'}</b><em class="${s.dp <= -2 ? 'f' : ''}">${s.p || '–'} hPa ${s.dp == null ? '' : s.dp <= -2 ? '↓ falling' : s.dp >= 2 ? '↑ rising' : '→ steady'}</em></li>` }).join('')}</ul><p class="dt-note">Pressure change over 3 hours. A fast fall in the west often comes before a disturbance; 1 or 2 hPa is the normal daily swing.</p>`;
  }

  /* ---------- the map ---------- */
  function loadML() {
    if (window.maplibregl) return Promise.resolve();
    return mlP || (mlP = new Promise((ok, fail) => {
      if (!document.querySelector(`link[href^="${ML}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = ML + 'maplibre-gl.css'; l.integrity = ML_SRI.css; l.crossOrigin = 'anonymous'; document.head.appendChild(l) }
      const s = document.createElement('script'); s.src = ML + 'maplibre-gl.js'; s.integrity = ML_SRI.js; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { mlP = null; fail(new Error('map library')) }; document.head.appendChild(s);
    }));
  }
  const X0 = 20, X1 = 90, Y0 = 15, Y1 = 50, my = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)), R0 = 6378137;
  const BOXC = [[X0, Y1], [X1, Y1], [X1, Y0], [X0, Y0]], EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const FC0 = { type: 'FeatureCollection', features: [] };
  function initMap() {
    const phone = innerWidth < 720;
    M = new maplibregl.Map({ container: $q('#dtmap'), center: phone ? [66, 33] : [57, 33.5], zoom: phone ? 3 : 3.6, maxBounds: [[X0, Y0], [X1, Y1]], maxZoom: 7, maxPitch: 0, dragRotate: false, attributionControl: { compact: true }, cooperativeGestures: phone,
      style: { version: 8, sources: {
        esri: { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 12, attribution: 'Esri, Maxar, Earthstar Geographics' },
        ofm: { type: 'vector', url: OFM },
        sat: { type: 'image', url: EMPTY, coordinates: BOXC }, shade: { type: 'image', url: EMPTY, coordinates: BOXC },
        rain: { type: 'raster', tiles: [GIBS('IMERG_Precipitation_Rate_30min', 6, 'png', 'default')], tileSize: 256, maxzoom: 6, attribution: 'NASA GIBS' },
        snow: { type: 'raster', tiles: [GIBS('VIIRS_NOAA20_NDSI_Snow_Cover', 8, 'png', isoDay(Date.now() - DAY - IST))], tileSize: 256, maxzoom: 8, attribution: 'NASA GIBS' },
        sst: { type: 'raster', tiles: [GIBS('GHRSST_L4_MUR25_Sea_Surface_Temperature_Anomalies', 6, 'png', 'default')], tileSize: 256, maxzoom: 6, attribution: 'NASA GIBS' },
        hgt: { type: 'geojson', data: FC0 }, trk: { type: 'geojson', data: FC0 }, air: { type: 'geojson', data: FC0 }
      }, layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#05090d' } },
        { id: 'esri', type: 'raster', source: 'esri', paint: { 'raster-saturation': -.55, 'raster-brightness-max': .55 } },
        { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-opacity': .88, 'raster-fade-duration': 0 } },
        { id: 'shade', type: 'raster', source: 'shade', paint: { 'raster-opacity': .85, 'raster-fade-duration': 0 } },
        ...['rain', 'snow', 'sst'].map(i => ({ id: i, type: 'raster', source: i, layout: { visibility: 'none' }, paint: { 'raster-opacity': .85 } })),
        { id: 'coast', type: 'line', source: 'ofm', 'source-layer': 'water', filter: ['==', ['get', 'class'], 'ocean'], paint: { 'line-color': '#f3c06b', 'line-opacity': .55, 'line-width': .8 } },
        { id: 'hgt', type: 'line', source: 'hgt', paint: { 'line-color': '#ffffff', 'line-opacity': .42, 'line-width': 1 } },
        { id: 'air', type: 'line', source: 'air', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#5fd9c0', 'line-width': 3, 'line-dasharray': [.2, 2] } },
        { id: 'trk', type: 'line', source: 'trk', filter: ['!', ['get', 'hi']], paint: { 'line-color': '#ffb48a', 'line-opacity': .45, 'line-width': 1.5, 'line-dasharray': [2, 2] } },
        { id: 'trkh', type: 'line', source: 'trk', filter: ['get', 'hi'], paint: { 'line-color': '#e76624', 'line-width': 3 } }
      ] } });
    M.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const lab = (t, c, cls) => { const e = document.createElement('span'); e.className = 'dt-lab ' + (cls || ''); e.textContent = t; new maplibregl.Marker({ element: e, anchor: cls ? 'left' : 'center' }).setLngLat(c).addTo(M) };
    lab('Srinagar', KASH, 'me');[['Mediterranean', [28, 34]], ['Caspian Sea', [51, 41.5]], ['Arabian Sea', [64, 19]], ['Tehran', [51.4, 35.7]], ['Kabul', [69.2, 34.5]], ['Delhi', [77.2, 28.6]]].forEach(([t, c]) => lab(t, c));
    M.once('idle', () => el.classList.add('dt-mapok'));
    M.on('load', () => { mready = true; el.classList.add('dt-mapok'); draw() });
    new ResizeObserver(() => M && M.resize()).observe($q('#dtmap'));
  }

  // smooth the 2.5 degree grid to half a degree (Catmull-Rom), and blend between two forecast times
  const NX = 141, NY = 71;
  function field(key, t) {
    const x = Math.max(0, Math.min(G.n - 1, (t - G.t0) / H6)), a = Math.floor(x), b = Math.min(G.n - 1, a + 1), f = x - a, S = G.nx * G.ny, src = G[key];
    // rain is stored as a square root and belongs to the 6 hours before its time, so it is not blended
    const g = key === 'r' ? i => src[Math.min(G.n - 1, Math.ceil(x)) * S + i] : i => src[a * S + i] * (1 - f) + src[b * S + i] * f;
    const cr = (p, q, r, s, u) => q + .5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))), ci = (v, m) => Math.max(0, Math.min(m, v));
    const mid = new Float32Array(NX * G.ny), out = new Float32Array(NX * NY);
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < NX; i++) { const p = i / 5, q = Math.floor(p), h = c => g(j * G.nx + ci(q + c, G.nx - 1)); mid[j * NX + i] = cr(h(-1), h(0), h(1), h(2), p - q) }
    for (let j = 0; j < NY; j++) { const p = j / 5, q = Math.floor(p); for (let i = 0; i < NX; i++) { const h = c => mid[ci(q + c, G.ny - 1) * NX + i]; out[j * NX + i] = cr(h(-1), h(0), h(1), h(2), p - q) } }
    const cv = { z: v => v * 5 + 4800, j: v => v * 1.8, w: v => v / 3, r: v => (Math.max(0, v) / 25) ** 2 }[key];
    for (let i = 0; i < out.length; i++) out[i] = cv(out[i]);
    return out;
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function shadeURL(key, t) {
    const F = field(key, t), S = SHADE.find(s => s[0] === key)[3].map(([v, c, a]) => [v, ...rgb(c), a * 255]), W = 420, Hh = 256, c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const x = c.getContext('2d'), I = x.createImageData(W, Hh), a = my(Y0), b = my(Y1);
    for (let j = 0; j < Hh; j++) {
      const la = (2 * Math.atan(Math.exp(b - (j + .5) / Hh * (b - a))) - Math.PI / 2) * 180 / Math.PI, fy = Math.max(0, Math.min(NY - 1.001, (la - Y0) * 2)), q = Math.floor(fy), v = fy - q;
      for (let i = 0; i < W; i++) {
        const fx = Math.min(NX - 1.001, i / (W - 1) * (NX - 1)), p = Math.floor(fx), u = fx - p, o = q * NX + p;
        const z = (F[o] * (1 - u) + F[o + 1] * u) * (1 - v) + (F[o + NX] * (1 - u) + F[o + NX + 1] * u) * v; if (z <= S[0][0]) continue;
        let s = 1; while (s < S.length - 1 && z > S[s][0]) s++; const A = S[s - 1], B = S[s], f = Math.min(1, (z - A[0]) / (B[0] - A[0])), n = (j * W + i) * 4; for (let m = 0; m < 4; m++) I.data[n + m] = A[m + 1] + (B[m + 1] - A[m + 1]) * f;
      }
    }
    x.putImageData(I, 0, 0); return c.toDataURL();
  }
  function contours(t) {
    const F = field('z', t), seg = [];
    for (let L = 4980; L <= 6000; L += 60) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const o = j * NX + i, a = F[o], b = F[o + 1], c = F[o + NX + 1], d = F[o + NX], X = X0 + i / 2, Y = Y0 + j / 2, P = [];
      if ((a > L) !== (b > L)) P.push([X + (L - a) / (b - a) / 2, Y]); if ((b > L) !== (c > L)) P.push([X + .5, Y + (L - b) / (c - b) / 2]);
      if ((d > L) !== (c > L)) P.push([X + (L - d) / (c - d) / 2, Y + .5]); if ((a > L) !== (d > L)) P.push([X, Y + (L - a) / (d - a) / 2]);
      for (let n = 0; n + 1 < P.length; n += 2) seg.push([P[n], P[n + 1]]);
    }
    return { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: seg } };
  }

  // satellite pictures: one per time, kept while the page is open
  const pics = new Map(); let want = '';
  const satURL = (ly, t) => `https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=${ly}&styles=&format=image/jpeg&crs=EPSG:3857&bbox=${[X0 * Math.PI / 180 * R0, my(Y0) * R0, X1 * Math.PI / 180 * R0, my(Y1) * R0].map(Math.round)}&width=${innerWidth < 720 ? 800 : 1200}&height=${innerWidth < 720 ? 488 : 733}&time=${new Date(t).toISOString().slice(0, 19)}Z`;
  function pic(ly, t) {
    const key = ly + t; if (pics.has(key)) return pics.get(key);
    const p = fetch(satURL(ly, t)).then(r => { if (!r.ok || !/^image/.test(r.headers.get('content-type') || '')) throw new Error('satellite ' + r.status); return r.blob() }).then(b => URL.createObjectURL(b));
    p.catch(() => pics.delete(key)); pics.set(key, p); return p;
  }

  let focus = null;
  function draw() {
    if (!el || !D) return;
    const T = times(); k = Math.max(0, Math.min(T.length - 1, k)); const t = T[k], S = SAT.find(s => s[0] === sat);
    const r = $q('#dtr'); r.max = T.length - 1; r.value = k; $q('.dt-time').hidden = T.length < 2;
    $q('#dtt').textContent = mode === 'sat' ? (k === T.length - 1 ? 'Latest · ' : '') + clock(t) : clock(t);
    el.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    $q('#dtchips').innerHTML = (mode === 'sat' ? SAT : SHADE).map(s => `<button type="button" data-ly="${s[0]}" aria-pressed="${s[0] === (mode === 'sat' ? sat : shade)}">${s[1]}</button>`).join('') + (mode === 'fc' ? `<button type="button" data-ly="lines" aria-pressed="${!!lines}">Height lines</button>` : '');
    const sh = SHADE.find(s => s[0] === shade), v = verdict(), hi = focus != null ? focus : v.s ? v.s.track : null;
    $q('#dtcap').textContent = mode === 'sat' ? S[3] + (S[2] ? ' Picture: EUMETSAT Meteosat.' : '') : 'ECMWF forecast. Lettered dots are disturbances and the thick orange line is the path of the one that matters most. White lines join equal heights of the upper air: where they dip south, there is a trough.';
    $q('#dtlg').innerHTML = (mode === 'fc' ? `<b>${sh[2]}</b><span class="dt-ramp" style="background:linear-gradient(90deg,${sh[3].map(s => s[1]).join(',')})"></span><span class="dt-rl">${sh[3].map(s => `<i>${s[0]}</i>`).join('')}</span>` : '') + '<span><i class="tl"></i>Path of a disturbance</span>' + (v.s && v.s.path && mode === 'fc' ? '<span><i class="al"></i>Route of the air to Kashmir</span>' : '');
    if (!mready) return;
    const vis = (id, on) => M.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    vis('sat', mode === 'sat' && !!S[2]); vis('shade', mode === 'fc'); vis('hgt', mode === 'fc' && !!lines); vis('air', mode === 'fc'); ['rain', 'snow', 'sst'].forEach(i => vis(i, mode === 'sat' && sat === i));
    if (mode === 'sat' && S[2]) {
      const key = want = S[2] + t; $q('#dtbusy').hidden = false; $q('#dtbusy').textContent = 'Loading picture…';
      pic(S[2], t).then(u => { if (want !== key || mode !== 'sat') return; M.getSource('sat').updateImage({ url: u, coordinates: BOXC }); $q('#dtbusy').hidden = true }).catch(() => { if (want === key) $q('#dtbusy').textContent = 'This picture is not available. Try another time.' });
    } else { want = ''; $q('#dtbusy').hidden = true }
    if (mode === 'fc') { M.getSource('shade').updateImage({ url: shadeURL(shade, t), coordinates: BOXC }); if (lines) M.getSource('hgt').setData(contours(t)); M.getSource('air').setData(v.s && v.s.path ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: v.s.path } } : FC0) }
    marks.forEach(m => m.remove()); marks = []; const feats = [];
    D.tracks.forEach((R, i) => {
      const p = posAt(R, t), on = i === hi; if (!p && !on) return;
      feats.push({ type: 'Feature', properties: { hi: on }, geometry: { type: 'LineString', coordinates: R.pts.map(q => [q[1], q[2]]) } });
      if (!p) return; const e = document.createElement('span'); e.className = 'dt-mk' + (on ? ' hi' : ''); e.textContent = letter(i); e.style.setProperty('--s', Math.round(18 + Math.min(12, p[2]) * 1.4) + 'px'); e.title = `Disturbance ${letter(i)}: ${strength(p[2]).toLowerCase()}, over ${area(p[0], p[1])}`;
      marks.push(new maplibregl.Marker({ element: e }).setLngLat([p[0], p[1]]).addTo(M));
    });
    M.getSource('trk').setData({ type: 'FeatureCollection', features: feats });
  }
  function stop() { clearInterval(playT); playT = 0; const b = el && $q('#dtplay'); if (b) { b.textContent = '▶'; b.setAttribute('aria-label', 'Play') } }
  async function play() {
    if (playT) return stop();
    const T = times(), b = $q('#dtplay'); b.textContent = '❚❚'; b.setAttribute('aria-label', 'Pause'); playT = -1;
    if (mode === 'sat' && live()) {            // fetch the pictures first, a few at a time, so the film does not stutter
      const ly = SAT.find(s => s[0] === sat)[2], L = [...T], was = sat; let n = 0; want = 'film'; $q('#dtbusy').hidden = false;
      await Promise.all(Array.from({ length: 4 }, async () => { while (L.length && playT) { await pic(ly, L.pop()).catch(() => { }); if (playT) $q('#dtbusy').textContent = `Loading film ${++n} of ${T.length}…` } }));
      if (!playT || mode !== 'sat' || sat !== was) return;
    }
    if (k >= times().length - 1) k = -1;
    clearInterval(playT); playT = setInterval(() => { if (H.view !== 'disturb') return stop(); const n = times().length; if (k >= n - 1) return stop(); k++; draw() }, mode === 'sat' ? 450 : 550);
  }

  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.mode) { stop(); mode = d.mode; k = mode === 'sat' ? 1e9 : 0; draw() }
    else if (d.ly) { if (d.ly === 'lines') lines = +!lines; else if (mode === 'sat') { stop(); const was = live(); sat = d.ly; if (!was || !live()) k = 1e9 } else shade = d.ly; draw() }
    else if (d.pl) { place = d.pl; el.querySelectorAll('[data-pl]').forEach(x => x.setAttribute('aria-pressed', x.dataset.pl === place)); $q('#dtdays').innerHTML = daysHTML(); fit() }
    else if (d.fold) fold(d.fold);
    else if (d.to) goTo(d.to);
    else if (d.track) {
      stop(); focus = +d.track; mode = 'fc'; const T = fcTimes(), P = D.tracks[focus].pts, a = tOf(P[0][0]); k = Math.max(0, T.findIndex(t => t >= a)); draw();
      goTo('map');
    } else if (b.id === 'dtplay') play();
  }
  function mount() {
    if (!el) {
      el = document.getElementById('dtroot'); el.addEventListener('click', onClick);
      el.addEventListener('input', e => { if (e.target.id === 'dtr') { stop(); k = +e.target.value; draw() } });
      // tabbing into the hidden part of a folded section opens it
      el.addEventListener('focusin', e => { const p = e.target.closest('.dt-sec:not(.open):not(.small) .dt-peek'); if (p && e.target.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom + 2) fold(p.closest('.dt-sec').dataset.sec, true) });
      new ResizeObserver(() => fit()).observe(el);
      setInterval(() => { if (H.view === 'disturb' && !document.hidden && !playT) refresh() }, 10 * 6e4);
    }
    if (!D) el.innerHTML = '<p class="dt-wait">Reading the sky from Greece to Tibet…</p>';
    return refresh(true);
  }
  // rebuild the page only when there is a new analysis; otherwise just move the satellite picture on
  async function refresh(first) {
    await load(); if (H.view !== 'disturb') return;
    if (failed) { el.innerHTML = '<p class="dt-wait">The tracker data could not be loaded. Check your connection and open this page again.</p>'; return }
    const stamp = D.at + (N ? N.at : 0);
    if (stamp !== builtFor) {
      stop(); if (M) { marks = []; M.remove(); M = null; mready = false } focus = null; el.classList.remove('dt-mapok');
      if (first) k = 1e9; builtFor = stamp; el.innerHTML = html(); $q('#dtdays').innerHTML = daysHTML(); draw(); fit();
      loadML().then(() => { if (!M) initMap() }).catch(() => { $q('.dt-mload').textContent = 'The map could not be loaded. The analysis below still works.' });
    } else { if (mode === 'sat' && k >= times().length - 2) k = 1e9; draw(); if (M) M.resize() }
  }
  return { mount, card };
} };
