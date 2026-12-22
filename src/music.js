/**
 * The game's own music: a small score player on Web Audio, its instruments made on the spot (no samples), and a
 * piece for each place: the menus and each arena. Every piece is written out as parts over a form of
 * sections; each part plays in the sections it is marked for, and only once the fight is hot enough for it
 * (`intensity`, 0..1: the round, how close it is). So the music grows with the fight and settles in the menus.
 *
 *     const score = createScore(ctx, out, noise);
 *     score.start('dojo');       // a piece by id (PIECES)
 *     score.intensity(0.8);       // the drums and the lead come in
 *     score.stop();
 */

const A4 = 440;
const hz = (midi) => A4 * 2 ** ((midi - 69) / 12);

// ———————————————————————————————————————————————— the instruments

/** Each instrument plays a note: `t` when (seconds, the context's clock), `f` its pitch (Hz), `len` how long, `v` how hard. */
function instruments(ctx, out, noise) {
  const env = (g, t, a, peak, d, end = 0.0001) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + d);
  };
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const filter = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const hiss = (t, len) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t, Math.random() * 1.5); s.stop(t + len + 0.05); return s; };
  const play = (node, t, len) => { node.start(t); node.stop(t + len + 0.05); return node; };
  /** A sound's way out: dry, and some into the room. */
  const send = (node, room) => { node.connect(out.dry); if (room) { const r = gain(room); node.connect(r); r.connect(out.room); } };

  return {
    /** A big drum: a skin that drops in pitch, and the stick's thud. */
    taiko(t, f = 72, len = 0.9, v = 1) {
      const g = gain(); env(g, t, 0.004, 0.9 * v, len);
      const o = osc('sine', f * 2.1); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
      o.connect(g); play(o, t, len);
      const n = hiss(t, 0.12), nf = filter('lowpass', 900), ng = gain(); env(ng, t, 0.002, 0.5 * v, 0.09);
      n.connect(nf); nf.connect(ng); ng.connect(g);
      send(g, 0.35);
    },
    /** The drum's rim: a dry crack. */
    ka(t, f = 0, len = 0.05, v = 1) {
      const n = hiss(t, len), b = filter('bandpass', 2600, 2.5), g = gain(); env(g, t, 0.001, 0.55 * v, 0.045);
      n.connect(b); b.connect(g); send(g, 0.2);
    },
    /** A goblet drum's low "doum" and its high "tek". */
    doum(t, f = 95, len = 0.35, v = 1) {
      const g = gain(); env(g, t, 0.003, 0.75 * v, 0.32);
      const o = osc('sine', f * 1.4); o.frequency.setValueAtTime(f * 1.4, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      o.connect(g); play(o, t, 0.4); send(g, 0.2);
    },
    tek(t, f = 0, len = 0.06, v = 1) {
      const n = hiss(t, 0.08), b = filter('bandpass', 4200, 1.8), g = gain(); env(g, t, 0.001, 0.45 * v, 0.05);
      n.connect(b); b.connect(g); send(g, 0.15);
      const o = osc('triangle', 520), og = gain(); env(og, t, 0.001, 0.15 * v, 0.04); o.connect(og); og.connect(g); play(o, t, 0.06);
    },
    /** A kit: the kick, the snare. */
    boom(t, f = 52, len = 0.28, v = 1) {
      const g = gain(); env(g, t, 0.002, 0.85 * v, len);
      const o = osc('sine', f * 3); o.frequency.setValueAtTime(f * 3, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      o.connect(g); play(o, t, len); send(g, 0.05);
    },
    snare(t, f = 190, len = 0.16, v = 1) {
      const n = hiss(t, len), b = filter('highpass', 1300), g = gain(); env(g, t, 0.001, 0.42 * v, len); n.connect(b); b.connect(g);
      const o = osc('triangle', f), og = gain(); env(og, t, 0.001, 0.5 * v, 0.07); o.connect(og); og.connect(g); play(o, t, 0.09); send(g, 0.25);
    },
    /** A lead with an edge on it: two squares a hair apart, bent up into the note. */
    lead(t, f, len = 0.4, v = 1) {
      const g = gain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.075 * v, t + 0.012);
      g.gain.setValueAtTime(0.075 * v, t + Math.max(0.03, len - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.1);
      const lp = filter('lowpass', Math.min(7000, f * 6), 1.5), lfo = osc('sine', 5.8), depth = gain(0);
      depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.01, t + Math.max(0.25, len)); lfo.connect(depth); play(lfo, t, len + 0.15);
      for (const d of [-6, 6]) { const o = osc('square', f); o.detune.value = d; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04); depth.connect(o.frequency); o.connect(lp); play(o, t, len + 0.15); }
      lp.connect(g); send(g, 0.3);
    },
    /** A frame drum, struck with the hand: a soft low thump and a skin's ring. */
    frame(t, f = 110, len = 0.5, v = 1) {
      const g = gain(); env(g, t, 0.004, 0.6 * v, 0.45);
      const o = osc('sine', f * 1.6); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      o.connect(g); play(o, t, 0.5);
      const n = hiss(t, 0.1), nf = filter('bandpass', 1400, 0.8), ng = gain(); env(ng, t, 0.002, 0.25 * v, 0.07);
      n.connect(nf); nf.connect(ng); ng.connect(g); send(g, 0.3);
    },
    shaker(t, f = 0, len = 0.06, v = 1) {
      const n = hiss(t, 0.08), b = filter('highpass', 6500), g = gain(); env(g, t, 0.008, 0.16 * v, 0.05);
      n.connect(b); b.connect(g); send(g, 0.1);
    },
    /** A hammer on an anvil: a few bright, unharmonic partials that ring, and the hit. */
    anvil(t, f = 1150, len = 1.4, v = 1) {
      const g = gain(); g.gain.value = 0.11 * v;
      for (const [r, a, d] of [[1, 1, len], [2.76, 0.6, len * 0.6], [5.4, 0.35, len * 0.35], [8.9, 0.2, len * 0.2]]) {
        const o = osc('sine', f * r), og = gain(); env(og, t, 0.001, a, d); o.connect(og); og.connect(g); play(o, t, d);
      }
      const n = hiss(t, 0.05), b = filter('highpass', 3000), ng = gain(); env(ng, t, 0.001, 0.6, 0.03); n.connect(b); b.connect(ng); ng.connect(g);
      send(g, 0.45);
    },
    /** A bell, tolled: its hum, strike tone and partials, each dying away at its own pace. */
    bell(t, f = 220, len = 4, v = 1) {
      const g = gain(); g.gain.value = 0.12 * v;
      for (const [r, a, d] of [[0.5, 0.6, len], [1, 1, len * 0.8], [1.19, 0.45, len * 0.6], [1.5, 0.35, len * 0.5], [2, 0.4, len * 0.4], [2.52, 0.25, len * 0.3], [3.01, 0.15, len * 0.2]]) {
        const o = osc('sine', f * r), og = gain(); env(og, t, 0.002, a, d); o.connect(og); og.connect(g); play(o, t, d);
      }
      send(g, 0.6);
    },
    /** A plucked string (koto, oud, harp): bright at the pluck, darkening as it rings. */
    pluck(t, f, len = 0.8, v = 1, { bright = 7, bend = 0, room = 0.35 } = {}) {
      const g = gain(); env(g, t, 0.003, 0.22 * v, Math.max(0.25, len));
      const lp = filter('lowpass', f * bright, 2); lp.frequency.setValueAtTime(f * bright, t); lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.3), t + 0.35);
      for (const [type, k, detune] of [['sawtooth', 0.6, -4], ['triangle', 1, 3]]) {
        const o = osc(type, f); o.detune.value = detune;
        if (bend) { o.frequency.setValueAtTime(f * 2 ** (bend / 12), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); }
        const og = gain(k); o.connect(og); og.connect(lp); play(o, t, len + 0.3);
      }
      lp.connect(g); send(g, room);
    },
    /** Low strings or a choir of reeds, held: slow to swell, slow to go. */
    drone(t, f, len = 4, v = 1) {
      // (Held to the end and let go slowly, so one note swells under the last as it goes: no gap between them.)
      const g = gain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * v, t + Math.min(0.7, len * 0.3));
      g.gain.setValueAtTime(0.12 * v, t + len); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 1.4);
      const lp = filter('lowpass', 700, 0.5);
      for (const [type, m, d] of [['sawtooth', 1, -7], ['sawtooth', 1, 7], ['sine', 0.5, 0], ['sawtooth', 1.5, 2]]) {
        const o = osc(type, f * m); o.detune.value = d; const og = gain(m === 1.5 ? 0.25 : 1); o.connect(og); og.connect(lp); play(o, t, len + 1.5);
      }
      lp.connect(g); send(g, 0.5);
    },
    /** Strings, bowed short and hard: the ostinato under a chase. */
    saw(t, f, len = 0.2, v = 1) {
      const g = gain(); env(g, t, 0.012, 0.11 * v, len);
      const lp = filter('lowpass', 1600, 1); lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(700, t + len);
      for (const d of [-6, 6]) { const o = osc('sawtooth', f); o.detune.value = d; o.connect(lp); play(o, t, len + 0.05); }
      lp.connect(g); send(g, 0.3);
    },
    /** A bass: round, with a little edge. */
    bass(t, f, len = 0.4, v = 1) {
      const g = gain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.18 * v, t + 0.12); g.gain.setValueAtTime(0.18 * v, t + Math.max(0.13, len - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12);
      const lp = filter('lowpass', 420, 1.2);
      const a = osc('triangle', f), b = osc('sawtooth', f), bg = gain(0.35);
      a.connect(lp); b.connect(bg); bg.connect(lp); play(a, t, len + 0.15); play(b, t, len + 0.15);
      lp.connect(g); send(g, 0.05);
    },
    /** A flute (shakuhachi, ney): a breathy tone that sings, with vibrato that grows as it is held. */
    flute(t, f, len = 0.6, v = 1, { breath = 0.12 } = {}) {
      const g = gain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * v, t + 0.07);
      g.gain.setValueAtTime(0.16 * v, t + Math.max(0.08, len - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.18);
      const o = osc('sine', f), o2 = osc('triangle', f * 2), o2g = gain(0.12);
      // (A breath's push up to the note.)
      o.frequency.setValueAtTime(f * 0.985, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      const lfo = osc('sine', 5.2), depth = gain(0); depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.6, len));
      lfo.connect(depth); depth.connect(o.frequency);
      o.connect(g); o2.connect(o2g); o2g.connect(g);
      const n = hiss(t, len + 0.2), nb = filter('bandpass', f * 2, 1.5), ng = gain(breath * v); n.connect(nb); nb.connect(ng); ng.connect(g);
      for (const x of [o, o2, lfo]) play(x, t, len + 0.25);
      send(g, 0.5);
    },
    /** A horn: warm, with a slow bloom of brightness. */
    horn(t, f, len = 0.8, v = 1) {
      const g = gain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13 * v, t + 0.09);
      g.gain.setValueAtTime(0.13 * v, t + Math.max(0.1, len - 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.25);
      const lp = filter('lowpass', 500, 0.8); lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(1300 * v, t + 0.25);
      for (const [type, m, d, k] of [['sawtooth', 1, -5, 1], ['sawtooth', 1, 5, 1], ['sine', 0.5, 0, 0.6]]) {
        const o = osc(type, f * m); o.detune.value = d; const og = gain(k); o.connect(og); og.connect(lp); play(o, t, len + 0.3);
      }
      lp.connect(g); send(g, 0.55);
    },
  };
}

