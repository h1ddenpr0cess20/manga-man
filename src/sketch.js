/**
 * A drawing of a place: shapes put down one after another, each with its gray, all of them merged into three meshes
 * (the flats, the lines along their edges, the outlines of the round ones), so a whole arena is a handful of draws.
 *
 *     const s = createSketch(GFX, page);
 *     s.box(2, 0.1, 1, { at: [0, 0.5, 0], gray: 0.6 });
 *     s.cylinder(0.2, 0.2, 3, { at: [1, 1.5, 0], gray: 0 });
 *     scene.add(s.build());
 */
/** Edges turned by more than this are inked. */
const CREASE = Math.cos((38 * Math.PI) / 180);

export function createSketch(GFX, page) {
  const flat = { p: [], n: [], u: [], i: [] }, ink = { p: [], n: [], u: [], i: [] }, hull = { p: [], n: [], u: [], i: [] };
  const extra = [];

  /** One line from `a` to `b`, `pen` thick (negative: white). */
  function line(a, b, pen = 1.4) {
    const k = ink.p.length / 3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    // (Seen from the far end the line runs the other way, so its sides are swapped.)
    for (const [e, s, side] of [[a, 1, 1], [a, 1, -1], [b, -1, -1], [b, -1, 1]]) { ink.p.push(...e); ink.n.push(d[0] * s, d[1] * s, d[2] * s); ink.u.push(side, pen); }
    ink.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }

  /** Lines along the creases and the open edges of a geometry (its positions `P`, triangles `I`). */
  function edges(P, I, pen) {
    const ids = new Map(), weld = [], pts = [];
    for (let v = 0; v < P.length / 3; v++) {
      const key = `${Math.round(P[v * 3] * 1e4)},${Math.round(P[v * 3 + 1] * 1e4)},${Math.round(P[v * 3 + 2] * 1e4)}`;
      if (!ids.has(key)) { ids.set(key, pts.length); pts.push([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]); }
      weld.push(ids.get(key));
    }
    const seen = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [weld[I[t]], weld[I[t + 1]], weld[I[t + 2]]];
      if (a === b || b === c || c === a) continue;
      const [A, B, C] = [pts[a], pts[b], pts[c]];
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
      for (const [x, y] of [[a, b], [b, c], [c, a]]) {
        const key = x < y ? `${x}_${y}` : `${y}_${x}`;
        if (!seen.has(key)) seen.set(key, { x, y, faces: [] });
        seen.get(key).faces.push(n.map((v) => v / l));
      }
    }
    for (const { x, y, faces } of seen.values()) {
      const crease = faces.length === 1 || faces.some((f) => f[0] * faces[0][0] + f[1] * faces[0][1] + f[2] * faces[0][2] < CREASE);
      if (crease) line(pts[x], pts[y], pen);
    }
  }

  /**
   * Puts down `geometry`: `gray` (0 black .. 1 paper), `shade` how far the light's side and the dark one differ (1),
   * `pen` how thick its lines are (0: none; negative: white, on black), `round` outlined all round as well.
   */
  function add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, gray = 1, shade = 1, pen = 1.4, round = false } = {}) {
    const m = new GFX.Matrix4().compose(
      new GFX.Vector3(...at), new GFX.Quaternion().setFromEuler(new GFX.Euler(...turn)),
      Array.isArray(scale) ? new GFX.Vector3(...scale) : new GFX.Vector3(scale, scale, scale));
    geometry.applyMatrix4(m);
    const P = geometry.attributes.position.array, N = geometry.attributes.normal.array;
    const I = geometry.index ? [...geometry.index.array] : [...Array(P.length / 3).keys()];
    const k = flat.p.length / 3;
    for (const v of P) flat.p.push(v);
    for (const v of N) flat.n.push(v);
    for (let v = 0; v < P.length / 3; v++) flat.u.push(gray, gray < 0.1 ? 0 : shade);
    for (const v of I) flat.i.push(v + k);
    if (pen) edges(P, I, pen);
    if (round && pen > 0) {
      const h = hull.p.length / 3;
      for (const v of P) hull.p.push(v);
      for (const v of N) hull.n.push(v);
      for (let v = 0; v < P.length / 3; v++) hull.u.push(0, 0);
      for (const v of I) hull.i.push(v + h);
    }
    geometry.dispose?.();
  }

  const mesh = (d, material, name) => {
    const g = new GFX.BufferGeometry();
    g.setAttribute('position', new GFX.Float32BufferAttribute(d.p, 3));
    g.setAttribute('normal', new GFX.Float32BufferAttribute(d.n, 3));
    g.setAttribute('uv', new GFX.Float32BufferAttribute(d.u, 2));
    g.setIndex(d.i);
    const m = new GFX.Mesh(g, material);
    m.name = name;
    m.frustumCulled = false;
    return m;
  };

  return {
    line, add,
    box: (w, h, d, o) => add(new GFX.BoxGeometry(w, h, d), o),
    cylinder: (top, bottom, h, { sides = 14, open = false, ...o } = {}) => add(new GFX.CylinderGeometry(top, bottom, h, sides, 1, open), { round: sides > 8, ...o }),
    ball: (r, o) => add(new GFX.SphereGeometry(r, 16, 10), { round: true, ...o }),
    ring: (r, tube, o) => add(new GFX.TorusGeometry(r, tube, 8, 28), { round: true, ...o }),
    plane: (w, h, o) => add(new GFX.PlaneGeometry(w, h), o),
    disc: (r, o) => add(new GFX.CircleGeometry(r, 48), { turn: [-Math.PI / 2, 0, 0], shade: 0, ...o }),
    /** A picture on a flat: `material` a painted one. `uv` [u0, v0, u1, v1] is the part of it shown. */
    picture(material, w, h, { at = [0, 0, 0], turn = [0, 0, 0], uv = null } = {}) {
      const g = new GFX.PlaneGeometry(w, h);
      if (uv) { const a = g.attributes.uv.array; for (let i = 0; i < a.length; i += 2) { a[i] = uv[0] + a[i] * (uv[2] - uv[0]); a[i + 1] = uv[1] + a[i + 1] * (uv[3] - uv[1]); } }
      const m = new GFX.Mesh(g, material);
      m.position.set(...at); m.rotation.set(...turn);
      extra.push(m);
      return m;
    },
    /** Anything else that goes with it. */
    put(object) { extra.push(object); return object; },
    build(name = 'sketch') {
      const group = new GFX.Group();
      group.name = name;
      if (flat.i.length) group.add(mesh(flat, page.tone, 'flats'));
      if (hull.i.length) group.add(mesh(hull, page.hull, 'outlines'));
      if (ink.i.length) group.add(mesh(ink, page.ink, 'lines'));
      for (const o of extra) group.add(o);
      return group;
    },
  };
}
