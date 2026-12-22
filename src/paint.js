/**
 * The backdrops, inked by hand: pictures painted on canvases in black, paper and grays, which the page (page.js) prints
 * with its grays as screentone. Everything is made of a few strokes: a line pressed harder in its middle than at its
 * ends, a hatched shadow, a cloud's or a tree's scalloped edge. The same seed always draws the same picture.
 */
export const DISPLAY = '"Dela Gothic One", "Bangers", sans-serif';

/** A run of random numbers that is always the same for the same seed. */
export function seeded(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.between = (lo, hi) => lo + next() * (hi - lo);
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}
export const gray = (g) => { const v = Math.round(g * 255); return `rgb(${v},${v},${v})`; };

function canvas(w, h, fill = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = gray(fill); g.fillRect(0, 0, w, h);
  g.lineCap = 'round'; g.lineJoin = 'round';
  return [c, g];
}

/** A pen's stroke from (x0, y0) to (x1, y1): thick in the middle, a little off true. */
function stroke(g, x0, y0, x1, y1, w = 3, { color = 0, rnd = Math.random, bow = 0.6 } = {}) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const mx = (x0 + x1) / 2 + nx * (rnd() - 0.5) * bow * w * 2, my = (y0 + y1) / 2 + ny * (rnd() - 0.5) * bow * w * 2;
  g.fillStyle = gray(color);
  g.beginPath(); g.moveTo(x0, y0);
  g.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1);
  g.quadraticCurveTo(mx - nx * w * 0.6, my - ny * w * 0.6, x0, y0);
  g.fill();
}
const straight = (g, x0, y0, x1, y1, w = 3, color = 0) => { g.strokeStyle = gray(color); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
function block(g, x, y, w, h, fill, pen = 4, line = 0) {
  g.fillStyle = gray(fill); g.fillRect(x, y, w, h);
  if (pen) { g.strokeStyle = gray(line); g.lineWidth = pen; g.strokeRect(x, y, w, h); }
}
/** Strokes side by side, leaning, filling a box: denser toward its bottom. */
function hatchBox(g, x, y, w, h, rnd, { gap = 9, lean = 0.6, pen = 2.2, color = 0 } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = -h * lean; i < w; i += gap) { const top = y + h * rnd() * 0.35; stroke(g, x + i + (y + h - top) * lean, top, x + i, y + h, pen, { rnd, color }); }
  g.restore();
}

/** A scalloped blob (a cloud, a tree's crown): lumps round an ellipse. Returns its path. */
function scallops(rnd, cx, cy, rx, ry, lumps, { flat = false } = {}) {
  const p = new Path2D(), at = [];
  for (let i = 0; i <= lumps; i++) {
    const a = flat ? Math.PI + (Math.PI * i) / lumps : (Math.PI * 2 * i) / lumps;
    at.push([cx + Math.cos(a) * rx * rnd.between(0.86, 1.1), cy + Math.sin(a) * ry * rnd.between(0.86, 1.1)]);
  }
  if (!flat) at[lumps] = at[0];
  p.moveTo(...at[0]);
  for (let i = 0; i < lumps; i++) {
    const [x0, y0] = at[i], [x1, y1] = at[i + 1], r = Math.hypot(x1 - x0, y1 - y0) / 2;
    p.arc((x0 + x1) / 2, (y0 + y1) / 2, r, Math.atan2(y0 - y1, x0 - x1), Math.atan2(y1 - y0, x1 - x0));
  }
  p.closePath();
  return p;
}
function blob(g, path, fill, pen, line = 0) { g.fillStyle = gray(fill); g.fill(path); if (pen) { g.strokeStyle = gray(line); g.lineWidth = pen; g.stroke(path); } }

