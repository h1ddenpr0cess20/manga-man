// Each fighter's Splash Page let go at a foe standing still, from three distances: how many blows land, what they take, whether it ends in a knockdown.
// node tools/splash.mjs [fighter ...]
import * as GFX from 'madness-engine/gfx';
import { castById, buildBody, CAST } from '../src/cast.js';
import { createFighter, stepFighter, separate } from '../src/fighter.js';
import { resolveStrike } from '../src/combat.js';
const who = process.argv.slice(2), none = { mx: 0, mz: 0 };
const make = (id) => { const c = castById(id); return createFighter(GFX, c, buildBody(GFX, c)); };
const B = make('tetsu');
for (const id of who.length ? who : CAST.map((c) => c.id)) {
  const A = make(id), out = [];
  for (const D of [0.8, 1.2, 1.6]) {
    A.reset(); B.reset(); A.place(0, 0, 0); B.place(0, D, Math.PI); A.pose(0.3); B.pose(0.3);
    A.startArt(B);
    let hits = 0, end = '';
    for (let i = 0; i < 300 && A.state === 'attack'; i++) {
      for (const [f, o] of [[A, B], [B, A]]) stepFighter(f, 1 / 60, none, o);
      separate(A, B, 5.6); A.pose(1 / 60); B.pose(1 / 60);
      const r = resolveStrike(A, B); if (r) { hits++; end = r; }
    }
    out.push(`${D}: ${hits} hits, ${B.maxHealth - B.health} of ${B.maxHealth}, ${end}`);
  }
  console.log(id.padEnd(8), out.join(' | '));
}
