// Where each move's limb goes, and when, for setting its windows (moves.js): node tools/probe.mjs fighter move,...
import * as GFX from 'madness-engine/gfx';
import { castById, buildBody } from '../src/cast.js';
import { createFighter } from '../src/fighter.js';
import { MOVES, movesOf } from '../src/moves.js';
const [who = 'ren', list] = process.argv.slice(2);
const def = castById(who), f = createFighter(GFX, def, buildBody(GFX, def));
for (const id of list ? list.split(',') : movesOf(def)) {
  const m = MOVES[id];
  console.log(`${id} (${m.attack}) aim ${f.aims[id]?.toFixed(2)} reach ${f.reaches[id]?.toFixed(2)}`);
  for (const limb of new Set(m.hits.map((h) => h.limb))) {
    const row = [];
    for (let i = 0; i <= 20; i++) {
      f.body.pose({ clip: 'attack', t: i / 20, time: 0, attack: m.attack, stance: def.stance });
      const p = f.limb(limb)[1];
      row.push(`${(i / 20).toFixed(2)}:${p.z.toFixed(2)},${p.y.toFixed(2)}`);
    }
    console.log('  ', limb, row.join(' '));
  }
}
