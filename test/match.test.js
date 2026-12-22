import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { castById, buildBody } from '../src/cast.js';
import { createFighter } from '../src/fighter.js';
import { createBrain } from '../src/ai.js';
import { createMatch } from '../src/match.js';
import { DIFFICULTIES } from '../src/save.js';

const make = (id) => { const c = castById(id); return createFighter(GFX, c, buildBody(GFX, c)); };

test('two computer fighters fight a whole match through to its Last Panel', () => {
  const A = make('noa'), B = make('caio'), seen = new Set();
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const m = createMatch([A, B], { rounds: 2, time: 60, finishes: ['fullstop', 'cover'], cpu: [true, true], emit: (name) => seen.add(name), random });
  const ba = createBrain(A, DIFFICULTIES.normal, random), bb = createBrain(B, DIFFICULTIES.normal, random), dt = 1 / 30;
  m.start();
  let t = 0;
  while (m.phase !== 'done' && t < 600) { t += dt; m.update(dt, [ba(dt, B), bb(dt, A)]); }
  assert.equal(m.phase, 'done', `the match ends (at ${t.toFixed(0)} s)`);
  assert.equal(m.wins[m.winner], 2);
  assert.ok(m.wins[1 - m.winner] < 2);
  for (const name of ['intro', 'hit', 'lastPanel', 'finishStrike', 'finishFall', 'over']) assert.ok(seen.has(name), name);
  assert.equal(m.finishDone, m.winner ? 'cover' : 'fullstop');
});
