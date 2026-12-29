/* ChinarNet disturbance tracker, robot side (run by .github/workflows/update.yml; shown at #/disturb by disturb.js).
   Writes two files:
     disturb.json      every 6 hours: the forecast grid, the disturbances found and followed in it, wet spells for Kashmir,
                       forecast centres side by side, how reliable the forecast has been, and the world climate signals
     disturb-now.json  every run: official warnings, weather stations on the path of disturbances, cyclones
   Only free, keyless sources. A source that fails is left out and named in "errors"; the rest still works. */

const GRID = { lon0: 20, lat0: 15, d: 2.5, nx: 29, ny: 15 };           // Mediterranean to Tibet, Arabian Sea to Kazakhstan
const H6 = 6 * 36e5, DAY = 864e5, IST = 5.5 * 36e5;
export const PLACES = [
  ['valley', 'Srinagar and the valley', 34.08, 74.80], ['gulmarg', 'Gulmarg and Pir Panjal', 34.05, 74.38],
  ['zojila', 'Zojila and Drass', 34.43, 75.76], ['banihal', 'Banihal and Ramban', 33.30, 75.20],
  ['jammu', 'Jammu', 32.73, 74.86], ['leh', 'Leh', 34.16, 77.58]
];
const MODELS = [
  ['ecmwf_ifs025', 'ECMWF', 'Europe'], ['ecmwf_aifs025_single', 'ECMWF AI', 'Europe'], ['gfs_seamless', 'NOAA GFS', 'USA'], ['icon_seamless', 'DWD ICON', 'Germany'],
  ['ukmo_seamless', 'Met Office', 'UK'], ['gem_seamless', 'GEM', 'Canada'], ['jma_seamless', 'JMA', 'Japan'], ['cma_grapes_global', 'CMA', 'China']
];
// stations west to east, the way disturbances travel
const STATIONS = [['OIIE', 'Tehran'], ['OIMM', 'Mashhad'], ['OPQT', 'Quetta'], ['OAKB', 'Kabul'], ['UTDD', 'Dushanbe'], ['OPPS', 'Peshawar'], ['OPIS', 'Islamabad'], ['VISR', 'Srinagar'], ['VIJU', 'Jammu'], ['VILH', 'Leh']];

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, as = 'json') {
  let err;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r[as]();
      err = new Error(`${new URL(url).hostname} ${r.status}`);
      if (r.status === 429) { await sleep(62000); continue }
      if (r.status < 500) break;
    } catch (e) { err = new Error(`${new URL(url).hostname}: ${e.message}`) }
    await sleep(3000);
  }
  throw err;
}
const arr = x => Array.isArray(x) ? x : [x];
const utc = s => Date.parse(s + 'Z');
const r1 = v => v == null || !isFinite(v) ? null : Math.round(v * 10) / 10;
const quant = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l) };
const istDay = t => new Date(t + IST).toISOString().slice(0, 10);