// ———————————————————————————————————————————————— the pieces

/**
 * A piece: `tempo` (beats a minute), `steps` to a bar (16: sixteenths in 4/4; 12: eighths in 12/8), the key
 * (`root`, a MIDI note) and its `scale` (semitones up from the root), `chords` (the scale degree each bar stands
 * on, bar by bar, round and round), the `form` (sections, each `bars` long, played in order and then from `loop`),
 * and its `parts`.
 *
 * A part: its instrument (`inst`), the sections it plays in (`in`), the intensity it waits for (`min`), and what
 * it plays: `hits`, a drum line a step a character ('X' hard, 'x', 'o' soft, '.' nothing), at pitch `f`; or
 * `notes`, a line of [step, degree, steps long, how hard] over `bars` bars, its degrees counted in the scale from
 * the bar's chord (`chord: true`) or from the key, an octave a `scale.length` degrees; `oct` moves it.
 */
const IN = [0, 1, 5, 7, 8]; // Japanese "in": 1, ♭2, 4, 5, ♭6
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];

export const PIECES = Object.freeze({
  // The menus: a cover's worth of tune, loud and a little out of breath.
  cover: {
    tempo: 132, steps: 16, root: 52, scale: AEOLIAN,
    chords: [0, 5, 2, 6, 0, 5, 3, 4],
    form: [{ name: 'intro', bars: 4 }, { name: 'A', bars: 8 }, { name: 'B', bars: 8 }, { name: 'A', bars: 8 }],
    loop: 1,
    parts: [
      { inst: 'drone', in: ['intro', 'B'], notes: [[0, 0, 16, 0.8]], chord: true },
      { inst: 'boom', in: ['intro', 'A', 'B'], hits: 'X.....x.X.......' },
      { inst: 'snare', in: ['A', 'B'], hits: '....X.......X..o' },
      { inst: 'shaker', in: ['intro', 'A', 'B'], hits: 'x.o.x.o.x.o.x.o.' },
      { inst: 'bass', in: ['A', 'B'], notes: [[0, 0, 2, 1], [3, 0, 2, 0.8], [6, 0, 2, 0.9], [8, 0, 2, 0.8], [11, 0, 2, 0.8], [14, 4, 2, 0.8]], chord: true, oct: -1 },
      { inst: 'pluck', in: ['intro', 'B'], notes: [[0, 0, 2, 0.8], [2, 4, 2, 0.6], [4, 7, 2, 0.7], [6, 4, 2, 0.5], [8, 9, 2, 0.8], [10, 7, 2, 0.6], [12, 4, 2, 0.6], [14, 2, 2, 0.5]], chord: true, opts: { bright: 8, bend: 0.4 } },
      { inst: 'lead', in: ['A'], bars: 8, notes: [
          [0, 4, 3, 0.9], [3, 4, 3, 0.75], [6, 5, 2, 0.75], [8, 7, 8, 0.9], [16, 8, 3, 0.9], [19, 7, 3, 0.75],
          [22, 5, 2, 0.75], [24, 4, 8, 0.9], [32, 2, 3, 0.9], [35, 4, 3, 0.75], [38, 5, 2, 0.75], [40, 7, 4, 0.9],
          [44, 9, 4, 0.75], [48, 8, 12, 0.9], [60, 7, 4, 0.75], [64, 9, 3, 0.9], [67, 9, 3, 0.75], [70, 8, 2, 0.75],
          [72, 7, 8, 0.9], [80, 7, 3, 0.9], [83, 5, 3, 0.75], [86, 4, 2, 0.75], [88, 5, 8, 0.9], [96, 4, 3, 0.9],
          [99, 5, 3, 0.75], [102, 7, 2, 0.75], [104, 8, 4, 0.9], [108, 9, 4, 0.75], [112, 11, 16, 0.9],
        ] },
    ],
  },

  // School Roof: running up the stairs two at a time.
  roof: {
    tempo: 146, steps: 16, root: 50, scale: MIXOLYDIAN,
    chords: [0, 4, 0, 6, 3, 0, 6, 4],
    form: [{ name: 'intro', bars: 4 }, { name: 'A', bars: 8 }, { name: 'B', bars: 8 }],
    loop: 1,
    parts: [
      { inst: 'boom', in: ['intro', 'A', 'B'], hits: 'X...x...X...x...' },
      { inst: 'snare', in: ['A', 'B'], min: 0.3, hits: '....X.......X...' },
      { inst: 'snare', in: ['B'], min: 0.7, hits: '..o...o...o..xoo' },
      { inst: 'shaker', in: ['A', 'B'], hits: '..x...x...x...x.' },
      { inst: 'bass', in: ['intro', 'A', 'B'], notes: [[0, 0, 2, 1], [2, 0, 2, 0.6], [4, 0, 2, 0.8], [6, 0, 2, 0.6], [8, 0, 2, 0.9], [10, 0, 2, 0.6], [12, 4, 2, 0.8], [14, 4, 2, 0.6]], chord: true, oct: -1 },
      { inst: 'saw', in: ['A', 'B'], min: 0.5, notes: [[2, 4, 1, 0.7], [6, 4, 1, 0.7], [10, 4, 1, 0.7], [14, 4, 1, 0.7], [2, 2, 1, 0.6], [6, 2, 1, 0.6], [10, 2, 1, 0.6], [14, 2, 1, 0.6]], chord: true, oct: 1 },
      { inst: 'pluck', in: ['intro', 'B'], notes: [[0, 0, 1, 0.8], [2, 2, 1, 0.6], [3, 4, 1, 0.6], [5, 7, 1, 0.7], [6, 4, 1, 0.5], [8, 9, 1, 0.8], [10, 7, 1, 0.6], [11, 4, 1, 0.6], [13, 2, 1, 0.6], [14, 4, 1, 0.5]], chord: true, opts: { bright: 9 } },
      { inst: 'lead', in: ['A'], bars: 8, notes: [
          [0, 7, 2, 0.9], [2, 7, 2, 0.75], [4, 9, 2, 0.75], [6, 11, 4, 0.75], [10, 9, 2, 0.75], [12, 8, 4, 0.75],
          [16, 7, 6, 0.9], [22, 4, 2, 0.75], [24, 5, 8, 0.9], [32, 7, 2, 0.9], [34, 7, 2, 0.75], [36, 9, 2, 0.75],
          [38, 11, 4, 0.75], [42, 12, 2, 0.75], [44, 11, 4, 0.75], [48, 9, 12, 0.9], [60, 8, 4, 0.75], [64, 11, 4, 0.9],
          [68, 12, 2, 0.75], [70, 13, 4, 0.75], [74, 12, 2, 0.75], [76, 11, 4, 0.75], [80, 9, 4, 0.9], [84, 8, 4, 0.75],
          [88, 7, 8, 0.9], [96, 8, 4, 0.9], [100, 9, 2, 0.75], [102, 8, 4, 0.75], [106, 7, 2, 0.75], [108, 6, 4, 0.75],
          [112, 7, 16, 0.9],
        ] },
    ],
  },

  // Shopping Street: midnight, wet, and in a hurry.
  street: {
    tempo: 118, steps: 16, root: 47, scale: AEOLIAN,
    chords: [0, 0, 5, 6],
    form: [{ name: 'intro', bars: 4 }, { name: 'A', bars: 8 }, { name: 'B', bars: 8 }],
    loop: 1,
    parts: [
      { inst: 'drone', in: ['intro', 'A', 'B'], notes: [[0, 0, 32, 0.7]], oct: -1, bars: 2 },
      { inst: 'boom', in: ['intro', 'A', 'B'], hits: 'X..x..x...X.....' },
      { inst: 'snare', in: ['A', 'B'], hits: '....X.......X...' },
      { inst: 'ka', in: ['A', 'B'], min: 0.4, hits: 'x.xox.xox.xox.xo' },
      { inst: 'taiko', in: ['B'], min: 0.6, hits: 'x.....x...x.x.xx', f: 84 },
      { inst: 'bass', in: ['intro', 'A', 'B'], notes: [[0, 0, 1, 1], [2, 0, 1, 0.7], [3, 7, 1, 0.8], [5, 0, 1, 0.7], [6, 0, 1, 0.8], [8, 0, 1, 0.9], [10, 6, 1, 0.8], [11, 4, 1, 0.7], [13, 3, 1, 0.7], [14, 2, 1, 0.7]], chord: true, oct: -1 },
      { inst: 'saw', in: ['B'], min: 0.3, notes: [[0, 7, 2, 0.8], [3, 7, 2, 0.6], [6, 9, 2, 0.8], [10, 8, 2, 0.7], [12, 7, 3, 0.7]], chord: true },
      { inst: 'lead', in: ['A'], bars: 4, min: 0.2, notes: [
          [0, 7, 3, 0.9], [3, 7, 1, 0.75], [4, 9, 2, 0.75], [6, 8, 2, 0.75], [8, 7, 4, 0.9], [12, 4, 4, 0.75],
          [16, 6, 3, 0.9], [19, 6, 1, 0.75], [20, 7, 2, 0.75], [22, 6, 2, 0.75], [24, 4, 8, 0.9], [32, 7, 3, 0.9],
          [35, 7, 1, 0.75], [36, 9, 2, 0.75], [38, 10, 2, 0.75], [40, 11, 4, 0.9], [44, 9, 4, 0.75], [48, 10, 6, 0.9],
          [54, 9, 2, 0.75], [56, 8, 8, 0.9],
        ] },
    ],
  },

  // Moonlit Shrine: a bell, a flute, and drums that come nearer.
  shrine: {
    tempo: 84, steps: 16, root: 50, scale: IN,
    chords: [0, 0, 1, 0, 3, 3, 1, 0],
    form: [{ name: 'intro', bars: 4 }, { name: 'A', bars: 8 }, { name: 'B', bars: 8 }],
    loop: 1,
    parts: [
      { inst: 'drone', in: ['intro', 'A', 'B'], notes: [[0, 0, 32, 0.8]], oct: -1, bars: 2 },
      { inst: 'bell', in: ['intro', 'A', 'B'], hits: 'x...............................', f: 147 },
      { inst: 'taiko', in: ['A', 'B'], hits: 'X.....o.x.......', f: 60 },
      { inst: 'taiko', in: ['A', 'B'], min: 0.45, hits: '..x.x...x.x.x.oo', f: 96 },
      { inst: 'ka', in: ['B'], min: 0.6, hits: 'x..x..x.x..x..x.' },
      { inst: 'bass', in: ['A', 'B'], min: 0.2, notes: [[0, 0, 7, 1], [8, 3, 6, 0.7]], chord: true, oct: -1 },
      { inst: 'pluck', in: ['intro', 'B'], notes: [[0, 5, 4, 0.8], [4, 7, 2, 0.6], [6, 8, 6, 0.7], [12, 7, 4, 0.6]], chord: true, opts: { bright: 9, bend: 0.8, room: 0.6 } },
      {
        inst: 'flute', in: ['A'], bars: 8, notes: [
          [0, 5, 10, 0.9], [10, 6, 2, 0.6], [12, 7, 4, 0.8], [16, 8, 12, 0.9], [28, 7, 4, 0.7], [32, 6, 8, 0.8], [40, 5, 8, 0.8], [48, 3, 16, 0.8],
          [64, 8, 8, 0.9], [72, 10, 8, 1], [80, 9, 4, 0.8], [84, 8, 4, 0.8], [88, 7, 8, 0.8], [96, 6, 8, 0.8], [104, 7, 4, 0.7], [108, 6, 4, 0.7], [112, 5, 16, 0.9],
        ], opts: { breath: 0.2 },
      },
    ],
  },

  // The Dojo: taiko and koto, and the flute over them.
  dojo: {
    tempo: 96, steps: 16, root: 52, scale: IN,
    chords: [0, 0, 3, 3, 0, 0, 1, 3],
    form: [{ name: 'intro', bars: 4 }, { name: 'A', bars: 8 }, { name: 'B', bars: 8 }, { name: 'C', bars: 4 }],
    loop: 1,
    parts: [
      { inst: 'drone', in: ['intro', 'A', 'B', 'C'], notes: [[0, 0, 32, 0.8]], oct: -1, bars: 2 },
      { inst: 'taiko', in: ['intro', 'A', 'B', 'C'], hits: 'X.......x.......', f: 70 },
      { inst: 'taiko', in: ['A', 'B'], min: 0.3, hits: '......o.....x.o.', f: 92 },
      { inst: 'ka', in: ['A', 'B', 'C'], min: 0.2, hits: '....x.......x...' },
      { inst: 'taiko', in: ['B', 'C'], min: 0.6, hits: 'x.o.x.o.x.o.xxoo', f: 120 },
      { inst: 'shaker', in: ['B'], min: 0.5, hits: 'x.o.x.o.x.o.x.o.' },
      { inst: 'pluck', in: ['intro', 'A', 'B', 'C'], notes: [[0, 0, 3, 0.8], [3, 2, 3, 0.6], [6, 3, 2, 0.6], [8, 5, 3, 0.7], [11, 3, 3, 0.6], [14, 2, 2, 0.5]], chord: true, opts: { bright: 9, bend: 0.6 } },
      { inst: 'bass', in: ['A', 'B', 'C'], min: 0.1, notes: [[0, 0, 6, 1], [10, 0, 2, 0.6], [12, 3, 4, 0.7]], chord: true, oct: -1 },
      {
        inst: 'flute', in: ['A'], bars: 8, notes: [
          [0, 5, 6, 0.9], [6, 6, 2, 0.7], [8, 7, 8, 0.9],
          [16, 6, 4, 0.8], [20, 5, 4, 0.8], [24, 3, 8, 0.8],
          [32, 5, 6, 0.9], [38, 7, 2, 0.8], [40, 8, 6, 1], [46, 7, 2, 0.7],
          [48, 6, 4, 0.8], [52, 5, 4, 0.8], [56, 5, 8, 0.8],
          [64, 10, 6, 1], [70, 9, 2, 0.8], [72, 8, 8, 0.9],
          [80, 7, 4, 0.8], [84, 8, 2, 0.7], [86, 7, 2, 0.7], [88, 5, 8, 0.8],
          [96, 6, 4, 0.8], [100, 5, 4, 0.8], [104, 3, 4, 0.7], [108, 2, 4, 0.7],
          [112, 5, 16, 0.9],
        ],
      },
      {
        inst: 'pluck', in: ['B'], bars: 4, notes: [
          [0, 10, 2, 0.8], [2, 9, 2, 0.6], [4, 8, 2, 0.7], [6, 7, 2, 0.6], [8, 8, 4, 0.8], [12, 7, 4, 0.7],
          [16, 5, 2, 0.8], [18, 6, 2, 0.6], [20, 7, 2, 0.7], [22, 8, 2, 0.6], [24, 7, 8, 0.8],
          [32, 10, 2, 0.8], [34, 11, 2, 0.7], [36, 12, 4, 0.9], [40, 11, 2, 0.7], [42, 10, 2, 0.7], [44, 8, 4, 0.8],
          [48, 7, 4, 0.8], [52, 6, 4, 0.7], [56, 5, 8, 0.8],
        ], opts: { bright: 10, bend: 0.8, room: 0.45 },
      },
      { inst: 'flute', in: ['C'], bars: 4, min: 0.4, notes: [[0, 10, 12, 1], [12, 9, 4, 0.8], [16, 8, 16, 0.9], [32, 7, 8, 0.9], [40, 8, 8, 0.8], [48, 5, 16, 0.9]] },
    ],
  },

  // The Blank Page: a dirge. Heavy drums far apart, a bell, and the low voices under it.
  page: {
    tempo: 64, steps: 16, root: 49, scale: HARMONIC,
    chords: [0, 0, 5, 4, 0, 3, 4, 4],
    form: [{ name: 'intro', bars: 4 }, { name: 'A', bars: 8 }, { name: 'B', bars: 8 }],
    loop: 1,
    parts: [
      { inst: 'drone', in: ['intro', 'A', 'B'], notes: [[0, 0, 16, 1]], chord: true, oct: -1 },
      { inst: 'bell', in: ['intro', 'A', 'B'], hits: 'x...............', f: 139 },
      { inst: 'taiko', in: ['intro', 'A', 'B'], hits: 'X.......o.......', f: 52 },
      { inst: 'taiko', in: ['A', 'B'], min: 0.3, hits: '............x.o.', f: 64 },
      { inst: 'ka', in: ['B'], min: 0.5, hits: '....o.......o...' },
      { inst: 'taiko', in: ['B'], min: 0.7, hits: 'x.x.....x.x..xx.', f: 90 },
      { inst: 'bass', in: ['A', 'B'], notes: [[0, 0, 12, 1], [12, 4, 4, 0.6]], chord: true, oct: -1 },
      { inst: 'saw', in: ['B'], min: 0.2, notes: [[0, 0, 2, 0.8], [2, 0, 2, 0.5], [4, 2, 2, 0.6], [6, 0, 2, 0.5], [8, 4, 2, 0.8], [10, 2, 2, 0.5], [12, 1, 2, 0.6], [14, 2, 2, 0.5]], chord: true },
      {
        inst: 'flute', in: ['A'], bars: 8, notes: [
          [0, 7, 8, 0.8], [8, 6, 4, 0.7], [12, 5, 4, 0.7],
          [16, 6, 12, 0.8], [28, 4, 4, 0.6],
          [32, 7, 8, 0.8], [40, 9, 4, 0.8], [44, 10, 4, 0.9],
          [48, 9, 8, 0.8], [56, 8, 8, 0.8],
          [64, 7, 8, 0.8], [72, 5, 4, 0.7], [76, 6, 4, 0.7],
          [80, 4, 16, 0.8],
          [96, 2, 8, 0.7], [104, 3, 4, 0.7], [108, 1, 4, 0.7],
          [112, 0, 16, 0.8],
        ], opts: { breath: 0.18 },
      },
      {
        inst: 'horn', in: ['B'], bars: 8, min: 0.2, notes: [
          [0, 7, 12, 0.9], [12, 6, 4, 0.8], [16, 5, 16, 0.9],
          [32, 7, 8, 0.9], [40, 9, 8, 1], [48, 8, 16, 0.9],
          [64, 10, 12, 1], [76, 9, 4, 0.8], [80, 7, 16, 0.9],
          [96, 6, 8, 0.8], [104, 5, 8, 0.8], [112, 4, 16, 0.9],
        ],
      },
    ],
  },
});