/** A summer thunderhead: lumps piled on lumps, screened underneath. */
function cumulus(g, rnd, cx, base, w, h) {
  const lumps = [];
  for (let i = 0; i < 9; i++) { const u = rnd.between(-0.5, 0.5), up = (1 - (u * 2) ** 2) * rnd.between(0.3, 1); lumps.push([cx + u * w, base - up * h * 0.62, w * rnd.between(0.12, 0.2)]); }
  lumps.sort((a, b) => a[1] - b[1]);
  g.save(); g.beginPath(); g.rect(0, 0, g.canvas.width, base); g.clip();
  const body = scallops(rnd, cx, base, w * 0.52, h * 0.5, 13, { flat: true });
  blob(g, body, 1, 6);
  for (const [x, y, r] of lumps) {
    const p = scallops(rnd, x, y, r, r * 0.85, 9);
    blob(g, p, 1, 5);
    g.save(); g.clip(p);
    g.fillStyle = gray(0.78); g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.7, r * 1.05, r * 0.72, 0, 0, 7); g.fill();
    g.restore();
  }
  // (White again up the middle, so it reads as one cloud and not a pile of balls.)
  g.fillStyle = gray(1); g.beginPath(); g.ellipse(cx, base, w * 0.34, h * 0.3, 0, 0, 7); g.fill();
  for (let i = 0; i < 16; i++) { const x = cx + rnd.between(-0.4, 0.4) * w; stroke(g, x, base - rnd.between(5, 40), x + rnd.between(30, 90), base - rnd.between(5, 40), 2.4, { rnd }); }
  g.restore();
}

/** A row of buildings from `x0` to `x1` standing on `base`. `lit`: night, their windows the light. */
function skyline(g, rnd, x0, x1, base, { least = 60, most = 260, lit = false, fill = null, pen = 4 } = {}) {
  for (let x = x0; x < x1;) {
    const w = rnd.between(70, 190), h = rnd.between(least, most), y = base - h, face = fill ?? (lit ? rnd.pick([0, 0, 0.12]) : rnd.pick([1, 1, 0.82]));
    block(g, x, y, w, h + 6, face, pen, lit ? 1 : 0);
    const line = lit ? 1 : 0, nx = Math.max(2, Math.round(w / 26)), ny = Math.floor(h / 28), cw = w / nx;
    const kind = rnd();
    for (let j = 0; j < ny; j++) {
      const wy = y + 14 + j * 28;
      if (kind < 0.35) { straight(g, x + 8, wy + 8, x + w - 8, wy + 8, lit ? (rnd() < 0.5 ? 9 : 2) : 9, line); continue; }
      for (let i = 0; i < nx; i++) {
        const on = rnd() < (lit ? 0.42 : 0.75);
        g.fillStyle = gray(lit ? (on ? 1 : 0.2) : on ? 0 : 0.6);
        g.fillRect(x + i * cw + cw * 0.22, wy, cw * 0.56, 15);
      }
    }
    if (!lit) { g.fillStyle = gray(0.45); g.fillRect(x + w * 0.76, y + 2, w * 0.24 - 2, h); }
    // What stands on roofs: a tank, a mast, a sign.
    const top = rnd();
    if (top < 0.35) { block(g, x + w * 0.2, y - 26, 34, 24, lit ? 0 : 1, 3, line); straight(g, x + w * 0.2 + 6, y - 2, x + w * 0.2 + 6, y, 3, line); } else if (top < 0.6) { straight(g, x + w * 0.6, y, x + w * 0.6, y - rnd.between(30, 80), 4, line); straight(g, x + w * 0.6 - 12, y - 26, x + w * 0.6 + 12, y - 26, 3, line); }
    x += w + rnd.between(-6, 22);
  }
}

function mountains(g, rnd, width, base, h, fill, { line = 0, pen = 4, hatch = true } = {}) {
  const n = 14, pts = [];
  // (The ends meet, so the picture goes round.)
  for (let i = 0; i <= n; i++) pts.push([(width * i) / n, base - h * rnd.between(0.3, 1)]);
  pts[n][1] = pts[0][1];
  g.beginPath(); g.moveTo(0, base); for (const p of pts) g.lineTo(...p); g.lineTo(width, base); g.closePath();
  g.fillStyle = gray(fill); g.fill(); g.strokeStyle = gray(line); g.lineWidth = pen; g.stroke();
  if (hatch) for (let i = 1; i < n; i++) { const [x, y] = pts[i]; for (let k = 0; k < 12; k++) { const u = k / 12; stroke(g, x + u * 60, y + u * 40 + 6, x + u * 60 + 26, y + u * 40 + 6 + (base - y) * rnd.between(0.2, 0.5), 3, { rnd, color: line }); } }
}