/* ---------- 1. the forecast grid (ECMWF through Open-Meteo) ---------- */
async function loadGrid() {
  const { lon0, lat0, d, nx, ny } = GRID, pts = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push([lat0 + j * d, lon0 + i * d]);
  const V = ['geopotential_height_500hPa', 'wind_speed_500hPa', 'wind_direction_500hPa', 'wind_speed_300hPa', 'wind_direction_300hPa', 'wind_speed_700hPa', 'wind_direction_700hPa', 'total_column_integrated_water_vapour', 'precipitation'];
  const out = [];
  for (let k = 0; k < pts.length; k += 87) {
    const b = pts.slice(k, k + 87);
    out.push(...arr(await get(`https://api.open-meteo.com/v1/forecast?latitude=${b.map(p => p[0])}&longitude=${b.map(p => p[1])}&hourly=${V}&models=ecmwf_ifs025&past_days=2&forecast_days=8&temporal_resolution=hourly_6&wind_speed_unit=ms`)));
  }
  let times = out[0].hourly.time.map(utc);
  // stop where the model run ends
  let n = times.length; while (n && out[0].hourly.geopotential_height_500hPa[n - 1] == null) n--;
  times = times.slice(0, n);
  const F = {}, N = nx * ny; for (const k of ['z', 'u5', 'v5', 'u3', 'v3', 'u7', 'v7', 'w', 'r']) F[k] = Array.from({ length: n }, () => new Float32Array(N));
  out.forEach((o, p) => {
    const h = o.hourly, uv = (sp, di) => { const a = di * Math.PI / 180; return [-sp * Math.sin(a), -sp * Math.cos(a)] };
    for (let t = 0; t < n; t++) {
      F.z[t][p] = h[V[0]][t];
      [F.u5[t][p], F.v5[t][p]] = uv(h[V[1]][t], h[V[2]][t]);
      [F.u3[t][p], F.v3[t][p]] = uv(h[V[3]][t], h[V[4]][t]);
      [F.u7[t][p], F.v7[t][p]] = uv(h[V[5]][t], h[V[6]][t]);
      F.w[t][p] = h[V[7]][t] || 0; F.r[t][p] = h[V[8]][t] || 0;
    }
  });
  if (n < 20) throw new Error('forecast grid too short');
  return { times, F };
}

/* ---------- 2. find the spinning troughs and follow them ----------
   Western disturbances are troughs carried by the jet stream. As in the research on tracking them (Hunt and others, 2018), we look for
   peaks of spin (relative vorticity) in the upper air, here the mean of 500 and 300 hPa, and join the peaks from one time to the next. */
const at = (i, j) => j * GRID.nx + i;
const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) };
export function spin(u5, v5, u3, v3) {
  const { nx, ny, d, lat0 } = GRID, R = 6371000, rad = Math.PI / 180, raw = new Float32Array(nx * ny), out = new Float32Array(nx * ny);
  const u = p => (u5[p] + u3[p]) / 2, v = p => (v5[p] + v3[p]) / 2;
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const la = (lat0 + j * d) * rad, dx = 2 * d * rad * R * Math.cos(la), dy = 2 * d * rad * R;
    raw[at(i, j)] = ((v(at(i + 1, j)) - v(at(i - 1, j))) / dx - (u(at(i, j + 1)) - u(at(i, j - 1))) / dy + u(at(i, j)) * Math.tan(la) / R) * 1e5;
  }
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {      // light smoothing
    let s = 0, w = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = (2 - Math.abs(a)) * (2 - Math.abs(b)); s += raw[at(i + a, j + b)] * c; w += c }
    out[at(i, j)] = s / w;
  }
  return out;
}
function peaks(sp) {
  const { nx, ny, d, lon0, lat0 } = GRID, L = [];
  for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) {
    const c = sp[at(i, j)], la = lat0 + j * d; if (c < 2.2 || la < 22.5 || la > 45) continue;
    let top = true; for (let b = -1; b <= 1 && top; b++) for (let a = -1; a <= 1; a++) if ((a || b) && sp[at(i + a, j + b)] > c) { top = false; break }
    if (!top) continue;
    const off = (l, r) => { const q = l - 2 * c + r; return q < 0 ? Math.max(-.5, Math.min(.5, .5 * (l - r) / q)) : 0 };
    L.push({ lo: lon0 + (i + off(sp[at(i - 1, j)], sp[at(i + 1, j)])) * d, la: la + off(sp[at(i, j - 1)], sp[at(i, j + 1)]) * d, s: c });
  }
  return L;
}
export function track(times, F) {
  const live = [], done = [];
  times.forEach((t, k) => {
    const P = peaks(spin(F.u5[k], F.v5[k], F.u3[k], F.v3[k])), pairs = [];
    live.forEach((T, ti) => {
      const a = T[T.length - 1], b = T[T.length - 2], gap = k - a.k;
      const vx = b ? (a.lo - b.lo) / (a.k - b.k) : 2.2, vy = b ? (a.la - b.la) / (a.k - b.k) : 0;      // where it should be now
      const g = [a.lo + Math.max(-1, Math.min(6, .6 * vx + .9)) * gap, a.la + Math.max(-2.5, Math.min(2.5, .6 * vy)) * gap];
      P.forEach((p, pi) => { const D = km(g, [p.lo, p.la]); if (D < 520 + 150 * (gap - 1)) pairs.push([D + 60 * Math.abs(p.s - a.s), ti, pi]) });
    });
    const uT = new Set(), uP = new Set();
    pairs.sort((x, y) => x[0] - y[0]).forEach(([, ti, pi]) => { if (uT.has(ti) || uP.has(pi)) return; uT.add(ti); uP.add(pi); live[ti].push({ ...P[pi], k, t }) });
    P.forEach((p, pi) => { if (!uP.has(pi)) live.push([{ ...p, k, t }]) });
    for (let i = live.length - 1; i >= 0; i--) if (k - live[i][live[i].length - 1].k >= 2) done.push(...live.splice(i, 1));
  });
  done.push(...live);
  return done.filter(T => T.length >= 5 && T[T.length - 1].lo - T[0].lo > 5 && Math.max(...T.map(p => p.s)) >= 3)
    .map(T => ({ pts: T.map(p => [Math.round((p.t - times[0]) / H6), r1(p.lo), r1(p.la), r1(p.s)]), max: r1(Math.max(...T.map(p => p.s))) }))
    .sort((a, b) => a.pts[0][0] - b.pts[0][0]);
}