/** Which piece each arena's music is (by arena id), and the menus'. */
export const PIECE_FOR = Object.freeze({ roof: 'roof', dojo: 'dojo', shrine: 'shrine', street: 'street', page: 'page', menu: 'cover' });

// ———————————————————————————————————————————————— the player

/** How far ahead notes are put on the clock (seconds), and how often it looks. */
const AHEAD = 0.25, EVERY = 40;

export function createScore(ctx, out, noise) {
  // The mix: dry, and a room (a convolution of decaying noise), into a gentle compressor, then out.
  // (Under the fight: about −22 dB on average, and a limiter last so a drum never clips.)
  const master = ctx.createGain(); master.gain.value = 0;
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -20; squash.knee.value = 10; squash.ratio.value = 4; squash.attack.value = 0.008; squash.release.value = 0.25;
  const trim = ctx.createGain(); trim.gain.value = 0.3;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -6; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.1;
  squash.connect(trim); trim.connect(limit); limit.connect(master); master.connect(out);
  const dry = ctx.createGain(); dry.gain.value = 0.9; dry.connect(squash);
  const room = ctx.createConvolver();
  const length = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
  }
  room.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.42; room.connect(wet); wet.connect(squash);
  const play = instruments(ctx, { dry, room }, noise);

  let piece = null, timer = null, heat = 0;
  let bar = 0, step = 0, at = 0, section = 0, inSection = 0;

  /** The MIDI note of `degree` in `p`'s scale (an octave every scale.length degrees), from `base`. */
  const note = (p, degree, base = 0) => {
    const d = degree + base, n = p.scale.length, o = Math.floor(d / n);
    return p.root + 12 * o + p.scale[((d % n) + n) % n];
  };
  const LOUD = { X: 1, x: 0.75, o: 0.45 };

  /** Everything that sounds on step `s` of bar `b` (counted from the piece's start) at time `t`. */
  function strike(b, s, t) {
    const p = piece, sec = p.form[section].name, perStep = 60 / p.tempo / (p.steps === 12 ? 3 : 4);
    const chord = p.chords[b % p.chords.length];
    for (const part of p.parts) {
      if (!part.in.includes(sec) || (part.min ?? 0) > heat) continue;
      const fn = play[part.inst];
      if (part.hits) {
        const c = part.hits[s % part.hits.length];
        if (LOUD[c]) fn(t, part.f, undefined, LOUD[c]);
        continue;
      }
      const bars = part.bars ?? 1, at2 = (inSection % bars) * p.steps + s;
      for (const [st, deg, len, v] of part.notes) {
        if (st !== at2) continue;
        const midi = note(p, deg, part.chord ? chord : 0) + 12 * (part.oct ?? 0);
        fn(t, hz(midi), len * perStep, v, part.opts);
      }
    }
  }

  /** Puts every note up to `until` (the context's clock) on it. */
  function fill(until) {
    if (!piece) return;
    const p = piece, perStep = 60 / p.tempo / (p.steps === 12 ? 3 : 4);
    while (at < until) {
      // (Fallen behind, a tab put away: catch up to now, not play what was missed.)
      if (at < ctx.currentTime - 0.1) at = ctx.currentTime + 0.05;
      strike(bar, step, at);
      at += perStep;
      if (++step >= p.steps) {
        step = 0; bar++;
        if (++inSection >= p.form[section].bars) { inSection = 0; section++; if (section >= p.form.length) section = p.loop ?? 0; }
      }
    }
  }
  const tick = () => fill(ctx.currentTime + AHEAD);

  return {
    /** Plays piece `id` (PIECES) from its start, fading in. */
    start(id) {
      const p = PIECES[id] ?? PIECES.cover;
      piece = p; bar = 0; step = 0; section = 0; inSection = 0;
      at = ctx.currentTime + 0.08;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
      clearInterval(timer);
      timer = setInterval(tick, EVERY);
      tick();
    },
    /** Fades it out and stops. */
    stop() {
      if (!piece) return;
      piece = null;
      clearInterval(timer); timer = null;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    },
    /** How hot the fight is, 0..1: the parts that wait for it come in (from the next note). */
    intensity(v) { heat = Math.max(0, Math.min(1, v)); },
    get playing() { return !!piece; },
    /** Puts the next `seconds` on the clock at once (to render it offline). */
    ahead(seconds) { clearInterval(timer); timer = null; fill(ctx.currentTime + seconds); },
  };
}
