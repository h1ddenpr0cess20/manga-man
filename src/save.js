/**
 * What you have earned and what you wear: ink (the money), the costumes, impacts and Last Panels you own, which of
 * them you fight with, and how far you have got. Kept in one browser save slot (the engine's storage.js), checked on
 * the way in so an old or broken save never breaks the game.
 */
import { saveSlot } from 'madness-engine/storage';
import { COSTUMES } from './cast.js';
import { FINISHES, IMPACTS } from './moves.js';

const slot = saveSlot('manga-man.v1');

/** Ink for each result. */
export const PAY = Object.freeze({ round: 30, roundLost: 10, match: 120, perfect: 60, finish: 50, arcade: 600, versus: 40 });

/** How sharp the picture is drawn: the most device pixels a CSS pixel gets. */
export const GRAPHICS = Object.freeze({
  low: { name: 'Low', pixelRatio: 1 },
  balanced: { name: 'Balanced', pixelRatio: 1.5 },
  high: { name: 'High', pixelRatio: 2 },
});

/** The words drawn off a hit: the way they were first drawn, or lettered again in English. */
export const LETTERING = Object.freeze({ kana: { name: 'Japanese' }, english: { name: 'English' }, none: { name: 'None' } });

export const DIFFICULTIES = Object.freeze({
  easy: { name: 'Easy', react: 0.45, aggression: 0.6, guard: 0.5, parry: 0.04, pay: 0.75 },
  normal: { name: 'Normal', react: 0.28, aggression: 0.85, guard: 0.85, parry: 0.14, pay: 1 },
  hard: { name: 'Hard', react: 0.16, aggression: 1.05, guard: 1.1, parry: 0.32, pay: 1.4 },
});

/** What is sold, by the name it is kept under in `owned` (and, one of each, in `wear`). */
const GOODS = Object.freeze({ costumes: COSTUMES, impacts: IMPACTS, finishes: FINISHES });
const free = (goods) => goods.filter((g) => !g.cost).map((g) => g.id);

export function freshSave() {
  return {
    ink: 0,
    owned: Object.fromEntries(Object.entries(GOODS).map(([k, g]) => [k, free(g)])),
    wear: { costumes: 'own', impacts: 'burst', finishes: 'bow' },
    fighter: 'ren',
    cleared: [],
    clears: 0,
    record: { wins: 0, losses: 0, finishes: 0 },
    settings: { difficulty: 'normal', rounds: 2, time: 60, music: 0.6, sfx: 0.9, shake: true, lines: true, flashes: true, lettering: 'kana', graphics: 'balanced' },
  };
}

/** `raw` (whatever was in the slot) made safe: anything missing or of the wrong kind is the fresh save's. */
export function checkSave(raw) {
  const base = freshSave();
  if (!raw || typeof raw !== 'object') return base;
  const list = (v, goods, start) => [...new Set([...start, ...(Array.isArray(v) ? v.filter((x) => goods.some((g) => g.id === x)) : [])])];
  const owned = Object.fromEntries(Object.entries(GOODS).map(([k, g]) => [k, list(raw.owned?.[k], g, base.owned[k])]));
  const cleared = Array.isArray(raw.cleared) ? raw.cleared.filter((x) => typeof x === 'string') : [];
  const out = {
    ...base, owned, cleared,
    ink: Number.isFinite(raw.ink) && raw.ink >= 0 ? Math.floor(raw.ink) : 0,
    // Only what is owned is worn.
    wear: Object.fromEntries(Object.keys(GOODS).map((k) => [k, owned[k].includes(raw.wear?.[k]) ? raw.wear[k] : base.wear[k]])),
    fighter: typeof raw.fighter === 'string' ? raw.fighter : base.fighter,
    clears: Math.max(Number.isFinite(raw.clears) ? Math.floor(raw.clears) : 0, cleared.length),
    record: { ...base.record, ...Object.fromEntries(Object.entries(raw.record ?? {}).filter(([k, v]) => k in base.record && Number.isFinite(v))) },
    settings: { ...base.settings, ...Object.fromEntries(Object.entries(raw.settings ?? {}).filter(([k, v]) => k in base.settings && typeof v === typeof base.settings[k])) },
  };
  const s = out.settings;
  if (!Object.hasOwn(DIFFICULTIES, s.difficulty)) s.difficulty = 'normal';
  if (!Object.hasOwn(GRAPHICS, s.graphics)) s.graphics = 'balanced';
  if (!Object.hasOwn(LETTERING, s.lettering)) s.lettering = 'kana';
  s.rounds = Math.min(3, Math.max(1, Math.round(s.rounds)));
  for (const k of ['music', 'sfx']) s[k] = Math.min(1, Math.max(0, s[k]));
  if (![0, 30, 45, 60, 99].includes(s.time)) s.time = 60;
  return out;
}

export const loadSave = () => checkSave(slot.read());
export const writeSave = (save) => slot.write(save);

/** Buys `id` of `kind` ('costumes', 'impacts', 'finishes') at `cost`, if it can be afforded. */
export function buy(save, kind, id, cost) {
  if (save.owned[kind].includes(id)) return true;
  if (save.ink < cost) return false;
  save.ink -= cost;
  save.owned[kind].push(id);
  return true;
}