/* the air's route to Kashmir: follow the wind at about 3 km (700 hPa) backwards from the valley */
function sample(f, lo, la) {
  const { lon0, lat0, d, nx, ny } = GRID, x = (lo - lon0) / d, y = (la - lat0) / d; if (x < 0 || y < 0 || x > nx - 1 || y > ny - 1) return null;
  const i = Math.min(nx - 2, Math.floor(x)), j = Math.min(ny - 2, Math.floor(y)), a = x - i, b = y - j;
  return (f[at(i, j)] * (1 - a) + f[at(i + 1, j)] * a) * (1 - b) + (f[at(i, j + 1)] * (1 - a) + f[at(i + 1, j + 1)] * a) * b;
}
const SEAS = [['the Arabian Sea', 56, 74, 15, 25.5], ['the Persian Gulf', 47, 56, 23.5, 30.5], ['the Red Sea', 34, 44, 15, 28], ['the Mediterranean', 20, 36, 30, 41], ['the Caspian Sea', 47, 55, 36.5, 47], ['the Black Sea', 28, 42, 41, 47]];
function backPath(times, F, tEnd) {
  let lo = 74.5, la = 33.5, t = tEnd; const path = [[lo, la]], over = [];
  for (let s = 0; s < 32; s++) {                                        // 4 days, 3 hours at a time
    const x = (t - times[0]) / H6, k = Math.floor(x), f = x - k; if (k < 0 || k + 1 >= times.length) break;
    const mix = q => { const a = sample(F[q][k], lo, la), b = sample(F[q][k + 1], lo, la); return a == null || b == null ? null : a * (1 - f) + b * f };
    const u = mix('u7'), v = mix('v7'); if (u == null) break;
    lo -= u * 10800 / (111320 * Math.cos(la * Math.PI / 180)); la -= v * 10800 / 111320; t -= 108e5;
    if (sample(F.w[k], lo, la) == null) break;
    path.push([r1(lo), r1(la)]);
    const q = SEAS.find(q => lo >= q[1] && lo <= q[2] && la >= q[3] && la <= q[4]); if (q && !over.includes(q[0])) over.push(q[0]);
  }
  return { path, over };
}

