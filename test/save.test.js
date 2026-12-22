import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, checkSave, buy } from '../src/save.js';

test('a fresh save starts with one of each, and no ink', () => {
  const s = freshSave();
  assert.equal(s.ink, 0);
  assert.deepEqual(s.owned, { costumes: ['own'], impacts: ['burst'], finishes: ['bow'] });
});

test('a missing or broken save comes back as a fresh one', () => {
  for (const raw of [null, undefined, 42, 'nope', []]) assert.deepEqual(checkSave(raw), freshSave());
});

test('a save is checked on the way in: nothing unknown, nothing unowned worn, settings in range', () => {
  const s = checkSave({
    ink: -50, owned: { costumes: ['track', 'tuxedo'], impacts: 'all', finishes: ['cover'] }, wear: { costumes: 'deadline', impacts: 'splat', finishes: 'cover' },
    settings: { difficulty: 'nightmare', rounds: 9, time: 17, music: 4, sfx: -1, shake: 'yes', lettering: 'latin', graphics: 'constructor' }, record: { wins: 3, losses: 'many' },
  });
  assert.equal(s.ink, 0);
  assert.deepEqual(s.owned.costumes, ['own', 'track']);
  assert.deepEqual(s.wear, { costumes: 'own', impacts: 'burst', finishes: 'cover' });
  assert.deepEqual([s.settings.difficulty, s.settings.rounds, s.settings.time, s.settings.music, s.settings.sfx, s.settings.shake, s.settings.lettering, s.settings.graphics], ['normal', 3, 60, 1, 0, true, 'kana', 'balanced']);
  assert.deepEqual(s.record, { wins: 3, losses: 0, finishes: 0 });
});

test('buying takes the ink once and only if there is enough', () => {
  const s = freshSave();
  assert.equal(buy(s, 'impacts', 'splat', 200), false);
  s.ink = 210;
  assert.equal(buy(s, 'impacts', 'splat', 200), true);
  assert.equal(buy(s, 'impacts', 'splat', 200), true, 'already owned');
  assert.equal(s.ink, 10, 'not charged twice');
});

test('Arcade clears are counted, at least one for each fighter who cleared it', () => {
  assert.equal(checkSave({ cleared: ['ren', 'aya'] }).clears, 2);
  assert.equal(checkSave({ cleared: ['ren'], clears: 5 }).clears, 5);
  assert.equal(checkSave({ clears: 'lots' }).clears, 0);
});
