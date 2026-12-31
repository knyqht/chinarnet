/* The aspirant reel and "Kashmir explained" (spec.board from lib.mjs): a headline, then cards that arrive one by one and stay
   readable to the end. Uses render.html's drawing helpers. BRD.setup(spec) measures everything first, so text that
   does not fit is reported before posting. */
window.BRD = (() => {
  const X = 70, W0 = 940, TOP = 330, BOTTOM = 1480;   // clear of Instagram's top bar, and of the caption at the bottom
  let B, step, OUT, first = 2.7;
  // cards are measured from the largest text size down until all of them fit
  function measure(spec) {
    const b = spec.board, wx = b.rows[0].head ? 118 : 36;
    for (const s of [38, 36, 34, 32, 30, 28]) for (const hs of [64, 58, 52]) {
      const head = fitHead(spec.title, spec.hi, 900, 3, [hs, hs - 6]);
      let y = TOP + 44 + 30 + head.size; const headY = y; y += (head.lines.length - 1) * head.lh + 44;
      let news = null;
      if (b.news) { const L = fits(layout([{ t: b.news.text, font: '500 30px Poppins', color: '#fff' }], W0 - 72)); news = { L, y, h: 74 + L.length * 40 }; y += news.h + 26 }
      const lh = Math.round(s * 1.28), rows = b.rows.map(r => {
        const L = fits(layout([{ t: r.text, font: `${r.head ? 400 : 600} ${s}px Poppins`, color: '#fff' }], W0 - wx - 40));
        const h = (r.head ? 68 : 82) + L.length * lh + 12, o = { r, L, y, h }; y += h + 18; return o });
      if (y <= BOTTOM) { const slack = Math.min(26, (BOTTOM - y) / (rows.length + 1)); rows.forEach((o, i) => o.y += slack * (i + (news ? 1 : .4))); return { head, headY, news, rows, s, lh, wx, footY: Math.min(BOTTOM + 34, rows.at(-1).y + rows.at(-1).h + 62) } }
    }
    return null;
  }
  async function setup(spec) {
    RS = spec; cv.width = RW; cv.height = RH; RS.L = { head: { lines: [] }, body: [] };
    RM = makeMap(RW, RH, 1.25, spec.place, SX, SY); B = measure(spec);
    while (!B && !spec.board.news && spec.board.rows.length > 2) { spec.board.rows.pop(); B = measure(spec) }   // too much text: the least pressing notice goes (the caption still has it)
    if (!B) throw new Error('board: no room');
    step = spec.board.news ? 3 : 2.2; first = spec.board.news ? 4.2 : 2.7;
    OUT = first + step * B.rows.length + 2.6;   // the full board stays up long enough to read or to save
    return { fps: 30, duration: OUT + 4, outro: OUT, cover: OUT - .6, cues: B.rows.map((_, i) => first + i * step) };
  }
  function card(o, i, t) {
    const t0 = first + i * step, a = eo(clamp((t - t0) / .45)); if (a <= 0) return;
    const r = o.r, now = t < t0 + step && t < OUT - 1.6 ? 1 : 0, dx = (1 - a) * 60, col = r.col || GOLD;
    g.save(); g.translate(dx, 0); glass(X, o.y, W0, o.h, 26, a);
    g.globalAlpha = a; g.save(); g.beginPath(); g.roundRect(X, o.y, W0, o.h, 26); g.clip(); g.fillStyle = col; g.fillRect(X, o.y, 9, o.h);
    if (now) { g.globalAlpha = a * .13 * (1 - ss(t0 + step - .5, t0 + step, t)); g.fillRect(X, o.y, W0, o.h) } g.restore();
    g.globalAlpha = a; let y = o.y + 56;
    if (r.head) {
      g.fillStyle = GOLD; g.beginPath(); g.arc(X + 64, o.y + 58, 29, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '800 32px "Space Grotesk"'; g.textAlign = 'center'; g.fillText(String(i + 1), X + 64, o.y + 69); g.textAlign = 'left';
      g.font = `700 ${B.s}px Poppins`; g.fillStyle = GOLD; g.fillText(r.head, X + B.wx, y); y += B.lh + 4;
    } else {
      g.font = '700 22px Poppins'; let w = -2; for (const c of r.chip) w += g.measureText(c).width + 2; w += 32;
      g.fillStyle = col; g.beginPath(); g.roundRect(X + B.wx, o.y + 24, w, 38, 19); g.fill(); g.fillStyle = '#0b0d11'; spaced(r.chip, X + B.wx + 16, o.y + 51, 2, 'left'); y = o.y + 62 + B.lh;
      if (r.note) { const f = '500 23px Poppins', n = inClip(r.note, f, W0 - B.wx - w - 50); g.font = f; g.fillStyle = 'rgba(228,232,239,.85)'; g.fillText(n, X + B.wx + w + 18, o.y + 51) }
    }
    o.L.forEach((l, j) => { g.globalAlpha = 1; drawWords(l, X + B.wx, y + j * B.lh, a) });
    g.restore(); g.globalAlpha = 1;
  }
  function scene(t) {
    const W = RW, H = RH, b = RS.board, z = 1 + .1 * eio(clamp((t - 1.2) / OUT));
    mapLayer(RM, t, z, -18 * eio(clamp((t - 1.2) / OUT)), 0, () => 0); g.fillStyle = 'rgba(4,6,11,.58)'; g.fillRect(0, 0, W, H); shade(W, H, 420, 1300, 1700, .82);
    brand(1, W);
    const s = 1.3; if (t >= s) redTag(b.tag, X, TOP, eo(clamp((t - s) / .25)), eo(clamp((t - s - .3) / .32)));
    B.head.lines.forEach((l, i) => { const a = eo(clamp((t - 1.4 - i * .12) / .45)); if (a) drawWords(l, X, B.headY + i * B.head.lh + (1 - a) * 18, a) });
    if (B.news) { const a = ss(2.2, 2.7, t), n = B.news; if (a > 0) { glass(X, n.y, W0, n.h, 22, a); g.globalAlpha = a; g.font = '700 22px Poppins'; g.fillStyle = GOLD; spaced(b.news.label, X + 36, n.y + 46, 3, 'left'); g.globalAlpha = 1; n.L.forEach((l, j) => drawWords(l, X + 36, n.y + 90 + j * 40, a)) } }
    B.rows.forEach((o, i) => card(o, i, t));
    const fa = ss(first + step * (B.rows.length - 1) + .6, first + step * (B.rows.length - 1) + 1.1, t);
    if (fa) { g.globalAlpha = fa; g.font = '600 23px Poppins'; g.fillStyle = GOLD; spaced(b.foot, X, B.footY, 3, 'left'); g.globalAlpha = 1 }
    end(t);
  }
  function end(t) {
    const b = OUT, cx = RW / 2, cy = SY + 40, out = ss(b, b + .5, t); if (!out) return;
    g.fillStyle = `rgba(4,5,7,${.84 * out})`; g.fillRect(0, 0, RW, RH);
    const p = clamp((t - b - .3) / .55); if (p <= 0) return;
    const sz = 200 * (p < .6 ? lerp(.55, 1.08, eo(p / .6)) : lerp(1.08, 1, eio((p - .6) / .4)));
    closing(cx, cy, clamp(p * 2), t - b); g.save(); g.globalAlpha = clamp(p * 2); g.beginPath(); g.roundRect(cx - sz / 2, cy - sz / 2, sz, sz, sz * .22); g.clip(); g.drawImage(ICON, cx - sz / 2, cy - sz / 2, sz, sz); g.restore();
    const ta = ss(b + .7, b + 1.2, t); if (!ta) return; g.globalAlpha = ta; g.textAlign = 'center';
    g.font = '700 58px "Space Grotesk"'; g.fillStyle = '#fff'; g.fillText(ENDL[0], cx, SY + 255 + (1 - ta) * 14);
    g.font = '500 32px Poppins'; g.fillStyle = '#e6e9ee'; g.fillText(ENDL[1], cx, SY + 312 + (1 - ta) * 14); g.textAlign = 'left';
    g.globalAlpha = ss(b + 1.1, b + 1.6, t); g.font = '600 24px Poppins'; g.fillStyle = GOLD; spaced('WEBSITE & APP LAUNCHING SOON', cx, SY + 384, 4, 'center'); g.globalAlpha = 1;
  }
  return { setup, scene };
})();