/* ---------- 3. Kashmir: the many-run forecast, wet spells, the centres side by side ---------- */
async function loadEnsemble() {
  const q = `latitude=${PLACES.map(p => p[2])}&longitude=${PLACES.map(p => p[3])}&hourly=precipitation&models=ecmwf_ifs025,gfs025,icon_global&forecast_days=10&temporal_resolution=hourly_6`;
  const R = arr(await get('https://ensemble-api.open-meteo.com/v1/ensemble?' + q));
  const times = R[0].hourly.time.map(utc);
  const mem = R.map(o => Object.keys(o.hourly).filter(k => k.startsWith('precipitation')).map(k => o.hourly[k]).filter(a => a.some(v => v != null)));
  return { times, mem };
}
function places(E, now) {
  const today = istDay(now);
  // rain at time T fell in the 6 hours before it
  const dayOf = E.times.map(t => istDay(t - 3 * 36e5)), days = [...new Set(dayOf)].filter(d => d >= today).slice(0, 9);
  return PLACES.map(([id, name], p) => ({
    id, name, days: days.map(d => {
      const ix = dayOf.map((x, i) => x === d ? i : -1).filter(i => i >= 0);
      const s = E.mem[p].filter(m => ix.every(i => m[i] != null)).map(m => ix.reduce((a, i) => a + m[i], 0));
      if (s.length < 20 || ix.length < 4 && d !== today) return null;
      const pr = x => Math.round(100 * s.filter(v => v >= x).length / s.length);
      return { d, n: s.length, mid: r1(quant(s, .5)), lo: r1(quant(s, .1)), hi: r1(quant(s, .9)), p1: pr(1), p10: pr(10), p25: pr(25) };
    }).filter(Boolean)
  }));
}
export function spells(E, now) {
  const use = [0, 1, 2], P = E.times.map((t, i) => {                       // chance of a wet 6 hours, mean of the three Kashmir places
    const f = use.map(p => { const v = E.mem[p].map(m => m[i]).filter(x => x != null); return v.length >= 20 ? v.filter(x => x >= .5).length / v.length : 0 });
    return f.reduce((a, b) => a + b, 0) / f.length;
  });
  const S = []; let c = null;
  P.forEach((p, i) => {
    if (E.times[i] <= now) return;
    if (p >= .35) { if (c && i - c.b <= 2) c.b = i; else S.push(c = { a: i, b: i }) }
  });
  const sure = S.map(s => {
    const totals = PLACES.map(([id], p) => { const v = E.mem[p].map(m => m.slice(s.a, s.b + 1)).filter(m => m.every(x => x != null)).map(m => m.reduce((a, b) => a + b, 0)); return { id, mid: r1(quant(v, .5)), lo: r1(quant(v, .1)), hi: r1(quant(v, .9)) } });
    const mm = use.reduce((a, p) => a + (totals[p].mid || 0), 0) / 3;
    let pk = s.a; for (let i = s.a; i <= s.b; i++) if (P[i] > P[pk]) pk = i;
    return { from: E.times[s.a] - H6, to: E.times[s.b], peak: E.times[pk] - H6 / 2, chance: Math.round(P[pk] * 100), mm: r1(mm), grade: mm < 4 ? 'weak' : mm < 20 ? 'moderate' : mm < 50 ? 'strong' : 'very strong', totals };
  }).filter(s => s.mm >= 1);
  return { spells: sure, prob: E.times.map((t, i) => [t, Math.round(P[i] * 100)]).filter(x => x[0] > now) };
}
async function loadModels() {
  const R = await get(`https://api.open-meteo.com/v1/forecast?latitude=34.08&longitude=74.8&daily=precipitation_sum,snowfall_sum&forecast_days=8&timezone=Asia/Kolkata&models=${MODELS.map(m => m[0])}`);
  return { days: R.daily.time, rows: MODELS.map(([k, n, c]) => ({ n, c, mm: (R.daily['precipitation_sum_' + k] || []).map(r1), snow: (a => a.some(v => v > 0) ? a.map(r1) : null)(R.daily['snowfall_sum_' + k] || []) })).filter(m => m.mm.some(v => v != null)) };
}
async function loadFreezing() {
  const R = await get('https://api.open-meteo.com/v1/forecast?latitude=34.08&longitude=74.8&hourly=freezing_level_height&forecast_days=9&past_days=2&temporal_resolution=hourly_6');
  return R.hourly.time.map((t, i) => [utc(t), R.hourly.freezing_level_height[i]]).filter(x => x[1] != null).map(([t, v]) => [t, Math.round(v / 10) * 10]);
}
/* how good has the forecast been? What ECMWF said 1 to 5 days before, against what its own later runs then showed */
async function loadRecord(now) {
  const L = [1, 2, 3, 4, 5], R = await get(`https://previous-runs-api.open-meteo.com/v1/forecast?latitude=34.08&longitude=74.8&hourly=precipitation,${L.map(l => 'precipitation_previous_day' + l)}&models=ecmwf_ifs025&past_days=90&forecast_days=1&timezone=Asia/Kolkata`);
  const h = R.hourly, today = istDay(now), sum = k => { const o = {}; h.time.forEach((t, i) => { const d = t.slice(0, 10); if (d < today && h[k][i] != null) (o[d] = o[d] || []).push(h[k][i]) }); return o };
  const T = sum('precipitation'), out = [], add = a => a.reduce((x, y) => x + y, 0); let wetDays = 0;
  for (const l of L) {
    const S = sum('precipitation_previous_day' + l); let hit = 0, wet = 0, said = 0, n = 0;
    for (const d in T) { if (T[d].length < 24 || !S[d] || S[d].length < 24) continue; n++; const w = add(T[d]) >= 2, s = add(S[d]) >= 2; if (w) wet++; if (s) said++; if (w && s) hit++ }
    if (n > 30) { out.push({ lead: l, days: n, wet, said, hit }); wetDays = Math.max(wetDays, wet) }
  }
  return out;
}

