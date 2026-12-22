/**
 * Who hits whom. A move lands when, in one of its windows, the limb it strikes with passes through the other
 * fighter's body: what it swept since the last frame, a few steps of it, is tested against the body's capsules
 * (fighter.js: hurt). Then:
 *
 * - On a guard (up, and facing it): it takes guard, not health; a heavy chips a little. Taken just as the guard
 *   went up, it is a parry: the attacker is thrown off and left open. A kick that breaks guards goes through and
 *   staggers; an emptied guard breaks. A grab goes past any guard.
 * - Otherwise it hurts, more if it caught them winding up (a counter). A sweep, a grab, a heavy on a counter,
 *   the end of a Splash Page and the last of the health put them down.
 */
import { ART } from './moves.js';
import { angleTo, TIMES } from './fighter.js';

/** The closest the segments p1–q1 and p2–q2 come, and the point on the first where they do. */
export function segmentDistance(p1, q1, p2, q2) {
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z;
  const d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z;
  const rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz, c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  let s = 0, t = 0;
  if (a <= 1e-9 && e <= 1e-9) { s = t = 0; } else if (a <= 1e-9) { s = 0; t = clamp01(f / e); } else if (e <= 1e-9) { t = 0; s = clamp01(-c / a); } else {
    const den = a * e - b * b;
    s = den > 1e-9 ? clamp01((b * f - c * e) / den) : 0;
    t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp01(-c / a); } else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
  }
  const px = p1.x + d1x * s, py = p1.y + d1y * s, pz = p1.z + d1z * s;
  const qx = p2.x + d2x * t, qy = p2.y + d2y * t, qz = p2.z + d2z * t;
  return { distance: Math.hypot(px - qx, py - qy, pz - qz), at: { x: px, y: py, z: pz } };
}

const lerp = (p, q, f) => ({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f });

/**
 * Whether the strike swept from `was` ([base, tip]) to `now` catches any of `capsules` ({ a, b, r }), widened by
 * `pad` (a fist or a foot is wider than the line along it). Returns the point it catches at, or null.
 */
export function sweep(was, now, capsules, pad = 0.085, steps = 4) {
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const base = lerp(was[0], now[0], f), tip = lerp(was[1], now[1], f);
    for (const cap of capsules) {
      const { distance, at } = segmentDistance(base, tip, cap.a, cap.b);
      if (distance < cap.r + pad) return at;
    }
  }
  return null;
}

const clampSpirit = (f) => { f.spirit = Math.min(100, Math.max(0, f.spirit)); };

/** Fighter `a`'s move against fighter `b`: lands it if, in one of its windows, the limb gets there. Each window lands once. */
export function resolveStrike(a, b, events = () => {}) {
  const m = a.move;
  if (a.state !== 'attack' || !m) return null;
  if (b.safe || b.health <= 0) return null;
  for (let i = 0; i < m.def.hits.length; i++) {
    const w = m.def.hits[i];
    if (m.hits[i] || m.t < w.from || m.was > w.to) continue;
    const now = a.limbs[w.limb], was = a.limbsWas[w.limb];
    if (!now) continue;
    const at = sweep(was ?? now, now, b.hurt());
    if (!at) continue;
    m.hits[i] = true;
    // (Two limbs that strike together, a tackle's arms, land as one.)
    m.def.hits.forEach((o, j) => { if (o.from === w.from) m.hits[j] = true; });
    m.landed = true;
    return land(a, b, at, events, w.share);
  }
  return null;
}

/** What a landed move does. Returns what happened: 'hit', 'block', 'parry', 'break', 'down' or 'ko'. */
export function land(a, b, at, events = () => {}, share = 1) {
  const m = a.move, d = m.def, art = m.art;
  const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz) || 1;
  const ux = dx / dist, uz = dz / dist;
  const shove = (f, k) => { f.vx = ux * k * 4; f.vz = uz * k * 4; };
  let damage = d.damage * a.def.power * (art ? ART.damage : 1) * share;
  const front = Math.abs(angleTo(b.yaw, Math.atan2(a.x - b.x, a.z - b.z))) < 1.75;
  const guarding = (b.state === 'block' || b.state === 'blockstun') && front;

  if (guarding && !art && !d.grab) {
    if (d.breaks) {
      b.guard = Math.max(0, b.guard - 40);
      b.health = Math.max(1, Math.round(b.health - damage * 0.5));
      b.stun = TIMES.stagger * 0.8;
      b.to('stagger');
      shove(b, d.push);
      events('break', { a, b, at, kick: true });
      return 'break';
    }
    if (b.state === 'block' && b.blockSince < TIMES.parry) {
      // A parry: the blow turned aside as it came, its owner thrown off balance.
      a.move = null; a.art = null;
      a.stun = TIMES.recoil;
      a.to('stagger');
      b.spirit += 16; clampSpirit(b);
      shove(a, -0.25);
      events('parry', { a, b, at });
      return 'parry';
    }
    b.guard -= d.guard * share;
    b.spirit += 5 * share; clampSpirit(b);
    a.spirit += 3 * share; clampSpirit(a);
    if (d.heavy) b.health = Math.max(1, Math.round(b.health - damage * 0.12));
    if (b.guard <= 0) {
      b.guard = 35;
      b.stun = TIMES.stagger;
      b.to('stagger');
      shove(b, d.push * 1.2);
      events('break', { a, b, at });
      return 'break';
    }
    b.stun = 0.16 + d.guard * 0.006;
    b.to('blockstun');
    shove(b, d.push * 0.6);
    events('block', { a, b, at, heavy: d.heavy });
    return 'block';
  }

  const counter = b.state === 'attack' && !!b.move && b.move.t < b.move.def.hits[0].from;
  if (counter) damage *= 1.25;
  damage = Math.max(1, Math.round(damage));
  // (Nobody is knocked out in training.)
  b.health = Math.max(b.training ? 1 : 0, b.health - damage);
  a.spirit += damage * 0.8; clampSpirit(a);
  b.spirit += damage * 0.5; clampSpirit(b);
  b.move = null; b.art = null; b.queued = null;
  // How many have landed on them without a rest between.
  a.combo = ['hit', 'stagger'].includes(b.state) ? a.combo + 1 : 1;
  b.lastHurt = 0;
  a.hits++;
  a.dealt = damage;
  // (The last blow of the last move of a Splash Page.)
  const lastOfArt = art && !a.art?.list.length && m.def.hits.every((w, i) => m.hits[i] || w.from <= m.t);
  shove(b, d.push * (b.health <= 0 ? 1.6 : 1));
  if (b.health <= 0) {
    b.to('ko');
    events('ko', { a, b, at, damage, art, heavy: d.heavy });
    return 'ko';
  }
  // (A sweep in the middle of a Splash Page leaves them standing for the rest of it.)
  if (lastOfArt || (!art && ((d.heavy && counter) || d.trips || d.grab))) {
    b.to('down');
    events('down', { a, b, at, damage, counter, art, trip: d.trips, grab: d.grab });
    return 'down';
  }
  b.stun = d.stun * (counter ? 1.3 : 1);
  b.to('hit');
  events('hit', { a, b, at, damage, counter, heavy: d.heavy, combo: a.combo, art });
  return 'hit';
}
