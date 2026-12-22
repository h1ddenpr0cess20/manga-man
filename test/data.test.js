import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { MOVES as ENGINE, BLADE_MOVES, BOWS, STANCES } from 'madness-engine/people/human/martial.js';
import { CAST, COSTUMES, buildBody, dress, isUnlocked } from '../src/cast.js';
import { EVADES, FINISHES, IMPACTS, MOVES, movesOf } from '../src/moves.js';
import { CPU_FINISHES } from '../src/match.js';
import { ARENAS } from '../src/arena.js';
import { PIECES, PIECE_FOR } from '../src/music.js';

const ids = (list) => list.map((x) => x.id);

test('every id is unique', () => {
  for (const list of [CAST, COSTUMES, FINISHES, IMPACTS, ARENAS]) assert.equal(new Set(ids(list)).size, list.length);
});

test('every unarmed move the engine knows is in the game, and no armed one', () => {
  const used = new Set(['high-block', 'low-block']); // (the guard: fighter.js)
  for (const c of CAST) {
    for (const id of movesOf(c)) used.add(MOVES[id].attack);
    if (EVADES[c.evade].attack) used.add(EVADES[c.evade].attack);
    for (const g of [c.greet, c.taunt]) if (g?.attack) used.add(g.attack);
  }
  assert.deepEqual([...used].sort(), ENGINE.filter((m) => !BLADE_MOVES.includes(m)).sort());
});

test('every fighter has a stance of their own, moves that exist, and manners the engine knows', () => {
  for (const c of CAST) {
    assert.ok(STANCES.includes(c.stance), `${c.id}: ${c.stance}`);
    for (const id of movesOf(c)) assert.ok(MOVES[id], `${c.id}: ${id}`);
    assert.ok(EVADES[c.evade], `${c.id}: ${c.evade}`);
    for (const g of [c.greet, c.taunt]) { if (g?.bow) assert.ok(BOWS[g.bow], `${c.id}: ${g.bow}`); if (g?.stance) assert.ok(STANCES.includes(g.stance), `${c.id}: ${g.stance}`); }
    assert.ok(c.splash && c.kanji && c.blurb, c.id);
    assert.ok(ids(FINISHES).includes(CPU_FINISHES[c.id]), c.id);
  }
  assert.equal(new Set(CAST.map((c) => c.stance)).size, CAST.length);
  assert.deepEqual(Object.keys(CPU_FINISHES).sort(), ids(CAST).sort());
});

test('a move lands in windows that are in order and over before it can be cancelled out of', () => {
  for (const [id, m] of Object.entries(MOVES)) {
    for (const w of m.hits) assert.ok(w.from < w.to && w.to <= 1, id);
    assert.ok(m.hits[0].from >= 0.1, `${id} can be seen coming`);
    assert.ok(m.cancel > m.hits[0].from && m.cancel <= 1, id);
  }
});

test('what the Studio sells: one of each is free, and the rest get dearer', () => {
  for (const goods of [COSTUMES, IMPACTS, FINISHES]) { assert.equal(goods[0].cost, 0); for (let i = 1; i < goods.length; i++) assert.ok(goods[i].cost > goods[i - 1].cost, goods[i].id); }
});

test('every fighter builds, and every costume goes on', () => {
  for (const c of CAST) { const body = buildBody(GFX, c); assert.ok(body.parts.length, c.id); if (c.id === 'ren' || c.id === 'dano' || c.id === 'aya') for (const k of ids(COSTUMES)) dress(body, k); }
});

test('ten fighters from the start, and one more for each Arcade clear', () => {
  for (const [clears, n] of [[0, 10], [1, 11], [2, 12], [3, 13]]) assert.equal(CAST.filter((c) => isUnlocked(c, clears)).length, n);
});

test('every arena, and the menus, has its music', () => {
  for (const id of [...ids(ARENAS), 'menu']) assert.ok(PIECES[PIECE_FOR[id]], id);
  for (const [id, p] of Object.entries(PIECES)) for (const part of p.parts) {
    for (const s of part.in) assert.ok(p.form.some((f) => f.name === s), `${id}: ${s}`);
    for (const [step] of part.notes ?? []) assert.ok(step < (part.bars ?? 1) * p.steps, `${id} ${part.inst}: ${step}`);
  }
});
