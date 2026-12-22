// Each of a fighter's moves, thrown at a foe standing still at each distance: does it land, and when in the move?
// node tools/reach.mjs [fighter] [foe] [moves,...]
import * as GFX from 'madness-engine/gfx';
import { castById, buildBody, CAST } from '../src/cast.js';
import { createFighter, stepFighter } from '../src/fighter.js';
import { movesOf } from '../src/moves.js';
import { resolveStrike } from '../src/combat.js';
const [ida = 'ren', idb = 'aya', list] = process.argv.slice(2);
const make = (id) => { const c = castById(id); return createFighter(GFX, c, buildBody(GFX, c)); };
const B = make(idb);
const none = { mx: 0, mz: 0 };
for (const who of ida === 'all' ? CAST.map((c) => c.id) : [ida]) {
  const A = make(who);
  const moves = list ? list.split(',') : movesOf(A.def);
  console.log(who);
  for (const id of moves) {
    const row = [];
    for (let D = 0.7; D <= 2.01; D += 0.1) {
      A.reset(); B.reset(); A.place(0, 0, 0); B.place(0, D, Math.PI);
      for (let i = 0; i < 12; i++) { A.pose(1 / 30); B.pose(1 / 30); }
      A.attack(id, { foe: B });
      const got = [];
      for (let i = 0; i < 120 && A.state === 'attack'; i++) {
        stepFighter(A, 1 / 60, none, B); A.pose(1 / 60); B.pose(1 / 60);
        const t = A.move?.t ?? 1;
        if (resolveStrike(A, B)) got.push(t);
        if (B.health <= 0) break;
      }
      row.push(got.length ? `${got[0].toFixed(2).slice(1)}${got.length > 1 ? `x${got.length}` : '  '}` : ' .   ');
    }
    console.log(' ', id.padEnd(11), row.join(' '));
  }
}
console.log(' '.repeat(13), [...Array(14)].map((_, i) => (0.7 + i * 0.1).toFixed(1).padEnd(5)).join(' '));
