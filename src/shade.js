/**
 * What goes with a fighter on the page: their shadow, hatched on the floor, a white edge that lifts them off the
 * background (both are the figure's own meshes drawn again, so they cost no posing), and the speed lines behind a fist
 * or a foot as it goes.
 */
/** The parts too small to show in a shadow or an outline. */
const SMALL = /^(eye|brow|lash|nose|teeth|tongue|mouth|cheek|solar|pins|stitches|hair glints|.*seam|.*trim|.*gold|.*edge|piping)/;

export function shadeFigure(GFX, page, body) {
  if (body.shades) return body.shades;
  const made = body.parts.filter((p) => !SMALL.test(p.name)).map((p) => {
    const extra = [page.shadow, page.halo].map((material, i) => {
      const m = new GFX.Mesh(p.mesh.geometry, material);
      m.name = `${p.name} ${i ? 'halo' : 'shadow'}`;
      m.frustumCulled = false;
      p.mesh.parent.add(m);
      return m;
    });
    return { part: p, extra };
  });
  body.shades = {
    /** After the figure has been dressed: only what it wears has a shadow. `on`: whether they are drawn at all. */
    update(on = true) { for (const { part, extra } of made) for (const m of extra) m.visible = on && part.mesh.visible; },
  };
  body.shades.update();
  return body.shades;
}

const POINTS = 14;
/** How long a streak hangs in the air, seconds. */
const KEEP = 0.13;

export function createStreak(GFX, page, scene) {
  const segs = POINTS - 1;
  const positions = new Float32Array(POINTS * 2 * 3), uvs = new Float32Array(POINTS * 2 * 2), index = [];
  for (let i = 0; i < segs; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new GFX.BufferGeometry();
  const pos = new GFX.BufferAttribute(positions, 3), uv = new GFX.BufferAttribute(uvs, 2);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('normal', new GFX.BufferAttribute(new Float32Array(POINTS * 2 * 3).fill(1), 3));
  geometry.setAttribute('uv', uv);
  geometry.setIndex(index);
  const mesh = new GFX.Mesh(geometry, page.streaks);
  mesh.name = 'streaks';
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const points = [];

  function build(eye) {
    mesh.visible = points.length > 2;
    if (!mesh.visible) return;
    const across = new GFX.Vector3(), way = new GFX.Vector3(), look = new GFX.Vector3();
    for (let i = 0; i < POINTS; i++) {
      const p = points[Math.min(i, points.length - 1)], a = points[Math.max(0, Math.min(i, points.length - 1) - 1)], b = points[Math.min(points.length - 1, i + 1)];
      way.copy(a.at).sub(b.at); look.copy(eye).sub(p.at);
      // (Standing still, it has no way to go: as wide as the last.)
      if (way.lengthSq() > 1e-8) across.crossVectors(way, look).normalize().multiplyScalar(p.wide);
      const o = i * 6;
      positions[o] = p.at.x - across.x; positions[o + 1] = p.at.y - across.y; positions[o + 2] = p.at.z - across.z;
      positions[o + 3] = p.at.x + across.x; positions[o + 4] = p.at.y + across.y; positions[o + 5] = p.at.z + across.z;
      const age = Math.min(1, i >= points.length ? 1 : p.age / KEEP);
      uvs.set([age, 0, age, 1], i * 4);
    }
    pos.needsUpdate = uv.needsUpdate = true;
  }
  const older = (dt) => { for (const p of points) p.age += dt; while (points.length && (points.at(-1).age > KEEP || points.length > POINTS)) points.pop(); };
  return {
    /** The limb is at `at` now, `dt` after the last; `wide` meters either side. `eye`: where the camera is. */
    push(at, dt, wide, eye) { older(dt); points.unshift({ at: at.clone(), wide, age: 0 }); build(eye); },
    fade(dt, eye) { if (points.length) { older(dt); build(eye); } else mesh.visible = false; },
    clear() { points.length = 0; mesh.visible = false; },
    dispose() { scene.remove(mesh); geometry.dispose?.(); },
  };
}
