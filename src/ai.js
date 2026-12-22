/**
 * The computer's fighter. It plays by the same intents a player does (fighter.js), so it can do
 * nothing a player cannot. Each character's habits (`ai`: how often it presses, guards and
 * sidesteps) are scaled by the difficulty: how quickly it reacts to a blow coming, how hard it
 * presses, how well it guards.
 */
const none = () => ({ mx: 0, mz: 0, light: false, heavy: false, kick: false, art: false, dodge: false, taunt: false, block: false });

export function createBrain(f, difficulty, random = Math.random) {
  const habits = f.def.ai;
  const mind = { think: 0, react: -1, guardFor: 0, strafe: random() < 0.5 ? 1 : -1, strafeFor: 0, chainWant: 0, wait: 0.6 };
  // Where its blows land.
  const reach = f.reaches[f.def.chain[0]];

  return function decide(dt, foe) {
    const out = none();
    const dx = foe.x - f.x, dz = foe.z - f.z, dist = Math.hypot(dx, dz) || 1e-6;
    const ux = dx / dist, uz = dz / dist;
    mind.think -= dt; mind.strafeFor -= dt; mind.guardFor -= dt; mind.wait -= dt;
    if (mind.strafeFor <= 0) { mind.strafe = random() < 0.5 ? 1 : -1; mind.strafeFor = 0.8 + random() * 1.6; }

    if (foe.down || foe.health <= 0) {
      // Let them get up; back off a little, sometimes crow about it.
      if (dist < 2.2) { out.mx = -ux * 0.6; out.mz = -uz * 0.6; }
      if (random() < dt * 0.3 && f.state === 'idle') out.taunt = true;
      return out;
    }

    // A blow coming: see it (after reacting), then guard, sidestep, or not.
    const threat = foe.state === 'attack' && foe.move && foe.move.t < foe.move.def.hits.at(-1).to && dist < (foe.reaches[foe.move.id] ?? 1) + foe.move.def.step + 0.6;
    if (threat && mind.react < 0) mind.react = difficulty.react * (0.7 + random() * 0.6);
    if (!threat) mind.react = -1;
    if (threat && mind.react >= 0) {
      mind.react -= dt;
      if (mind.react < 0 && mind.react > -dt * 1.5) {
        const roll = random();
        if (foe.move.def.breaks || foe.move.def.grab) { if (roll < habits.side * difficulty.guard) { out.dodge = true; out.mx = -uz * mind.strafe; out.mz = ux * mind.strafe; } }
        else if (roll < habits.guard * difficulty.guard) {
          mind.guardFor = foe.move.time * (1 - foe.move.t) + 0.15;
          // Only so many guards go up in time to turn the blow aside.
          mind.parry = random() < difficulty.parry;
        }
        else if (roll < habits.guard * difficulty.guard + habits.side * 0.5) { out.dodge = true; out.mx = -uz * mind.strafe; out.mz = ux * mind.strafe; }
      }
    }
    if (mind.guardFor > 0 && !foe.move?.def.breaks && !foe.move?.def.grab) {
      out.block = true;
      if (!mind.parry && f.state === 'block') f.blockSince = Math.max(f.blockSince, 1);
      return out;
    }

    // Out of the way of it: hit back from there, if there is something to hit.
    if (f.state === 'dodge') { if (dist < 1.6 && random() < habits.press * difficulty.aggression * 0.15) out.light = true; return out; }

    // In a move: chain on, sometimes.
    if (f.state === 'attack') {
      if (f.move.t > f.move.def.hits[0].from && mind.chainWant > 0) {
        mind.chainWant--;
        if (random() < 0.8) out.light = true; else out.heavy = true;
      }
      return out;
    }

    // Spacing: in to where its blows land, round the side now and then, out if crowded.
    const want = reach + 0.2;
    let mx = 0, mz = 0;
    if (dist > want + 0.35) { mx += ux; mz += uz; }
    else if (dist < 0.78) { mx -= ux * 0.8; mz -= uz * 0.8; }
    if (random() < habits.side * 0.9) { mx += -uz * mind.strafe * 0.55; mz += ux * mind.strafe * 0.55; }
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    out.mx = mx; out.mz = mz;

    // Decide.
    if (mind.think <= 0 && mind.wait <= 0 && f.state === 'idle') {
      mind.think = (0.18 + random() * 0.35) / difficulty.aggression;
      const open = ['hit', 'stagger', 'blockstun'].includes(foe.state);
      const inRange = dist < want + 0.45;
      if (f.spirit >= 100 && inRange && random() < 0.6) out.art = true;
      else if (inRange && (open || random() < habits.press * difficulty.aggression)) {
        const roll = random();
        // (The stick with the button: toward for the rush and the long kick, away for the low one.)
        const lean = (k) => { out.mx = ux * k; out.mz = uz * k; };
        if (foe.state === 'block' && dist < 1.5 && roll < 0.35) { out.kick = true; lean(random() < 0.5 ? 1 : 0); }
        else if (roll < (open ? 0.35 : 0.22)) { out.heavy = true; lean(random() < 0.45 ? 1 : 0); }
        else if (roll < (open ? 0.42 : 0.4)) { out.kick = true; lean(-1); }
        else { out.light = true; mind.chainWant = Math.floor(random() * 3 * difficulty.aggression); }
      } else if (!inRange && dist < 2.1 && random() < habits.press * 0.25) { out.heavy = true; out.mx = ux; out.mz = uz; }
      else if (!inRange && random() < 0.04) out.taunt = dist > 4;
    }
    return out;
  };
}
