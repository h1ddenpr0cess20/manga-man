/**
 * One fighter: one of the engine's anime figures, drawn in manga, and what they are doing. Both players and the
 * computer drive a fighter the same way, by an intent each frame:
 *
 *     { mx, mz,               // where to move on the ground, world x and z (length 0..1)
 *       light, heavy, kick, art, dodge, taunt,   // buttons pressed this frame
 *       block }               // the guard held
 *
 * Pushed toward the foe, heavy is the `rush` and kick the `far` one; pulled away, kick is the `low` one. A light
 * pressed out of a dodge is the `riposte`.
 *
 * The fighter keeps facing whoever they fight and moves on their feet in their stance (footwork laid over the
 * engine's stance clip). Their moves are the engine's fighting moves, played as the `attack` clip over the move's
 * time and crossfaded in and out so nothing snaps. Where each limb is, and where the body is to be struck, are read
 * off the posed skeleton every frame (combat.js decides what that means).
 */
import { MOVES, ART, EVADES, movesOf } from './moves.js';

/** Seconds of each state that runs on a clock. */
export const TIMES = Object.freeze({
  dodge: 0.38, dodgeSafe: [0.02, 0.28], parry: 0.2, stagger: 1.0, recoil: 0.75,
  fall: 0.75, lie: 0.55, rise: 0.85, taunt: 1.6, guardRegen: 1.0,
});

