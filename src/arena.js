/**
 * Where they fight: five places out of a manga, all inked (sketch.js) with a backdrop painted behind them (paint.js)
 * and printed on the same page as the fighters (page.js). The fighters are kept within RING meters of the middle;
 * nothing stands between them and wherever the camera may be.
 */
import { createSketch } from './sketch.js';
import { PANORAMAS, FLOORS, dojoWall, signs, shopfront, seeded } from './paint.js';

/** How far from the middle the fighters may go. */
export const RING = 5.6;

export const ARENAS = Object.freeze([
  { id: 'roof', name: 'School Roof', kanji: '屋上', blurb: 'After the last bell. Everyone knows what a letter in your shoe locker means.', sky: 0.62, fall: { kind: 'paper', count: 26, speed: 0.5, drift: 0.9, spin: 1.2 } },
  { id: 'dojo', name: 'The Dojo', kanji: '道場', blurb: 'Shoes off. The boards have been polished by a hundred years of people landing on them.', sky: 1 },
  { id: 'shrine', name: 'Moonlit Shrine', kanji: '神社', blurb: 'Every rivalry ends up here sooner or later, usually when the blossom is falling.', sky: 0, fall: { kind: 'petal', count: 90, speed: 0.55, drift: 0.7, spin: 1 } },
  { id: 'street', name: 'Shopping Street', kanji: '商店街', blurb: 'Closed for the night and raining. The noodle shop will want a word about the sign.', sky: 0, fall: { kind: 'rain', count: 420, speed: 13, drift: 0, spin: 0 } },
  { id: 'page', name: 'The Blank Page', kanji: '原稿', blurb: 'Where it all gets drawn. Mind the ink; it is still wet.', sky: 1, fall: { kind: 'ink', count: 40, speed: 1.6, drift: 0.1, spin: 0 } },
]);
export const arenaById = (id) => ARENAS.find((a) => a.id === id) ?? ARENAS[0];