/** A conifer or a round tree, black, with white scratched out of the side the light is on. */
function tree(g, rnd, x, base, h, { fill = 0, line = 1 } = {}) {
  if (rnd() < 0.5) {
    g.fillStyle = gray(fill);
    for (let k = 0; k < 6; k++) {
      const y = base - h + (h * k) / 6.6, w = h * 0.07 * (k + 1.4);
      g.beginPath(); g.moveTo(x, y - h * 0.08); g.lineTo(x + w, y + h * 0.17); g.lineTo(x + w * 0.4, y + h * 0.13); g.lineTo(x - w * 0.3, y + h * 0.18); g.lineTo(x - w, y + h * 0.15); g.closePath(); g.fill();
      for (let i = 0; i < 4; i++) stroke(g, x - w * 0.2 - i * w * 0.18, y + i * 7, x - w * 0.45 - i * w * 0.14, y + h * 0.1 + i * 5, 2, { rnd, color: line });
    }
  } else {
    g.fillStyle = gray(fill); g.fillRect(x - h * 0.03, base - h * 0.4, h * 0.06, h * 0.42);
    for (let k = 0; k < 6; k++) { const cx = x + rnd.between(-0.22, 0.22) * h, cy = base - h * rnd.between(0.45, 0.85), r = h * rnd.between(0.12, 0.22); blob(g, scallops(rnd, cx, cy, r * 1.2, r, 11), fill, 0); for (let i = 0; i < 7; i++) stroke(g, cx - r * rnd.between(0.1, 0.9), cy - r * rnd.between(0.1, 0.8), cx - r * rnd.between(0.1, 0.9) - 6, cy - r * rnd.between(0, 0.5), 2.4, { rnd, color: line }); }
  }
}

const PANO = [4096, 1365];

/** The backdrops, by arena: each a picture a third of the way round, its left meeting its right. */
export const PANORAMAS = Object.freeze({
  /** Noon, the town below, thunderheads coming. */
  roof() {
    const [w, h] = PANO, [c, g] = canvas(w, h, 1), rnd = seeded(7);
    const sky = g.createLinearGradient(0, 0, 0, h * 0.75);
    sky.addColorStop(0, gray(0.62)); sky.addColorStop(0.55, gray(0.8)); sky.addColorStop(1, gray(1));
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const base = h - 60;
    for (const [x, cw, ch] of [[520, 900, 1100], [1750, 1100, 760], [2900, 1000, 1250], [3700, 560, 500]]) cumulus(g, rnd, x, base - 60, cw, ch);
    mountains(g, rnd, w, base - 20, 150, 1, { pen: 4 });
    skyline(g, rnd, 0, w - 190, base - 6, { least: 90, most: 270, fill: null });
    skyline(g, rnd, -20, w - 170, h, { least: 40, most: 130 });
    return c;
  },
  /** The shrine at night: the moon, and the wood round it. */
  shrine() {
    const [w, h] = PANO, [c, g] = canvas(w, h, 0), rnd = seeded(21);
    for (let i = 0; i < 260; i++) { g.fillStyle = gray(1); g.beginPath(); g.arc(rnd() * w, rnd() * h * 0.75, rnd.between(1.5, 4.5), 0, 7); g.fill(); }
    // The moon, its light in rings of screen.
    const [mx, my] = [1500, 640];
    for (const [r, v] of [[430, 0.22], [350, 0.4], [285, 0.62]]) { g.fillStyle = gray(v); g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill(); }
    g.fillStyle = gray(1); g.beginPath(); g.arc(mx, my, 215, 0, 7); g.fill();
    g.fillStyle = gray(0.84); for (const [x, y, r] of [[-60, -40, 60], [70, 40, 44], [-10, 100, 30], [90, -90, 26]]) { g.beginPath(); g.arc(mx + x, my + y, r, 0, 7); g.fill(); }
    // Cloud drawn across it, in long flat bands.
    for (const [x, y, l] of [[1300, 740, 700], [1700, 560, 520], [3200, 500, 800], [300, 620, 620]]) for (let k = 0; k < 9; k++) stroke(g, x - l / 2 + rnd.between(-60, 60), y + k * 9, x + l / 2 + rnd.between(-60, 60), y + k * 9, 5.5, { rnd, color: k % 3 ? 0 : 1 });
    mountains(g, rnd, w, h - 140, 300, 0.3, { line: 1, pen: 5 });
    for (let i = 0; i < 46; i++) tree(g, rnd, 60 + (i * (w - 120)) / 45, h, rnd.between(260, 520));
    return c;
  },
  /** The city from its back streets, at night. */
  street() {
    const [w, h] = PANO, [c, g] = canvas(w, h, 0), rnd = seeded(33);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, gray(0)); sky.addColorStop(0.45, gray(0.16)); sky.addColorStop(1, gray(0.62));
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    skyline(g, rnd, 0, w - 190, h, { least: 300, most: 900, lit: true, pen: 3 });
    skyline(g, rnd, -10, w - 180, h, { least: 150, most: 380, lit: true, pen: 4 });
    return c;
  },
  /** The author's page, before anything is on it: blue-pencil lines, frames, a note to self. */
  page() {
    const [w, h] = PANO, [c, g] = canvas(w, h, 1), rnd = seeded(5);
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 450, fw = rnd.between(300, 400), top = rnd.between(120, 420), fh = rnd.between(520, 780), lean = rnd.between(-40, 40);
      g.strokeStyle = gray(0); g.lineWidth = 11; g.beginPath(); g.moveTo(x + lean, top); g.lineTo(x + fw + lean, top); g.lineTo(x + fw, top + fh); g.lineTo(x, top + fh); g.closePath(); g.stroke();
      g.save(); g.clip();
      const cx = x + fw / 2, cy = top + fh * 0.45, kind = i % 4;
      if (kind === 0) for (let k = 0; k < 90; k++) { const a = rnd() * 7, r = rnd.between(120, 200); stroke(g, cx + Math.cos(a) * 700, cy + Math.sin(a) * 700, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 7, { rnd }); } else if (kind === 1) { // A head roughed out: a ball, a cross for the face.
        g.strokeStyle = gray(0.55); g.lineWidth = 5;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx + rnd.between(-6, 6), cy + rnd.between(-6, 6), 92, 116, 0.05, 0, 7); g.stroke(); }
        g.beginPath(); g.moveTo(cx, cy - 116); g.lineTo(cx + 14, cy + 130); g.moveTo(cx - 92, cy + 10); g.quadraticCurveTo(cx, cy + 36, cx + 92, cy + 10); g.stroke();
        g.beginPath(); g.moveTo(cx - 40, cy + 120); g.lineTo(cx - 180, cy + 210); g.moveTo(cx + 44, cy + 120); g.lineTo(cx + 180, cy + 210); g.stroke();
      } else if (kind === 2) { const d = g.createLinearGradient(0, top, 0, top + fh); d.addColorStop(0, gray(0.25)); d.addColorStop(1, gray(1)); g.fillStyle = d; g.fillRect(x - 60, top, fw + 120, fh); } else { g.fillStyle = gray(0); g.font = `190px ${DISPLAY}`; g.textAlign = 'center'; g.fillText(rnd.pick(['ドン', 'ゴゴ', 'バキ']), cx, cy + 60); }
      g.restore();
    }
    return c;
  },
});