/* ---------- 4. world climate signals (NOAA) ---------- */
export function readIndexForecast(csv) {                               // lead,time,index,valid_time
  const by = {}; csv.trim().split('\n').slice(1).forEach(l => { const [a, t, v] = l.split(','); if (isFinite(+v) && v) (by[t] = by[t] || {})[+a] = +v });
  const t = Object.keys(by).filter(t => Object.keys(by[t]).length >= 14).sort().pop(); if (!t) throw new Error('index forecast empty');
  const b = by[t], mean = (x, y) => { const v = []; for (let i = x; i <= y; i++) if (i in b) v.push(b[i]); return Math.round(100 * v.reduce((p, q) => p + q, 0) / v.length) / 100 };
  return { date: t, now: Math.round(b[0] * 100) / 100, week1: mean(1, 7), week2: mean(8, 14) };
}
export function readNino(txt) {
  const l = txt.trim().split('\n').filter(x => /^\s*\d\d[A-Z]{3}\d{4}/.test(x)).pop(), m = [...l.trim().slice(9).matchAll(/(\d+\.\d)\s*(-?\d+\.\d)/g)];
  return { date: l.trim().slice(0, 9), v: +m[2][2] };
}
export function readMjo(txt) {                                         // ROMI: RMM1 is like PC2, RMM2 like minus PC1
  const f = txt.trim().split('\n').pop().trim().split(/\s+/).map(Number), x = f[5], y = -f[4];
  const a = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  return { date: `${f[0]}-${String(f[1]).padStart(2, '0')}-${String(f[2]).padStart(2, '0')}`, phase: (Math.floor(a / 45) + 4) % 8 + 1, amp: Math.round(f[6] * 100) / 100 };
}

