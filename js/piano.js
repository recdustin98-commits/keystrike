// Piano keys: every letter always plays its own note. White keys of a piano, low to high:
// bottom row z..m = C3..B3, middle row a..l = C4..D5, top row q..p = E5..G6.
// All in C major, the same key as the background tune, so any word fits on top of it.
const ORDER = 'zxcvbnmasdfghjklqwertyuiop';
const SCALE = [0, 2, 4, 5, 7, 9, 11];
export const midiOf = c => { const i = ORDER.indexOf(c); return i < 0 ? null : 48 + 12 * Math.floor(i / 7) + SCALE[i % 7]; };

const VOL = 0.14, LEN = 1.5;

/* One piano-like note: slightly stretched partials, the high ones dying first, plus a soft hammer tap. */
export function renderNote(midi, rate) {
  const f0 = 440 * Math.pow(2, (midi - 69) / 12), n = Math.floor(rate * LEN), out = new Float32Array(n);
  const hi = (midi - 48) / 43;                       // 0 = lowest key, 1 = highest
  for (let k = 1; k <= 10; k++) {
    const f = f0 * k * Math.sqrt(1 + 0.0004 * k * k); if (f > Math.min(9000, rate * 0.45)) break;
    const amp = Math.pow(k, -1.25 - hi * 0.9), dec = (2.2 + hi * 2.2) * (1 + (k - 1) * 0.45), w = 2 * Math.PI * f / rate, d = Math.exp(-dec / rate);
    const cr = Math.cos(w) * d, sr = Math.sin(w) * d; let x = amp * Math.cos(k * 1.7), y = amp * Math.sin(k * 1.7);
    for (let i = 0; i < n; i++) { out[i] += y; const q = x * cr - y * sr; y = x * sr + y * cr; x = q; }   // a decaying sine, one turn per sample
  }
  let lp = 0; const tap = Math.floor(rate * 0.012);
  for (let i = 0; i < tap; i++) { lp += 0.25 * (Math.random() * 2 - 1 - lp); out[i] += lp * 0.5 * (1 - i / tap); }
  const att = Math.floor(rate * 0.003), rel = Math.floor(rate * 0.15); let pk = 0;
  for (let i = 0; i < n; i++) { if (i < att) out[i] *= i / att; if (i > n - rel) out[i] *= (n - i) / rel; pk = Math.max(pk, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] /= pk;
  return out;
}

export function makePiano() {
  let bufs = {}, rate = 0, live = [], lastC = '', lastT = -1;
  const buf = (a, c) => {
    if (rate !== a.sampleRate) { bufs = {}; rate = a.sampleRate; }
    if (!bufs[c]) { const d = renderNote(midiOf(c), rate); bufs[c] = a.createBuffer(1, d.length, rate); bufs[c].getChannelData(0).set(d); }
    return bufs[c];
  };
  return {
    /* Prepare the notes a few milliseconds at a time, so the first key press is instant. */
    warm(a) { let i = 0; const go = () => { if (i < ORDER.length) { buf(a, ORDER[i++]); setTimeout(go, 15); } }; go(); },
    play(a, c) {
      if (midiOf(c) == null) return;
      const t = a.currentTime, held = c === lastC && t - lastT < 0.06;
      lastC = c; lastT = t; if (held) return;       // a held-down key repeats by itself; a piano key does not
      // Notes already ringing fade quickly, so fast typing stays clear and never adds up to a loud pile.
      for (const v of live) if (!v.out) { v.out = true; v.g.gain.setTargetAtTime(0, t, v.c === c ? 0.02 : 0.12); v.s.stop(t + (v.c === c ? 0.15 : 0.8)); }
      const s = a.createBufferSource(), g = a.createGain(), v = { s, g, c, out: false };
      s.buffer = buf(a, c); g.gain.value = VOL * (1 - 0.35 * (midiOf(c) - 48) / 43);
      s.connect(g).connect(a.destination); s.start(t);
      live.push(v); s.onended = () => { live = live.filter(x => x !== v); g.disconnect(); };
    },
  };
}
