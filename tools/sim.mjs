// Headless matches between two computer fighters: node tools/sim.mjs [a] [b] [matches] [difficulty]
// Two computer fighters, real bodies and real blows, fought headless through whole matches: what
// lands, how long rounds take, and how each match ends.  node tools/sim.mjs ren bruno [matches]
import * as GFX from 'madness-engine/gfx';
import { castById, buildBody } from '../src/cast.js';
import { createFighter } from '../src/fighter.js';
import { createBrain } from '../src/ai.js';
import { createMatch, CPU_FINISHES } from '../src/match.js';
import { DIFFICULTIES } from '../src/save.js';

const [ida = 'ren', idb = 'aya', matches = 2, level = 'normal'] = process.argv.slice(2);
const make = (id) => { const c = castById(id); return createFighter(GFX, c, buildBody(GFX, c)); };
const A = make(ida), B = make(idb);
const tally = {};
for (let n = 0; n < matches; n++) {
  const log = [];
  const emit = (name, d) => {
    tally[name] = (tally[name] ?? 0) + 1;
    if (['fight', 'roundKo', 'time', 'finish', 'lastPanel', 'finishFall', 'over', 'noFinish'].includes(name)) log.push(`${t.toFixed(1)} ${name}${d?.winner !== undefined ? ` w${d.winner}` : ''}${d?.round ? ` r${d.round}` : ''}`);
  };
  let t = 0;
  const m = createMatch([A, B], { rounds: 2, time: 60, finishes: [CPU_FINISHES[ida], CPU_FINISHES[idb]], cpu: [true, true], emit });
  const ba = createBrain(A, DIFFICULTIES[level]), bb = createBrain(B, DIFFICULTIES[level]);
  m.start();
  const dt = Number(process.env.STEP ?? 1 / 60);
  while (m.phase !== 'done' && t < 600) {
    t += dt;
    m.update(dt, [ba(dt, B), bb(dt, A)]);
  }
  console.log(`match ${n + 1}: winner ${m.winner} wins ${m.wins} rounds ${m.round}  ${log.join(' | ')}`);
}
console.log(tally);