/** Floors, each `size` meters square and tiling. */
export const FLOORS = Object.freeze({
  /** Cast slabs, scuffed. */
  concrete: { size: 5, paint() {
    const [c, g] = canvas(1024, 1024, 1), rnd = seeded(3);
    for (const k of [0, 512]) { straight(g, 0, k + 2, 1024, k + 2, 5); straight(g, k + 2, 0, k + 2, 1024, 5); }
    for (let i = 0; i < 26; i++) { const x = rnd() * 940 + 30, y = rnd() * 940 + 30, a = rnd() * 3; for (let k = 0; k < 4; k++) stroke(g, x + k * 9, y + k * 5, x + k * 9 + Math.cos(a) * 60, y + k * 5 + Math.sin(a) * 60, 2, { rnd }); }
    let [x, y] = [90, 60]; for (let i = 0; i < 9; i++) { const nx = x + rnd.between(20, 70), ny = y + rnd.between(-30, 60); stroke(g, x, y, nx, ny, 3, { rnd }); [x, y] = [nx, ny]; }
    return c;
  } },
  /** Boards, their grain. */
  planks: { size: 4, paint() {
    const [c, g] = canvas(1024, 1024, 1), rnd = seeded(9), rows = 10, r = 1024 / rows;
    for (let j = 0; j < rows; j++) {
      const y = j * r;
      if (rnd() < 0.3) { g.fillStyle = gray(0.86); g.fillRect(0, y, 1024, r); }
      straight(g, 0, y, 1024, y, 4.5);
      const cut = rnd.between(80, 940); straight(g, cut, y, cut, y + r, 4.5);
      for (let k = 0; k < 9; k++) { const x = rnd() * 860, yy = y + rnd.between(12, r - 12); stroke(g, x, yy, x + rnd.between(60, 160), yy + rnd.between(-4, 4), 1.8, { rnd }); }
      if (rnd() < 0.5) { const x = rnd.between(80, 900); g.strokeStyle = gray(0); g.lineWidth = 2.5; for (const e of [6, 13]) { g.beginPath(); g.ellipse(x, y + r / 2, e * 1.8, e, 0, 0, 7); g.stroke(); } }
    }
    return c;
  } },
  /** Flags of stone, fitted. */
  flags: { size: 5, paint() {
    const [c, g] = canvas(1024, 1024, 0), rnd = seeded(12);
    for (let j = 0; j < 5; j++) {
      const y = j * 204.8, off = (j % 2) * 100;
      for (let i = 0; i < 4; i++) for (const wrap of [0, -1024]) {
        const x = i * 256 + off + wrap + 6, k = 10; g.fillStyle = gray((i * 3 + j * 5) % 7 === 0 ? 0.8 : 1);
        g.beginPath(); g.moveTo(x + k, y + 5); g.lineTo(x + 244 - k, y + 8); g.lineTo(x + 246, y + 190); g.lineTo(x + 4, y + 196); g.closePath(); g.fill();
      }
      for (let k = 0; k < 14; k++) { const x = rnd() * 950, yy = y + rnd.between(120, 180); stroke(g, x, yy, x + 24, yy - 26, 2, { rnd }); }
    }
    return c;
  } },
  /** Asphalt in the wet: the lights lying in it as long white scratches. */
  wet: { size: 6, paint() {
    const [c, g] = canvas(1024, 1024, 0.52), rnd = seeded(15);
    for (let i = 0; i < 9; i++) blob(g, scallops(rnd, rnd.between(160, 860), rnd.between(120, 900), rnd.between(60, 150), rnd.between(24, 60), 10), rnd.pick([1, 0]), 4);
    for (let i = 0; i < 110; i++) { const x = rnd() * 960, y = rnd() * 1000; stroke(g, x, y, x + rnd.between(20, 60), y, 2.6, { rnd, color: rnd() < 0.7 ? 1 : 0 }); }
    return c;
  } },
  /** The paper itself, ruled in pale perspective squares. */
  paper: { size: 4, paint() {
    const [c, g] = canvas(1024, 1024, 1);
    for (let k = 0; k < 4; k++) { straight(g, 0, k * 256 + 2, 1024, k * 256 + 2, k ? 3 : 6, k ? 0.45 : 0); straight(g, k * 256 + 2, 0, k * 256 + 2, 1024, k ? 3 : 6, k ? 0.45 : 0); }
    return c;
  } },
});

