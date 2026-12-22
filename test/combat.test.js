import test from 'node:test';
import assert from 'node:assert/strict';
import { segmentDistance, sweep } from '../src/combat.js';

const v = (x, y, z) => ({ x, y, z });

test('the closest two segments come', () => {
  // Crossing at right angles, one 0.5 above the other.
  assert.ok(Math.abs(segmentDistance(v(-1, 0, 0), v(1, 0, 0), v(0, 0.5, -1), v(0, 0.5, 1)).distance - 0.5) < 1e-9);
  // Parallel, 2 apart.
  assert.ok(Math.abs(segmentDistance(v(0, 0, 0), v(1, 0, 0), v(0, 2, 0), v(1, 2, 0)).distance - 2) < 1e-9);
  // End to end, past each other's ends.
  assert.ok(Math.abs(segmentDistance(v(0, 0, 0), v(1, 0, 0), v(3, 0, 0), v(4, 0, 0)).distance - 2) < 1e-9);
  // A point (a segment of no length).
  const r = segmentDistance(v(0, 1, 0), v(0, 1, 0), v(-1, 0, 0), v(1, 0, 0));
  assert.ok(Math.abs(r.distance - 1) < 1e-9);
});

test('a fist swept through a body catches it; one swept past it does not', () => {
  const body = [{ a: v(0, 0.2, 0), b: v(0, 1.5, 0), r: 0.18 }];
  const through = sweep([v(-0.6, 1, -0.6), v(-0.6, 1, 0.4)], [v(-0.6, 1, -0.6), v(0.6, 1, 0.4)], body);
  assert.ok(through, 'through the middle');
  const past = sweep([v(-0.6, 1, 1), v(-0.6, 1, 2)], [v(0.6, 1, 1), v(0.6, 1, 2)], body);
  assert.equal(past, null);
});