/* ---------- put disturb.json together ---------- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s) };
export async function collect(now = Date.now()) {
  const errors = [], tryIt = async (n, f) => { try { return await f() } catch (e) { errors.push(`${n}: ${e.message}`); return null } };
  const { times, F } = await loadGrid(), nT = times.length, N = GRID.nx * GRID.ny;      // without the grid there is nothing to show: let it fail
  const tracks = track(times, F);
  const pack = f => { const o = new Uint8Array(nT * N); for (let t = 0; t < nT; t++) for (let p = 0; p < N; p++) o[t * N + p] = Math.max(0, Math.min(255, Math.round(f(t, p)))); return b64(o) };
  const grid = {
    ...GRID, t0: times[0], n: nT,
    z: pack((t, p) => (F.z[t][p] - 4800) / 5), j: pack((t, p) => Math.hypot(F.u3[t][p], F.v3[t][p]) * 2),
    w: pack((t, p) => F.w[t][p] * 3), r: pack((t, p) => Math.sqrt(F.r[t][p]) * 25)
  };
  // over Kashmir, hour by hour: moisture, the jet above, wind from the south-west at 3 km
  const over = times.map((t, k) => {
    let jet = 0; for (let la = 27.5; la <= 40; la += 2.5) for (let lo = 70; lo <= 77.5; lo += 2.5) jet = Math.max(jet, Math.hypot(sample(F.u3[k], lo, la), sample(F.v3[k], lo, la)));
    return [Math.max(...[[72.5, 32.5], [75, 32.5], [72.5, 35], [75, 35]].map(([a, b]) => r1(sample(F.w[k], a, b)))), Math.round(jet * 3.6), Math.round(3.6 * (sample(F.u7[k], 74, 33.5) + sample(F.v7[k], 74, 33.5)) / Math.SQRT2)];
  });
  const E = await tryIt('Many-run forecast', loadEnsemble);
  let sp = { spells: [], prob: [] }, pl = [];
  if (E) {
    sp = spells(E, now); pl = places(E, now);
    for (const s of sp.spells) {
      // the trough nearest to the west of (or over) Kashmir while it is wet
      const near = {}; tracks.forEach((T, i) => T.pts.forEach(([k, lo, la, st]) => {
        const t = times[0] + k * H6; if (t < s.from - H6 || t > s.to + H6 || lo < 58 || lo > 80 || la < 24 || la > 43) return;
        near[i] = Math.max(near[i] || 0, st * Math.exp(-km([lo, la], [71, 34]) / 900 - Math.abs(t - s.peak) / DAY));     // near in place and in time
      }));
      const rank = Object.entries(near).filter(x => x[1] > .9).sort((a, b) => b[1] - a[1]).map(x => +x[0]);
      s.track = rank.length ? rank[0] : null; s.also = rank.slice(1, 3);
      if (s.peak < times[nT - 1]) { const b = backPath(times, F, s.peak); s.path = b.path; s.seas = b.over }
    }
  }
  const T = u => get(u, 'text');
  const [models, freezing, record, nao, ao, nino, mjo] = await Promise.all([
    tryIt('Forecast centres', loadModels), tryIt('Freezing level', loadFreezing), tryIt('Track record', () => loadRecord(now)),
    tryIt('NAO', async () => readIndexForecast(await T('https://ftp.cpc.ncep.noaa.gov/cwlinks/norm.daily.nao.gfs.z500.120days.csv'))),
    tryIt('AO', async () => readIndexForecast(await T('https://ftp.cpc.ncep.noaa.gov/cwlinks/norm.daily.ao.gfs.z1000.120days.csv'))),
    tryIt('El Niño', async () => readNino(await T('https://www.cpc.ncep.noaa.gov/data/indices/wksst9120.for'))),
    tryIt('MJO', async () => readMjo(await T('https://psl.noaa.gov/mjo/mjoindex/romi.cpcolr.1x.txt')))
  ]);
  return { at: now, grid, tracks, over, spells: sp.spells, prob: sp.prob, members: E ? E.mem[0].length : 0, places: pl, models, freezing, record, climate: { nao, ao, nino, mjo }, errors };
}

/* ---------- disturb-now.json: warnings, stations, cyclones ---------- */
const istTime = s => { const m = /(\w{3}) (\d{1,2}) (\d\d:\d\d:\d\d) IST (\d{4})/.exec(s || ''); return m ? Date.parse(`${m[2]} ${m[1]} ${m[4]} ${m[3]} +0530`) : null };
export async function collectNow(now = Date.now()) {
  const errors = [], tryIt = async (n, f) => { try { return await f() } catch (e) { errors.push(`${n}: ${e.message}`); return null } };
  const [warnings, stations, cyclones] = await Promise.all([
    tryIt('NDMA SACHET', async () => (await get('https://sachet.ndma.gov.in/cap_public_website/FetchAllAlertDetails'))
      .filter(a => /jammu|kashmir|ladakh|srinagar/i.test(`${a.alert_source} ${a.area_description}`))
      .map(a => ({ type: a.disaster_type, area: a.area_description, level: a.severity, colour: a.severity_color, from: istTime(a.effective_start_time), to: istTime(a.effective_end_time), text: String(a.warning_message || '').slice(0, 600), lang: a.actual_lang, by: a.alert_source }))
      .filter(a => !a.to || a.to > now).slice(0, 12)),
    tryIt('Airport stations', async () => {
      const R = await get(`https://aviationweather.gov/api/data/metar?ids=${STATIONS.map(s => s[0])}&format=json&hours=7`);
      return STATIONS.map(([id, name]) => {
        const L = R.filter(m => m.icaoId === id && m.obsTime).sort((a, b) => b.obsTime - a.obsTime), a = L[0]; if (!a) return null;
        const old = L.filter(m => m.altim && a.obsTime - m.obsTime >= 2.5 * 3600).sort((x, y) => Math.abs(a.obsTime - x.obsTime - 10800) - Math.abs(a.obsTime - y.obsTime - 10800))[0];
        return { name, t: a.obsTime * 1000, temp: a.temp, p: a.altim ? Math.round(a.altim) : null, dp: old && a.altim ? Math.round((a.altim - old.altim) * 10800 / (a.obsTime - old.obsTime)) : null, wind: a.wspd == null ? null : Math.round(a.wspd * 1.852), wx: a.wxString || '', cover: a.cover || '' };
      }).filter(Boolean);
    }),
    tryIt('GDACS cyclones', async () => ((await get('https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=Green;Orange;Red')).features || [])
      .filter(f => { const [lo, la] = f.geometry.coordinates; return String(f.properties.iscurrent) === 'true' && lo > 45 && lo < 100 && la > 0 && la < 32 })
      .map(f => ({ name: f.properties.name, level: f.properties.alertlevel, lo: f.geometry.coordinates[0], la: f.geometry.coordinates[1] })).slice(0, 4))
  ]);
  return { at: now, warnings, stations, cyclones, errors };
}