/** The dojo's wall, one bay of it: a paper screen, or boards with a scroll hung on them. */
export function dojoWall(kind) {
  const [c, g] = canvas(1024, 1024, 1), rnd = seeded(kind === 'scroll' ? 4 : 6);
  if (kind === 'screen') {
    block(g, 0, 0, 1024, 1024, 1, 26); block(g, 0, 780, 1024, 244, 0.72, 12);
    for (let i = 1; i < 8; i++) straight(g, i * 128, 0, i * 128, 780, i === 4 ? 26 : 8);
    for (let j = 1; j < 6; j++) straight(g, 0, j * 130, 1024, j * 130, 8);
    // The garden's shadow on the paper.
    g.save(); g.globalAlpha = 1; g.beginPath(); g.rect(0, 0, 1024, 780); g.clip();
    for (let b = 0; b < 5; b++) { let x = rnd.between(620, 1020), y = 780; for (let k = 0; k < 6; k++) { const nx = x + rnd.between(-46, 20), ny = y - 130; straight(g, x, y, nx, ny, 9, 0.62); for (let l = 0; l < 4; l++) stroke(g, nx, ny, nx + rnd.between(-120, 120), ny + rnd.between(20, 80), 10, { rnd, color: 0.62 }); [x, y] = [nx, ny]; } }
    g.restore();
    for (let i = 1; i < 8; i++) straight(g, i * 128, 0, i * 128, 780, i === 4 ? 26 : 8);
    for (let j = 1; j < 6; j++) straight(g, 0, j * 130, 1024, j * 130, 8);
    hatchBox(g, 0, 800, 1024, 224, rnd, { gap: 22, pen: 3 });
  } else {
    for (let i = 0; i < 8; i++) { block(g, i * 128, 0, 128, 1024, i % 3 === 1 ? 0.86 : 1, 6); for (let k = 0; k < 10; k++) { const x = i * 128 + rnd.between(14, 112), y = rnd() * 860; stroke(g, x, y, x + rnd.between(-5, 5), y + rnd.between(60, 160), 2.2, { rnd }); } }
    if (kind === 'scroll') {
      block(g, 352, 90, 320, 780, 0, 8); block(g, 386, 170, 252, 620, 1, 6); block(g, 330, 70, 364, 30, 0, 4); block(g, 330, 862, 364, 30, 0, 4);
      g.fillStyle = gray(0); g.textAlign = 'center'; g.font = `220px ${DISPLAY}`; g.fillText('漫', 512, 420); g.fillText('拳', 512, 690);
    } else if (kind === 'names') {
      // The members' names on their boards, in two rows.
      for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { block(g, 70 + i * 100, 150 + j * 300, 76, 250, 1, 6); g.fillStyle = gray(0); g.textAlign = 'center'; g.font = `52px ${DISPLAY}`; const n = ['一', '山', '月', '龍', '虎', '武', '心', '力', '本']; for (let k = 0; k < 3; k++) g.fillText(n[(i * 2 + j * 3 + k * 4) % 9], 108 + i * 100, 220 + j * 300 + k * 70); }
    }
    block(g, 0, 940, 1024, 84, 0, 0);
  }
  return c;
}

