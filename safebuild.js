/* ChinarNet "Build safe": earthquake-resistant building module for the Earthquakes tab (#/quakes).
   A 3D shake table (three.js 0.149 from unpkg with SRI, loaded only when the section is reached) with six building types,
   shaking strength, X-ray of steel and timber, compare mode, a step-by-step build, a house check and a guide for
   schools, bridges, roads and services. The simulation is illustrative: it shows typical behaviour, not engineering analysis.
   Quake.js calls SafeBuild.make(H).mount(host). */
const SafeBuild = { make(H) {
  const { esc, loadThree } = H;
  let el = null, THREE = null, R = null, scene = null, cam = null, slots = [], raf = 0, visible = false, started = false;
  let modelA = 'weak', modelB = 'safe', compare = false, xray = false, slow = false, spin = false, level = 3, buildStep = 0, sel = null;
  let theta = .62, phi = 1.2, dist = 15.5, target = null, shakeT = -1, lastT = 0, needFit = true;
  const DUR = 13, LV = [['VI', 'Moderate'], ['VII', 'Strong'], ['VIII', 'Very strong'], ['IX', 'Violent'], ['X', 'Extreme']];
  const AMP = [.035, .06, .095, .14, .2];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- models: what they are, and how they behave ---------- */
  const MODELS = {
    weak: { n: 'Unreinforced brick, heavy roof', s: 'Common, and the most dangerous', verdict: 'bad', f: 2.1, flex: .5, crack: 1, partial: 2, collapse: 3,
      d: 'Brick or stone walls in weak mortar, no bands and no steel, with a heavy concrete roof simply resting on top. Big windows near the corners, a brick parapet and a water tank on the roof. Walls crack at the corners, separate, and the heavy roof brings them down.' },
    taq: { n: 'Taq: brick with timber bands', s: 'Traditional Kashmiri', verdict: 'good', f: 1.6, flex: .8, crack: 3, partial: 4, collapse: 9,
      d: 'Kashmir\'s old way of building: thick brick or stone walls with wooden beams laid flat inside the wall at every floor and at window level, tied at the corners. The timber holds the wall together so it cracks but stays up. A light, sloping roof of timber and tin sheets.' },
    dhajji: { n: 'Dhajji dewari: timber frame', s: 'Traditional Kashmiri', verdict: 'good', f: 1.2, flex: 1.25, crack: 3, partial: 4, collapse: 9,
      d: 'A timber frame of posts, rails and braces, filled with small panels of brick or stone in mud or lime. The many small panels and the flexible wood soak up the shaking; some filling may fall out, but the frame stands.' },
    safe: { n: 'Masonry with concrete bands', s: 'Modern, as per IS 4326', verdict: 'good', f: 2.0, flex: .55, crack: 4, partial: 9, collapse: 9,
      d: 'Brick walls in cement mortar with concrete bands at plinth, sill, lintel and roof level, steel bars at every corner, small openings away from corners, and a light roof tied down. The bands and bars make the house move as one box.' },
    soft: { n: 'Concrete frame, open ground floor', s: 'Parking or shops below: a "soft storey"', verdict: 'bad', f: 1.0, flex: 1, crack: 1, partial: 2, collapse: 3,
      d: 'A three-storey concrete frame with walls on the upper floors but an open ground floor for parking or shops. The stiff upper floors sit on bare columns that take all the bending; they break and the building drops a whole storey.' },
    rcc: { n: 'Concrete frame, done right', s: 'As per IS 1893 and IS 13920', verdict: 'good', f: 1.1, flex: .75, crack: 4, partial: 9, collapse: 9,
      d: 'The same frame designed by an engineer: concrete shear walls on the ground floor, columns stronger than beams, closely spaced steel ties bent at 135° near joints, and good concrete. It sways and may crack, but stays standing.' }
  };
  const ORDER = ['weak', 'taq', 'dhajji', 'safe', 'soft', 'rcc'];
  const STEPS = [
    ['Pick the site', 'Firm, flat ground. Stay off steep slopes, filled land, old ponds and riverbanks: soft and wet ground shakes harder and can sink. Keep away from cliffs and landslide paths.'],
    ['Foundation and plinth band', 'A wide footing on firm soil, then a concrete band (with two or more steel bars) right round the plinth. It stops parts of the house settling differently.'],
    ['Walls, corner bars, sill and lintel bands', 'Good bricks or dressed stone in cement mortar. A steel bar in every corner and wall junction, from foundation to roof. A concrete band at window sill level and another over the doors and windows (lintel band), running round the whole house.'],
    ['Floor band and upper floor', 'Another band where the floor meets the walls ties the floor to every wall. Upper-floor walls sit directly on lower walls, and openings stay small and away from corners.'],
    ['Roof band', 'A band at the top of the walls holds them together like a belt and gives the roof something strong to grip.'],
    ['Light roof, tied down', 'Timber or steel trusses with tin sheets, bolted or strapped to the roof band. A light roof means less weight swinging on top of the walls.'],
    ['Finishing', 'No heavy brick parapets or loose decorations. Water tanks low or tied down. Plaster hides nothing structural: keep the bands and bars as designed.']
  ];

  /* ---------- three.js helpers ---------- */
  let MAT = null, GEO = new Map();
  function mats() {
    const S = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85, metalness: 0 }, o || {}));
    MAT = { brick: S('#a5573e'), brick2: S('#94492f'), brick3: S('#b0644a'), stone: S('#8d877c'), stone2: S('#7c766b'), timber: S('#5b3a1f'), timber2: S('#734a28'),
      conc: S('#bdbab3'), band: S('#8e8b85'), slab: S('#a9a6a0'), rebar: S('#e0453a', { emissive: '#7a1410', metalness: .3, roughness: .5 }), tie: S('#ffb02e', { emissive: '#6a4300', roughness: .5 }),
      cgi: S('#2f6b4f', { metalness: .35, roughness: .55 }), cgi2: S('#8e2f2a', { metalness: .35, roughness: .55 }), glass: S('#27394a', { metalness: .2, roughness: .25 }), plaster: S('#d6cdbd'), infill: S('#c4b293'), infill2: S('#b39f80'),
      tank: S('#1d1f22', { roughness: .6 }), table: S('#59636e', { metalness: .4, roughness: .5 }), stripe: S('#f2b84b'), ground: S('#3f4a38', { roughness: 1 }), car: S('#3a76c4', { metalness: .4, roughness: .4 }), car2: S('#c43a3a', { metalness: .4, roughness: .4 }),
      crack: S('#3b2a22'), line: S('#f2b84b', { emissive: '#7a5a10' }) };
    for (const k of ['brick', 'brick2', 'brick3', 'stone', 'stone2', 'plaster', 'infill', 'infill2', 'conc', 'band', 'slab', 'glass', 'cgi', 'cgi2', 'crack']) MAT[k].userData.xr = 1;
  }
  const geo = (w, h, d) => { const k = w.toFixed(3) + ',' + h.toFixed(3) + ',' + d.toFixed(3); let g = GEO.get(k); if (!g) { g = new THREE.BoxGeometry(w, h, d); GEO.set(k, g) } return g };
  function box(P, w, h, d, m, x, y, z, ud) {
    const mesh = new THREE.Mesh(geo(w, h, d), MAT[m]); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData = Object.assign({ bx: x, by: y, bz: z, h, m }, ud || {}); P.g.add(mesh); P.parts.push(mesh); return mesh;
  }
  function cyl(P, r, h, m, x, y, z, ud) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), MAT[m]); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData = Object.assign({ bx: x, by: y, bz: z, h, m }, ud || {}); P.g.add(mesh); P.parts.push(mesh); return mesh;
  }
  function beam(P, a, b, t, m, ud) { // a thin member between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(.5);
    const mesh = new THREE.Mesh(geo(t, L, t), MAT[m]); mesh.position.copy(mid); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    mesh.castShadow = true; mesh.userData = Object.assign({ bx: mid.x, by: mid.y, bz: mid.z, h: Math.abs(b[1] - a[1]) || t, m, q: mesh.quaternion.clone() }, ud || {}); P.g.add(mesh); P.parts.push(mesh); return mesh;
  }
  /* a wall of units in courses with a running bond; o.open = [[from, to, bottom, top], ...] along the wall */
  function wall(P, o) {
    const ch = o.ch || .45, u = o.u || .9, mats_ = o.mats || ['brick', 'brick2', 'brick3'];
    let r = o.r0 || 0;
    for (let y = o.y0; y < o.y1 - 1e-4; y += ch, r++) {
      const h = Math.min(ch, o.y1 - y); let segs = [[0, o.len]];
      for (const op of o.open || []) if (y < op[3] - 1e-4 && y + h > op[2] + 1e-4) segs = segs.flatMap(([a, b]) => op[1] <= a || op[0] >= b ? [[a, b]] : [[a, op[0]], [op[1], b]].filter(([p, q]) => q - p > .05));
      const off = r % 2 ? u / 2 : 0;
      for (const [a, b] of segs) {
        let s = a;
        while (s < b - 1e-4) {
          let e = Math.min(b, Math.floor((s + off) / u + 1 + 1e-6) * u - off); if (e - s < .05) e = Math.min(b, e + u); if (b - e < .2) e = b;
          const L = e - s, c = s + L / 2, m = mats_[(Math.random() * mats_.length) | 0];
          const ud = Object.assign({ kind: 'wall', lvl: o.lvl || 0 }, o.ud || {}); if (o.weakTop && y + h > o.y1 - ch * o.weakTop - 1e-4) ud.weak = 'p';
          if (o.dir === 'x') box(P, L - .025, h - .025, o.t, m, o.x + c, y + h / 2, o.z, ud); else box(P, o.t, h - .025, L - .025, m, o.x, y + h / 2, o.z + c, ud);
          s = e;
        }
      }
    }
  }
  /* four walls of a rectangular storey: W along x, D along z, centred; openings per side */
  function storey(P, W, D, y0, y1, t, op, o) {
    const x0 = -W / 2, z0 = -D / 2, b = Object.assign({ y0, y1, t }, o || {});
    wall(P, Object.assign({}, b, { dir: 'x', x: x0, z: z0 + t / 2, len: W, open: op.s || [] }));
    wall(P, Object.assign({}, b, { dir: 'x', x: x0, z: -z0 - t / 2, len: W, open: op.n || [], r0: 1 }));
    wall(P, Object.assign({}, b, { dir: 'z', x: x0 + t / 2, z: z0 + t, len: D - 2 * t, open: op.w || [], r0: 1 }));
    wall(P, Object.assign({}, b, { dir: 'z', x: -x0 - t / 2, z: z0 + t, len: D - 2 * t, open: op.e || [] }));
  }
  function ring(P, W, D, y, h, t, m, ud) { // a band right round the walls
    box(P, W, h, t, m, 0, y + h / 2, -D / 2 + t / 2, ud); box(P, W, h, t, m, 0, y + h / 2, D / 2 - t / 2, ud);
    box(P, t, h, D - 2 * t, m, -W / 2 + t / 2, y + h / 2, 0, ud); box(P, t, h, D - 2 * t, m, W / 2 - t / 2, y + h / 2, 0, ud);
  }
  function windows(P, W, D, t, y, h, list, m) { // dark panes set in the openings: list of [side, from, to]
    for (const [s, a, b] of list) { const L = b - a, c = a + L / 2;
      if (s === 's' || s === 'n') box(P, L - .04, h - .04, .05, m || 'glass', -W / 2 + c, y + h / 2, (s === 's' ? -1 : 1) * (D / 2 - t / 2), { kind: 'win', weak: 'p', step: P.ws }); else box(P, .05, h - .04, L - .04, m || 'glass', (s === 'w' ? -1 : 1) * (W / 2 - t / 2), y + h / 2, -D / 2 + t + c, { kind: 'win', weak: 'p', step: P.ws }) }
  }
  function gable(P, W, D, y, rise, o) { // sloping roof: trusses, purlins and sheets, ridge along x
    const tm = o.tm || 'timber', sheet = o.sheet || 'cgi', ov = .45, half = D / 2 + ov, sl = Math.hypot(half, rise + ov * rise / (D / 2)), ang = Math.atan2(rise, D / 2);
    for (let i = 0; i <= 4; i++) { const x = -W / 2 + W * i / 4;
      beam(P, [x, y, -D / 2], [x, y + rise, 0], .14, tm, { kind: 'roof', lvl: 9, step: 6 }); beam(P, [x, y, D / 2], [x, y + rise, 0], .14, tm, { kind: 'roof', lvl: 9, step: 6 });
      beam(P, [x, y + .05, -D / 2], [x, y + .05, D / 2], .12, tm, { kind: 'roof', lvl: 9, step: 6 });
      if (o.straps) { box(P, .06, .4, .06, 'tie', x, y - .1, -D / 2 + .12, { kind: 'steel', lvl: 9, step: 6 }); box(P, .06, .4, .06, 'tie', x, y - .1, D / 2 - .12, { kind: 'steel', lvl: 9, step: 6 }) } }
    for (const sgn of [-1, 1]) {
      const m = new THREE.Mesh(geo(W + ov * 2, .06, sl), MAT[sheet]); const cz = sgn * half / 2, cy = y + rise - (rise + ov * rise / (D / 2)) / 2 + .1;
      m.position.set(0, cy, cz); m.rotation.x = sgn * ang; m.castShadow = m.receiveShadow = true; m.userData = { bx: 0, by: cy, bz: cz, h: .3, m: sheet, kind: 'roof', lvl: 9, rx: sgn * ang, step: 6 }; P.g.add(m); P.parts.push(m);
    }
    if (o.gableWall) for (const sx of [-1, 1]) { // triangular gable infill made of courses
      const t = o.gableWall.t, n = 4; for (let i = 0; i < n; i++) { const w = D * (1 - (i + .5) / n); box(P, t, rise / n - .03, w, o.gableWall.m, sx * (W / 2 - t / 2), y + rise * (i + .5) / n, 0, { kind: 'wall', lvl: 9, weak: o.gableWall.weak ? 'p' : undefined, step: 6 }) } }
  }

  /* ---------- the six buildings ---------- */
  const BUILD = {
    weak(P) {
      const W = 5.6, D = 4.6, t = .35, sh = 2.7, op = { s: [[.25, 1.45, .9, 2.1], [2.4, 3.2, 0, 2.1], [4.2, 5.35, .9, 2.1]], n: [[.3, 1.5, .9, 2.1], [4.1, 5.3, .9, 2.1]], e: [[.2, 1.4, .9, 2.1]], w: [[2.3, 3.5, .9, 2.1]] };
      storey(P, W, D, .05, sh, t, op, { mats: ['brick', 'brick2', 'stone'], ud: { weak: 'c' } });
      box(P, W + .2, .22, D + .2, 'slab', 0, sh + .11, 0, { kind: 'slab', lvl: 1 });
      storey(P, W, D, sh + .22, 2 * sh + .22, t, { s: op.s.filter(o => o[2] > 0).map(o => [o[0], o[1], o[2] + sh + .22, o[3] + sh + .22]), n: op.n.map(o => [o[0], o[1], o[2] + sh + .22, o[3] + sh + .22]), e: op.e.map(o => [o[0], o[1], o[2] + sh + .22, o[3] + sh + .22]), w: op.w.map(o => [o[0], o[1], o[2] + sh + .22, o[3] + sh + .22]) }, { mats: ['brick', 'brick2', 'brick3'], lvl: 1, ud: { weak: 'c' }, r0: 1 });
      box(P, W + .2, .24, D + .2, 'slab', 0, 2 * sh + .34, 0, { kind: 'slab', lvl: 2 });
      const py = 2 * sh + .46; wall(P, { dir: 'x', x: -W / 2, z: -D / 2 + .12, len: W, y0: py, y1: py + .9, t: .23, lvl: 3, ud: { weak: 'p' } }); wall(P, { dir: 'x', x: -W / 2, z: D / 2 - .12, len: W, y0: py, y1: py + .9, t: .23, lvl: 3, ud: { weak: 'p' }, r0: 1 });
      cyl(P, .55, 1.1, 'tank', 1.4, py + .55, .6, { kind: 'tank', lvl: 3, weak: 'p' });
      windows(P, W, D, t, .9, 1.2, [['s', .25, 1.45], ['s', 4.2, 5.35], ['n', .3, 1.5], ['n', 4.1, 5.3], ['e', .2, 1.4], ['w', 2.3, 3.5]]);
      windows(P, W, D, t, sh + 1.12, 1.2, [['s', .25, 1.45], ['s', 4.2, 5.35], ['n', .3, 1.5], ['e', .2, 1.4], ['w', 2.3, 3.5]]);
      P.H = py + 1; P.hot = [[-2.1, 1.6, -2.35, 'Windows at the corners', 'Openings close to a corner cut the wall exactly where it needs to hold on to the next wall. Cracks start here.'],
        [0, 2.95, -2.4, 'Heavy roof, no band', 'A concrete slab resting on brick with nothing tying the walls together. When the walls spread, it falls.'],
        [-.5, 6.3, -2.3, 'Parapet and water tank', 'Heavy things high up swing hardest and fall first, often onto the street.'],
        [2.8, 1.2, 0, 'No steel, weak mortar', 'Nothing holds the corners. Walls peel away from each other and fall outwards.']];
    },
    taq(P) {
      const W = 5.6, D = 4.8, t = .45, sh = 2.6, bt = .16, op = { s: [[.9, 1.8, 1, 2], [2.4, 3.2, 0, 2], [3.8, 4.7, 1, 2]], n: [[1.2, 2.1, 1, 2], [3.5, 4.4, 1, 2]], e: [[1.4, 2.4, 1, 2]], w: [[1.4, 2.4, 1, 2]] };
      box(P, W + .3, .5, D + .3, 'stone', 0, .25, 0, { kind: 'plinth' });
      let y = .5;
      for (let s = 0; s < 2; s++) {
        ring(P, W, D, y, bt, t + .04, 'timber', { kind: 'timber', lvl: s }); y += bt;
        storey(P, W, D, y, y + 1 - bt, t, s === 0 ? { s: [[2.4, 3.2, 0, 99]] } : {}, { lvl: s, ud: {} }); // up to sill
        y += 1 - bt; ring(P, W, D, y, bt, t + .04, 'timber', { kind: 'timber', lvl: s }); y += bt;
        const opn = {}; for (const k in op) opn[k] = op[k].filter(o => s === 0 || o[2] > 0).map(o => [o[0], o[1], y, y + 1]);
        storey(P, W, D, y, y + 1, t, opn, { lvl: s, ud: {}, weakTop: s === 1 ? 1 : 0 });
        windows(P, W, D, t, y, 1, [['s', .9, 1.8], ['s', 3.8, 4.7], ['n', 1.2, 2.1], ['n', 3.5, 4.4], ['e', 1.4, 2.4], ['w', 1.4, 2.4]], 'timber2');
        y += 1; ring(P, W, D, y, bt, t + .04, 'timber', { kind: 'timber', lvl: s }); y += bt;
        storey(P, W, D, y, y + .5, t, {}, { lvl: s, ud: s === 1 ? { weak: 'p' } : {}, r0: 1 }); y += .5;
      }
      ring(P, W, D, y, bt, t + .04, 'timber', { kind: 'timber', lvl: 2 }); y += bt;
      for (let i = 0; i < 7; i++) box(P, .1, .14, D + .3, 'timber2', -W / 2 + .3 + i * (W - .6) / 6, y + .07, 0, { kind: 'timber', lvl: 2 });
      gable(P, W, D, y + .14, 1.6, { sheet: 'cgi', gableWall: { t: .12, m: 'timber2' } });
      P.H = y + 1.7; P.hot = [[-2.5, .6 + .08, -2.45, 'Timber bands', 'Wooden runners laid inside the wall at floor and window level, joined at the corners. They act like belts: cracks stay small and the wall cannot peel apart.'],
        [0, 3, -2.45, 'Bands at every level', 'The bands repeat at sill, lintel and floor level, so no tall piece of wall stands free.'],
        [0, y + 1.2, -1.2, 'Light timber roof', 'A sloping roof of timber and tin sheets is light and sheds snow. Less weight on top means less force in the walls.'],
        [2.8, 1.5, 0, 'Thick walls, small openings', 'Windows stay small and away from the corners.']];
    },
    dhajji(P) {
      const W = 5.6, D = 4.6, sh = 2.6, t = .2, post = .16;
      box(P, W + .3, .6, D + .3, 'stone', 0, .3, 0, { kind: 'plinth' });
      const side = (y0, lvl, axis, fixed, len, openAt) => {
        const n = Math.round(len / 1.15), step = len / n, sp = (i, y) => axis === 'x' ? [-len / 2 + i * step, y, fixed] : [fixed, y, -len / 2 + i * step];
        for (let i = 0; i <= n; i++) beam(P, sp(i, y0), sp(i, y0 + sh), post, 'timber', { kind: 'timber', lvl });
        for (const fy of [0, 1, 2]) { const yy = y0 + [0, 1.05, 2.6][fy]; beam(P, sp(0, yy), sp(n, yy), post, 'timber', { kind: 'timber', lvl }) }
        for (let i = 0; i < n; i++) {
          const win = openAt.includes(i);
          for (const [ya, yb] of [[0, 1.05], [1.05, 2.6]]) {
            if (win && ya > 0) { const a = sp(i, y0 + ya), b = sp(i + 1, y0 + yb), m = new THREE.Vector3(...a).add(new THREE.Vector3(...b)).multiplyScalar(.5);
              box(P, axis === 'x' ? step - .2 : .05, yb - ya - .2, axis === 'x' ? .05 : step - .2, 'glass', m.x, m.y, m.z, { kind: 'win', lvl, weak: 'p' }); continue }
            beam(P, sp(i, y0 + ya), sp(i + 1, y0 + yb), post * .7, 'timber2', { kind: 'timber', lvl });
            // infill: small panels in the four triangles of each braced bay
            const cx = i + .5, cy = (ya + yb) / 2, pw = step * .42, ph = (yb - ya) * .4;
            for (const [dx, dy] of [[-.22, -.22], [.22, .22], [-.22, .22], [.22, -.22]]) {
              const p = sp(cx + dx * 1, y0 + cy + dy * (yb - ya)); const w_ = axis === 'x' ? pw : t, d_ = axis === 'x' ? t : pw;
              box(P, w_, ph, d_, Math.random() < .5 ? 'infill' : 'infill2', p[0], p[1], p[2], { kind: 'wall', lvl, weak: Math.random() < .45 ? 'p' : undefined });
            }
          }
        }
      };
      for (let s = 0; s < 2; s++) { const y0 = .6 + s * (sh + .14);
        side(y0, s, 'x', -D / 2, W, s ? [1, 3] : [1, 3]); side(y0, s, 'x', D / 2, W, [2]); side(y0, s, 'z', -W / 2, D, [1]); side(y0, s, 'z', W / 2, D, [2]);
        box(P, W + .2, .14, D + .2, 'timber2', 0, y0 + sh + .07, 0, { kind: 'timber', lvl: s + 1 }) }
      const y = .6 + 2 * (sh + .14);
      gable(P, W, D, y, 1.5, { sheet: 'cgi2', gableWall: { t: .12, m: 'timber' } });
      P.H = y + 1.6; P.hot = [[-1.4, 1.9, -2.35, 'Braced timber frame', 'Posts, rails and diagonal braces carry the load. Wood bends without snapping and the joints absorb energy.'],
        [1.6, 4.2, -2.35, 'Small infill panels', 'Brick or stone in small pieces between the timbers. If shaking is extreme, a few pieces may drop out, but there is no large wall to fall.'],
        [-2.9, .4, 0, 'Stone plinth', 'The frame stands on a stone base that keeps the timber dry.'],
        [0, y + 1.1, -1.1, 'Light roof', 'Timber trusses with tin sheets.']];
    },
    safe(P) {
      const W = 5.6, D = 4.6, t = .25, bh = .15, xr = { kind: 'steel' };
      const op = { s: [[1, 2, 0, 0], [2.6, 3.4, 0, 0], [4, 4.9, 0, 0]], n: [[1.1, 2, 0, 0], [3.6, 4.5, 0, 0]], e: [[1.5, 2.6, 0, 0]], w: [[1.5, 2.6, 0, 0]] };
      // outline of the plot (step 1)
      for (const [a, b] of [[[-3.3, .02, -2.8], [3.3, .02, -2.8]], [[-3.3, .02, 2.8], [3.3, .02, 2.8]], [[-3.3, .02, -2.8], [-3.3, .02, 2.8]], [[3.3, .02, -2.8], [3.3, .02, 2.8]]]) beam(P, a, b, .04, 'line', { kind: 'line', step: 1, only: 1 });
      box(P, W + .5, .4, D + .5, 'stone2', 0, .2, 0, { kind: 'plinth', step: 2 });
      ring(P, W, D, .4, bh, t + .02, 'band', { kind: 'band', step: 2 });
      let y = .4 + bh; const SH = [];
      for (let s = 0; s < 2; s++) {
        const st = s ? 4 : 3, door = s === 0; P.ws = st;
        storey(P, W, D, y, y + .9, t, door ? { s: [[2.6, 3.4, 0, 9]] } : {}, { lvl: s, ud: { step: st } }); y += .9;
        ring(P, W, D, y, bh * .7, t + .02, 'band', { kind: 'band', lvl: s, step: st }); y += bh * .7;
        const ops = {}; for (const k in op) ops[k] = op[k].filter(o => !(door && k === 's' && o[0] === 2.6) || true).map(o => [o[0], o[1], y, y + 1.2]);
        storey(P, W, D, y, y + 1.2, t, ops, { lvl: s, ud: { step: st }, ch: .4 });
        windows(P, W, D, t, y, 1.2, [['s', 1, 2], ['s', 4, 4.9], ['n', 1.1, 2], ['n', 3.6, 4.5], ['e', 1.5, 2.6], ['w', 1.5, 2.6]].concat(door ? [] : [['s', 2.6, 3.4]]), 'glass');
        y += 1.2; ring(P, W, D, y, bh, t + .02, 'band', { kind: 'band', lvl: s, step: st }); y += bh;
        storey(P, W, D, y, y + .3, t, {}, { lvl: s, ud: { step: st }, ch: .3 }); y += .3;
        SH.push(y);
        if (s === 0) { box(P, W, .15, D, 'slab', 0, y + .075, 0, { kind: 'slab', lvl: 1, step: 4 }); ring(P, W, D, y, .15, t + .02, 'band', { kind: 'band', lvl: 1, step: 4 }); y += .15 }
      }
      ring(P, W, D, y, bh, t + .02, 'band', { kind: 'band', lvl: 2, step: 5 }); y += bh;
      // steel: corner and jamb bars, hidden until X-ray
      for (const [x, z] of [[-W / 2 + t / 2, -D / 2 + t / 2], [W / 2 - t / 2, -D / 2 + t / 2], [-W / 2 + t / 2, D / 2 - t / 2], [W / 2 - t / 2, D / 2 - t / 2], [-W / 2 + 1, -D / 2 + t / 2], [-W / 2 + 2, -D / 2 + t / 2], [-W / 2 + 4, -D / 2 + t / 2], [-W / 2 + 4.9, -D / 2 + t / 2]])
        box(P, .05, y - .2, .05, 'rebar', x, (y + .2) / 2, z, Object.assign({ step: 3 }, xr));
      gable(P, W, D, y, 1.4, { sheet: 'cgi', straps: true });
      box(P, .9, .5, .9, 'tank', 2.1, .65, D / 2 + .9, { kind: 'tank', step: 7, only: 7 });
      P.H = y + 1.5; P.SH = SH; P.hot = [[0, .5, -2.35, 'Plinth band', 'A concrete band round the base so the house settles evenly.'],
        [0, 2.5, -2.35, 'Lintel band', 'Runs over every door and window, right round the house. It ties all four walls together.'],
        [-2.75, 3.4, -2.25, 'Corner steel bars', 'A steel bar in each corner and beside openings, from foundation to roof band (see X-ray).'],
        [0, y - .05, -2.35, 'Roof band', 'The last belt at the top of the walls. The roof trusses are strapped to it.'],
        [2.1, 1.3, D / 2 + .9, 'Tank on the ground', 'Water tank kept low, not on the roof.']];
    },
    soft(P) { frame(P, false) },
    rcc(P) { frame(P, true) }
  };
  function frame(P, good) {
    const nx = 3, nz = 2, sx = 2.4, sz = 2.0, sh = 2.9, c = good ? .4 : .32, W = nx * sx, D = nz * sz;
    const X = i => -W / 2 + i * sx, Z = j => -D / 2 + j * sz;
    for (let f = 0; f < 3; f++) {
      const y0 = .3 + f * sh;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        box(P, c, sh - .35, c, 'conc', X(i), y0 + (sh - .35) / 2, Z(j), { kind: 'col', lvl: f, gcol: f === 0 });
        if (good && f < 3) for (let k = 0; k < 7; k++) { const yy = y0 + .12 + (k < 4 ? k * .14 : sh - .45 - (6 - k) * .14); box(P, c + .03, .025, c + .03, 'tie', X(i), yy, Z(j), { kind: 'steel', lvl: f }) }
      }
      const yb = y0 + sh - .35;
      for (let i = 0; i < nx; i++) for (let j = 0; j <= nz; j++) box(P, sx - c, .35, c * .85, 'conc', X(i) + sx / 2, yb + .175, Z(j), { kind: 'beam', lvl: f });
      for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) box(P, c * .85, .35, sz - c, 'conc', X(i), yb + .175, Z(j) + sz / 2, { kind: 'beam', lvl: f });
      box(P, W + .3, .14, D + .3, 'slab', 0, yb + .35 + .07, 0, { kind: 'slab', lvl: f + 1 });
      // walls: upper floors filled; ground floor open unless good
      const fill = f > 0 || good;
      if (fill) for (const [side, along] of [['s', 'x'], ['n', 'x'], ['w', 'z'], ['e', 'z']]) {
        const n = along === 'x' ? nx : nz, sp = along === 'x' ? sx : sz;
        for (let k = 0; k < n; k++) {
          const winBay = f > 0 && (k + f) % 2 === 1, shear = good && f === 0;
          if (shear && k !== (along === 'x' ? 1 : 0)) continue;
          const a = (along === 'x' ? X(k) : Z(k)) + c / 2, len = sp - c, x0 = along === 'x' ? a : side === 'w' ? X(0) : X(nx), z0 = along === 'x' ? (side === 's' ? Z(0) : Z(nz)) : a;
          if (shear) { box(P, along === 'x' ? len : .25, sh - .35, along === 'x' ? .25 : len, 'band', along === 'x' ? x0 + len / 2 : x0, y0 + (sh - .35) / 2, along === 'x' ? z0 : z0 + len / 2, { kind: 'shear', lvl: 0 }); continue }
          wall(P, { dir: along, x: x0, z: z0, len, y0, y1: yb, t: .2, lvl: f, open: winBay ? [[len * .25, len * .75, .9, 2.1]] : [], ud: { weak: good ? undefined : 'p' }, ch: .37, u: .8 });
          if (winBay) { const m = along === 'x' ? [x0 + len / 2, y0 + 1.5, z0] : [x0, y0 + 1.5, z0 + len / 2]; box(P, along === 'x' ? len * .5 - .04 : .04, 1.16, along === 'x' ? .04 : len * .5 - .04, 'glass', ...m, { kind: 'win', lvl: f, weak: 'p' }) }
        }
      }
    }
    if (!good) { box(P, 1.7, .55, .8, 'car', -2.4, .6, -.6, { kind: 'car', car: 1 }); box(P, 1, .4, .74, 'glass', -2.5, 1.05, -.6, { kind: 'car', car: 1 }); box(P, 1.7, .55, .8, 'car2', 1.2, .6, .7, { kind: 'car', car: 1 }); box(P, 1, .4, .74, 'glass', 1.1, 1.05, .7, { kind: 'car', car: 1 }) }
    P.H = .3 + 3 * sh; P.SH = [.3 + sh]; P.frame = 1;
    P.hot = good ? [[1.2, 1.6, -D / 2 - .1, 'Shear walls below', 'Solid concrete walls on the ground floor stop it being weaker than the floors above.'], [X(3), 4.4, Z(0), 'Strong columns, close ties', 'Columns stronger than beams, with steel ties (see X-ray) close together near every joint, hooked at 135°. The frame bends without breaking.'], [0, 9, 0, 'Designed by an engineer', 'Size, steel and concrete grade worked out for Zone V shaking, as per IS 1893 and IS 13920.']]
      : [[-2.4, 1.6, -D / 2 - .1, 'Open ground floor', 'Parking or shops with no walls: the stiff floors above sit on bare columns. This "soft storey" is the most common way concrete buildings fail.'], [X(3), 1.5, Z(0), 'Weak columns', 'Thin columns with few steel ties crack at top and bottom and give way.'], [0, 5.5, -D / 2 - .05, 'Stiff upper floors', 'Brick infill makes the upper floors move as one block; all the bending goes into the ground floor.']];
  }

  /* ---------- scene ---------- */
  function initScene() {
    mats();
    const cv = el.querySelector('.sb-cv');
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    scene = new THREE.Scene(); scene.background = new THREE.Color('#0e1319'); scene.fog = new THREE.Fog('#0e1319', 38, 90);
    cam = new THREE.PerspectiveCamera(38, 1, .1, 300); target = new THREE.Vector3(0, 3, 0);
    scene.add(new THREE.HemisphereLight('#cfe3ff', '#2b2a22', .75));
    const sun = new THREE.DirectionalLight('#fff1dc', 1.35); sun.position.set(9, 16, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 }); sun.shadow.bias = -.0005; scene.add(sun);
    const gr = new THREE.Mesh(new THREE.CircleGeometry(60, 48), MAT.ground); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; scene.add(gr);
    // backdrop: snowy ridges and a few chinar trees
    const mtn = new THREE.MeshStandardMaterial({ color: '#2a3340', roughness: 1, flatShading: true }), snow = new THREE.MeshStandardMaterial({ color: '#e8eef4', roughness: .9, flatShading: true });
    for (let i = 0; i < 14; i++) { const a = -.4 + i / 13 * (Math.PI + .8), r = 50 + Math.random() * 8, h = 9 + Math.random() * 12, rad = 7 + Math.random() * 6;
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), mtn); m.position.set(Math.cos(a) * r, h / 2 - .5, -Math.sin(a) * r); scene.add(m);
      const c = new THREE.Mesh(new THREE.ConeGeometry(rad * .36, h * .36, 6), snow); c.position.set(m.position.x, h - h * .18 - .5, m.position.z); scene.add(c) }
    const leaf = new THREE.MeshStandardMaterial({ color: '#b5462a', roughness: .9, flatShading: true }), bark = new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: 1 });
    for (const [x, z, s] of [[-22, -16, 1.4], [20, -22, 1.2], [-27, 4, 1.3], [-12, -28, 1.5], [6, -30, 1.3], [-30, -14, 1.2]]) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(.25 * s, .35 * s, 2.6 * s, 8), bark); tr.position.set(x, 1.3 * s, z); tr.castShadow = true; scene.add(tr);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3 * s, 0), leaf); cr.position.set(x, 3.8 * s, z); cr.castShadow = true; scene.add(cr) }
    setModels();
    // orbit: drag to turn, wheel or buttons to zoom
    let drag = null;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, th: theta, ph: phi, id: e.pointerId, touch: e.pointerType === 'touch' }; if (!drag.touch) cv.setPointerCapture(e.pointerId) });
    cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.touch && Math.abs(dy) > Math.abs(dx) * 1.2 && !drag.lock) { drag = null; return } drag.lock = 1;
      theta = drag.th - dx * .008; if (!drag.touch) phi = Math.min(1.45, Math.max(.35, drag.ph - dy * .006)); spin = false; syncBtns() });
    const up = () => { drag = null }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(40, Math.max(8, dist * (1 + Math.sign(e.deltaY) * .08))) }, { passive: false });
    new ResizeObserver(() => { needFit = true }).observe(cv);
  }
  function fit() {
    const cv = R.domElement, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h; cam.fov = Math.min(62, 38 * Math.max(1, 1.25 / cam.aspect)); cam.updateProjectionMatrix(); needFit = false;
  }
  function makeSlot(key, x) {
    const P = { key, g: new THREE.Group(), parts: [], free: [], hm: new Map(), H: 6, u: 0, v: 0, uz: 0, u_v: 0, uz_v: 0, dk: 0, st: 0, drop: 0, t0: -1, x };
    const T = new THREE.Group(); T.position.x = x;
    const tb = new THREE.Mesh(geo(8, .3, 7.2), MAT.table); tb.position.y = .15; tb.receiveShadow = tb.castShadow = true; T.add(tb);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(geo(8.02, .06, .18), MAT.stripe); st.position.set(0, .28, s * 3.52); T.add(st) }
    P.g.position.y = .3; T.add(P.g); scene.add(T); P.T = T;
    BUILD[key](P);
    for (const m of P.parts) { if (m.userData.kind === 'steel') m.visible = xray; if (m.userData.only === 1) m.visible = buildStep === 1; else if (m.userData.only) m.visible = !buildStep || buildStep >= m.userData.only }
    if (key === 'safe' && buildStep) applyStep(P, true);
    P.state = 'ok'; return P;
  }
  function clearSlots() {
    for (const P of slots) { scene.remove(P.T); for (const f of P.free) scene.remove(f) }
    slots = [];
  }
  function setModels() {
    clearSlots(); shakeT = -1;
    if (compare && !buildStep) { slots.push(makeSlot(modelA, -5.2)); slots.push(makeSlot(modelB, 5.2)); dist = Math.max(dist, 24) }
    else { slots.push(makeSlot(buildStep ? 'safe' : modelA, 0)); if (dist > 22) dist = 15.5 }
    target.set(0, 3, 0); sel = null; panel(); status(); syncBtns();
  }
  function applyStep(P, instant) {
    let k = 0;
    for (const m of P.parts) {
      const s = m.userData.step || 7, show = s <= buildStep && (!m.userData.only || m.userData.only <= buildStep);
      const ok = show && (m.userData.kind !== 'steel' || xray || buildStep === 3);
      if (ok && !m.visible && !instant) { m.userData.drop = 1.6; m.userData.dropT = performance.now() / 1000 + (k++ % 60) * .012 }
      m.visible = ok; if (m.userData.only === 1) m.visible = buildStep === 1;
    }
  }

  /* ---------- shaking ---------- */
  const env = t => t < 0 ? 0 : t < 2 ? t / 2 : t < 8.5 ? 1 : t < DUR ? 1 - (t - 8.5) / (DUR - 8.5) : 0;
  const gx = t => AMP[level - 1] * env(t) * (Math.sin(2 * Math.PI * 1.35 * t) + .55 * Math.sin(2 * Math.PI * 2.7 * t + 1) + .3 * Math.sin(2 * Math.PI * 4.2 * t + 2));
  const gz = t => AMP[level - 1] * .4 * env(t) * Math.sin(2 * Math.PI * 1.9 * t + .6);
  const rnd = (a, b) => a + Math.random() * (b - a);
  function freePart(P, m, delay) {
    m.userData.freeAt = shakeT + (delay || 0); m.userData.pending = 1;
  }
  function launch(P, m) {
    m.userData.pending = 0; scene.attach(m); m.userData.free = 1;
    const ud = m.userData; ud.vx = (P.v || 0) * 1.5 + rnd(-.8, .8) * (ud.weak === 'p' ? 1.6 : 1); ud.vy = rnd(0, 1); ud.vz = rnd(-.8, .8);
    ud.ax = rnd(-3, 3); ud.ay = rnd(-1, 1); ud.az = rnd(-3, 3); P.free.push(m);
  }
  function damage(P, t) {
    const M_ = MODELS[P.key], lv = level, E = env(t);
    if (P.st < 1 && lv >= M_.crack && t > 2.6) { P.st = 1;
      for (const m of P.parts) if ((m.userData.kind === 'wall' || m.userData.kind === 'slab' || m.userData.kind === 'col') && Math.random() < (M_.verdict === 'good' ? .06 : .14)) {
        m.userData.jx = rnd(-.035, .035); m.userData.jy = rnd(-.02, 0); m.userData.rz = rnd(-.05, .05); if (m.userData.kind === 'wall' && Math.random() < .5) m.material = MAT.crack } }
    if (P.st < 2 && lv >= M_.partial && t > 4) { P.st = 2;
      const frac = lv >= M_.collapse ? (P.frame ? .4 : 1) : .3;
      for (const m of P.parts) if (m.userData.weak === 'p' && m.visible && Math.random() < frac) freePart(P, m, rnd(0, 2.5)) }
    if (P.st < 3 && lv >= M_.collapse && t > 5.2 && E > .5) { P.st = 3;
      if (P.frame) { P.t0 = t; for (const m of P.parts) if (m.userData.kind === 'wall' && m.userData.lvl >= 1 && Math.random() < .35) freePart(P, m, rnd(.3, 2.5)) }
      else { const L = P.parts.filter(m => !m.userData.free && !m.userData.pending && m.userData.kind !== 'plinth' && m.visible).sort((a, b) => b.userData.by - a.userData.by);
        const top = L.length ? L[0].userData.by : 1; for (const m of L) freePart(P, m, (1 - m.userData.by / top) * 1.4 + rnd(0, .5)) } }
  }
  function step(dt, now) {
    if (shakeT >= 0) {
      shakeT += dt;
      for (const P of slots) {
        const t = shakeT, x = gx(t), z = gz(t), M_ = MODELS[P.key];
        P.v = (x - (P.lx || 0)) / Math.max(dt, 1e-3); P.lx = x;
        P.T.position.x = P.x + x; P.T.position.z = z;
        // the building as a damped spring driven by the ground: drift at the top
        const ag = -(gx(t + dt) - 2 * x + gx(t - dt)) / (dt * dt || 1), agz = -(gz(t + dt) - 2 * z + gz(t - dt)) / (dt * dt || 1), w = 2 * Math.PI * M_.f, zeta = .06;
        const a = ag - 2 * zeta * w * P.u_v - w * w * P.u; P.u_v = (P.u_v || 0) + a * dt; P.u += P.u_v * dt;
        const az = agz - 2 * zeta * w * (P.uz_v || 0) - w * w * P.uz; P.uz_v = (P.uz_v || 0) + az * dt; P.uz += P.uz_v * dt;
        damage(P, t);
      }
      if (shakeT > DUR + 3) { shakeT = -1; for (const P of slots) { P.T.position.set(P.x, 0, 0) } status() }
      else if ((now * 4 | 0) % 2 === 0) status();
    }
    for (const P of slots) {
      const M_ = MODELS[P.key], gain = 1.6 * M_.flex;
      if (P.t0 >= 0 && shakeT >= 0) P.dk = Math.min(1, (shakeT - P.t0) / .7);
      const e = P.dk * P.dk, dropY = -(P.SH ? P.SH[0] - .45 : 0) * e, tilt = .05 * e;
      for (const m of P.parts) {
        const ud = m.userData;
        if (ud.free) continue;
        if (ud.pending && shakeT >= ud.freeAt) { launch(P, m); continue }
        const hr = Math.max(0, ud.by) / P.H, u = P.u * gain * Math.pow(hr, 1.1), uz = P.uz * gain * Math.pow(hr, 1.1);
        let y = ud.by + (ud.jy || 0), x = ud.bx + u + (ud.jx || 0);
        if (ud.drop) { const k = Math.max(0, Math.min(1, (now - ud.dropT) / .45)); y += ud.drop * (1 - k) * (1 - k); if (k >= 1) ud.drop = 0 }
        if (P.dk > 0) {
          if (ud.gcol) { m.scale.y = 1 - .8 * P.dk; y = .3 + (ud.h * m.scale.y) / 2; m.rotation.z = .45 * P.dk * Math.sign(ud.bx || 1) }
          else if (!ud.car && ud.by > P.SH[0] - .45) { y += dropY; x += tilt * (ud.by - P.SH[0]) }
        }
        m.position.set(x, y, ud.bz + uz);
        if (ud.rz) m.rotation.z = ud.rz + (ud.q ? 0 : 0);
      }
      for (const m of P.free) {
        const ud = m.userData; if (ud.rest) continue;
        ud.vy -= 9.8 * dt; m.position.x += ud.vx * dt; m.position.y += ud.vy * dt; m.position.z += ud.vz * dt;
        m.rotation.x += ud.ax * dt; m.rotation.y += ud.ay * dt; m.rotation.z += ud.az * dt;
        if (ud.vy < 0) { const k = Math.round((m.position.x - P.x) / .5) + ',' + Math.round(m.position.z / .5), base = P.hm.get(k) || (Math.abs(m.position.x - P.x) < 4 && Math.abs(m.position.z) < 3.6 ? .3 : 0), hh = Math.min(ud.h, .5);
          if (m.position.y <= base + hh / 2) { m.position.y = base + hh / 2; P.hm.set(k, base + hh * .75); ud.rest = 1; m.rotation.x *= .3; m.rotation.z *= .3 } }
      }
    }
  }

  /* ---------- labels on the model ---------- */
  const V = () => new THREE.Vector3();
  function hotspots() {
    const box_ = el.querySelector('.sb-hots'); if (!box_) return;
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight; let html = '', n = 0;
    for (const P of slots) {
      const M_ = BUILD_HOT(P); if (buildStep || P.st >= 3) continue;
      M_.forEach((hp, i) => { n++; const v = V().set(hp[0] + P.T.position.x, hp[1] + .3, hp[2]).project(cam); if (v.z > 1) return;
        const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; html += `<button type="button" class="sb-hot${sel === P.key + i ? ' on' : ''}" data-sb="hot" data-k="${P.key}" data-i="${i}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px)" aria-label="${esc(hp[3])}">${i + 1}</button>` });
    }
    if (box_.innerHTML !== html) box_.innerHTML = html;
  }
  const BUILD_HOT = P => P.hot || [];
  function loop(t) {
    raf = 0; if (!visible || H.view !== 'quakes') return;
    const now = t / 1000, dt0 = Math.min(.05, now - (lastT || now)); lastT = now;
    const dt = dt0 * (slow ? .3 : 1);
    if (needFit) fit();
    if (spin && !reduce) theta += dt0 * .12;
    step(dt, now);
    cam.position.set(target.x + dist * Math.sin(phi) * Math.sin(theta), target.y + dist * Math.cos(phi), target.z + dist * Math.sin(phi) * Math.cos(theta)); cam.lookAt(target);
    R.render(scene, cam); hotspots();
    raf = requestAnimationFrame(loop);
  }
  function play() { if (!raf && visible && R) { lastT = 0; raf = requestAnimationFrame(loop) } }

  /* ---------- panel, status, buttons ---------- */
  function status() {
    const s = el.querySelector('.sb-status'); if (!s) return;
    s.innerHTML = slots.map(P => { const st = P.st, M_ = MODELS[P.key], lbl = shakeT < 0 && st === 0 ? ['idle', 'Ready', '○'] : st >= 3 ? ['bad', 'Collapsed', '✕'] : st === 2 ? ['warn', 'Partly damaged', '!'] : st === 1 ? ['minor', 'Cracks only', '~'] : ['good', 'Standing', '✓'];
      return `<div class="sb-st"><b>${esc(M_.n)}</b><span class="chip ${lbl[0]}"><i aria-hidden="true">${lbl[2]}</i>${lbl[1]}</span></div>` }).join('');
  }
  function panel() {
    const p = el.querySelector('.sb-info'); if (!p) return;
    if (buildStep) { const [t, d] = STEPS[buildStep - 1]; p.innerHTML = `<p class="sb-k">STEP ${buildStep} OF ${STEPS.length}</p><h3>${esc(t)}</h3><p>${esc(d)}</p><div class="sb-stepnav"><button type="button" data-sb="sprev" ${buildStep < 2 ? 'disabled' : ''}>← Back</button><button type="button" data-sb="snext">${buildStep >= STEPS.length ? 'Shake it →' : 'Next step →'}</button></div><button type="button" class="sb-link" data-sb="sexit">Leave build mode</button>`; return }
    if (sel) { const [k, i] = [sel.replace(/\d+$/, ''), +sel.match(/\d+$/)[0]], P = slots.find(s => s.key === k), hp = P && P.hot[i];
      if (hp) { p.innerHTML = `<p class="sb-k">${esc(MODELS[k].n.toUpperCase())} · POINT ${i + 1}</p><h3>${esc(hp[3])}</h3><p>${esc(hp[4])}</p><button type="button" class="sb-link" data-sb="unsel">← Back to the building</button>`; return } }
    p.innerHTML = slots.map(P => { const M_ = MODELS[P.key]; return `<p class="sb-k">${esc(M_.s.toUpperCase())}</p><h3>${esc(M_.n)} <span class="chip ${M_.verdict === 'good' ? 'good' : 'bad'}"><i aria-hidden="true">${M_.verdict === 'good' ? '✓' : '✕'}</i>${M_.verdict === 'good' ? 'Earthquake-resistant' : 'High risk'}</span></h3><p>${esc(M_.d)}</p><ol class="sb-hl">${P.hot.map((h, i) => `<li><button type="button" data-sb="hot" data-k="${P.key}" data-i="${i}"><b>${i + 1}</b>${esc(h[3])}</button></li>`).join('')}</ol>` }).join('<hr>');
  }
  function syncBtns() {
    if (!el) return;
    for (const b of el.querySelectorAll('[data-sb="lv"]')) b.setAttribute('aria-pressed', String(+b.dataset.v === level));
    for (const b of el.querySelectorAll('[data-sb="pick"]')) { const k = b.dataset.k; b.setAttribute('aria-pressed', String(k === modelA || (compare && k === modelB))); b.classList.toggle('b', compare && k === modelB) }
    for (const [k, v] of [['xray', xray], ['cmp', compare], ['slow', slow], ['spin', spin]]) { const b = el.querySelector(`[data-sb="${k}"]`); if (b) b.setAttribute('aria-pressed', String(v)) }
    for (const b of el.querySelectorAll('[data-sb="step"]')) b.setAttribute('aria-current', +b.dataset.v === buildStep ? 'step' : 'false');
    const sh = el.querySelector('[data-sb="shake"]'); if (sh) sh.textContent = shakeT >= 0 ? 'Shaking…' : 'Shake';
    const cl = el.querySelector('.sb-cmpnote'); if (cl) cl.hidden = !compare;
  }
  function setX(v) { xray = v; for (const k in MAT) if (MAT[k].userData.xr) { MAT[k].transparent = v; MAT[k].opacity = v ? .16 : 1; MAT[k].depthWrite = !v; MAT[k].needsUpdate = true }
    for (const P of slots) for (const m of P.parts) if (m.userData.kind === 'steel') m.visible = v || (buildStep >= 3 && P.key === 'safe' && buildStep === 3) ; syncBtns() }

  /* ---------- the page section ---------- */
  // one view at a time: the shake table, then the guides
  const DK = [['shake', 'Shake table'], ['steps', 'Build it right'], ['kashmir', 'Taq and dhajji'], ['check', 'Check your house'], ['retro', 'Make an old house safer'], ['infra', 'Beyond the house'], ['rules', 'The rules']];
  let dk = 'shake';
  function setDk(k, focus) {
    dk = k;
    for (const b of el.querySelectorAll('.sb-dk .dk-tabs [data-k]')) { const on = b.dataset.k === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) { const r = b.parentNode; if (b.offsetLeft < r.scrollLeft || b.offsetLeft + b.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollLeft = b.offsetLeft - 16; if (focus) b.focus({ preventScroll: true }) } }
    for (const p of el.querySelectorAll('.sb-dk .dk-pane')) p.hidden = p.dataset.pane !== k;
    if (k === 'shake') { needFit = true; play() }
  }
  function html() {
    const card = k => { const M_ = MODELS[k]; return `<button type="button" class="sb-pick ${M_.verdict}" data-sb="pick" data-k="${k}" aria-pressed="false"><span class="ic" aria-hidden="true">${M_.verdict === 'good' ? '✓' : '✕'}</span><b>${esc(M_.n)}</b><small>${esc(M_.s)}</small></button>` };
    return `
    <header class="sb-head"><p class="eq-kick"><i class="eq-dot" aria-hidden="true"></i>BUILD SAFE</p><h2>Homes that stand up to earthquakes</h2>
      <p class="eq-sub">Most people killed in earthquakes are killed by buildings, not by the shaking itself. Put six kinds of Kashmiri buildings on a shake table, turn up the shaking and see what happens. Drag to turn the view, use X-ray to see the steel and timber inside, and tap the numbers for details.</p></header>
    <div class="dk sb-dk">
    <div class="dk-tabs" role="tablist" aria-label="Build safe views">${DK.map(([k, n], i) => `<button type="button" role="tab" data-sb="dk" data-k="${k}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${n}</button>`).join('')}</div>
    <div class="dk-stage">
    <div class="dk-pane" data-pane="shake">
    <div class="sb-picks" role="group" aria-label="Choose a building">${ORDER.map(card).join('')}</div>
    <p class="sb-cmpnote" hidden>Compare: the first building you tap goes on the left, the next on the right.</p>
    <div class="sb-view">
      <div class="sb-stage"><canvas class="sb-cv" aria-label="3D shake table with the chosen building"></canvas><div class="sb-hots"></div><div class="sb-status" aria-live="polite"></div>
        <div class="sb-load">Loading 3D models</div>
        <div class="sb-zoom"><button type="button" data-sb="zin" aria-label="Zoom in">+</button><button type="button" data-sb="zout" aria-label="Zoom out">−</button></div>
        <div class="sb-bar">
          <button type="button" class="sb-go" data-sb="shake">Shake</button>
          <div class="sb-lv" role="group" aria-label="Shaking strength">${LV.map(([r, n], i) => `<button type="button" data-sb="lv" data-v="${i + 1}" aria-pressed="false" title="${n}"><b>${r}</b><small>${n}</small></button>`).join('')}</div>
          <button type="button" data-sb="reset" title="Rebuild">↺ Reset</button>
          <button type="button" data-sb="xray" aria-pressed="false">X-ray</button>
          <button type="button" data-sb="cmp" aria-pressed="false">Compare</button>
          <button type="button" data-sb="slow" aria-pressed="false">Slow</button>
          <button type="button" data-sb="spin" aria-pressed="false">Turn</button>
        </div></div>
      <aside class="sb-info" aria-live="polite"></aside>
    </div>
    <p class="eq-note">Shaking strength uses the intensity scale (VI to X): how hard the ground shakes at one place, not the magnitude. A magnitude 7 can mean X near the fault and VI far away. This is an illustration of typical behaviour seen after real earthquakes, not an engineering test of any building.</p></div>

    <div class="dk-pane" data-pane="steps" hidden><h2 class="eq-h">Build it right, step by step <small>a two-storey brick house as per IS 4326</small></h2>
      <ol class="sb-steps">${STEPS.map(([t], i) => `<li><button type="button" data-sb="step" data-v="${i + 1}"><b>${i + 1}</b>${esc(t)}</button></li>`).join('')}</ol><p class="eq-note">Tap a step: the shake table builds the house one stage at a time.</p></div>

    <div class="dk-pane" data-pane="kashmir" hidden><h2 class="eq-h">Kashmir already knew how <small>taq and dhajji dewari</small></h2><div class="sb-cards">
      <article><h3>Taq</h3><p>Brick or stone walls with timber runners laid flat inside them at every floor and window level, notched together at the corners. The wood stops cracks from spreading and keeps the walls from peeling apart. Seen in many old Srinagar houses and shrines.</p></article>
      <article><h3>Dhajji dewari</h3><p>"Patchwork quilt wall": a timber frame with small panels of brick or stone. Light and flexible. After the 2005 earthquake, engineers found many old dhajji and taq houses standing next to collapsed concrete and plain brick buildings.</p></article>
      <article><h3>Keep them strong</h3><p>Both need sound, dry timber with good joints. Rotten wood, removed runners or a heavy concrete slab added on top cancel the benefit. Old houses can be repaired the same way they were built.</p></article>
      <article><h3>Modern versions</h3><p>India's code for low-strength masonry (IS 13828) and guidelines from the National Disaster Management Authority describe bands, corner reinforcement and timber or steel ties that follow the same idea with today's materials.</p></article></div></div>

    <div class="dk-pane" data-pane="check" hidden><h2 class="eq-h">Check your house <small>11 questions, answers stay on your phone</small></h2><div class="sb-quiz"><div class="sb-qs"></div><aside class="sb-res" aria-live="polite"></aside></div></div>

    <div class="dk-pane" data-pane="retro" hidden><h2 class="eq-h">Making an old house safer <small>retrofitting</small></h2><div class="sb-cards">
      <article><h3>Belts on the walls</h3><p>Steel mesh or bars fixed round the walls at lintel and roof level and covered in cement plaster, working like the bands of a new house.</p></article>
      <article><h3>Tie the corners</h3><p>Vertical steel bars or mesh strips at corners and beside openings, anchored into the foundation and the roof band.</p></article>
      <article><h3>Lighten the top</h3><p>Remove heavy parapets, loose stones and unused top floors. Move water tanks down or strap them to the frame.</p></article>
      <article><h3>Fix soft storeys</h3><p>Add concrete walls or steel bracing in some bays of an open ground floor, and wrap weak columns, after an engineer's check.</p></article>
      <article><h3>Inside the house</h3><p>Strap almirahs, gas cylinders and heaters (bukhari) to the wall; keep heavy things low; know the safe spots and keep the way out clear.</p></article>
      <article><h3>Get it checked</h3><p>IS 13935 sets out how engineers check and strengthen masonry houses. Ask a qualified structural engineer before cutting walls or adding floors.</p></article></div></div>

    <div class="dk-pane" data-pane="infra" hidden><h2 class="eq-h">Beyond the house <small>local infrastructure</small></h2><div class="sb-cards sb-infra">
      <article><h3>Schools and hospitals</h3><p>India's code designs them for 1.5 times the force of an ordinary building, because they must stay usable after a quake. Many older school buildings in J&amp;K are plain masonry and need checking and strengthening first.</p></article>
      <article><h3>Bridges</h3><p>Spans can slide off their supports. Wide seats, restrainers that stop spans falling, and flexible bearings keep the Jhelum and highway bridges usable for rescue.</p></article>
      <article><h3>Hill roads and slopes</h3><p>In the hills, quakes trigger landslides that cut roads for days, as after the 2005 earthquake. Retaining walls, drainage, rock bolts and keeping building off unstable slopes reduce this.</p></article>
      <article><h3>Water, power and gas</h3><p>Flexible joints where pipes enter tanks and buildings, anchored transformers and tanks, and automatic shut-off where possible prevent fires and long outages.</p></article>
      <article><h3>Old city lanes</h3><p>Narrow lanes fill with rubble. Open spaces, clear routes for fire and ambulances, and stronger buildings on key lanes save lives in dense areas like downtown Srinagar.</p></article>
      <article><h3>Soft ground</h3><p>Much of Srinagar sits on soft, wet river and lake deposits, which can make shaking stronger and, in places, turn to mush (liquefaction). Deeper or wider foundations and soil tests matter here.</p></article></div></div>

    <div class="dk-pane" data-pane="rules" hidden><h2 class="eq-h">The rules <small>Bureau of Indian Standards</small></h2><div class="sb-rules">
      <div><b>IS 1893 (Part 1): 2016</b><span>Earthquake design forces and the zone map. The Kashmir valley is in Zone V, the highest; most of Jammu and Ladakh is in Zone IV. A 2025 revision placed the whole Himalaya, J&amp;K and Ladakh included, in a new Zone VI; news reports say it was withdrawn in March 2026 for review.</span></div>
      <div><b>IS 4326: 2013</b><span>Earthquake-resistant construction of buildings: bands, corner bars, openings.</span></div>
      <div><b>IS 13920: 2016</b><span>Steel detailing for concrete frames so they bend without breaking.</span></div>
      <div><b>IS 13828: 1993</b><span>Making low-strength masonry (mud, stone, brick) houses safer.</span></div>
      <div><b>IS 13935: 2009</b><span>Checking, repairing and strengthening existing masonry buildings.</span></div>
      <div><b>Building permission</b><span>In towns, plans need approval from the local body or development authority. Ask for a structural design by a qualified engineer.</span></div></div>
      <p class="eq-note">This section is general public information, not a design. Every building needs its own design by a qualified engineer.</p></div>
    </div></div>`;
  }

  /* ---------- the house check ---------- */
  const QS = [
    ['eng', 'Was the house designed or checked by a qualified engineer?', 1, 'Have a structural engineer check the house, especially before adding a floor.'],
    ['mortar', 'Are the walls laid in cement mortar (not mud)?', 1, 'Mud-mortar walls are weak in shaking: strengthen with bands and corner mesh (IS 13828).'],
    ['bands', 'Are there concrete or timber bands running right round the walls (at least at lintel and roof level)?', 1, 'Add steel-mesh "belts" at lintel and roof level: the most important single fix.'],
    ['bars', 'Are there steel bars in the corners and wall junctions?', 1, 'Corners peel apart first: add vertical bars or mesh strips at corners.'],
    ['corner', 'Are doors and windows at least 60 cm away from corners?', 1, 'Openings near corners weaken them: avoid new ones there and frame existing ones in concrete or steel.'],
    ['roof', 'Is the roof light (tin sheets) and fixed to the walls, or a concrete slab designed by an engineer?', 1, 'Tie the roof to the walls, and do not put a concrete slab on walls without bands.'],
    ['shape', 'Is the plan simple and regular (rectangle-like, no big overhangs)?', 1, 'L- or T-shaped houses twist: a gap (separation joint) or extra walls help.'],
    ['soft', 'Is the ground floor open (parking or shops) with walls only above?', 0, 'Soft storey: add walls or bracing in some ground-floor bays after an engineer\'s check.'],
    ['site', 'Is it on firm, flat ground (not a steep slope, filled land or riverbank)?', 1, 'On slopes or soft ground, have the foundation and retaining walls checked.'],
    ['top', 'Is there a heavy parapet or an unfixed water tank on the roof?', 0, 'Lower the parapet, and move or strap down the water tank.'],
    ['cracks', 'Are there diagonal or X-shaped cracks in the walls?', 0, 'Diagonal cracks mean the walls have already been stressed: get them checked before winter loads and the next quake.']];
  let ans = {}; try { ans = JSON.parse(localStorage.getItem('cn-house') || '{}') } catch (e) { }
  function quiz() {
    const q = el.querySelector('.sb-qs'), r = el.querySelector('.sb-res'); if (!q) return;
    q.innerHTML = QS.map(([k, t]) => `<div class="sb-q"><p>${esc(t)}</p><div class="eq-seg" role="radiogroup" aria-label="${esc(t)}">${[['y', 'Yes'], ['n', 'No'], ['u', 'Not sure']].map(([v, n]) => `<button type="button" data-sb="ans" data-k="${k}" data-v="${v}" aria-pressed="${ans[k] === v}">${n}</button>`).join('')}</div></div>`).join('');
    let score = 0, done = 0, tips = [];
    for (const [k, , good, tip] of QS) { const a = ans[k]; if (!a) continue; done++; const ok = (a === 'y') === !!good && a !== 'u'; if (ok) score++; else tips.push([a === 'u' ? 'Find out' : 'Fix', tip]) }
    const pct = done ? Math.round(score / QS.length * 100) : 0, lvl = done < 6 ? null : pct >= 80 ? ['good', 'Good signs'] : pct >= 50 ? ['warn', 'Some concerns'] : ['bad', 'High risk'];
    r.innerHTML = `<p class="sb-k">YOUR HOUSE</p><div class="sb-meter" role="img" aria-label="${score} of ${QS.length} safe answers"><i style="width:${(score / QS.length * 100).toFixed(0)}%"></i></div><p><b>${score} of ${QS.length}</b> safe answers${done < QS.length ? ` · ${QS.length - done} unanswered` : ''}</p>${lvl ? `<span class="chip ${lvl[0]}"><i aria-hidden="true">${lvl[0] === 'good' ? '✓' : lvl[0] === 'warn' ? '!' : '✕'}</i>${lvl[1]}</span>` : '<p class="eq-note">Answer at least six questions for a result.</p>'}
      ${tips.length ? `<ul class="sb-tips">${tips.map(([a, t]) => `<li><b>${a}:</b> ${esc(t)}</li>`).join('')}</ul>` : ''}<p class="eq-note">A rough self-check, not an inspection.</p><button type="button" class="sb-link" data-sb="qreset">Clear answers</button>`;
  }

  /* ---------- events ---------- */
  function onClick(e) {
    const b = e.target.closest('[data-sb]'); if (!b) return; const k = b.dataset.sb;
    if (k === 'step') setDk('shake');
    if (k === 'dk') setDk(b.dataset.k);
    else if (k === 'pick') {
      if (buildStep) { buildStep = 0 }
      if (compare) { if (b.dataset.k === modelA || b.dataset.k === modelB) return; modelA = modelB; modelB = b.dataset.k } else modelA = b.dataset.k;
      if (R) setModels(); else syncBtns();
    } else if (k === 'lv') { level = +b.dataset.v; syncBtns() }
    else if (k === 'shake') { if (!R) return; if (shakeT >= 0 || slots.some(P => P.st)) setModels(); for (const P of slots) { P.u = P.uz = P.u_v = P.uz_v = 0; P.st = 0 } shakeT = 0; syncBtns(); status(); el.querySelector('.sb-stage').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
    else if (k === 'reset') { if (R) setModels() }
    else if (k === 'xray') setX(!xray);
    else if (k === 'cmp') { compare = !compare; if (compare && modelB === modelA) modelB = modelA === 'safe' ? 'weak' : 'safe'; buildStep = 0; if (R) setModels(); else syncBtns() }
    else if (k === 'slow') { slow = !slow; syncBtns() }
    else if (k === 'spin') { spin = !spin; syncBtns() }
    else if (k === 'zin') dist = Math.max(8, dist * .85);
    else if (k === 'zout') dist = Math.min(40, dist * 1.18);
    else if (k === 'hot') { sel = b.dataset.k + b.dataset.i; panel() }
    else if (k === 'unsel') { sel = null; panel() }
    else if (k === 'step' || k === 'snext' || k === 'sprev') {
      const v = k === 'step' ? +b.dataset.v : buildStep + (k === 'snext' ? 1 : -1);
      if (v > STEPS.length) { buildStep = 0; modelA = 'safe'; compare = false; setModels(); level = 4; syncBtns(); shakeT = 0; return }
      const was = buildStep; buildStep = Math.max(1, v); compare = false;
      el.querySelector('.sb-view').scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (!R) return; if (!was || slots[0].key !== 'safe' || slots[0].st) setModels(); else { applyStep(slots[0], false); panel(); syncBtns() }
    } else if (k === 'sexit') { buildStep = 0; setModels() }
    else if (k === 'ans') { ans[b.dataset.k] = ans[b.dataset.k] === b.dataset.v ? undefined : b.dataset.v; try { localStorage.setItem('cn-house', JSON.stringify(ans)) } catch (e) { } quiz() }
    else if (k === 'qreset') { ans = {}; try { localStorage.removeItem('cn-house') } catch (e) { } quiz() }
  }

  async function start() {
    if (started) return; started = true;
    try { THREE = await loadThree() } catch (e) { el.querySelector('.sb-load').textContent = 'The 3D view could not load. The guide below still works.'; started = false; return }
    initScene(); el.classList.add('sb-ok'); setX(false); fit(); play();
  }
  function mount(host) {
    if (!host) return;
    if (!el) {
      el = host; el.innerHTML = html(); el.addEventListener('click', onClick); quiz(); syncBtns(); panel();
      el.querySelector('.sb-dk .dk-tabs').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const i = DK.findIndex(x => x[0] === dk); setDk(DK[(i + d + DK.length) % DK.length][0], true) });
      new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { start(); play() } }, { rootMargin: '200px' }).observe(el.querySelector('.sb-view'));
    } else if (visible) play();
  }
  return { mount };
} };
