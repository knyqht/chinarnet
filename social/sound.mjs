// Sound for ChinarNet reels: a music bed plus sound effects timed to the animation in social/render.html.
// Everything is synthesised here from plain waveforms and noise (no samples, no third-party music).
// soundtrack({ mood, duration, pins, towns, seed }) -> WAV file bytes (Uint8Array), 48 kHz stereo 16-bit.

const SR = 48000;
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 * 2 - 1 } }
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

export function soundtrack({ mood = 'news', duration = 20, pins = 0, towns = 3, seed = 7, outro = 15.3, cues = [] } = {}) {
  const N = Math.round(SR * duration), L = new Float32Array(N), R = new Float32Array(N), rnd = rng(seed);
  const add = (i, v, pan = 0) => { if (i < 0 || i >= N) return; L[i] += v * Math.min(1, 1 - pan); R[i] += v * Math.min(1, 1 + pan) };

  /* ---------- effects ---------- */
  // whoosh: noise through a band-pass filter that sweeps up, panned left to right
  function whoosh(t0, len, gain = .5, f0 = 250, f1 = 3200) {
    let low = 0, band = 0; const s0 = Math.round(t0 * SR), n = Math.round(len * SR);
    for (let k = 0; k < n; k++) {
      const p = k / n, fc = f0 * Math.pow(f1 / f0, p), f = 2 * Math.sin(Math.PI * fc / SR);
      const x = rnd(); low += f * band; const high = x - low - .6 * band; band += f * high;
      const env = Math.pow(Math.sin(Math.PI * p), 1.6);
      add(s0 + k, band * env * gain, -0.8 + 1.6 * p);
    }
  }
  // impact: a falling sub-bass thump with a short burst of noise
  function impact(t0, gain = .9) {
    const s0 = Math.round(t0 * SR), n = Math.round(1.2 * SR); let ph = 0, lp = 0;
    for (let k = 0; k < n; k++) {
      const tt = k / SR, f = 38 + 90 * Math.exp(-tt * 9); ph += 2 * Math.PI * f / SR;
      lp += (rnd() - lp) * .08;
      add(s0 + k, (Math.sin(ph) * Math.exp(-tt * 3.2) + lp * 1.6 * Math.exp(-tt * 28)) * gain);
    }
  }
  function click(t0, gain = .25, f = 2200, pan = 0) {
    const s0 = Math.round(t0 * SR), n = Math.round(.05 * SR);
    for (let k = 0; k < n; k++) { const tt = k / SR; add(s0 + k, (Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt * 90) + rnd() * Math.exp(-tt * 600) * .6) * gain, pan) }
  }
  function blip(t0, f = 1320, gain = .16, pan = 0) {
    const s0 = Math.round(t0 * SR), n = Math.round(.35 * SR);
    for (let k = 0; k < n; k++) { const tt = k / SR; add(s0 + k, (Math.sin(2 * Math.PI * f * tt) + .3 * Math.sin(2 * Math.PI * f * 2 * tt)) * Math.exp(-tt * 14) * Math.min(1, tt * 400) * gain, pan) }
  }
  function chime(t0, f = 880, gain = .22) {
    const s0 = Math.round(t0 * SR), n = Math.round(3 * SR), parts = [[1, 1, 1.6], [2.76, .5, 2.6], [5.4, .25, 4], [8.9, .12, 6]];
    for (let k = 0; k < n; k++) { const tt = k / SR; let v = 0; for (const [m, a, d] of parts) v += a * Math.sin(2 * Math.PI * f * m * tt) * Math.exp(-tt * d); add(s0 + k, v * Math.min(1, tt * 300) * gain * .5, .15); add(s0 + k + 240, v * gain * .18, -.4) }
  }
  function riser(t0, len, gain = .12) { whoosh(t0, len, gain, 500, 7000) }

  /* ---------- music bed ---------- */
  const chords = { news: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], tense: [[45, 48, 52], [45, 48, 53], [44, 48, 51], [45, 48, 52]], weather: [[52, 56, 59, 63], [49, 52, 56, 59], [45, 49, 52, 56], [47, 51, 54, 57]], farm: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55]] }[mood] || [[50, 53, 57]];
  const bar = mood === 'weather' ? 4.8 : mood === 'farm' ? 4.4 : 4;
  const phase = new Float64Array(12);
  let wl = 0, wb = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR, ci = Math.floor(t / bar) % chords.length, nt = chords[ci];
    const xf = Math.min(1, (t % bar) / .6);           // soft change between chords
    const prev = chords[(ci + chords.length - 1) % chords.length];
    let v = 0;
    for (let j = 0; j < nt.length; j++) {
      const f = midi(nt[j] + 12) * (1 + (j % 2 ? .0025 : -.0025));
      phase[j] += 2 * Math.PI * f / SR;
      const fp = midi(((prev[j] ?? nt[j])) + 12); phase[j + 6] += 2 * Math.PI * fp / SR;
      const tone = p => Math.sin(p) + .22 * Math.sin(3 * p) + .1 * Math.sin(5 * p);
      v += (tone(phase[j]) * xf + tone(phase[j + 6]) * (1 - xf)) * (.6 + .4 * Math.sin(2 * Math.PI * .23 * t + j));
    }
    const bass = Math.sin(phase[11] += 2 * Math.PI * midi(nt[0] - 12) / SR) * .5;
    let bed = (v * .05 + bass * .09) * (mood === 'tense' ? .8 : 1);
    if (mood === 'weather') { const x = rnd(), fc = 640 + 300 * Math.sin(2 * Math.PI * .09 * t) + 150 * Math.sin(2 * Math.PI * .31 * t), f = 2 * Math.sin(Math.PI * fc / SR); wl += f * wb; const h = x - wl - .9 * wb; wb += f * h; bed += wb * .05 * (.6 + .4 * Math.sin(2 * Math.PI * .13 * t)) }
    // rhythm from the moment the scene lands until the closing card
    if (t > 1.6 && t < outro + .2) {
      const bpm = mood === 'tense' ? 84 : mood === 'weather' || mood === 'farm' ? 0 : 100;
      if (mood === 'farm') {   // a soft plucked arpeggio over the chords
        const step = 60 / 96 / 2, k = Math.floor((t - 1.6) / step), tb = (t - 1.6) - k * step, n = nt[[0, 1, 2, 3, 2, 1, 0, 2][k % 8] % nt.length] + 24;
        bed += Math.sin(2 * Math.PI * midi(n) * tb) * Math.exp(-tb * 9) * Math.min(1, tb * 600) * .035;
      }
      if (bpm) {
        const beat = 60 / bpm, tb = (t - 1.6) % beat;
        if (mood === 'tense' ? (Math.floor((t - 1.6) / beat) % 2 === 0) : true) bed += Math.sin(2 * Math.PI * (45 + 60 * Math.exp(-tb * 30)) * tb) * Math.exp(-tb * 9) * .22;
        const th = (t - 1.6 + beat / 2) % beat; if (mood !== 'tense') bed += rnd() * Math.exp(-th * 140) * .05;
      }
    }
    const fade = Math.min(1, t / 1.2) * Math.min(1, (duration - t) / 2);
    add(i, bed * fade);
  }

  /* ---------- effects on the reel's timeline ---------- */
  whoosh(.1, .65, .45); whoosh(.7, .45, .4, 3200, 300); whoosh(1.1, .55, .5);
  impact(1.6);
  click(1.45, .22, 1800, -.5); click(1.8, .28, 2400, -.4);
  [0, 1, 2].forEach(i => click(1.5 + i * .13, .1, 3000, -.2));
  click(2.5, .08, 3400);
  if (mood === 'weather') { riser(2.2, 1.9, .1); for (let i = 0; i < pins; i++) blip(3 + i * .22, midi(84 + [0, 3, 7, 10, 12, 15, 19, 22, 24][i % 9]), .12, (i % 3 - 1) * .5) }
  else { riser(2.2, 3.2, .07); for (let i = 0; i < towns; i++) blip(2.6 + i * .25, [1320, 1568, 1760][i % 3], .13, (i - 1) * .5) }
  for (const c of cues) { whoosh(c - .25, .6, .16, 400, 2600); blip(c + .5, 1568, .06) }   // scene changes in a long reel
  whoosh(outro, .7, .5); impact(outro + .55, .7); chime(outro + .7, mood === 'tense' ? 659.3 : 880);

  /* ---------- level and WAV ---------- */
  let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  if (!(peak > 0) || !isFinite(peak)) throw new Error('soundtrack came out silent or broken');
  const g = .89 / peak;
  const buf = new ArrayBuffer(44 + N * 4), dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)) };
  str(0, 'RIFF'); dv.setUint32(4, 36 + N * 4, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, N * 4, true);
  for (let i = 0, o = 44; i < N; i++, o += 4) { dv.setInt16(o, Math.max(-1, Math.min(1, L[i] * g)) * 32767, true); dv.setInt16(o + 2, Math.max(-1, Math.min(1, R[i] * g)) * 32767, true) }
  return new Uint8Array(buf);
}
