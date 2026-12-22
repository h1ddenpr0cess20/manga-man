/**
 * What the pen adds on top of the picture: the burst where a blow lands and the word that goes with it, lines run in
 * from the edges of the frame to what matters, and the panel cut across the page when a Splash Page is let go. Drawn on
 * a canvas laid over the game, in black and paper, a few seconds at a time; with nothing on it, it costs nothing.
 */
import { DISPLAY } from './paint.js';
import { PAPER_CSS } from './page.js';

/** What each thing sounds like, in the two letterings. */
const WORDS = Object.freeze({
  hit: { kana: ['ドッ', 'ガッ', 'バシッ', 'ゴッ'], english: ['POW', 'BAP', 'SMACK', 'THWAK'] },
  heavy: { kana: ['ドゴォ', 'バキィ', 'ドガッ', 'ズドン'], english: ['WHAM', 'KRAK', 'BLAM', 'KA-THUD'] },
  block: { kana: ['ガシッ', 'ガッ'], english: ['BLOK', 'TOK'] },
  parry: { kana: ['パシィン'], english: ['TSHK!'] },
  break: { kana: ['バリン'], english: ['KRASH'] },
  trip: { kana: ['ズザッ'], english: ['SWISH'] },
  fall: { kana: ['ドサッ'], english: ['THUD'] },
  ko: { kana: ['ドォォン'], english: ['KA-BOOM'] },
  art: { kana: ['ゴゴゴゴ'], english: ['RRRUMBLE'] },
  stamp: { kana: ['ズシン'], english: ['STOMP'] },
});

const TAU = Math.PI * 2;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const out = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