/** Shop signs, side by side in one picture: returns { canvas, at(i) } with each sign's part of it. */
export function signs() {
  const [c, g] = canvas(2048, 1024, 1), rnd = seeded(8);
  const words = ['漫画喫茶', 'ラーメン', '銭湯', '酒', '拳', '本', '寿司', 'カラオケ'];
  const tall = words.map((t, i) => {
    const x = i * 256, black = i % 2 === 0;
    block(g, x + 10, 10, 236, 1004, black ? 0 : 1, 14, black ? 1 : 0);
    g.strokeStyle = gray(0); g.lineWidth = 8; g.strokeRect(x + 4, 4, 248, 1016);
    const n = [...t].length, s = Math.min(210, 900 / n);
    g.fillStyle = gray(black ? 1 : 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${s}px ${DISPLAY}`;
    [...t].forEach((ch, k) => {
      // (The long mark stands up when it is written down the page.)
      const cy = 512 + (k - (n - 1) / 2) * Math.min(230, 960 / n);
      g.save(); g.translate(x + 128, cy); if (ch === 'ー') g.rotate(Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
    });
    if (rnd() < 0.5) hatchBox(g, x + 20, 860, 216, 140, rnd, { gap: 14, pen: 2, color: black ? 1 : 0 });
    return [i / 8, 0, (i + 1) / 8, 1];
  });
  return { canvas: c, at: (i) => tall[i % tall.length] };
}

/** A shop's front: a shutter down, or a window lit. */
export function shopfront(kind) {
  const [c, g] = canvas(1024, 768, 1), rnd = seeded(kind * 13 + 1);
  block(g, 0, 0, 1024, 768, kind % 2 ? 0.3 : 0.6, 16);
  if (kind % 3 === 0) { block(g, 60, 130, 904, 620, 1, 12); for (let y = 150; y < 750; y += 22) straight(g, 64, y, 960, y, 4); g.save(); g.translate(512, 470); g.rotate(-0.12); g.fillStyle = gray(0); g.textAlign = 'center'; g.font = `190px ${DISPLAY}`; g.fillText('最強', 0, 60); g.restore(); } else {
    block(g, 60, 130, 560, 420, 1, 12); block(g, 670, 130, 290, 620, 1, 12); straight(g, 340, 130, 340, 550, 10); straight(g, 815, 130, 815, 750, 8);
    for (let i = 0; i < 7; i++) { const x = 90 + i * 74; block(g, x, 400 - rnd() * 60, 54, 150, rnd.pick([0, 0.6, 1]), 5); }
    for (let i = 0; i < 9; i++) stroke(g, 90 + i * 24, 330, 200 + i * 24, 150, 4, { rnd });
    // Curtains over the door, a letter on each.
    [...'営業中'.slice(0, 3)].forEach((_, i) => { block(g, 676 + i * 94, 136, 90, 150, 0, 5, 1); });
  }
  // The awning's stripes.
  for (let i = 0; i < 16; i++) { g.fillStyle = gray(i % 2 ? 0 : 1); g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 64, 86); g.arc(i * 64 + 32, 86, 32, 0, Math.PI); g.closePath(); g.fill(); g.strokeStyle = gray(0); g.lineWidth = 6; g.stroke(); }
  return c;
}
