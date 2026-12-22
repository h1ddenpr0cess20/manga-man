import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { castById, buildBody } from '../src/cast.js';
import { createFighter, stepFighter, separate } from '../src/fighter.js';
import { resolveStrike } from '../src/combat.js';

const make = (id) => { const c = castById(id); return createFighter(GFX, c, buildBody(GFX, c)); };
const none = { mx: 0, mz: 0 };
const ren = make('ren'), aya = make('aya'), bruno = make('bruno');

function face(a, b, distance) {
  a.reset(false); b.reset(false);
  a.place(0, 0, 0); b.place(0, distance, Math.PI);
  for (let i = 0; i < 6; i++) { a.pose(1 / 20); b.pose(1 / 20); }
}
/** Runs `a`'s move out on `b`, who does `intent`. What it came to. */
function run(a, b, { intent = none, dt = 1 / 60 } = {}) {
  const got = [];
  for (let i = 0; i < 300 && a.state === 'attack'; i++) {
    stepFighter(a, dt, none, b); stepFighter(b, dt, intent, a); separate(a, b, 5.6);
    a.pose(dt); b.pose(dt);
    const r = resolveStrike(a, b);
    if (r) got.push(r);
  }
  return got;
}
const guard = { ...none, block: true };

test('a cross lands from close and from as far as it steps, at any frame rate, and not from across the ring', () => {
  for (const hz of [30, 60, 120]) {
    for (const d of [0.8, 1.2]) { face(ren, aya, d); ren.attack('cross', { foe: aya }); assert.deepEqual(run(ren, aya, { dt: 1 / hz }), ['hit'], `${hz} Hz at ${d}`); }
    face(ren, aya, 2.6); ren.attack('cross', { foe: aya }); assert.deepEqual(run(ren, aya, { dt: 1 / hz }), []);
  }
});

test('a guard takes a punch, a kick goes through it, and a tackle goes under it', () => {
  const at = (a, b, move) => { face(a, b, 0.95); b.to('block'); b.blockSince = 9; a.attack(move, { foe: b }); return run(a, b, { intent: guard })[0]; };
  assert.equal(at(ren, aya, 'cross'), 'block');
  assert.equal(at(ren, aya, 'front'), 'break');
  assert.equal(at(bruno, aya, 'tackle'), 'down');
});

test('a guard put up just as the blow lands turns it aside', () => {
  face(ren, aya, 0.95); aya.to('block'); ren.attack('cross', { foe: aya });
  let r = null;
  for (let i = 0; i < 60 && !r; i++) { stepFighter(ren, 1 / 60, none, aya); aya.blockSince = 0.05; ren.pose(1 / 60); aya.pose(1 / 60); r = resolveStrike(ren, aya); }
  assert.equal(r, 'parry');
  assert.equal(ren.state, 'stagger');
});

test('a sweep takes the legs from anyone not guarding', () => {
  face(ren, aya, 0.9); ren.attack('sweepkick', { foe: aya });
  assert.deepEqual(run(ren, aya), ['down']);
});

test('a Splash Page goes through a guard, blow after blow, and ends on the floor', () => {
  face(ren, aya, 1.1); ren.spirit = 100; ren.startArt(aya);
  const got = run(ren, aya, { intent: guard });
  assert.ok(got.length >= 3 && !got.includes('block'), got.join());
  assert.equal(got.at(-1), 'down');
  assert.ok(ren.spirit < 100);
});

test('nobody is knocked out in training', () => {
  face(ren, aya, 0.9); aya.training = true; aya.health = 2; ren.attack('cross', { foe: aya });
  run(ren, aya); aya.training = false;
  assert.equal(aya.health, 1);
});

test('toward and away change what heavy and kick are', () => {
  const thrown = (intent) => { face(ren, aya, 1.5); stepFighter(ren, 1 / 60, { ...none, ...intent }, aya); return ren.move?.id; };
  const d = ren.def;
  assert.equal(thrown({ heavy: true }), d.heavy); assert.equal(thrown({ heavy: true, mz: 1 }), d.rush);
  assert.equal(thrown({ kick: true }), d.kick); assert.equal(thrown({ kick: true, mz: 1 }), d.far); assert.equal(thrown({ kick: true, mz: -1 }), d.low);
});