/** What is in the air: scraps of it, each a quad or a sliver, in one mesh the page lets fall. */
function falling(GFX, page, { kind, count, ...how }) {
  const rnd = seeded(count), top = kind === 'rain' ? 9 : 7, p = [], n = [], u = [], index = [];
  const [w, h] = { paper: [0.09, 0.12], petal: [0.032, 0.045], rain: [0.005, 0.26], ink: [0.022, 0.03] }[kind];
  for (let i = 0; i < count; i++) {
    const a = rnd() * 7, r = 1.5 + Math.sqrt(rnd()) * 12, at = [Math.cos(a) * r, rnd() * top, Math.sin(a) * r], s = rnd.between(0.7, 1.4), seed = rnd();
    // (A black rim under each pale one, a hair behind it, so it shows on paper too.)
    const pale = kind === 'ink' ? 0 : kind === 'rain' ? (i % 3 ? 1 : 0) : 1;
    for (const [grow, v, back] of pale && kind !== 'rain' ? [[1.35, 0, -0.004], [1, 1, 0]] : [[1, pale, 0]]) {
      const o = p.length / 3, corner = kind === 'petal' ? [[0, -1], [0.9, 0.1], [0, 1], [-0.9, 0.1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [x, y] of corner) { p.push(...at); n.push(x * w * s * grow, y * h * s * grow, back); u.push(seed, v); }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new GFX.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new GFX.Float32BufferAttribute(u, 2));
  g.setIndex(index);
  const m = new GFX.Mesh(g, page.fall({ ...how, top }));
  m.name = `falling ${kind}`; m.frustumCulled = false;
  return m;
}

/** The backdrop round everything, and the sky over it. */
function backdrop(GFX, page, s, a) {
  const dome = new GFX.Mesh(new GFX.SphereGeometry(140, 32, 16), page.tone);
  const uv = dome.geometry.attributes.uv.array;
  for (let i = 0; i < uv.length; i += 2) { uv[i] = a.sky; uv[i + 1] = 0; }
  dome.frustumCulled = false;
  s.put(dome);
  if (!PANORAMAS[a.id]) return;
  const R = 70, tall = (R * 2 * Math.PI) / 3 / 3, g = new GFX.CylinderGeometry(R, R, tall, 60, 1, true), t = g.attributes.uv.array;
  // Three times round (seen from inside, so back to front).
  for (let i = 0; i < t.length; i += 2) t[i] = 3 - t[i] * 3;
  const wall = new GFX.Mesh(g, page.painted(PANORAMAS[a.id](), { repeat: true }));
  wall.position.y = tall / 2 - 2.2; wall.frustumCulled = false;
  s.put(wall);
}

/** A floor `w` × `d` meters of FLOORS[`name`], paling past `fade` meters. */
function ground(GFX, page, s, name, w, d, { fade = 14, y = 0 } = {}) {
  const f = FLOORS[name], g = new GFX.PlaneGeometry(w, d), t = g.attributes.uv.array;
  for (let i = 0; i < t.length; i += 2) { t[i] *= w / f.size; t[i + 1] *= d / f.size; }
  const m = new GFX.Mesh(g, page.painted(f.paint(), { repeat: true, fade }));
  m.rotation.x = -Math.PI / 2; m.position.y = y;
  s.put(m);
}

const round = (n, fn, from = 0) => { for (let i = 0; i < n; i++) { const a = from + (i / n) * Math.PI * 2; fn(a, Math.sin(a), Math.cos(a), i); } };

/** What stands in each place. */
const BUILD = {
  roof(GFX, page, s) {
    ground(GFX, page, s, 'concrete', 24, 24, { fade: 16 });
    const H = 12;
    // The parapet, and the chain-link fence on it.
    for (let side = 0; side < 4; side++) {
      const t = (side * Math.PI) / 2, c = Math.cos(t), n = Math.sin(t), put = (x, z) => [x * c + z * n, 0, -x * n + z * c];
      const at = (x, y, z) => { const p = put(x, z); return [p[0], y, p[2]]; };
      s.box(H * 2 + 0.4, 0.4, 0.4, { at: at(0, 0.2, -H), turn: [0, t, 0], gray: 1 });
      for (let i = 0; i <= 8; i++) s.cylinder(0.035, 0.035, 2.4, { at: at(-H + i * 3, 1.6, -H), gray: 0, sides: 6, pen: 0 });
      for (const y of [0.55, 2.8]) s.line(at(-H, y, -H), at(H, y, -H), 2.4);
      for (let x = -H; x < H; x += 0.5) { const k = 2.25; for (const dir of [1, -1]) { const x1 = x + k * dir; if (x1 < -H || x1 > H) continue; s.line(at(x, 0.55, -H), at(x1, 2.8, -H), 0.42); } }
    }
    // The stairhouse with its door, a tank up on legs, the vents.
    s.box(5, 3, 3.4, { at: [-7.4, 1.5, -9.4], gray: 1, pen: 2 }); s.box(5.4, 0.22, 3.8, { at: [-7.4, 3.1, -9.4], gray: 0 });
    s.box(1.1, 2.1, 0.06, { at: [-6.6, 1.05, -7.68], gray: 0.45, pen: 2 }); s.box(0.5, 0.4, 0.08, { at: [-6.6, 1.6, -7.66], gray: 1 }); s.box(1.5, 0.7, 0.06, { at: [-8.7, 2, -7.68], gray: 0 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.box(0.14, 1.6, 0.14, { at: [-7.4 + x, 4, -9.4 + z], gray: 0 });
    s.cylinder(1.35, 1.35, 1.9, { at: [-7.4, 5.7, -9.4], gray: 1, sides: 22, pen: 2 }); s.cylinder(0.1, 1.4, 0.5, { at: [-7.4, 6.9, -9.4], gray: 0.6, sides: 22 });
    for (const [x, z] of [[8, -9.5], [10, -8.6], [9.4, 7.6], [-9.6, 8.4]]) { s.box(1.3, 1, 1.1, { at: [x, 0.5, z], gray: 0.82, pen: 1.8 }); s.cylinder(0.42, 0.42, 0.05, { at: [x, 0.52, z + 0.57], turn: [Math.PI / 2, 0, 0], gray: 0, sides: 18 }); for (let k = 0; k < 4; k++) s.line([x - 0.4, 0.25 + k * 0.18, z + 0.61], [x + 0.4, 0.25 + k * 0.18, z + 0.61], -0.8); }
    // The bench where the lunches get eaten, and a bag left on it.
    s.box(2.4, 0.08, 0.5, { at: [4.6, 0.45, -10.4], gray: 1 }); for (const x of [3.6, 5.6]) s.box(0.1, 0.45, 0.45, { at: [x, 0.22, -10.4], gray: 0 }); s.box(0.55, 0.38, 0.2, { at: [5.1, 0.68, -10.4], turn: [0, 0.2, 0], gray: 0 });
  },

  dojo(GFX, page, s) {
    ground(GFX, page, s, 'planks', 26, 26, { fade: 0 });
    const art = Object.fromEntries(['screen', 'scroll', 'names', 'boards'].map((k) => [k, page.painted(dojoWall(k))]));
    const R = 11.4, bay = 4.6, order = [['screen', 'screen', 'scroll', 'names', 'screen'], ['boards', 'screen', 'screen', 'screen', 'boards'], ['names', 'screen', 'scroll', 'screen', 'screen'], ['screen', 'boards', 'names', 'boards', 'screen']];
    order.forEach((row, side) => {
      const t = (side * Math.PI) / 2, c = Math.cos(t), n = Math.sin(t), at = (x, y, z) => [x * c + z * n, y, -x * n + z * c];
      row.forEach((k, i) => {
        const x = (i - 2) * bay;
        s.picture(art[k], bay, 4, { at: at(x, 2, -R), turn: [0, t, 0] });
        s.box(0.34, 5.4, 0.34, { at: at(x - bay / 2, 2.7, -R + 0.1), turn: [0, t, 0], gray: 0, pen: -1 });
      });
      s.box(R * 2 + 1, 0.42, 0.42, { at: at(0, 4.2, -R + 0.12), turn: [0, t, 0], gray: 0, pen: -1.2 });
      s.plane(R * 2 + 1, 2.2, { at: at(0, 5.4, -R), turn: [0, t, 0], gray: 1, pen: 0 });
      for (let i = -9; i <= 9; i++) s.line(at(i * 1.2, 4.4, -R + 0.02), at(i * 1.2, 6.5, -R + 0.02), 0.8);
      s.box(R * 2, 0.16, 0.5, { at: at(0, 0.08, -R + 0.3), turn: [0, t, 0], gray: 0.6 });
    });
    // The roof's beams, in the dark up there.
    s.plane(26, 26, { at: [0, 6.5, 0], turn: [Math.PI / 2, 0, 0], gray: 0, pen: 0 });
    for (let i = -2; i <= 2; i++) { s.box(24, 0.42, 0.36, { at: [0, 5.9, i * 4.6], gray: 0.6, pen: 1.4 }); s.box(0.3, 0.3, 24, { at: [i * 4.6, 6.25, 0], gray: 0.3, pen: -0.8 }); }
    // The drum on its stand, the bags, the rack of staves.
    s.cylinder(0.85, 0.85, 1.3, { at: [-8.6, 1.5, -9.2], turn: [Math.PI / 2, 0, 0.0], gray: 0, sides: 26, pen: -1.4 }); s.disc(0.8, { at: [-8.6, 1.5, -8.53], turn: [0, 0, 0], gray: 1, pen: 2.4 });
    round(16, (a, x, y) => s.ball(0.045, { at: [-8.6 + x * 0.74, 1.5 + y * 0.74, -8.52], gray: 0, pen: 0 }));
    for (const x of [-9.4, -7.8]) s.box(0.14, 1.5, 1.2, { at: [x, 0.75, -9.2], gray: 0, pen: -1 });
    for (const [x, z] of [[9, -8.4], [9.4, 8.2]]) { s.cylinder(0.32, 0.32, 1.5, { at: [x, 1.9, z], gray: 1, sides: 18, pen: 2 }); for (const y of [1.4, 2.4]) s.cylinder(0.33, 0.33, 0.12, { at: [x, y, z], gray: 0, sides: 18, pen: 0 }); s.line([x, 2.65, z], [x, 6.4, z], 2); }
    for (let i = 0; i < 6; i++) s.cylinder(0.03, 0.03, 2, { at: [6 + i * 0.22, 1.1, -10.9], turn: [0.08, 0, 0], gray: i % 2 ? 0 : 1, sides: 8 });
    s.box(1.7, 0.1, 0.2, { at: [6.55, 1.5, -10.85], gray: 0, pen: -1 });
  },

  shrine(GFX, page, s) {
    ground(GFX, page, s, 'flags', 24, 24, { fade: 0 });
    s.disc(60, { at: [0, -0.02, 0], gray: 0.3, pen: 0 });
    // The gate, twice over, up its steps.
    const torii = (x, z, t, k = 1) => {
      const c = Math.cos(t), n = Math.sin(t), at = (u, y, v = 0) => [x + (u * c + v * n) * k, y * k, z + (-u * n + v * c) * k], turn = [0, t, 0];
      for (const u of [-2, 2]) { s.cylinder(0.24 * k, 0.29 * k, 4.6 * k, { at: at(u, 2.3), gray: 0, sides: 16, pen: 0 }); s.cylinder(0.4 * k, 0.44 * k, 0.4 * k, { at: at(u, 0.2), gray: 1, sides: 16 }); s.line(at(u - 0.17, 0.5, 0.24), at(u - 0.15, 4.4, 0.2), -1.6); s.line(at(u - 0.09, 1.2, 0.27), at(u - 0.08, 3.6, 0.24), -0.8); }
      s.box(5 * k, 0.3 * k, 0.3 * k, { at: at(0, 3.6), turn, gray: 0, pen: -1 }); s.box(6 * k, 0.34 * k, 0.42 * k, { at: at(0, 4.62), turn, gray: 0, pen: -1.2 }); s.box(6.5 * k, 0.16 * k, 0.6 * k, { at: at(0, 4.88), turn, gray: 1, pen: 1.6 });
      s.box(0.5 * k, 0.7 * k, 0.16 * k, { at: at(0, 4.1, 0.1), turn, gray: 1, pen: 1.8 });
    };
    torii(0, -9.6, 0, 1.05); torii(-10.4, 2.4, Math.PI / 2.2, 0.85);
    // The hall: steps, posts, a roof that turns up at its corners.
    const hx = 0, hz = -17;
    s.box(9, 1, 5, { at: [hx, 0.5, hz], gray: 0.82 }); for (let i = 0; i < 4; i++) s.box(3.4, 0.25, 0.4, { at: [hx, 0.12 + i * 0.25, hz + 4 - i * 0.4], gray: 1 });
    s.box(7.4, 2.8, 3.6, { at: [hx, 2.4, hz], gray: 0, pen: -1 }); for (let i = -3; i <= 3; i++) s.box(0.24, 2.8, 0.24, { at: [hx + i * 1.4, 2.4, hz + 2.2], gray: 1 });
    for (let i = 0; i < 5; i++) s.box(11.4 - i * 1.5, 0.34, 7.4 - i * 1.4, { at: [hx, 4 + i * 0.4, hz], gray: i % 2 ? 0.3 : 0, pen: -1.1 });
    // Stone lanterns, lit, down both sides; a rope of paper across the gate.
    const lantern = (x, z) => { s.cylinder(0.3, 0.36, 0.2, { at: [x, 0.1, z], gray: 1, sides: 6 }); s.cylinder(0.12, 0.15, 0.9, { at: [x, 0.65, z], gray: 0.82, sides: 6 }); s.cylinder(0.32, 0.2, 0.16, { at: [x, 1.16, z], gray: 1, sides: 6 }); s.box(0.36, 0.34, 0.36, { at: [x, 1.4, z], gray: 1, shade: 0, pen: 2 }); s.cylinder(0.06, 0.46, 0.3, { at: [x, 1.72, z], gray: 0, sides: 6, pen: -1 }); s.ball(0.08, { at: [x, 1.92, z], gray: 1 }); };
    for (const z of [-7.6, -3.6, 0.6, 4.8]) { lantern(7.9, z); if (z !== 0.6) lantern(-7.9, z); }
    for (let i = 0; i < 16; i++) { const u = i / 16, v = (i + 1) / 16, y = (k) => 3.1 - Math.sin(k * Math.PI) * 0.45; s.line([-1.95 + u * 3.9, y(u), -9.3], [-1.95 + v * 3.9, y(v), -9.3], -4); if (i % 4 === 2) for (const k of [0, 1, 2]) s.box(0.13, 0.16, 0.01, { at: [-1.95 + u * 3.9 + k * 0.05, y(u) - 0.14 - k * 0.15, -9.28], gray: 1, shade: 0 }); }
    // The cherries: black trunks, and the blossom in white heaps.
    const rnd = seeded(77);
    round(9, (a, x, z, i) => {
      if (Math.abs(x) < 0.45 && z < 0) return;
      const r = 11.5 + (i % 3) * 1.4, px = x * r, pz = z * r;
      s.cylinder(0.13, 0.26, 3.2, { at: [px, 1.6, pz], turn: [rnd.between(-0.12, 0.12), 0, rnd.between(-0.14, 0.14)], gray: 0, sides: 10, pen: 0 });
      for (let k = 0; k < 7; k++) s.ball(rnd.between(0.6, 1.1), { at: [px + rnd.between(-1.3, 1.3), rnd.between(3.1, 4.9), pz + rnd.between(-1.3, 1.3)], scale: [1, 0.72, 1], gray: k % 3 ? 1 : 0.82, pen: 0.9 });
    }, 0.2);
  },

  street(GFX, page, s) {
    ground(GFX, page, s, 'wet', 60, 60, { fade: 0 });
    const board = signs(), signMat = page.painted(board.canvas), fronts = [0, 1, 2, 3].map((k) => page.painted(shopfront(k)));
    const rnd = seeded(101);
    // Shops down both sides, another street across each end.
    const row = (z, t, from, to) => {
      const c = Math.cos(t), n = Math.sin(t), at = (x, y, v = 0) => [x * c + (z + v) * n, y, -x * n + (z + v) * c];
      let k = 0;
      for (let x = from; x < to; k++) {
        const w = rnd.between(3.8, 5), h = rnd.between(4.6, 8), mid = x + w / 2;
        s.box(w, h, 3, { at: at(mid, h / 2, -1.5), turn: [0, t, 0], gray: k % 3 === 0 ? 0 : k % 3 === 1 ? 0.82 : 0.45, pen: k % 3 === 0 ? -1.4 : 1.8 });
        s.picture(fronts[k % 4], w - 0.3, 2.9, { at: at(mid, 1.45, 0.03), turn: [0, t, 0] });
        for (let j = 0; j < Math.floor((h - 3.4) / 1.7); j++) for (const u of [-0.24, 0.24]) { s.box(w * 0.3, 1, 0.06, { at: at(mid + u * w, 4 + j * 1.7, 0.02), turn: [0, t, 0], gray: rnd() < 0.55 ? 1 : 0.2, shade: 0, pen: 2 }); s.line(at(mid + u * w, 3.5 + j * 1.7, 0.07), at(mid + u * w, 4.5 + j * 1.7, 0.07), 1.4); }
        const sx = x + 0.5, sh = 2.5, uv = board.at(k + (t > 1 ? 3 : 0));
        s.box(0.16, sh + 0.12, 0.76, { at: at(sx, 4.3, 0.55), turn: [0, t, 0], gray: 0, pen: -1 });
        for (const f of [1, -1]) s.picture(signMat, 0.7, sh, { at: at(sx + f * 0.09, 4.3, 0.55), turn: [0, t + (f * Math.PI) / 2, 0], uv });
        if (k % 2) s.picture(signMat, 0.62, 2.2, { at: at(mid + w * 0.2, 4.4, 0.12), turn: [0, t, 0], uv: board.at(k + 5) });
        x += w;
      }
    };
    row(-9.4, 0, -20, 20); row(-9.4, Math.PI, -20, 20); row(-16, Math.PI / 2, -9, 9); row(-16, -Math.PI / 2, -9, 9);
    // The poles, and the wires between everything.
    const poles = [[-9, -7.9], [1.5, -7.9], [11, -7.9], [-5, 7.9], [7, 7.9]];
    for (const [x, z] of poles) { s.cylinder(0.12, 0.16, 8, { at: [x, 4, z], gray: 0, sides: 10, pen: 0 }); s.line([x - 0.1, 0, z + 0.13], [x - 0.07, 8, z + 0.11], -1.2); for (const y of [6.6, 7.3]) s.box(1.8, 0.12, 0.12, { at: [x, y, z], gray: 0, pen: -0.8 }); s.cylinder(0.24, 0.24, 0.7, { at: [x + 0.32, 5.6, z], gray: 1, sides: 12 }); s.box(0.5, 0.12, 0.3, { at: [x, 5, z + (z < 0 ? 0.6 : -0.6)], gray: 1, shade: 0 }); }
    for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) for (const o of [-0.8, 0.8]) { const [a, b] = [poles[i], poles[j]]; for (let k = 0; k < 8; k++) { const y = (u) => 6.7 - Math.sin(u * Math.PI) * 0.7, u = k / 8, v = (k + 1) / 8; s.line([a[0] + o + (b[0] - a[0]) * u, y(u), a[1] + (b[1] - a[1]) * u], [a[0] + o + (b[0] - a[0]) * v, y(v), a[1] + (b[1] - a[1]) * v], 0.9); } }
    // A vending machine, crates, a bicycle nobody has come back for.
    s.box(1.1, 1.9, 0.8, { at: [3.4, 0.95, -8.8], gray: 1, pen: 2.2 }); s.box(0.9, 0.9, 0.05, { at: [3.4, 1.35, -8.38], gray: 0, pen: 1 }); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) s.cylinder(0.055, 0.055, 0.26, { at: [3.06 + i * 0.17, 1.15 + j * 0.4, -8.34], gray: 1, sides: 8 });
    for (const [x, y, z, t] of [[-6.4, 0.2, -8.6, 0.1], [-6.3, 0.6, -8.65, -0.2], [-5.6, 0.2, -8.5, 0.4]]) s.box(0.62, 0.38, 0.42, { at: [x, y, z], turn: [0, t, 0], gray: 0.82, pen: 2 });
    for (const x of [8, 9.05]) { s.ring(0.33, 0.02, { at: [x, 0.35, -8.5], gray: 0, pen: 0 }); round(8, (a, u, v) => s.line([x, 0.35, -8.5], [x + u * 0.33, 0.35 + v * 0.33, -8.5], 0.5)); }
    for (const [a, b] of [[[8, 0.35], [8.35, 0.8]], [[8.35, 0.8], [8.9, 0.75]], [[8.9, 0.75], [8.45, 0.35]], [[8.45, 0.35], [8.35, 0.8]], [[8, 0.35], [8.45, 0.35]], [[9.05, 0.35], [8.85, 0.98]], [[8.72, 1], [8.98, 0.96]], [[8.33, 0.8], [8.3, 0.94]]]) s.line([...a, -8.5], [...b, -8.5], 3);
    round(5, (a, x, z) => s.cylinder(0.05, 0.05, 0.02, { at: [x * 3, 0.01, z * 3], gray: 1, sides: 8, pen: 0 }));
  },

  page(GFX, page, s) {
    ground(GFX, page, s, 'paper', 80, 80, { fade: 18 });
    // The tools it was made with, standing about like towers.
    const pen = (x, z, tilt, t) => {
      const e = [tilt, t, 0.0], m = new GFX.Matrix4().makeRotationFromEuler(new GFX.Euler(...e)), at = (y) => { const v = new GFX.Vector3(0, y, 0).applyMatrix4(m); return [x + v.x, v.y, z + v.z]; };
      s.cylinder(0.3, 0.03, 1.6, { at: at(0.8), turn: e, gray: 1, sides: 12, pen: 2 }); s.cylinder(0.34, 0.34, 0.3, { at: at(1.75), turn: e, gray: 0, sides: 14, pen: 0 }); s.cylinder(0.26, 0.34, 7, { at: at(5.4), turn: e, gray: 0.82, sides: 14, pen: 1.6 }); s.line(at(0.1), at(1.1), 2);
    };
    pen(-8.6, -9, 0.22, 0.5); pen(9.6, -7.4, 0.3, -0.7); pen(-9.4, 8.6, 0.25, 2.4);
    const bottle = (x, z, k) => { s.cylinder(1.3 * k, 1.4 * k, 1.8 * k, { at: [x, 0.9 * k, z], gray: 0, sides: 24, pen: -1.4 }); s.cylinder(0.7 * k, 1.25 * k, 0.4 * k, { at: [x, 2 * k, z], gray: 0.45, sides: 24 }); s.cylinder(0.85 * k, 0.85 * k, 0.55 * k, { at: [x, 2.45 * k, z], gray: 1, sides: 24, pen: 1.8 }); s.box(1.5 * k, 0.8 * k, 0.1, { at: [x, 0.95 * k, z + 1.36 * k], gray: 1, pen: 1.8 }); };
    bottle(4.6, -11, 1); bottle(-12, -2, 0.8);
    // Spilled: the pools of it.
    const rnd = seeded(41);
    for (const [x, z, r] of [[3.4, -8.6, 1.5], [6.8, -9.4, 0.9], [-7.4, 6.5, 1.3], [7.4, 6.8, 1.1], [-3, -10, 0.6]]) { s.disc(r, { at: [x, 0.012, z], gray: 0, pen: 0, scale: [1.3, 1, 1] }); for (let k = 0; k < 9; k++) { const a = rnd() * 7, d = r * rnd.between(1.3, 1.9); s.disc(r * rnd.between(0.05, 0.17), { at: [x + Math.cos(a) * d * 1.2, 0.012, z + Math.sin(a) * d], gray: 0, pen: 0 }); } }
    // Pages, half off the desk, and the ruler.
    for (const [x, z, t] of [[-5, -12, 0.3], [11.4, 1.5, -0.4], [0.6, 12.4, 0.1]]) for (let k = 0; k < 3; k++) { s.box(3.2, 0.03, 4.4, { at: [x + k * 0.2, 0.02 + k * 0.05, z - k * 0.16], turn: [0, t + k * 0.12, 0], gray: 1, pen: 2 }); }
    s.box(9, 0.14, 0.9, { at: [1, 0.07, -14.6], turn: [0, 0.08, 0], gray: 0.82, pen: 2 });
    s.box(1.6, 0.9, 0.8, { at: [-3.6, 0.45, -8.9], turn: [0, 0.5, 0], gray: 1, pen: 2.2 }); s.box(0.8, 0.94, 0.84, { at: [-3.95, 0.45, -8.71], turn: [0, 0.5, 0], gray: 0, pen: -1 });
  },
};

/** Builds arena `a` (the first time it is wanted). `{ group, def }`. */
export function buildArena(GFX, page, a) {
  const s = createSketch(GFX, page);
  backdrop(GFX, page, s, a);
  BUILD[a.id](GFX, page, s);
  if (a.fall) s.put(falling(GFX, page, a.fall));
  return { def: a, group: s.build(`arena ${a.id}`) };
}
