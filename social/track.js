/* ChinarNet forecast map reel (about 40 s): a disturbance's way to Kashmir, drawn from the disturbance tracker's own forecast grid.
   Loaded by social/render.html for a spec with "track" (trackBrief() in lib.mjs), "grid" (disturb.json) and "base" (NASA Blue Marble, no borders).
   Scenes: the peak over Kashmir, the journey hour by hour with the chance below, the chance place by place, how many runs and centres agree,
   and how often such forecasts came true. Every frame depends only on t. Uses render.html's helpers (g, glass, brand, fitHead ...). */
window.TRK = (() => {
  const HR = 36e5, H6 = 6 * HR, DAY = 24 * HR, IST = 5.5 * HR, KA = [74.8, 34.1], AY = 1.19;       // AY: a degree north is longer than a degree east
  const BASE = { w: 8, e: 98, s: -12, n: 66 }, ORANGE = '#ff9a5c', TEAL = '#5fd9c0', BLUE = '#9fdcff';
  const S = [{ k: 'hook', t0: 1.12, t1: 6 }, { k: 'way', t0: 6, t1: 20 }, { k: 'places', t0: 20, t1: 25.8 }, { k: 'sure', t0: 25.8, t1: 31.4 }, { k: 'record', t0: 31.4, t1: 37.05 }];
  const OUT = 37, D = 41.5;
  const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const ist = t => new Date(t + IST), part = h => h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
  const clock = t => { const h = ist(t).getUTCHours(), d = ist(h < 5 ? t - 6 * HR : t); return [`${DN[d.getUTCDay()]} ${part(h)}`, `${d.getUTCDate()} ${MN[d.getUTCMonth()]}`] };
  let T, G, base, H = {}, cams = [], t0, t1;

  /* ---------- the forecast grid ---------- */
  const unb = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u };
  const Q = 8;                                                                       // finer steps inside each 2.5 degree cell
  function field(key, time) {
    // rain at a time fell in the 6 hours before it, so its middle is 3 hours earlier
    const x = Math.max(0, Math.min(G.n - 1, (time + (key === 'r' ? 3 * HR : 0) - G.t0) / H6)), a = Math.floor(x), b = Math.min(G.n - 1, a + 1), f = x - a, N = G.nx * G.ny, src = G[key];
    const v = i => src[a * N + i] * (1 - f) + src[b * N + i] * f, ci = (q, m) => Math.max(0, Math.min(m, q)), NX = (G.nx - 1) * Q + 1, NY = (G.ny - 1) * Q + 1;
    const cr = (p, q, r, s, u) => q + .5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p)));
    const mid = new Float32Array(NX * G.ny), out = new Float32Array(NX * NY);
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < NX; i++) { const p = i / Q, q = Math.floor(p), h = c => v(j * G.nx + ci(q + c, G.nx - 1)); mid[j * NX + i] = cr(h(-1), h(0), h(1), h(2), p - q) }
    for (let j = 0; j < NY; j++) { const p = j / Q, q = Math.floor(p); for (let i = 0; i < NX; i++) { const h = c => mid[ci(q + c, G.ny - 1) * NX + i]; out[j * NX + i] = cr(h(-1), h(0), h(1), h(2), p - q) } }
    const cv = { z: v => v * 5 + 4800, w: v => v / 3, r: v => (Math.max(0, v) / 25) ** 2 }[key];
    for (let i = 0; i < out.length; i++) out[i] = cv(out[i]);
    return { v: out, NX, NY };
  }
  const RAMP = { w: [[10, 10, 79, 74, 0], [16, 12, 122, 110, .34], [26, 0, 168, 136, .5], [45, 95, 217, 192, .6]], r: [[.4, 20, 70, 160, 0], [1, 24, 84, 180, .55], [3, 38, 116, 222, .8], [7, 84, 165, 246, .9], [14, 157, 200, 247, .93], [35, 255, 255, 255, .97]] };
  const SHC = {};
  function shadeOn(key, time, al) {
    const F = field(key, time), R_ = RAMP[key], c = SHC[key] || (SHC[key] = document.createElement('canvas')); c.width = F.NX; c.height = F.NY;
    const x = c.getContext('2d'), I = x.createImageData(F.NX, F.NY);
    for (let j = 0; j < F.NY; j++) for (let i = 0; i < F.NX; i++) {
      const z = F.v[j * F.NX + i]; if (z <= R_[0][0]) continue; let s = 1; while (s < R_.length - 1 && z > R_[s][0]) s++;
      const A = R_[s - 1], B = R_[s], f = Math.min(1, (z - A[0]) / (B[0] - A[0])), n = ((F.NY - 1 - j) * F.NX + i) * 4;
      const e = Math.min(1, Math.min(i, F.NX - 1 - i, j, F.NY - 1 - j) / 20);                        // soft at the edge of the forecast area
      for (let m = 0; m < 3; m++) I.data[n + m] = A[m + 1] + (B[m + 1] - A[m + 1]) * f; I.data[n + 3] = 255 * e * (A[4] + (B[4] - A[4]) * f);
    }
    x.putImageData(I, 0, 0); const a = P(G.lon0, G.lat0 + (G.ny - 1) * G.d), b = P(G.lon0 + (G.nx - 1) * G.d, G.lat0);
    g.save(); g.globalAlpha = al; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, a[0], a[1], b[0] - a[0], b[1] - a[1]); g.restore();
  }
  function heights(time, al) {                                                       // lines of equal height: a dip to the south is a trough
    const F = field('z', time), st = G.d / Q; g.save(); g.globalAlpha = al; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath();
    const E = 10;
    for (let j = E; j < F.NY - 1 - E; j++) for (let i = E; i < F.NX - 1 - E; i++) {
      const o = j * F.NX + i, a = F.v[o], b = F.v[o + 1], c = F.v[o + F.NX + 1], d = F.v[o + F.NX], lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
      for (let L = Math.ceil(lo / 80) * 80; L <= hi; L += 80) {
        const X = G.lon0 + i * st, Y = G.lat0 + j * st, p = [];
        if ((a > L) !== (b > L)) p.push([X + (L - a) / (b - a) * st, Y]); if ((b > L) !== (c > L)) p.push([X + st, Y + (L - b) / (c - b) * st]);
        if ((d > L) !== (c > L)) p.push([X + (L - d) / (c - d) * st, Y + st]); if ((a > L) !== (d > L)) p.push([X, Y + (L - a) / (d - a) * st]);
        for (let n = 0; n + 1 < p.length; n += 2) { const u = P(...p[n]), w = P(...p[n + 1]); g.moveTo(u[0], u[1]); g.lineTo(w[0], w[1]) }
      }
    }
    g.stroke(); g.restore();
  }

  /* ---------- camera and map ---------- */
  let cam = { lo: 55, la: 33, k: 22, y: 850 };
  const P = (lo, la) => [540 + (lo - cam.lo) * cam.k, cam.y - (la - cam.la) * cam.k * AY];
  const posAt = (L, t) => { if (!L.length || t < L[0][0] || t > L[L.length - 1][0]) return null; for (let i = 1; i < L.length; i++) if (t <= L[i][0]) { const a = L[i - 1], b = L[i], f = (t - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)] } return L[0].slice(1) };
  const held = t => posAt(T.main, Math.max(T.main[0][0], Math.min(T.main[T.main.length - 1][0], t)));
  // the disturbance on the left, Kashmir on the right, closer as it comes nearer; smoothed over a day
  function camAt(t) {
    let lo = 0, k = 0, la = 0, n = 0;
    for (let d = -12; d <= 12; d += 3) { const p = held(t + d * HR), a = Math.min(p[0], 68), sp = KA[0] - a; const kk = Math.max(20.5, Math.min(40, 800 / (sp + 4))); k += kk; lo += a + sp / 2 + 20 / kk; la += (33 * 2 + (p[1] + KA[1]) / 2) / 3; n++ }
    return { lo: lo / n, la: la / n, k: k / n, y: 810 };
  }
  function mapAt(time, { dim = 0, lines = .2 } = {}) {
    const W = RW, H_ = RH; g.fillStyle = '#04080e'; g.fillRect(0, 0, W, H_);
    const a = P(BASE.w, BASE.n), b = P(BASE.e, BASE.s); if (base) { g.imageSmoothingQuality = 'high'; g.drawImage(base, a[0], a[1], b[0] - a[0], b[1] - a[1]) }
    shadeOn('w', time, .9); shadeOn('r', time, 1); if (lines) heights(time, lines);
    if (dim) { g.fillStyle = `rgba(4,7,12,${dim})`; g.fillRect(0, 0, W, H_) }
  }
  function lab(txt, lo, la, al, o = {}) { const [x, y] = P(lo, la); if (al <= 0 || x < 70 || x > 1010 || y < 650 || y > 1200) return; g.save(); g.globalAlpha = al; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 10; g.font = `500 ${o.f || 21}px Poppins`; g.fillStyle = o.c || 'rgba(225,232,242,.85)'; spaced(txt.toUpperCase(), x, y, 2.6, 'center'); g.restore() }
  const GEO = [['Mediterranean', 29, 34], ['Caspian Sea', 51, 41.6], ['Arabian Sea', 64, 19.8], ['Tehran', 51.4, 35.7], ['Kabul', 69.2, 34.5], ['Delhi', 77.2, 28.6]];
  function names(al, avoid) { for (const [n, lo, la] of GEO) { const [x, y] = P(lo, la), d = Math.min(...avoid.map(p => Math.hypot(p[0] - x, (p[1] - y) * 1.6))); lab(n, lo, la, al * ss(110, 170, d)) } }
  function kashmir(t, al) {
    const [x, y] = P(...KA); g.save(); for (const k of [0, .5]) { const p = (t * .55 + k) % 1; g.globalAlpha = al * (1 - p) * .85; g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 12 + p * 60, 0, 7); g.stroke() }
    g.globalAlpha = al; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = RED; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
    g.shadowColor = 'rgba(0,0,0,.95)'; g.shadowBlur = 16; g.font = '700 32px Poppins'; g.fillStyle = '#fff'; spaced('KASHMIR', x, y - 32, 4, 'center'); g.restore();
  }
  function swirl(t, p, al, col = ORANGE, sc = 1) {                                      // turns anticlockwise, as they do north of the equator
    if (!p || al <= 0) return; const [x, y] = P(p[0], p[1]), r = (30 + Math.min(11, p[2]) * 4.2) * sc; g.save(); g.translate(x, y);
    const gl = g.createRadialGradient(0, 0, 4, 0, 0, r * 1.7); gl.addColorStop(0, 'rgba(255,140,70,.5)'); gl.addColorStop(1, 'rgba(255,140,70,0)'); g.globalAlpha = al; g.fillStyle = gl; g.beginPath(); g.arc(0, 0, r * 1.7, 0, 7); g.fill();
    g.rotate(-t * 1.7); g.lineCap = 'round';
    for (let a = 0; a < 3; a++) { g.rotate(Math.PI * 2 / 3); for (let i = 0; i < 15; i++) { const f = i / 15, q = f * 2.5, e = (i + 1.15) / 15 * 2.5; g.globalAlpha = al * (1 - f * .85); g.strokeStyle = i < 4 ? '#fff' : col; g.lineWidth = (8 - 5.5 * f) * sc; g.beginPath(); g.moveTo(Math.cos(q) * r * (.16 + f * .84), Math.sin(q) * r * (.16 + f * .84)); g.lineTo(Math.cos(e) * r * (.16 + (i + 1.15) / 15 * .84), Math.sin(e) * r * (.16 + (i + 1.15) / 15 * .84)); g.stroke() } }
    g.globalAlpha = al; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 7 * sc, 0, 7); g.fill(); g.restore();
  }
  function route(L, time, al, col = ORANGE) {                                          // solid behind it, dotted ahead
    if (al <= 0) return; const c = posAt(L, time), done = L.filter(p => p[0] >= t0 - DAY && p[0] <= time).map(p => P(p[1], p[2])), next = L.filter(p => p[0] > time).map(p => P(p[1], p[2]));
    if (c) { const q = P(c[0], c[1]); done.push(q); next.unshift(q) } g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col;
    if (done.length > 1) { g.globalAlpha = al * .25; g.lineWidth = 16; path(done); g.stroke(); g.globalAlpha = al * .95; g.lineWidth = 5; path(done); g.stroke() }
    if (next.length > 1) { g.globalAlpha = al * .6; g.lineWidth = 4; g.setLineDash([2, 14]); path(next); g.stroke() } g.restore();
  }
  function moisture(t, time, al) {                                                     // the air that arrives at the peak, followed back along the wind
    const A = T.path; if (!T.seas.length || A.length < 12) return; const i = Math.max(0, (T.peak - time) / (3 * HR)), a = al * ss(A.length - 2, A.length - 9, i) * (1 - ss(T.peak, T.peak + 9 * HR, time)); if (a <= 0) return;
    const f = Math.min(i, A.length - 1), n = Math.floor(f), at = [lerp(A[n][0], A[Math.min(n + 1, A.length - 1)][0], f - n), lerp(A[n][1], A[Math.min(n + 1, A.length - 1)][1], f - n)];
    const L = A.slice(Math.ceil(f)).reverse().concat([at]).map(p => P(...p)); g.save(); g.lineCap = 'round'; g.strokeStyle = TEAL; g.globalAlpha = a; g.lineWidth = 7; g.setLineDash([3, 17]); g.lineDashOffset = -t * 60; path(L); g.stroke(); g.setLineDash([]);
    const q = P(...at); g.fillStyle = TEAL; g.shadowColor = TEAL; g.shadowBlur = 26; g.beginPath(); g.arc(q[0], q[1], 13, 0, 7); g.fill(); g.restore();
    pill(`Moist air from ${T.seas[0]}`, Math.max(60, Math.min(560, q[0] - 190)), Math.min(1185, q[1] + 70), a * ss(.5, 2, i) * (q[1] < 1200 ? 1 : 0), TEAL);
  }
  function pill(txt, x, y, a, col) { if (a <= 0) return; g.save(); g.globalAlpha = a; g.font = '600 25px Poppins'; const w = g.measureText(txt).width + 40; g.fillStyle = 'rgba(8,12,18,.8)'; g.beginPath(); g.roundRect(x, y - 36, w, 52, 26); g.fill(); g.fillStyle = col; g.fillText(txt, x + 20, y - 1); g.restore(); return w }

  /* ---------- words ---------- */
  function tops(solid = .82, h = 680) { let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `rgba(3,6,10,${solid + .1})`); gr.addColorStop(.62, `rgba(3,6,10,${solid * .72})`); gr.addColorStop(1, 'rgba(3,6,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, RW, h); gr = g.createLinearGradient(0, 1150, 0, 1560); gr.addColorStop(0, 'rgba(3,6,10,0)'); gr.addColorStop(1, 'rgba(3,6,10,.88)'); g.fillStyle = gr; g.fillRect(0, 1150, RW, RH - 1150) }
  function head(k, tag, a, y0 = 330) { g.save(); g.globalAlpha = a; redTag(tag, 78, y0); g.restore(); const h = H[k]; let y = y0 + 44 + 26 + h.size; h.lines.forEach((l, j) => drawWords(l, 78, y + j * h.lh, a)); g.globalAlpha = 1; return y + (h.lines.length - 1) * h.lh }
  function para(txt, x, y, w, size, a, o = {}) { const L = layout([{ t: txt, font: `${o.wt || 400} ${size}px Poppins`, color: o.c || 'rgba(232,236,243,.92)' }], w); if (o.max && L.length > o.max) R.issue(`text too long: "${txt}"`); fits(L).forEach((l, j) => drawWords(l, x, y + j * Math.round(size * 1.42), a)); g.globalAlpha = 1; return y + L.length * Math.round(size * 1.42) }
  const probAt = t => { const L = T.prob.map(p => [p[0] - 3 * HR, p[1]]); if (t <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (t <= L[i][0]) return lerp(L[i - 1][1], L[i][1], (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1] };

  const SC = {
    hook(t, a, s) {
      const u = (t - 1.6) / (s.t1 - 1.6), time = T.peak - 15 * HR + 15 * HR * clamp(u); cam = { lo: 69.5, la: 32.6, k: 33 + 2.5 * ss(0, 1, u), y: 880 };
      mapAt(time); route(T.main, time, .9); swirl(t, held(time), 1); kashmir(t, 1); tops(.9, 860);
      const y = head('hook', `FORECAST MAP · ${clock(T.now)[1].toUpperCase()}`, a * ss(1.5, 1.9, t));
      const b = ss(2.3, 2.8, t); para(`A ${T.name} is on its way. Here is its forecast path, and how sure the forecast is.`, 78, y + 60, 900, 30, a * b, { max: 3 });
      const c = a * ss(2.7, 3.2, t); statCard(60, 1290, 470, 170, BLUE, '%', 'Chance at the peak', T.chance + '%', c); statCard(550, 1290, 470, 170, ORANGE, '›', T.days === 1 ? 'Starts' : 'Starts in', T.days < 1 ? 'today' : T.days === 1 ? 'tomorrow' : T.days + ' days', c);
    },
    way(t, a, s) {
      const u = clamp((t - s.t0 - .9) / (s.t1 - s.t0 - 1.8)), time = lerp(t0, t1, u); cam = camAt(time); mapAt(time);
      const me = posAt(T.main, time), last = T.main[T.main.length - 1][0], ma = 1 - ss(last, last + 10 * HR, time);
      T.also.forEach(L => { const p = posAt(L, time), v = p ? ss(L[0][0], L[0][0] + DAY, time) * .8 * ss(630, 700, P(p[0], p[1])[1]) : 0; if (p && time > T.from - 1.5 * DAY) { route(L, time, v * .55, '#d9b8a4'); swirl(t, p, v * .75, '#e2c3b2', .7) } });
      moisture(t, time, 1); names(.85, [P(...KA), P(...held(time))]); route(T.main, time, Math.max(.35, ma)); swirl(t, me || held(time), me ? 1 : ma); kashmir(t, 1); tops();
      // the forecast's clock
      const [d, n] = clock(time), left = (time - T.now) / DAY; g.save(); g.globalAlpha = a; redTag(left < .2 ? 'NOW' : `FORECAST · IN ${left < 1.5 ? Math.round(left * 24 / 6) * 6 + ' HOURS' : Math.round(left) + ' DAYS'}`, 78, 330);
      g.font = '700 58px Poppins'; g.fillStyle = '#fff'; g.fillText(d, 78, 446); g.font = '200 58px Outfit'; g.fillStyle = GOLD; g.fillText(n, 78, 512);
      const st = T.stages.filter(x => x.t <= time + H6 / 2).pop(); if (st) { const over = time > last + 6 * HR; g.font = '500 28px Poppins'; g.fillStyle = 'rgba(232,236,243,.92)'; g.fillText(over ? 'It has reached Kashmir' : `The disturbance is ${st.a}`, 78, 566) } g.restore();
      // the colours, explained
      g.save(); g.globalAlpha = a; g.font = '500 23px Poppins'; let lx = 78; for (const [c, n] of [['#3a8bf0', 'Rain or snow'], [TEAL, 'Moist air'], [ORANGE, 'Path']]) { g.fillStyle = c; g.beginPath(); g.arc(lx + 9, 608, 9, 0, 7); g.fill(); g.fillStyle = 'rgba(232,236,243,.9)'; g.fillText(n, lx + 28, 616); lx += 28 + g.measureText(n).width + 34 } g.restore();
      // the chance for Kashmir at that moment
      const pr = Math.round(probAt(time)), X0 = 100, X1 = 980, Y0 = 1452, Y1 = 1340, X = q => X0 + (q - t0) / (t1 - t0) * (X1 - X0), Y = v => Y0 - (Y0 - Y1) * v / 100; glass(44, 1216, 992, 292, 34, a);
      g.save(); g.globalAlpha = a; g.font = '700 25px Poppins'; g.fillStyle = GOLD; spaced('CHANCE OF RAIN OR SNOW', 78, 1266, 2.6, 'left'); g.font = '400 22px Poppins'; g.fillStyle = 'rgba(225,229,236,.8)'; g.fillText('Kashmir, in each 6 hours', 78, 1300);
      g.font = '200 92px Outfit'; g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(pr + '%', 1002, 1306); g.textAlign = 'left';
      const pts = []; for (let i = 0; i <= 110; i++) { const q = lerp(t0, t1, i / 110); pts.push([X(q), Y(probAt(q))]) }
      const area = L => { path(L); g.lineTo(L[L.length - 1][0], Y0); g.lineTo(L[0][0], Y0); g.closePath() };
      g.fillStyle = 'rgba(159,220,255,.13)'; area(pts); g.fill(); g.save(); g.beginPath(); g.rect(0, 1200, X(time), 320); g.clip(); const gr = g.createLinearGradient(0, Y1, 0, Y0); gr.addColorStop(0, 'rgba(159,220,255,.9)'); gr.addColorStop(1, 'rgba(47,107,255,.45)'); g.fillStyle = gr; area(pts); g.fill(); g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(time), Y0); g.lineTo(X(time), Y(probAt(time))); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(time), Y(probAt(time)), 9, 0, 7); g.fill();
      g.font = '600 21px Poppins'; g.fillStyle = 'rgba(230,234,241,.85)'; g.textAlign = 'center'; for (let q = Math.floor((t0 + IST) / DAY) * DAY - IST; q < t1; q += DAY) { const m = q + DAY / 2; if (X(m) > X0 + 24 && X(m) < X1 - 24) g.fillText(DN[ist(m).getUTCDay()].slice(0, 3), X(m), 1486); if (q > t0) { g.globalAlpha = a * .3; g.fillRect(X(q), Y0, 2, 10); g.globalAlpha = a } }
      g.restore();
    },
    places(t, a, s) {
      still(.62); const u = t - s.t0, y = head('places', `CHANCES · ${clock(T.peak)[1].toUpperCase()}`, a); let q = para('Chance of rain or snow that day, 1 mm or more', 78, y + 54, 900, 28, a);
      q += 6; glass(44, q, 992, T.places.length * 96 + 34, 34, a);
      T.places.forEach((p, i) => { const e = a * eo(clamp((u - .5 - i * .13) / .6)), yy = q + 58 + i * 96; if (e <= 0) return; g.save(); g.globalAlpha = e; g.font = '600 29px Poppins'; g.fillStyle = '#fff'; g.fillText(p.name, 78, yy); const nw = g.measureText(p.name).width;
        if (p.p10 >= 10) { g.font = '400 21px Poppins'; g.fillStyle = 'rgba(225,229,236,.72)'; const m = `heavy (10 mm+): ${p.p10}%`; if (78 + nw + 20 + g.measureText(m).width < 840) g.fillText(m, 78 + nw + 20, yy) }
        g.font = '200 54px Outfit'; g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(Math.round(p.p1 * eo(clamp((u - .5 - i * .13) / .9))) + '%', 1002, yy + 22); g.textAlign = 'left';
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(78, yy + 18, 770, 14, 7); g.fill(); const w = Math.max(14, 770 * p.p1 / 100 * eo(clamp((u - .5 - i * .13) / .9))), gr = g.createLinearGradient(78, 0, 848, 0); gr.addColorStop(0, '#2f6bff'); gr.addColorStop(1, BLUE); g.fillStyle = gr; g.beginPath(); g.roundRect(78, yy + 18, w, 14, 7); g.fill(); g.restore() });
      q += T.places.length * 96 + 34 + 56; const b = a * ss(1.8, 2.3, u);
      if (T.amount) q = para(`Valley total for the spell: ${T.amount[0]} to ${T.amount[1]} mm, counted as water`, 78, q, 900, 28, b, { wt: 600, c: '#fff', max: 2 });
      if (H.snow) para(H.snow, 78, q + 6, 900, 26, b, { max: 3 });
    },
    sure(t, a, s) {
      still(.66); const u = t - s.t0; let y = head('sure', 'HOW SURE IS IT', a) + 34; glass(44, y, 992, 400, 34, a);
      // one dot for every forecast run; the wet ones light up
      const n = T.runs, wet = Math.round(n * T.chance / 100), per = 21, dx = 924 / per; g.save();
      for (let i = 0; i < n; i++) { const e = eo(clamp((u - .4 - i * .011) / .35)), on = i < wet; g.globalAlpha = a * (.18 + .82 * e); g.fillStyle = on && e > 0 ? BLUE : 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(78 + dx / 2 + (i % per) * dx, y + 158 + Math.floor(i / per) * 38, on ? 7 + 5 * e : 8, 0, 7); g.fill() }
      g.globalAlpha = a; g.font = '200 84px Outfit'; g.fillStyle = '#fff'; g.fillText(T.chance + '%', 78, y + 98); const cw = g.measureText(T.chance + '%').width; g.restore();
      para(`chance of rain or snow in Kashmir at the peak, from ${n} forecast runs`, 78 + cw + 28, y + 56, 924 - cw - 28, 28, a, { max: 2 });
      y += 400 + 62; const yes = T.centres.filter(c => c.yes).length, b = a * ss(1.7, 2.2, u); g.save(); g.globalAlpha = b; g.font = '700 34px Poppins'; g.fillStyle = '#fff'; g.fillText(`${yes} of ${T.centres.length} forecast centres agree`, 78, y); g.restore(); y += 30;
      const cwid = 450; T.centres.forEach((c, i) => { const e = a * eo(clamp((u - 2 - i * .12) / .4)), x = 78 + (i % 2) * (cwid + 24), yy = y + Math.floor(i / 2) * 74; if (e <= 0) return; g.save(); g.globalAlpha = e; g.fillStyle = 'rgba(20,26,36,.82)'; g.beginPath(); g.roundRect(x, yy, cwid, 62, 20); g.fill();
        g.fillStyle = c.yes ? BLUE : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(x + 34, yy + 31, 16, 0, 7); g.fill(); g.strokeStyle = '#0b1220'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); if (c.yes) { g.moveTo(x + 26, yy + 31); g.lineTo(x + 32, yy + 38); g.lineTo(x + 42, yy + 24) } else { g.moveTo(x + 27, yy + 31); g.lineTo(x + 41, yy + 31) } g.stroke();
        g.font = '600 25px Poppins'; g.fillStyle = '#fff'; g.fillText(c.n, x + 62, yy + 40); g.font = '400 22px Poppins'; g.fillStyle = 'rgba(225,229,236,.8)'; g.textAlign = 'right'; g.fillText(c.yes ? c.c : 'mostly dry', x + cwid - 22, yy + 39); g.restore() });
    },
    record(t, a, s) {
      still(.7); const u = t - s.t0, r = T.record.find(x => x.lead === T.lead); let y = head('record', `CHECKED OVER ${r.days} DAYS`, a);
      y = para(`When the ECMWF forecast called a wet day in Srinagar, this is how often it came true`, 78, y + 54, 900, 28, a, { max: 2 }) + 6;
      glass(44, y, 992, T.record.length * 104 + 40, 34, a);
      T.record.forEach((x, i) => { const me = x.lead === T.lead, e = a * eo(clamp((u - .5 - i * .16) / .5)), yy = y + 62 + i * 104, p = x.hit / x.said; if (e <= 0) return; g.save(); g.globalAlpha = e;
        if (me) { g.fillStyle = 'rgba(159,220,255,.13)'; g.beginPath(); g.roundRect(58, yy - 46, 964, 98, 22); g.fill() }
        g.font = `${me ? 700 : 500} 28px Poppins`; g.fillStyle = me ? GOLD : '#fff'; g.fillText(`${x.lead} day${x.lead > 1 ? 's' : ''} ahead`, 78, yy); if (me) { const w = g.measureText(`${x.lead} days ahead`).width; g.font = '600 21px Poppins'; g.fillStyle = 'rgba(232,236,243,.85)'; g.fillText('this forecast', 78 + w + 22, yy) }
        g.font = '200 50px Outfit'; g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(`${x.hit} of ${x.said}`, 1002, yy + 24); g.textAlign = 'left';
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(78, yy + 18, 700, 14, 7); g.fill(); g.fillStyle = me ? GOLD : '#4f8cff'; g.beginPath(); g.roundRect(78, yy + 18, Math.max(14, 700 * p * eo(clamp((u - .5 - i * .16) / .9))), 14, 7); g.fill(); g.restore() });
      y += T.record.length * 104 + 40 + 50; const b = a * ss(1.9, 2.4, u);
      y = para('Checked against its own later runs, not rain gauges. Timing and amounts can still change.', 78, y, 900, 25, b, { max: 2 });
      if (T.next) para(`Next wet spell possible around ${T.next.txt} (${T.next.chance}%)`, 78, y + 14, 900, 28, a * ss(2.6, 3.1, u), { wt: 600, c: '#fff', max: 2 });
    }
  };
  // the map at the peak, behind the figures (drawn once)
  let back = null;
  function still(dim) { if (!back) { const keep = document.createElement('canvas'); keep.width = RW; keep.height = RH; keep.getContext('2d').drawImage(cv, 0, 0); cam = { lo: 72, la: 33, k: 38, y: 850 }; mapAt(T.peak, { lines: .14 }); back = document.createElement('canvas'); back.width = RW; back.height = RH; const x = back.getContext('2d'); x.filter = 'blur(5px)'; x.drawImage(cv, 0, 0); x.filter = 'none'; g.drawImage(keep, 0, 0) } g.drawImage(back, 0, 0); g.fillStyle = `rgba(4,7,12,${dim})`; g.fillRect(0, 0, RW, RH) }
  function outro(t) {
    const b = OUT, out = ss(b, b + .6, t); if (!out) return; g.fillStyle = `rgba(4,5,7,${out})`; g.fillRect(0, 0, RW, RH);
    const p = clamp((t - b - .35) / .55); if (p <= 0) return; const sc = p < .6 ? lerp(.55, 1.08, eo(p / .6)) : lerp(1.08, 1, eio((p - .6) / .4)), cx = RW / 2, cy = SY + 40, sz = 200 * sc;
    closing(cx, cy, clamp(p * 2), t - b - .3); g.save(); g.globalAlpha = clamp(p * 2); g.beginPath(); g.roundRect(cx - sz / 2, cy - sz / 2, sz, sz, sz * .22); g.clip(); g.drawImage(ICON, cx - sz / 2, cy - sz / 2, sz, sz); g.restore();
    const ta = ss(b + .8, b + 1.3, t); if (!ta) return; g.save(); g.globalAlpha = ta; g.textAlign = 'center'; g.font = '700 62px "Space Grotesk"'; g.fillStyle = '#fff'; g.fillText('ChinarNet', cx, SY + 265); g.font = '500 32px Poppins'; g.fillStyle = '#e6e9ee'; g.fillText('Kashmir Live and checked!', cx, SY + 322); g.textAlign = 'left';
    g.font = '600 22px Poppins'; g.fillStyle = GOLD; spaced('WEBSITE & APP LAUNCHING SOON', cx, SY + 392, 4, 'center'); g.globalAlpha = ss(b + 1.2, b + 1.7, t); g.font = '400 23px Poppins'; g.fillStyle = 'rgba(225,229,236,.75)'; g.textAlign = 'center';
    g.fillText('Forecast: ECMWF, NOAA, DWD and others, through Open-Meteo', cx, SY + 640); g.fillText('Map picture: NASA. For official warnings follow IMD.', cx, SY + 676); g.restore();
  }
  function scene(t) {
    const i = Math.max(0, S.findIndex(s => t < s.t1)), s = t >= S[S.length - 1].t1 ? S[S.length - 1] : S[i], n = s === S[0] ? 1 : ss(s.t0, s.t0 + .4, t);
    // the map shows at once; only the words fade in and out, with a short dip to dark between scenes
    const a = n * (s === S[S.length - 1] ? 1 : 1 - ss(s.t1 - .3, s.t1, t)); g.globalAlpha = 1; SC[s.k](t, a, s); g.globalAlpha = 1;
    const dip = Math.max(s === S[0] ? 0 : 1 - ss(s.t0, s.t0 + .3, t), s === S[S.length - 1] ? 0 : ss(s.t1 - .25, s.t1, t)); if (dip > 0) { g.fillStyle = `rgba(3,6,10,${dip})`; g.fillRect(0, 0, RW, RH) }
    brand(1, RW); outro(t);
  }
  async function setup(spec) {
    RS = spec; cv.width = RW; cv.height = RH; RS.L = { head: { lines: [] }, body: [] }; T = spec.track; back = null; const lib = await import('./lib.mjs');
    const q = spec.grid; G = { ...q, z: unb(q.z), w: unb(q.w), r: unb(q.r) }; t0 = T.now; t1 = Math.min(T.to + 6 * HR, G.t0 + (G.n - 1) * H6);
    const im = spec.base ? await img(spec.base).catch(() => null) : null; base = null; if (!im) R.issue('the satellite picture did not load');
    else { base = document.createElement('canvas'); base.width = im.width; base.height = im.height; const x = base.getContext('2d'); x.filter = 'saturate(.55) brightness(1.25) contrast(1.05)'; x.drawImage(im, 0, 0); x.filter = 'none'; x.fillStyle = 'rgba(6,16,34,.34)'; x.fillRect(0, 0, im.width, im.height) }
    H.hook = fitHead(spec.title, spec.hi, 900, 3, [68, 62, 56, 50]); H.places = fitHead(`${DN[ist(T.peak).getUTCDay()]} looks wettest`, 0, 900, 2, [64, 56]); H.sure = fitHead('Most forecasts point the same way', -1, 900, 2, [60, 54]);
    const yes = T.centres.filter(c => c.yes).length / T.centres.length; if (T.chance < 70 || yes < .7) H.sure = fitHead('Not every forecast agrees yet', -1, 900, 2, [60, 54]);
    H.record = fitHead('How often it comes true', -1, 900, 2, [64, 56]); H.snow = lib.snowWords(T.snow);
    cam = { lo: 69.5, la: 32.6, k: 33, y: 880 }; mapAt(T.peak); const c = document.createElement('canvas'); c.width = RW; c.height = RH; c.getContext('2d').drawImage(cv, 0, 0); RM = { canvas: c };
    RS.intro = spec.intro || 'COMING UP'; return { fps: 30, duration: D, outro: OUT, cover: 4.6, cues: S.slice(1).map(s => s.t0) };
  }
  return { setup, scene, D, OUT, S };
})();
