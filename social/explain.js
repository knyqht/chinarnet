/* ChinarNet explainer reel, 3D part: "Dhajji dewari and taq, old and modern" (about 52 s).
   social/render.html loads this for a spec with "explain" and draws its own text on top (exScene there).
   EX.setup(THREE, width, height) builds three houses on one ground, modelled on old Srinagar houses and new Kashmiri brick houses:
     OLD  : taq ground floor (brick with timber runners), dhajji upper floor (timber frame, small brick panels, white plaster),
            a carved wooden bay window on brackets, low tin roof
     WEAK : plain brick, heavy concrete roof (the shake test's other house; it falls down)
     MOD  : a new brick house with a steep dark roof; X-ray shows concrete bands and corner steel (IS 4326)
   EX.render(t) draws the moment t (seconds) and returns the WebGL canvas. Every frame depends only on t, so frames can be drawn in any order.
   An illustration of typical behaviour, not an engineering simulation. */
(function () {
  const EX = window.EX = {};
  const D = 52, OUT = 48.4;
  const S = [{ k: 'old', t0: 1.6, t1: 7.2 }, { k: 'dhajji', t0: 7.2, t1: 13.6 }, { k: 'taq', t0: 13.6, t1: 19.4 }, { k: 'test', t0: 19.4, t1: 29.4 },
    { k: 'why', t0: 29.4, t1: 37.4 }, { k: 'modern', t0: 37.4, t1: OUT + .05 }];
  Object.assign(EX, { D, OUT, S });
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) };
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, lerp = (a, b, t) => a + (b - a) * t;
  const L3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const rng = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 };
  // the shake tests (seconds within the scene): test from 1.2 to 8.6, the modern house from 7.2 to 10.8
  const TEST = [1.2, 8.6], MSH = [7.2, 10.8];
  const env = (u, a, b) => u < a || u > b ? 0 : Math.min(1, (u - a) / 1.2, (b - u) / 1.4);
  const gx = (u, a, b, A) => A * env(u, a, b) * (Math.sin(2 * Math.PI * 1.35 * u) + .5 * Math.sin(2 * Math.PI * 2.6 * u + 1) + .25 * Math.sin(2 * Math.PI * 4.1 * u + 2));
  const gz = (u, a, b, A) => A * .35 * env(u, a, b) * Math.sin(2 * Math.PI * 1.9 * u + .6);

  let T, R, scene, cam, camB, sun, W, H, M = {}, OLD, WEAK, MOD, ANIM = [], BLOCKS = [], POPS = [];
  const GEO = new Map();
  const geo = (w, h, d) => { const k = [w, h, d].map(v => v.toFixed(3)).join(); let g = GEO.get(k); if (!g) GEO.set(k, g = new T.BoxGeometry(w, h, d)); return g };
  const mat = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: .85, metalness: 0 }, o));
  function bx(G, w, h, d, m, x, y, z, tag) {
    const o = new T.Mesh(geo(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.userData.tag = tag; G.add(o); return o;
  }
  function beam(G, a, b, t, m, tag) {   // a timber between two points (group coordinates)
    const A = new T.Vector3(...a), B = new T.Vector3(...b), o = new T.Mesh(geo(t, t, A.distanceTo(B)), m);
    o.position.copy(A).add(B).multiplyScalar(.5); o.lookAt(B); o.castShadow = o.receiveShadow = true; o.userData.tag = tag; G.add(o); return o;
  }
  function ring(G, w, d, y, h, t, m, tag) {   // a band right round the walls
    return [bx(G, w, h, t, m, 0, y, d / 2 - t / 2, tag), bx(G, w, h, t, m, 0, y, -d / 2 + t / 2, tag), bx(G, t, h, d - 2 * t, m, w / 2 - t / 2, y, 0, tag), bx(G, t, h, d - 2 * t, m, -w / 2 + t / 2, y, 0, tag)];
  }
  function shapeMesh(G, shape, m, x, y, z, ry = 0) {
    const o = new T.Mesh(new T.ShapeGeometry(shape, 16), m); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; G.add(o); return o;
  }
  function archShape(w, h) { const s = new T.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s }
  function arched(G, x, y, w, h, z, frameM, glassM, ry = 0, bars = 1) {   // an arched window: frame, dark glass and glazing bars
    const c = Math.cos(ry), s = Math.sin(ry), off = (d) => [x + s * d, z + c * d];
    let p = off(.004); shapeMesh(G, archShape(w + .2, h + .1), frameM, p[0], y - .05, p[1], ry);
    p = off(.012); shapeMesh(G, archShape(w, h), glassM, p[0], y, p[1], ry);
    if (bars) { p = off(.03); const v = bx(G, .06, h - .05, .04, frameM, p[0], y + h / 2, p[1]); v.rotation.y = ry; const hb = bx(G, w, .06, .04, frameM, p[0], y + h * .55, p[1]); hb.rotation.y = ry }
  }
  function gableTri(G, d, rise, m, x, y, ry) { const s = new T.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, rise); s.lineTo(-d / 2, 0); const o = shapeMesh(G, s, m, x, y, 0, ry); o.material.side = T.DoubleSide; return o }
  function roof(G, w, d, y, rise, over, m, trimM, along = 'x', cx = 0, cz = 0) {   // two sloping planes; ridge along x (or z)
    const ang = Math.atan2(rise, d / 2), half = d / 2 + over, len = half / Math.cos(ang), top = y + rise, cy = top - half / 2 * Math.tan(ang) + .05, ey = top - half * Math.tan(ang);
    for (const sd of [1, -1]) {
      const o = along === 'x' ? bx(G, w + over * 2, .1, len, m, cx, cy, cz + sd * half / 2) : bx(G, len, .1, w + over * 2, m, cx + sd * half / 2, cy, cz);
      if (along === 'x') o.rotation.x = sd * ang; else o.rotation.z = -sd * ang;
      if (trimM) along === 'x' ? bx(G, w + over * 2, .22, .08, trimM, cx, ey - .02, cz + sd * half) : bx(G, .08, .22, w + over * 2, trimM, cx + sd * half, ey - .02, cz);
    }
    bx(G, along === 'x' ? w + over * 2 : .2, .14, along === 'x' ? .2 : w + over * 2, m, cx, top + .07, cz);   // ridge cap
    return top;
  }

  /* ---------- the old Srinagar house: taq below, dhajji above, a carved bay window ---------- */
  function buildOld() {
    const G = new T.Group(), Wd = 9, Dp = 7, hw = Wd / 2, hd = Dp / 2, t = .45;
    bx(G, Wd + .4, .5, Dp + .4, M.stone, 0, .25, 0, 'base');
    // taq: thick brick walls with timber runners laid in them at plinth, sill, lintel and floor level
    const y0 = .5, y1 = 3.2, h = y1 - y0;
    bx(G, Wd, h, t, M.brick, 0, y0 + h / 2, hd - t / 2, 'brick'); bx(G, Wd, h, t, M.brick, 0, y0 + h / 2, -hd + t / 2, 'brick');
    bx(G, t, h, Dp - 2 * t, M.brick, hw - t / 2, y0 + h / 2, 0, 'brick'); bx(G, t, h, Dp - 2 * t, M.brick, -hw + t / 2, y0 + h / 2, 0, 'brick');
    for (const y of [.58, .98, 2.62, 3.12]) ring(G, Wd + .06, Dp + .06, y, .13, t + .06, M.runner, 'runner');
    for (const x of [-3.15, -1.05, 1.05, 3.15]) arched(G, x, 1.05, 1.15, 1.5, hd + .03, M.frameWood, M.glass);
    for (const z of [-1.6, 1.6]) arched(G, -hw - .03, 1.05, 1.0, 1.5, z, M.frameWood, M.glass, -Math.PI / 2);
    for (const z of [-1.6, 1.6]) arched(G, hw + .03, 1.05, 1.0, 1.5, z, M.frameWood, M.glass, Math.PI / 2);
    // dhajji dewari: a grid of timber posts and rails with diagonal braces; each small panel is brick in mud, plastered white
    const rails = [3.2, 4.1, 5.3, 6.2], post = .16;
    const faces = [{ ax: 'x', n: 8, len: Wd, pos: hd, dir: 1, win: [[1, 0], [1, 1], [1, 2], [1, 5], [1, 6]] }, { ax: 'x', n: 8, len: Wd, pos: -hd, dir: -1, win: [[1, 2], [1, 5]] },
      { ax: 'z', n: 6, len: Dp, pos: hw, dir: 1, win: [[1, 2], [1, 3]] }, { ax: 'z', n: 6, len: Dp, pos: -hw, dir: -1, win: [[1, 2], [1, 3]] }];
    const pops = new Set(['x1:2:6', 'x1:0:4', 'z1:2:1']);   // panels that drop out in the shake test (the frame stays)
    for (const F of faces) {
      const bay = F.len / F.n, P = (u, y, off) => F.ax === 'x' ? [-F.len / 2 + u, y, F.pos + F.dir * off] : [F.pos + F.dir * off, y, -F.len / 2 + u];
      const fb = (w, hh, th, m, u, y, off, tag) => { const p = P(u, y, off); return F.ax === 'x' ? bx(G, w, hh, th, m, ...p, tag) : bx(G, th, hh, w, m, ...p, tag) };
      for (let i = 0; i <= F.n; i++) fb(post, 3.0, post, M.timber, i * bay, 4.7, -.02, 'frame');
      for (const y of rails) fb(F.len + post, post, post + .01, M.timber, F.len / 2, y, -.02, 'frame');
      for (let r = 0; r < 3; r++) for (let i = 0; i < F.n; i++) {
        const ya = rails[r], yb = rails[r + 1], ua = i * bay, ub = (i + 1) * bay, uc = (ua + ub) / 2, yc = (ya + yb) / 2, cw = bay - post, ch = yb - ya - post;
        if (F.win.some(([rr, ii]) => rr === r && ii === i)) {   // a window: dark glass in a wooden frame
          fb(cw, ch, .05, M.glass, uc, yc, -.06, 'glass'); fb(.05, ch, .06, M.frameWood, uc, yc, .02, 'frame2'); fb(cw, .05, .06, M.frameWood, uc, yc + ch * .1, .02, 'frame2'); continue;
        }
        const inf = fb(cw, ch, .16, M.infill, uc, yc, -.1, 'infill'), pl = fb(cw, ch, .03, M.plaster, uc, yc, .0, 'plaster');
        const key = `${F.ax}${F.dir}:${r}:${i}`; if (pops.has(key)) POPS.push({ m: [inf, pl], out: F.ax === 'x' ? [0, 0, F.dir] : [F.dir, 0, 0] });
        const dA = (r + i) % 2 === 0, o = .05;
        const a = P(ua + post / 2, dA ? ya + post / 2 : yb - post / 2, o), b = P(ub - post / 2, dA ? yb - post / 2 : ya + post / 2, o);
        beam(G, a, b, .11, M.timber, 'frame');
        if (r === 1) beam(G, P(ua + post / 2, dA ? yb - post / 2 : ya + post / 2, o), P(ub - post / 2, dA ? ya + post / 2 : yb - post / 2, o), .11, M.timber, 'frame');
      }
    }
    // the bay window (dub): carved wooden boxes with lattice, on diagonal brackets
    const bx0 = -3.9, bx1 = -.6, bw = bx1 - bx0, bcx = (bx0 + bx1) / 2, z0 = hd, z1 = hd + 1.15, bzc = (z0 + z1) / 2;
    bx(G, bw + .2, .18, z1 - z0 + .1, M.wood, bcx, 3.32, bzc, 'dub'); bx(G, bw + .2, .16, z1 - z0 + .1, M.wood, bcx, 6.02, bzc, 'dub');
    for (const x of [bx0, bx1]) bx(G, .14, 2.7, .14, M.wood, x, 4.67, z1, 'dub');
    bx(G, bw, .8, .08, M.carved, bcx, 3.82, z1, 'dub'); for (const x of [bx0, bx1]) bx(G, .08, .8, z1 - z0, M.carved, x, 3.82, bzc, 'dub');
    bx(G, bw, .1, .1, M.wood, bcx, 4.25, z1, 'dub');
    for (let i = 1; i < 14; i++) bx(G, .045, 1.6, .05, M.wood, bx0 + i * bw / 14, 5.07, z1 + .01, 'dub');
    for (let j = 1; j < 7; j++) bx(G, bw, .045, .05, M.wood, bcx, 4.25 + j * 1.6 / 7, z1 + .01, 'dub');
    bx(G, bw - .1, 1.58, .03, M.glass, bcx, 5.07, z1 - .04, 'dub');
    for (const x of [bx0, bx1]) { bx(G, .05, 1.6, z1 - z0, M.glass, x, 5.07, bzc, 'dub'); for (let i = 1; i < 4; i++) bx(G, .06, 1.6, .045, M.wood, x, 5.07, z0 + i * (z1 - z0) / 4, 'dub') }
    const br = bx(G, bw + .7, .07, 1.7, M.tin, bcx, 6.3, z0 + .75, 'dub'); br.rotation.x = .38;
    for (const x of [bx0 + .15, bcx, bx1 - .15]) beam(G, [x, 2.45, z0 + .02], [x, 3.25, z1 - .1], .14, M.wood, 'dub');
    // low tin roof with deep eaves, timber gables
    bx(G, Wd + .3, .18, Dp + .3, M.timber, 0, 6.3, 0, 'frame');
    roof(G, Wd, Dp, 6.4, 1.7, .85, M.tin, M.timber, 'x');
    for (const sd of [1, -1]) { gableTri(G, Dp, 1.7 * .98, M.plaster, sd * (hw + .01), 6.4, sd * Math.PI / 2); bx(G, .12, .9, .7, M.glass, sd * (hw + .04), 6.95, 0, 'glass') }
    for (const sd of [1, -1]) for (const z of [-hd / 2, 0, hd / 2]) bx(G, .1, 1.7 * (1 - Math.abs(z) / hd) * .95, .1, M.timber, sd * (hw + .05), 6.4 + .85 * (1 - Math.abs(z) / hd), z, 'frame');
    return G;
  }

  /* ---------- plain brick with a heavy concrete roof: built as blocks, so it can fall apart ---------- */
  function buildWeak() {
    const G = new T.Group(), Wd = 8, Dp = 6.5, t = .35, hw = Wd / 2, hd = Dp / 2;
    bx(G, Wd + .3, .4, Dp + .3, M.concrete, 0, .2, 0, 'base');
    const r = rng(11);
    const add = (o, storey) => { o.userData.st = storey; BLOCKS.push(o) };
    for (let st = 0; st < 2; st++) {
      const yb = .4 + st * 3.0;
      for (let v = 0; v < 2; v++) {
        const hh = (st === 0 ? 2.8 : 2.8) / 2, y = yb + hh / 2 + v * hh;
        for (const [n, len, axis, pos] of [[4, Wd, 'x', hd - t / 2], [4, Wd, 'x', -hd + t / 2], [3, Dp - 2 * t, 'z', hw - t / 2], [3, Dp - 2 * t, 'z', -hw + t / 2]]) {
          const seg = len / n;
          for (let i = 0; i < n; i++) {
            const c = -len / 2 + seg * (i + .5), o = axis === 'x' ? bx(G, seg - .02, hh - .02, t, M.wbrick, c, y, pos, 'wblock') : bx(G, t, hh - .02, seg - .02, M.wbrick, pos, y, c, 'wblock');
            if (v === 1 && (i === 1 || i === 2 || axis === 'z' && i === 1)) {   // a window in the upper half of the block
              const pane = axis === 'x' ? new T.Mesh(geo(.9, .95, .04), M.glass) : new T.Mesh(geo(.04, .95, .9), M.glass);
              const f = axis === 'x' ? [0, -.05, Math.sign(pos) * (t / 2 + .015)] : [Math.sign(pos) * (t / 2 + .015), -.05, 0]; pane.position.set(...f); o.add(pane);
            }
            add(o, st); o.userData.rest = .35 + r() * .8;
          }
        }
      }
      const slabY = yb + 2.8 + (st ? .22 : .1), th = st ? .45 : .2;
      for (const sd of [-1, 1]) { const s = bx(G, Wd / 2 + (st ? .3 : 0), th, Dp + (st ? .6 : 0), M.concrete, sd * (Wd / 4 + (st ? .15 : 0)), slabY, 0, 'slab'); add(s, st); s.userData.rest = st ? .9 + r() * .5 : .55; s.userData.slab = sd }
    }
    for (const o of BLOCKS) {
      const p = o.position, out = new T.Vector3(p.x, 0, p.z).normalize();
      const k = o.userData.slab ? .25 : .7 + r() * 1.8;
      o.userData.v = [out.x * k + (r() - .5) * .8, o.userData.slab ? 0 : r() * 1.4, out.z * k + (r() - .5) * .8];
      o.userData.w = o.userData.slab ? [(r() - .5) * .3, 0, o.userData.slab * .28] : [(r() - .5) * 2.4, (r() - .5) * 1.5, (r() - .5) * 2.4];
      o.userData.d = (o.userData.st ? 0 : .35) + r() * .45 + (o.userData.slab ? .15 : 0);
    }
    return G;
  }

  /* ---------- a new Kashmiri brick house, with what goes inside its walls ---------- */
  function buildModern() {
    const G = new T.Group(), Wd = 10, Dp = 8, t = .32, hw = Wd / 2, hd = Dp / 2;
    bx(G, Wd + .3, .6, Dp + .3, M.mstone, 0, .3, 0, 'base');
    const yA = .6, yB = 6.4, h = yB - yA;
    bx(G, Wd, h, t, M.mbrick, 0, yA + h / 2, hd - t / 2, 'mbrick'); bx(G, Wd, h, t, M.mbrick, 0, yA + h / 2, -hd + t / 2, 'mbrick');
    bx(G, t, h, Dp - 2 * t, M.mbrick, hw - t / 2, yA + h / 2, 0, 'mbrick'); bx(G, t, h, Dp - 2 * t, M.mbrick, -hw + t / 2, yA + h / 2, 0, 'mbrick');
    // the front bay with its own steep gable, as on many new houses
    const cw = 3.6, cz = hd + .45;
    bx(G, cw, h, .9, M.mbrick, 0, yA + h / 2, hd + .45, 'mbrick');
    bx(G, cw + .3, .6, 1.2, M.mstone, 0, .3, hd + .5, 'base');
    for (const [x, y, w, hh] of [[-3.3, 1.3, 1.3, 1.6], [3.3, 1.3, 1.3, 1.6], [-3.3, 4.1, 1.3, 1.6], [3.3, 4.1, 1.3, 1.6]]) arched(G, x, y, w, hh, hd + .01, M.white, M.glass);
    arched(G, 0, .62, 1.3, 2.3, hd + .9 + .01, M.white, M.door, 0, 0);
    arched(G, 0, 3.9, 1.8, 2.1, hd + .9 + .01, M.white, M.glass);
    for (const sd of [1, -1]) for (const z of [-2, 2]) for (const y of [1.3, 4.1]) arched(G, sd * (hw + .01), y, 1.2, 1.5, z, M.white, M.glass, sd * Math.PI / 2);
    // steep dark roof, white eaves
    roof(G, Wd, Dp, yB, 3.4, .6, M.shingle, M.white, 'x');
    for (const sd of [1, -1]) gableTri(G, Dp, 3.4 * .98, M.mbrick, sd * (hw + .005), yB, sd * Math.PI / 2);
    const front = new T.Group(); front.position.set(0, 0, hd + .9); G.add(front);
    roof(front, 3.4, cw, yB, 2.4, .45, M.shingle, M.white, 'z', 0, -1.75);
    const tri = gableTri(front, cw, 2.4 * .98, M.mbrick, 0, yB, 0); tri.position.z = .002;
    bx(front, .12, 2.1, .06, M.white, 0, yB + 1.05, .04, 'trim'); bx(front, 2.6, .1, .06, M.white, 0, yB + .55, .04, 'trim');
    // inside the walls (shown by X-ray): concrete bands at plinth, sill, lintel and roof; steel bars at corners and beside openings
    for (const y of [.62, 1.25, 3.05, 3.5, 4.05, 5.85, 6.35]) ring(G, Wd + .08, Dp + .08, y, .2, t + .08, M.band, 'band').forEach(o => o.visible = false);
    for (const y of [.62, 1.25, 3.05, 3.5, 4.05, 5.85, 6.35]) { const o = bx(G, cw + .08, .2, .12, M.band, 0, y, hd + .9 + .02, 'band'); o.visible = false }
    const bars = [[hw - .16, hd - .16], [-hw + .16, hd - .16], [hw - .16, -hd + .16], [-hw + .16, -hd + .16], [-4.1, hd - .16], [-2.5, hd - .16], [2.5, hd - .16], [4.1, hd - .16], [-1.8, hd + .85], [1.8, hd + .85]];
    for (const [x, z] of bars) { const o = new T.Mesh(new T.CylinderGeometry(.055, .055, h - .05, 8), M.steel); o.position.set(x, yA + h / 2, z); o.userData.tag = 'steel'; o.visible = false; G.add(o) }
    return G;
  }

  function backdrop() {
    const r = rng(5), mtn = mat('#3a4452', { flatShading: true, roughness: 1 }), snow = mat('#e8eef4', { flatShading: true, roughness: .9 });
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2, rr = 150 + r() * 25, hh = 30 + r() * 40, rad = 22 + r() * 16;
      const m = new T.Mesh(new T.ConeGeometry(rad, hh, 6), mtn); m.position.set(Math.cos(a) * rr, hh / 2 - 1, Math.sin(a) * rr); scene.add(m);
      const c = new T.Mesh(new T.ConeGeometry(rad * .36, hh * .36, 6), snow); c.position.set(m.position.x, hh - hh * .18 - 1, m.position.z); scene.add(c);
    }
    const leaf = mat('#b5462a', { flatShading: true, roughness: .9 }), leaf2 = mat('#8f3a22', { flatShading: true, roughness: .9 }), bark = mat('#4a3526', { roughness: 1 });
    for (const cx of [-60, 0, 60]) for (let i = 0; i < 6; i++) {
      const a = -.25 - r() * 2.6, d = 14 + r() * 9, s = 1.1 + r() * .6, x = cx + Math.cos(a) * d, z = Math.sin(a) * d - 2;
      const tr = new T.Mesh(new T.CylinderGeometry(.25 * s, .38 * s, 3 * s, 8), bark); tr.position.set(x, 1.5 * s, z); tr.castShadow = true; scene.add(tr);
      const cr = new T.Mesh(new T.IcosahedronGeometry(2.4 * s, 0), r() < .5 ? leaf : leaf2); cr.position.set(x, 4.2 * s, z); cr.castShadow = true; scene.add(cr);
    }
  }

  EX.setup = function (THREE, w, h) {
    T = THREE; W = w; H = h;
    EX.canvas = document.createElement('canvas'); EX.canvas.width = W; EX.canvas.height = H;
    R = new T.WebGLRenderer({ canvas: EX.canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!R.getContext()) throw new Error('no WebGL');
    R.setPixelRatio(1); R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
    scene = new T.Scene(); scene.background = new T.Color('#4a5868'); scene.fog = new T.Fog('#4a5868', 45, 190);
    cam = new T.PerspectiveCamera(40, W / H, .1, 500); camB = new T.PerspectiveCamera(30, W / 500, .1, 500);
    scene.add(new T.HemisphereLight('#dfe9f5', '#3b3a30', .8));
    sun = new T.DirectionalLight('#fff0dc', 1.45); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); sun.shadow.bias = -.0006; scene.add(sun, sun.target);
    const gr = new T.Mesh(new T.PlaneGeometry(700, 700), mat('#5d5b4c', { roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; scene.add(gr);
    // materials: the ones that fade or glow are shared by one house only
    Object.assign(M, {
      stone: mat('#6f6a62'), brick: mat('#7a4232', { transparent: true }), runner: mat('#5e3b22', { emissive: '#000000' }), timber: mat('#553621', { emissive: '#000000' }),
      plaster: mat('#ece6da', { transparent: true }), infill: mat('#a3604a'), wood: mat('#4a2f1d'), carved: mat('#5c3a22', { roughness: .7 }), tin: mat('#5a5f66', { metalness: .3, roughness: .6 }),
      glass: mat('#1a2028', { roughness: .25, metalness: .3 }), frameWood: mat('#3a2618'),
      concrete: mat('#9b9a95'), wbrick: mat('#a5583f'),
      mstone: mat('#6d7176'), mbrick: mat('#b45b3d', { transparent: true }), shingle: mat('#1b1f24', { roughness: .75 }), white: mat('#f1f1ee'), door: mat('#9a6a3c'),
      band: mat('#8fc9ee', { transparent: true, emissive: '#000000' }), steel: mat('#d8432f', { transparent: true, emissive: '#5a120c', metalness: .4, roughness: .5 })
    });
    OLD = buildOld(); WEAK = buildWeak(); MOD = buildModern();
    WEAK.position.x = -60; MOD.position.x = 60; scene.add(OLD, WEAK, MOD); backdrop();
    scene.updateMatrixWorld(true);
    for (const G of [OLD, WEAK, MOD]) G.traverse(o => { if (o.isMesh) { o.userData.p0 = o.position.clone(); o.userData.r0 = o.rotation.clone(); ANIM.push(o) } });
    return { duration: D, outro: OUT };
  };

  function look(c, pos, tgt, shiftY = 0) {
    c.position.set(...pos); c.lookAt(...tgt);
    if (shiftY) c.setViewOffset(W, H, 0, -shiftY, W, H); else c.clearViewOffset();
    c.updateMatrixWorld(true);
  }
  function lightOn(x) { sun.position.set(x + 12, 20, 10); sun.target.position.set(x, 0, 0); sun.target.updateMatrixWorld() }
  const glow = (m, a, col = '#ffb22e') => { m.emissive.set(col); m.emissiveIntensity = a };
  function fade(m, a) { m.opacity = a; m.depthWrite = a > .99; m.transparent = true }

  // the moment t: puts every part where it is, then draws
  EX.render = function (t) {
    const sc = S.find(s => t >= s.t0 && t < s.t1) || (t < S[0].t0 ? S[0] : S[S.length - 1]), u = t - sc.t0, k = sc.k, p = eio(clamp(u / (sc.t1 - sc.t0)));
    for (const o of ANIM) { o.position.copy(o.userData.p0); o.rotation.copy(o.userData.r0); if (o.userData.tag !== 'band' && o.userData.tag !== 'steel') o.visible = true }
    WEAK.visible = k === 'test'; MOD.visible = k === 'modern'; OLD.visible = k !== 'modern';
    MOD.position.set(60, 0, 0); MOD.rotation.set(0, 0, 0);
    // what fades and what glows in each scene
    fade(M.plaster, k === 'dhajji' ? 1 - ss(1.2, 2.4, u) : k === 'why' ? 1 - .75 * ss(.4, 1.4, u) : k === 'taq' ? ss(0, .6, u) : 1);
    M.plaster.visible = M.plaster.opacity > .02;
    fade(M.brick, k === 'taq' ? 1 - .7 * ss(1.4, 2.4, u) : 1);
    glow(M.timber, k === 'dhajji' ? ss(1.4, 2.4, u) * (.26 + .08 * Math.sin(u * 3)) : k === 'why' ? .25 * ss(.4, 1.4, u) : 0);
    glow(M.runner, k === 'taq' ? ss(1.4, 2.4, u) * (.45 + .12 * Math.sin(u * 3)) : 0);
    const xr = k === 'modern' ? ss(2.2, 3.4, u) : 0;
    fade(M.mbrick, 1 - .74 * xr); fade(M.band, xr); fade(M.steel, xr); glow(M.band, .7 * xr, '#2a8fd6');
    MOD.traverse(o => { if (o.userData.tag === 'band' || o.userData.tag === 'steel') o.visible = xr > .01 });

    if (k === 'test') {
      // same shaking under both houses: the plain brick one breaks apart, the dhajji one sways and stays up
      const sx = gx(u, ...TEST, .3), sz = gz(u, ...TEST, .3), tc = 3.6;
      for (const o of BLOCKS) {
        const d = o.userData, rel = tc + d.d;
        if (u < rel) { o.position.x += sx + Math.sin(u * 9 + d.d * 7) * .015 * env(u, ...TEST); o.position.z += sz; continue }
        const x0 = d.p0.x + gx(rel, ...TEST, .3), z0 = d.p0.z + gz(rel, ...TEST, .3), y0 = d.p0.y, vy = d.v[1];
        const tl = (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0, y0 - d.rest))) / 9.8, dt = Math.min(u - rel, tl);
        o.position.set(x0 + d.v[0] * dt, y0 + vy * dt - 4.9 * dt * dt, z0 + d.v[2] * dt);
        o.rotation.set(d.r0.x + d.w[0] * dt, d.r0.y + d.w[1] * dt, d.r0.z + d.w[2] * dt);
      }
      for (const o of OLD.children) {
        if (!o.isMesh) continue; const hy = clamp(o.userData.p0.y / 7.5);
        o.position.x += sx + .24 * env(u, ...TEST) * Math.sin(2 * Math.PI * 1.15 * u - .6) * hy; o.position.z += sz * (1 + hy * .5);
      }
      POPS.forEach((P, i) => { const rel = 4.3 + i * .8; if (u < rel) return; const dt = Math.min(u - rel, 1.2);
        for (const m of P.m) { m.position.x += P.out[0] * dt * 1.2; m.position.z += P.out[2] * dt * 1.2; m.position.y = Math.max(.15, m.userData.p0.y - 4.9 * dt * dt); m.rotation.x += P.out[2] * dt * 1.6; m.rotation.z -= P.out[0] * dt * 1.6 } });
      // two cameras, one above the other
      R.setScissorTest(true); R.setClearColor('#0b0d10'); R.setViewport(0, 0, W, H); R.setScissor(0, 0, W, H); R.clear();
      const dolly = lerp(0, 1.5, p);
      lightOn(-60); look(camB, [-60 - 5, 5.5, 20 - dolly], [-60, 3.2, 0]); R.setViewport(0, H - 1070, W, 500); R.setScissor(0, H - 1070, W, 500); R.render(scene, camB);
      lightOn(0); look(camB, [5, 5.5, 21 - dolly], [0, 3.7, 0]); R.setViewport(0, H - 1590, W, 500); R.setScissor(0, H - 1590, W, 500); R.render(scene, camB);
      R.setScissorTest(false);
      return EX.canvas;
    }
    let pos, tgt, sh = 210;
    if (k === 'old') { pos = L3([-17, 8, 25], [-7, 7, 28.5], p); tgt = [0, 4.2, 0]; sh = 300 }
    else if (k === 'dhajji') { pos = L3([11, 7.5, 17], [7, 6, 14], p); tgt = [1, 4.6, 3.3]; sh = 300 }
    else if (k === 'taq') { pos = L3([-16, 4.2, 14], [-12.5, 3.3, 12], p); tgt = [-2, 2.2, 2.4]; sh = 300 }
    else if (k === 'why') { pos = L3([0, 7, 34], [11, 7, 31], p); tgt = [0, 4.2, 0]; sh = 470 }
    else {
      const ms = gx(u, ...MSH, .26); MOD.position.x = 60 + ms; MOD.position.z = gz(u, ...MSH, .26); MOD.rotation.z = -ms * .02;
      pos = L3([41, 9, 36], [49, 9.5, 33], p).map((v, i) => v + (i === 1 ? .04 * Math.sin(u * 31) * env(u, ...MSH) : 0)); tgt = [60, 5.2, 0]; sh = 400;
    }
    lightOn(k === 'modern' ? 60 : 0); look(cam, pos, tgt, sh);
    R.setViewport(0, 0, W, H); R.render(scene, cam);
    return EX.canvas;
  };
  // where a part of the house is on screen (for the labels drawn in 2D): [x, y] in canvas pixels
  EX.at = function (x, y, z) { const v = new T.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] };
})();