export function createInk(canvas, options) {
  const g = canvas.getContext('2d');
  let w = 0, h = 0, ratio = 1, dirty = false;
  /** Each: { age, life, draw(k 0..1, age) }, drawn in order. */
  let things = [];
  // The strokes are drawn again a few times a second, as the figures' are.
  let clock = 0;
  const jitter = (seed) => { const x = Math.sin((seed + Math.floor(clock * 14) * 7.3) * 91.7) * 43758.5; return x - Math.floor(x); };

  function resize() {
    ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  }
  addEventListener('resize', resize);
  resize();
  const add = (life, draw, layer = 1) => { things.push({ age: 0, life, draw, layer }); things.sort((a, b) => a.layer - b.layer); };

  function spikes(x, y, r, n, seed, inner = 0.52) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + seed, k = i % 2 ? inner * (0.85 + 0.3 * jitter(seed + i)) : 0.75 + 0.5 * jitter(seed + i * 3); g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); }
    g.closePath();
  }
  const fill = (c) => { g.fillStyle = c; g.fill(); };

  const IMPACT = {
    burst(x, y, r, seed) { spikes(x, y, r * 1.18, 13, seed); fill('#000'); spikes(x, y, r * 0.95, 13, seed); fill(PAPER_CSS); spikes(x, y, r * 0.42, 9, seed + 1); fill('#000'); spikes(x, y, r * 0.26, 9, seed + 1); fill(PAPER_CSS); },
    splat(x, y, r, seed, k) {
      for (const [grow, c] of [[1.12, PAPER_CSS], [1, '#000']]) {
        g.fillStyle = c;
        for (let i = 0; i < 15; i++) { const a = i * 2.4 + seed, d = r * (0.2 + 0.95 * Math.abs(Math.sin(i * 7.7 + seed))) * (0.6 + 0.6 * k), s = r * 0.34 * (1 - d / (r * 1.7)) * grow + (grow > 1 ? 3 : 0); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 1.4, s * 0.85, a, 0, TAU); g.fill(); }
        g.beginPath(); g.arc(x, y, r * 0.42 * grow, 0, TAU); g.fill();
      }
      g.fillStyle = PAPER_CSS; g.beginPath(); g.ellipse(x - r * 0.14, y - r * 0.16, r * 0.1, r * 0.05, -0.6, 0, TAU); g.fill();
    },
    star(x, y, r, seed, k) {
      const one = (cx, cy, s, a) => { for (const [grow, c] of [[1.3, '#000'], [1, PAPER_CSS]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const b = a + (i / 10) * TAU, d = s * grow * (i % 2 ? 0.44 : 1); g.lineTo(cx + Math.cos(b) * d, cy + Math.sin(b) * d); } g.closePath(); fill(c); } };
      one(x, y, r * 0.62, seed); for (let i = 0; i < 6; i++) { const a = seed + (i / 6) * TAU; one(x + Math.cos(a) * r * (0.7 + k * 0.7), y + Math.sin(a) * r * (0.7 + k * 0.7), r * 0.22, a + k * 3); }
    },
    crack(x, y, r, seed) {
      for (const [c, fat] of [[PAPER_CSS, 11], ['#000', 5]]) {
        g.strokeStyle = c; g.lineJoin = 'miter';
        for (let i = 0; i < 9; i++) { let a = seed + (i / 9) * TAU, px = x, py = y; for (let s = 0; s < 4; s++) { a += (Math.abs(Math.sin(seed * 9 + i * 5 + s * 3)) - 0.5) * 1.1; const nx = px + Math.cos(a) * r * 0.42, ny = py + Math.sin(a) * r * 0.42; g.lineWidth = fat * (1 - s / 4.4); g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); [px, py] = [nx, ny]; } }
      }
      spikes(x, y, r * 0.3, 7, seed); fill('#000');
    },
  };

  /** Letters with a paper edge and an ink edge round that, leaning. */
  function lettering(text, x, y, size, lean, { black = true } = {}) {
    g.save();
    g.translate(x, y); g.rotate(lean); g.transform(1, 0, -0.18, 1, 0, 0);
    g.font = `${size}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.miterLimit = 3;
    const chars = [...text], step = g.measureText(text).width / chars.length;
    // Each letter bigger than the last, as a shout is.
    chars.forEach((c, i) => {
      const s = 0.82 + 0.36 * (chars.length > 1 ? i / (chars.length - 1) : 1), cx = (i - (chars.length - 1) / 2) * step * 0.96, cy = (jitter(i + size) - 0.5) * size * 0.05;
      g.save(); g.translate(cx, cy); g.scale(s, s);
      g.lineWidth = size * 0.3; g.strokeStyle = black ? PAPER_CSS : '#000'; g.strokeText(c, 0, 0);
      if (!black) { g.lineWidth = size * 0.12; g.strokeStyle = PAPER_CSS; }
      g.restore();
    });
    chars.forEach((c, i) => {
      const s = 0.82 + 0.36 * (chars.length > 1 ? i / (chars.length - 1) : 1), cx = (i - (chars.length - 1) / 2) * step * 0.96;
      g.save(); g.translate(cx, 0); g.scale(s, s); g.fillStyle = black ? '#000' : PAPER_CSS; g.fillText(c, 0, 0); g.restore();
    });
    g.restore();
  }

  /** Lines from the edges in toward (x, y), stopping `gap` pixels short of it. */
  function focusLines(x, y, gap, seed, n, color) {
    g.fillStyle = color;
    const far = Math.hypot(w, h);
    for (let i = 0; i < n; i++) {
      const a = ((i + jitter(seed + i) * 0.9) / n) * TAU, near = gap * (0.85 + 0.9 * jitter(seed + i * 5)), wide = (0.004 + 0.012 * jitter(seed + i * 9));
      g.beginPath(); g.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near); g.lineTo(x + Math.cos(a - wide) * far, y + Math.sin(a - wide) * far); g.lineTo(x + Math.cos(a + wide) * far, y + Math.sin(a + wide) * far); g.fill();
    }
  }

  const ink = {
    /** The burst where a blow lands: `kind` one of IMPACTS. */
    impact(x, y, kind = 'burst', size = 60) {
      const seed = Math.random() * 6, draw = IMPACT[kind] ?? IMPACT.burst;
      add(kind === 'crack' ? 0.34 : 0.2, (k) => draw(x, y, size * (0.55 + 0.55 * out(k * 2.4)), seed, k), 2);
    },
    /** What it sounded like (WORDS), up and away from (x, y). */
    word(name, x, y, size = 54) {
      const how = options().lettering;
      if (how === 'none' || !WORDS[name]) return;
      const text = pick(WORDS[name][how] ?? WORDS[name].kana), lean = (Math.random() - 0.5) * 0.5, side = Math.random() < 0.5 ? -1 : 1;
      const cx = Math.min(w - size * 2, Math.max(size * 2, x + side * size * 1.5)), cy = Math.min(h - size, Math.max(size * 2.4, name === 'ko' ? h * 0.24 : y - size * 0.9)), black = Math.random() < 0.6;
      add(name === 'ko' || name === 'art' ? 1.1 : 0.62, (k, age) => { const s = age < 0.09 ? 1.7 - (0.7 * age) / 0.09 : 1; g.globalAlpha = k > 0.88 ? (1 - k) / 0.12 : 1; lettering(text, cx, cy - k * 10, size * s, lean, { black }); g.globalAlpha = 1; }, 3);
    },
    /** Lines run in to (x, y) for `life` seconds. */
    focus(x, y, life = 0.35, { gap = 0.34, count = 90, color = '#000' } = {}) {
      if (!options().lines) return;
      const seed = Math.random() * 99;
      add(life, (k) => focusLines(x, y, Math.min(w, h) * gap * (1 + 0.5 * k), seed, count, color), 0);
    },
    /**
     * The panel across the page: the eyes of whoever is about to let go (`portrait`, a canvas, its `eyes` line down it),
     * their `name` for it, coming in from `side` (-1 left, 1 right).
     */
    cutin(portrait, title, side = -1, life = 0.95) {
      add(life, (k, age) => {
        const come = out(age / 0.14), go = k > 0.84 ? out((k - 0.84) / 0.16) : 0, tall = Math.min(h * 0.27, 260) * (1 - go), mid = h * 0.4, off = side * (1 - come) * w, slant = tall * 0.22;
        if (tall < 2) return;
        const shape = (grow) => { g.beginPath(); g.moveTo(off - 20, mid - tall / 2 - slant - grow); g.lineTo(off + w + 20, mid - tall / 2 + slant - grow); g.lineTo(off + w + 20, mid + tall / 2 - slant + grow); g.lineTo(off - 20, mid + tall / 2 + slant + grow); g.closePath(); };
        shape(15); fill('#000'); shape(9); fill(PAPER_CSS); shape(0); fill('#000');
        g.save(); shape(-1); g.clip();
        g.fillStyle = PAPER_CSS; g.fillRect(0, mid - tall, w, tall * 2);
        // Speed, the whole width of it.
        for (let i = 0; i < 46; i++) { const y = mid - tall + jitter(i) * tall * 2, l = w * (0.2 + 0.6 * jitter(i + 50)), x = ((jitter(i + 9) + age * 2.5 * -side) % 1) * w; g.fillStyle = '#000'; g.beginPath(); g.moveTo(x - l, y); g.lineTo(x + l, y - 1.5); g.lineTo(x + l, y + 1.5); g.fill(); }
        if (portrait) {
          // The face in a panel of its own, its edge on the slant.
          const s = (Math.min(h * 0.27, 260) * 1.9) / portrait.height, pw = portrait.width * s, px = w * (side < 0 ? 0.25 : 0.75) - pw / 2 + side * age * -26, edge = px + (side < 0 ? pw - 60 : 60), away = side < 0 ? -20 : w + 20;
          g.save();
          g.beginPath(); g.moveTo(away, mid - tall); g.lineTo(edge + 50, mid - tall); g.lineTo(edge - 50, mid + tall); g.lineTo(away, mid + tall); g.closePath();
          g.save(); g.clip(); g.fillStyle = PAPER_CSS; g.fillRect(0, mid - tall, w, tall * 2); g.drawImage(portrait, px, mid - portrait.height * s * 0.5, pw, portrait.height * s); g.restore();
          g.strokeStyle = '#000'; g.lineWidth = 9; g.beginPath(); g.moveTo(edge + 50, mid - tall); g.lineTo(edge - 50, mid + tall); g.stroke();
          g.restore();
        }
        g.restore();
        const size = Math.min(76, w * 0.056) * (age < 0.2 ? 1.5 - (0.5 * age) / 0.2 : 1);
        g.save(); g.translate(off + w * (side < 0 ? 0.68 : 0.32), mid + tall * 0.12); g.rotate(-0.05); g.font = `${size}px "Bangers", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.26; g.strokeStyle = PAPER_CSS; g.strokeText(title, 0, 0); g.fillStyle = '#000'; g.fillText(title, 0, 0); g.restore();
      }, 4);
    },
    /** The next page: a black slash across the frame, covering it at its middle. */
    turn(life = 0.55) {
      add(life, (k) => { const x = (k * 2.6 - 0.8) * w; g.fillStyle = '#000'; g.beginPath(); g.moveTo(x - w * 1.0, 0); g.lineTo(x + w * 0.45, 0); g.lineTo(x + w * 0.2, h); g.lineTo(x - w * 1.25, h); g.fill(); g.strokeStyle = PAPER_CSS; g.lineWidth = 7; g.beginPath(); g.moveTo(x + w * 0.42, 0); g.lineTo(x + w * 0.17, h); g.stroke(); }, 5);
    },
    clear() { things = []; },
    update(dt) {
      if (!things.length && !dirty) return;
      clock += dt;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, w, h);
      dirty = things.length > 0;
      for (const t of things) { t.age += dt; if (t.age < t.life) { g.save(); t.draw(t.age / t.life, t.age); g.restore(); } }
      things = things.filter((t) => t.age < t.life);
    },
  };
  return ink;
}