/** How fast each state is crossfaded into, seconds. */
const FADE = { attack: 0.11, hit: 0.1, block: 0.11, dodge: 0.1, default: 0.18 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const angleTo = (from, to) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/**
 * Footwork, laid over the stance (the engine runs it after the clip, as `style.after`): the feet
 * stepping the way the fighter goes, lifted in turn, the knees bending to it, the hips bobbing; a
 * dodge is a low, leaning hop.
 */
function footwork(k, state) {
  const sh = state.shuffle;
  if (sh && sh.amount > 0.01) {
    const { forward: f, side: s, phase, amount: a } = sh;
    for (const [S, off] of [['L', 0], ['R', Math.PI]]) {
      const c = Math.cos(phase + off), lift = Math.max(0, Math.sin(phase + off)) * a;
      k.turn(`thigh${S}`, -lift * 0.5 - f * c * 0.26 * a, 0, s * c * 0.16 * a);
      k.turn(`shin${S}`, lift * 0.85, 0, 0);
      k.turn(`foot${S}`, -lift * 0.25, 0, 0);
    }
    k.move('hips', 0, -0.018 * a * Math.abs(Math.sin(phase)), 0);
    k.turn('spine', f * 0.04 * a, 0, -s * 0.04 * a);
  }
  const dg = state.dodge;
  if (dg) {
    const u = Math.sin(Math.PI * clamp(dg.u, 0, 1));
    k.move('hips', 0, -0.12 * u, 0);
    k.turn('spine', -dg.forward * 0.25 * u, 0, -dg.side * 0.35 * u);
    k.turn('chest', -dg.forward * 0.12 * u, 0, -dg.side * 0.15 * u);
    for (const S of ['L', 'R']) { k.turn(`thigh${S}`, -0.35 * u, 0, 0); k.turn(`shin${S}`, 0.7 * u, 0, 0); k.turn(`foot${S}`, -0.3 * u, 0, 0); }
  }
}

/** Each limb a move can strike with: the bone and joint it runs from and to. */
const LIMBS = {
  LH: [['foreL', 'foreL'], ['handL', 'middle1L']], RH: [['foreR', 'foreR'], ['handR', 'middle1R']],
  LE: [['armL', 'armL'], ['foreL', 'foreL']], RE: [['armR', 'armR'], ['foreR', 'foreR']],
  LF: [['shinL', 'shinL'], ['toesL', 'toesL']], RF: [['shinR', 'shinR'], ['toesR', 'toesR']],
  LK: [['thighL', 'thighL'], ['shinL', 'shinL']], RK: [['thighR', 'thighR'], ['shinR', 'shinR']],
  HD: [['neck', 'neck'], ['head', 'head']],
};

/** The stances whose guard is an arm thrown up (the engine's high block is made from them); the rest guard as a boxer does. */
const GUARDS = new Set(['karate', 'boxing', 'wingchun', 'tiger']);

/**
 * @param GFX   the engine's gfx module
 * @param def   the character (cast.js)
 * @param body  their figure (createShonen)
 */
export function createFighter(GFX, def, body) {
  const root = new GFX.Group();
  root.name = `fighter ${def.id}`;
  root.add(body.group);

  const sk = body.skeleton;
  const pivot = (n) => sk.pivots[sk.index.get(n)];
  const v = () => new GFX.Vector3();
  // How tall they are built, by the engine's own figure.
  const headTop = 0.26 * (body.shape?.height ?? 1) * (body.shape?.head ?? 1);

  const f = {
    def, body, root,
    x: 0, z: 0, yaw: 0, vx: 0, vz: 0,
    health: 100, maxHealth: 100, guard: 100, spirit: 0,
    state: 'idle', since: 0, clock: Math.random() * 10,
    move: null, queued: null, chain: 0, art: null,
    gait: 0, pace: 0, side: 0, forward: 0,
    guardLow: false, blockSince: 9, lastHurt: 9, guardRest: 0,
    dodgeDir: [0, 0], dodgeLocal: [0, 0],
    hits: 0, combo: 0,
    shown: null, from: null, fade: 1, fadeTime: FADE.default,
    finish: null, victim: false,
    /** Where each limb the move strikes with is now, and was last frame, in the world: [from, to] of each, by name. */
    limbs: {}, limbsWas: {},

    place(x, z, yaw) { f.x = x; f.z = z; f.yaw = yaw; f.vx = f.vz = 0; },

    /** Back to the start of a round: whole, guard up, Spirit kept from the last (as the genre does). */
    reset(keepSpirit = true) {
      f.maxHealth = Math.round(170 * (def.health / 100));
      f.health = f.maxHealth;
      f.guard = 100;
      if (!keepSpirit) f.spirit = 0;
      f.move = f.queued = f.art = f.finish = null;
      f.combo = 0;
      f.victim = false;
      f.to('idle');
    },

    to(state) {
      if (f.state !== state || state === 'attack' || state === 'hit') { f.state = state; f.since = 0; }
    },

    get busy() { return !['idle', 'block'].includes(f.state); },
    get down() { return ['down', 'rise', 'ko', 'kneel', 'fallen'].includes(f.state); },
    get safe() {
      if (f.state === 'dodge') return f.since >= TIMES.dodgeSafe[0] && f.since <= TIMES.dodgeSafe[1];
      return ['down', 'rise', 'ko', 'kneel', 'fallen', 'win', 'finish', 'intro'].includes(f.state);
    },

    /** Starts move `id` (`art`: as part of a Splash Page). */
    attack(id, { art = false, foe = null, chain = 0 } = {}) {
      const m = MOVES[id];
      if (!m) return;
      const reach = f.reaches[id] ?? 0.8, dist = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : reach;
      f.move = {
        id, def: m, art, time: m.time / (art ? ART.speed : 1), t: 0, was: 0, landed: false, hits: m.hits.map(() => false),
        cancel: Math.max(m.cancel, m.hits.at(-1).to + 0.02), chain, step: clamp(dist - reach, -0.2, m.step),
      };
      f.queued = null;
      f.to('attack');
    },

    /** Starts the Splash Page: its moves one after another. */
    startArt(foe) {
      f.spirit = 0;
      f.art = { list: def.art.slice(1) };
      f.attack(def.art[0], { art: true, foe });
    },

    /** The world points of the body to be struck: the trunk (hips to the top of the head) and the legs. */
    hurt() {
      const m = body.group.matrixWorld;
      const at = (bone, p) => new GFX.Vector3(...body.point(bone, p)).applyMatrix4(m);
      const hips = at('hips', pivot('hips'));
      const head = pivot('head');
      const top = at('head', [head[0], head[1] + headTop, head[2]]);
      const kl = at('shinL', pivot('shinL')), kr = at('shinR', pivot('shinR'));
      const knees = kl.clone().add(kr).multiplyScalar(0.5);
      const r = 0.2 * Math.max(1, (body.shape?.chest ?? 1));
      return [{ a: hips, b: top, r }, { a: knees, b: hips, r: r * 0.85 }];
    },

    /** Where limb `name` is now, in the world: [from, to]. */
    limb(name) {
      const m = body.group.matrixWorld;
      return LIMBS[name].map(([bone, joint]) => v().set(...body.point(bone, pivot(joint))).applyMatrix4(m));
    },
    /** Where bone `name`'s joint is, in the world. */
    joint(name) { return v().set(...body.point(name, pivot(name))).applyMatrix4(body.group.matrixWorld); },
  };

  /** What the state calls for from the engine this frame. */
  function clipState() {
    const T = f.clock, stance = def.stance;
    switch (f.state) {
      case 'attack': return { clip: 'attack', t: clamp(f.move.t, 0, 1), time: T, attack: f.move.def.attack, stance };
      case 'finish': {
        const step = f.finish.steps[f.finish.i];
        if (step.bow) return { clip: 'bow', t: clamp(f.finish.t, 0, 1), time: T, bow: step.bow };
        return { clip: 'attack', t: clamp(f.finish.t, 0, 1), time: T, attack: step.attack, stance: step.stance ?? stance };
      }
      case 'block': case 'blockstun': {
        // The guard, held at its height, and pressed back a little when a blow is taken on it.
        const give = f.state === 'blockstun' ? Math.sin(Math.PI * clamp(f.since / f.stun, 0, 1)) * 0.06 : 0;
        return { clip: 'attack', t: 0.46 - give, time: T, attack: f.guardLow ? 'low-block' : 'high-block', stance: GUARDS.has(stance) ? stance : 'boxing' };
      }
      case 'hit': return { clip: 'hit', t: clamp(f.since / Math.max(0.3, f.stun * 1.3), 0, 1), time: T };
      case 'stagger': return { clip: 'hit', t: clamp(0.08 + 0.25 * (f.since / f.stun), 0, 0.33), time: T };
      case 'down': return { clip: 'ko', t: 0.75 * smooth(f.since / TIMES.fall), time: T };
      case 'rise': return { clip: 'ko', t: 0.75 * (1 - smooth((f.since - TIMES.fall - TIMES.lie) / TIMES.rise)), time: T };
      case 'ko': case 'fallen': return { clip: 'ko', t: clamp(f.state === 'fallen' ? 0.3 + 0.7 * smooth(f.since / 0.9) : f.since / 1.3, 0, 1), time: T };
      case 'kneel': return { clip: 'ko', t: 0.3 * smooth(f.since / 0.6), time: T };
      case 'win': return { clip: 'win', t: clamp(f.since / 1.6, 0, 1), time: T };
      case 'intro': return gesture(def.greet, f.since / 1.8, T);
      case 'taunt': return gesture(def.taunt, f.since / TIMES.taunt, T);
      case 'dodge': if (EVADES[def.evade]?.attack) return { clip: 'attack', t: 0.08 + 0.72 * clamp(f.since / TIMES.dodge, 0, 1), time: T, attack: EVADES[def.evade].attack, stance };
        return { clip: 'stance', time: T, stance, dodge: { u: f.since / TIMES.dodge, forward: f.dodgeLocal[1], side: f.dodgeLocal[0] } };
      default: return { clip: 'stance', time: T, stance, shuffle: { forward: f.forward, side: f.side, phase: f.gait, amount: clamp(f.pace, 0, 1) } };
    }
  }

  /** A greeting or a taunt: a bow, a stance struck (`beckon`: come on), a move made at nobody (sumo's stamp), or a shout. */
  function gesture(g, t, time) {
    if (g?.bow) return { clip: 'bow', t: clamp(t, 0, 1), time, bow: g.bow };
    if (g?.attack) return { clip: 'attack', t: clamp(t, 0, 1), time, attack: g.attack, stance: g.stance ?? def.stance };
    if (g?.stance) return { clip: 'stance', time, stance: g.stance };
    return { clip: 'yell', t: f.since, time, speaking: true, yell: true };
  }

  const style = { stance: def.stance, attack: 'jab', after: footwork };

  /** Poses the body for this frame, crossfading from the last state's clip into this one's. */
  f.pose = (dt) => {
    f.clock += dt;
    const now = clipState();
    const changed = f.shown && (f.shown.clip !== now.clip || f.shown.attack !== now.attack || f.shown.bow !== now.bow || (now.clip === 'stance' && f.shown.stance !== now.stance) || (now.clip === 'attack' && now.t < f.shown.t - 0.2));
    if (changed) {
      // From the pose as it is on the screen, so a move cut in on another never snaps.
      body.freeze();
      f.from = true;
      f.fade = 0;
      f.fadeTime = FADE[f.state] ?? FADE.default;
      // (All the way into a quick move by the time it lands.)
      if (f.state === 'attack' && f.move) f.fadeTime = Math.min(f.fadeTime, 0.8 * f.move.def.hits[0].from * f.move.time);
    }
    body.setStyle(style);
    f.shown = now;
    f.fade = Math.min(f.fadeTime, f.fade + dt);
    const mix = smooth(f.fade / f.fadeTime);
    body.pose(mix < 1 && f.from ? { ...now, from: 'frozen', mix } : now);
    root.position.set(f.x, 0, f.z);
    root.rotation.y = f.yaw;
    root.updateMatrixWorld(true);
    const names = f.state === 'attack' && f.move ? new Set(f.move.def.hits.map((h) => h.limb)) : f.state === 'finish' ? ['RH', 'RF'] : [];
    f.limbsWas = f.limbs;
    f.limbs = Object.fromEntries([...names].map((n) => [n, f.limb(n)]));
  };

  /**
   * Aim and reach. A punch or a kick lands where that fist or foot is in the stance, off to one side of the line the
   * fighter faces down, so each is turned into over its wind-up, by as much as it lands off that line (`aims`,
   * radians); and how far it gets depends on whose arm or leg it is, so how far off to stand for it is measured
   * (`reaches`, meters). Read once, here, by posing each move across the windows it lands in.
   */
  // (Kept on the body, which goes from one match to the next.)
  const { aims, reaches } = body.measured ??= { aims: {}, reaches: {} };
  f.aims = aims; f.reaches = reaches;
  body.setStyle(style);
  for (const id of movesOf(def)) {
    const m = MOVES[id];
    if (!m || id in aims) continue;
    const spots = m.hits.map((w) => {
      let best = null;
      for (let i = 0; i <= 4; i++) {
        body.pose({ clip: 'attack', t: w.from + (w.to - w.from) * (i / 4), time: 0, attack: m.attack, stance: def.stance });
        root.updateMatrixWorld(true);
        // (Whichever end of the limb is further out: a knee is folded.)
        const p = f.limb(w.limb).sort((a, b) => b.z - a.z)[0];
        if (!best || p.z > best.z) best = p;
      }
      return best;
    });
    const x = spots.reduce((s, p) => s + p.x, 0) / spots.length, z = spots.reduce((s, p) => s + p.z, 0) / spots.length;
    f.aims[id] = clamp(-Math.atan2(x, Math.max(0.2, z)), -0.9, 0.9);
    // (Far enough in that it sinks past the front of the body it lands on.)
    f.reaches[id] = clamp(Math.min(...spots.map((p) => Math.hypot(p.x, p.z))) + 0.04, 0.42, 1.08);
  }

  return f;
}

/**
 * Runs fighter `f`'s state for `dt` seconds on `intent`, facing `foe`. `events(name, data)` is told
 * what happens (a swing starting, a dodge) for sound and the screen.
 */
export function stepFighter(f, dt, intent, foe, events = () => {}) {
  f.since += dt;
  f.blockSince += dt;
  f.lastHurt += dt;
  const dx = foe.x - f.x, dz = foe.z - f.z, dist = Math.hypot(dx, dz) || 1e-6;
  // (A punch or kick is turned into, quickly, over its wind-up: fighter.aims.)
  const aim = f.state === 'attack' ? f.aims[f.move.id] ?? 0 : 0;
  const facing = Math.atan2(dx, dz) + aim;
  const turnRate = f.state === 'attack' ? (f.move.t < f.move.def.hits[0].from * 0.8 ? (aim ? 20 : 7) : 0.6) : f.state === 'idle' || f.state === 'block' ? 14 : 3;
  if (!f.down && f.state !== 'finish') f.yaw += angleTo(f.yaw, facing) * (1 - Math.exp(-turnRate * dt));

  // The guard comes back when it is not being leaned on.
  if (f.state !== 'block' && f.state !== 'blockstun') {
    f.guardRest += dt;
    if (f.guardRest > TIMES.guardRegen) f.guard = Math.min(100, f.guard + 22 * dt);
  } else f.guardRest = 0;

  // Being driven back.
  f.x += f.vx * dt; f.z += f.vz * dt;
  const drag = Math.exp(-7 * dt);
  f.vx *= drag; f.vz *= drag;

  let moving = 0;
  // Which way the stick is pushed: +1 at the foe, -1 away.
  const push = (intent.mx * dx + intent.mz * dz) / dist;
  const heavyOf = () => (push > 0.5 ? f.def.rush : f.def.heavy), kickOf = () => (push > 0.5 ? f.def.far : push < -0.5 ? f.def.low : f.def.kick);
  // The guard goes to where the blow is coming.
  if (foe.state === 'attack' && foe.move) f.guardLow = !!foe.move.def.low;
  else if (f.state !== 'block' && f.state !== 'blockstun') f.guardLow = false;
  const ready = f.state === 'idle' || f.state === 'block';
  if (ready && !foe.down) {
    if (intent.art && f.spirit >= 100) { f.startArt(foe); events('art', f); }
    else if (intent.light) { f.chain = 0; f.attack(f.def.chain[0], { foe }); events('swing', f); }
    else if (intent.heavy) { f.attack(heavyOf(), { foe, chain: 9 }); events('swing', f); }
    else if (intent.kick) { f.attack(kickOf(), { foe }); events('kick', f); }
    else if (intent.dodge) {
      let [ax, az] = [intent.mx, intent.mz];
      if (Math.hypot(ax, az) < 0.2) { ax = -dx / dist; az = -dz / dist; }
      const l = Math.hypot(ax, az) || 1;
      f.dodgeDir = [ax / l, az / l];
      // In the fighter's own terms: + side is to its left, + forward toward the foe.
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
      f.dodgeLocal = [f.dodgeDir[0] * c - f.dodgeDir[1] * s, f.dodgeDir[0] * s + f.dodgeDir[1] * c];
      f.queued = null;
      f.to('dodge');
      events('dodge', f);
    } else if (intent.taunt && f.state === 'idle') { f.to('taunt'); events('taunt', f); }
  }

  switch (f.state) {
    case 'idle':
    case 'block': {
      if (intent.block && f.state === 'idle') { f.to('block'); f.blockSince = 0; }
      if (!intent.block && f.state === 'block') f.to('idle');
      const speed = (f.state === 'block' ? 0.45 : 1) * 1.7 * f.def.speed;
      const l = Math.hypot(intent.mx, intent.mz);
      if (l > 0.05) {
        // Toward the foe a little slower than across, and backing off slower still.
        const ux = intent.mx / Math.max(1, l), uz = intent.mz / Math.max(1, l);
        const toward = (ux * dx + uz * dz) / dist;
        const k = toward < 0 ? 0.78 : 1;
        f.x += ux * speed * k * dt; f.z += uz * speed * k * dt;
        moving = Math.min(1, l);
        const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
        const side = ux * c - uz * s, fwd = ux * s + uz * c;
        f.side += (side - f.side) * (1 - Math.exp(-10 * dt));
        f.forward += (fwd - f.forward) * (1 - Math.exp(-10 * dt));
      }
      break;
    }
    case 'attack': {
      const m = f.move;
      const was = m.t;
      m.was = was;
      m.t += dt / m.time;
      const d = m.def;
      // Closing (or giving) ground over the wind-up: all of it by the first strike, however few frames that is.
      const open = d.hits[0].from;
      if (was < open) {
        const k = (Math.min(m.t, open) - was) / open;
        f.x += Math.sin(f.yaw) * m.step * k; f.z += Math.cos(f.yaw) * m.step * k;
      }
      // Another button in the recovery chains on; a Splash Page runs its own moves.
      if (m.t > d.hits[0].from) {
        if (intent.light) f.queued = 'light';
        else if (intent.heavy) f.queued = 'heavy';
        else if (intent.kick) f.queued = 'kick';
      }
      if (m.t >= m.cancel) {
        if (f.art?.list.length) { f.attack(f.art.list.shift(), { art: true, foe }); events('swing', f); break; }
        if (f.art) f.art = null;
        if (f.queued === 'light' && f.chain < f.def.chain.length - 1 && m.chain < 9) { f.chain++; const c = f.chain; f.attack(f.def.chain[c], { foe, chain: c }); events('swing', f); break; }
        if (f.queued === 'heavy' && m.chain < 9) { f.attack(heavyOf(), { foe, chain: 9 }); events('swing', f); break; }
        if (f.queued === 'kick' && !d.breaks) { f.attack(kickOf(), { foe, chain: 9 }); events('kick', f); break; }
      }
      if (m.t >= 1) { f.move = null; f.art = null; f.to(intent.block ? 'block' : 'idle'); if (f.state === 'block') f.blockSince = 9; }
      break;
    }
    case 'dodge': {
      const u = f.since / TIMES.dodge;
      const speed = 1.35 / TIMES.dodge * 1.6 * (1 - u) * f.def.speed;
      f.x += f.dodgeDir[0] * speed * dt; f.z += f.dodgeDir[1] * speed * dt;
      // Out of the dodge with something behind it.
      if (intent.light) f.queued = 'riposte';
      if (u >= 0.7 && f.queued === 'riposte' && !foe.down) { f.attack(f.def.riposte, { foe, chain: 9 }); f.riposte = true; events('swing', f); break; }
      if (u >= 1) { f.queued = null; f.to('idle'); }
      break;
    }
    case 'hit': if (f.since >= f.stun) f.to('idle'); break;
    case 'blockstun': if (f.since >= f.stun) f.to(intent.block ? 'block' : 'idle'); break;
    case 'stagger': if (f.since >= f.stun) f.to('idle'); break;
    case 'down':
      if (f.since >= TIMES.fall) { f.state = 'rise'; }
      break;
    case 'rise': if (f.since >= TIMES.fall + TIMES.lie + TIMES.rise) f.to('idle'); break;
    case 'taunt': if (f.since >= TIMES.taunt) { f.to('idle'); f.spirit = Math.min(100, f.spirit + 8); } break;
    case 'intro': break;
    default: break;
  }

  // The feet: stepping as fast as it goes.
  f.pace += (moving - f.pace) * (1 - Math.exp(-9 * dt));
  f.gait += dt * (5 + 6 * f.pace) * f.pace;
}

/** Keeps two fighters from standing in each other, and both in the ring (`radius` about the middle). */
export function separate(a, b, radius) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
  // (Closer for a move thrown from close in: a knee, an uppercut.)
  const close = (f) => (f.state === 'attack' && f.move ? (f.reaches[f.move.id] ?? 1) - 0.04 : 1);
  const need = a.down || b.down ? 0.5 : Math.max(0.45, Math.min(0.72, close(a), close(b)));
  if (d > 1e-4 && d < need) {
    const push = (need - d) / 2 / d;
    a.x -= dx * push; a.z -= dz * push;
    b.x += dx * push; b.z += dz * push;
  }
  for (const f of [a, b]) {
    const r = Math.hypot(f.x, f.z);
    if (r > radius) { f.x *= radius / r; f.z *= radius / r; }
  }
}