/* ---------- run by the robot ---------- */
if (typeof process !== 'undefined' && process.argv && /disturb\.mjs$/.test(process.argv[1] || '')) {
  const fs = await import('node:fs');
  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } };
  const cur = await collectNow(), was = read('disturb-now.json');
  // a source that is down for a moment keeps its last answer for up to 3 hours
  if (was) for (const k of ['warnings', 'stations', 'cyclones']) if (!cur[k] && was[k] && Date.now() - (was.since && was.since[k] || was.at) < 3 * 36e5) { cur[k] = was[k]; (cur.since = cur.since || {})[k] = was.since && was.since[k] || was.at }
  if (cur.warnings) cur.warnings = cur.warnings.filter(a => !a.to || a.to > Date.now());
  fs.writeFileSync('disturb-now.json', JSON.stringify(cur));
  console.log(`Now: ${(cur.warnings || []).length} warnings, ${(cur.stations || []).length} stations. ${cur.errors.join('; ')}`);
  const old = read('disturb.json');
  if (old && Date.now() - old.at < 5.6 * 36e5) console.log('Tracker: still fresh.');
  else {
    const o = await collect(), prev = old && Date.now() - old.at < 2 * DAY ? old : null;
    if (prev) { for (const k of ['models', 'freezing', 'record']) if (!o[k]) o[k] = prev[k]; for (const k in o.climate) if (!o.climate[k]) o.climate[k] = prev.climate[k] }
    fs.writeFileSync('disturb.json', JSON.stringify(o));
    console.log(`Tracker: ${o.tracks.length} disturbances, ${o.spells.length} wet spells. ${o.errors.join('; ')}`);
  }
}
