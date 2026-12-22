/**
 * What a fighter can do with nothing in their hands, as the engine's figures perform it
 * (people/human/martial.js), and how it plays in a fight:
 *
 * - `time`: seconds the whole move takes (the clip's t runs 0..1 over it).
 * - `hits`: when in t it can land, and with what: `{ limb, from, to, share }`. In that window it lands where
 *   the limb really is (combat.js), so a step to the side makes it miss. `share` is how much of the move's
 *   damage that hit does. The windows were read off each move's path (tools/probe.mjs).
 * - `step`: how far the fighter may close in over the wind-up, to where it lands (fighter.js measures how far each
 *   one's arms and legs reach).
 * - `damage`, `guard` (what it takes off a guard), `stun` (seconds the one hit reels), `push` (meters).
 * - `cancel`: from when in t the next move of a chain may follow.
 * - `heavy`: slow, and knocks down on a counter. `breaks`: a guard does not stop it, it breaks it.
 * - `low`: at the legs (guarded with a low block). `trips`: takes the legs away, knocking down whoever did not guard it.
 *   `grab`: no guard stops it at all, and it takes them to the floor; step out of its way.
 * - `from`: the art it comes from.
 *
 * Between them, the slips and weaves of `EVADES`, the blocks and the stamps, every unarmed move the engine's figures
 * know is in the game (test/data.test.js sees to it).
 *
 * Limbs: a fist from the elbow (LH, RH), an elbow from the shoulder (LE, RE), a foot from the knee (LF, RF),
 * a knee from the hip (LK, RK), and the head from the chest (HD).
 */
const hit = (limb, from, to, share = 1) => ({ limb, from, to, share });

export const MOVES = Object.freeze({
  // Quick ones, for a chain.
  jab: { name: 'Jab', from: 'Boxing', attack: 'jab', time: 0.42, hits: [hit('LH', 0.16, 0.42)], step: 0.45, damage: 5, guard: 8, stun: 0.3, push: 0.12, cancel: 0.44 },
  lead: { name: 'Straight Lead', from: 'Jeet Kune Do', attack: 'straight-lead', time: 0.4, hits: [hit('LH', 0.14, 0.42)], step: 0.55, damage: 6, guard: 9, stun: 0.3, push: 0.16, cancel: 0.44 },
  cross: { name: 'Cross', from: 'Boxing', attack: 'cross', time: 0.5, hits: [hit('RH', 0.22, 0.48)], step: 0.5, damage: 8, guard: 12, stun: 0.34, push: 0.2, cancel: 0.5 },
  hook: { name: 'Hook', from: 'Boxing', attack: 'hook', time: 0.52, hits: [hit('LH', 0.16, 0.36)], step: 0.45, damage: 8, guard: 13, stun: 0.36, push: 0.22, cancel: 0.5 },
  palm: { name: 'Palm Strike', from: 'Karate', attack: 'palm', time: 0.5, hits: [hit('RH', 0.22, 0.52)], step: 0.5, damage: 8, guard: 14, stun: 0.34, push: 0.3, cancel: 0.54 },
  chop: { name: 'Shuto', from: 'Karate', attack: 'shuto', time: 0.5, hits: [hit('RH', 0.22, 0.5)], step: 0.6, damage: 8, guard: 12, stun: 0.36, push: 0.18, cancel: 0.54 },
  hammer: { name: 'Hammer Fist', from: 'Krav Maga', attack: 'hammerfist', time: 0.54, hits: [hit('RH', 0.24, 0.52)], step: 0.5, damage: 9, guard: 15, stun: 0.38, push: 0.18, cancel: 0.54 },
  elbow: { name: 'Elbow', from: 'Muay Thai', attack: 'elbow', time: 0.5, hits: [hit('RE', 0.2, 0.5)], step: 0.6, damage: 9, guard: 13, stun: 0.38, push: 0.16, cancel: 0.54 },
  knee: { name: 'Knee', from: 'Muay Thai', attack: 'knee', time: 0.58, hits: [hit('RK', 0.24, 0.56)], step: 0.62, damage: 10, guard: 15, stun: 0.42, push: 0.2, cancel: 0.6 },
  claw: { name: 'Tiger Claw', from: 'Tiger Kung Fu', attack: 'tiger-claw', time: 0.52, hits: [hit('RH', 0.24, 0.58)], step: 0.55, damage: 9, guard: 13, stun: 0.36, push: 0.2, cancel: 0.58 },
  beak: { name: 'Crane Beak', from: 'Crane Kung Fu', attack: 'crane-strike', time: 0.5, hits: [hit('LH', 0.28, 0.62)], step: 0.7, damage: 7, guard: 9, stun: 0.34, push: 0.14, cancel: 0.6 },
  slap: { name: 'Tsuppari', from: 'Sumo', attack: 'tsuppari', time: 0.8, hits: [hit('RH', 0.1, 0.2, 0.45), hit('LH', 0.24, 0.36, 0.45), hit('RH', 0.4, 0.62, 0.6)], step: 0.4, damage: 10, guard: 16, stun: 0.34, push: 0.24, cancel: 0.64 },
  chain: { name: 'Chain Punches', from: 'Wing Chun', attack: 'chain-punch', time: 0.78, hits: [hit('LH', 0.14, 0.28, 0.4), hit('RH', 0.3, 0.44, 0.4), hit('LH', 0.44, 0.58, 0.4), hit('RH', 0.58, 0.76, 0.5)], step: 0.5, damage: 9, guard: 12, stun: 0.32, push: 0.1, cancel: 0.76 },
  round: { name: 'Roundhouse', from: 'Muay Thai', attack: 'roundhouse', time: 0.66, hits: [hit('RF', 0.34, 0.62)], step: 0.35, damage: 10, guard: 16, stun: 0.4, push: 0.28, cancel: 0.66 },
  sweepkick: { name: 'Sweep', from: 'Kung Fu', attack: 'sweep-kick', time: 0.7, hits: [hit('RF', 0.26, 0.56), hit('LF', 0.26, 0.56)], step: 0.45, damage: 7, guard: 12, stun: 0.42, push: 0.12, cancel: 0.62, low: true, trips: true },

  // The heavies.
  uppercut: { name: 'Uppercut', from: 'Boxing', attack: 'uppercut', time: 0.82, hits: [hit('RH', 0.22, 0.5)], step: 0.7, damage: 15, guard: 32, stun: 0.6, push: 0.35, cancel: 0.76, heavy: true },
  overhand: { name: 'Superman Punch', from: 'Boxing', attack: 'superman', time: 0.95, hits: [hit('RH', 0.28, 0.56)], step: 0.6, damage: 15, guard: 30, stun: 0.55, push: 0.5, cancel: 0.78, heavy: true },
  backfist: { name: 'Spinning Backfist', from: 'Kickboxing', attack: 'backfist', time: 0.9, hits: [hit('RH', 0.4, 0.62)], step: 0.45, damage: 14, guard: 28, stun: 0.55, push: 0.4, cancel: 0.78, heavy: true },
  axe: { name: 'Axe Kick', from: 'Taekwondo', attack: 'axe-kick', time: 0.95, hits: [hit('RF', 0.28, 0.56)], step: 0.55, damage: 16, guard: 34, stun: 0.6, push: 0.3, cancel: 0.76, heavy: true },
  spin: { name: 'Spinning Back Kick', from: 'Taekwondo', attack: 'back-kick', time: 0.98, hits: [hit('RF', 0.4, 0.7)], step: 0.45, damage: 16, guard: 34, stun: 0.6, push: 0.7, cancel: 0.8, heavy: true },
  moon: { name: 'Meia Lua', from: 'Capoeira', attack: 'meia-lua', time: 0.95, hits: [hit('RF', 0.3, 0.68)], step: 0.55, damage: 15, guard: 30, stun: 0.55, push: 0.45, cancel: 0.78, heavy: true },
  highround: { name: 'Heavy Roundhouse', from: 'Muay Thai', attack: 'roundhouse', time: 0.95, hits: [hit('RF', 0.34, 0.62)], step: 0.45, damage: 16, guard: 33, stun: 0.58, push: 0.5, cancel: 0.78, heavy: true },
  headbutt: { name: 'Headbutt', from: 'Krav Maga', attack: 'headbutt', time: 0.85, hits: [hit('HD', 0.2, 0.6)], step: 0.75, damage: 15, guard: 34, stun: 0.6, push: 0.35, cancel: 0.76, heavy: true },
  burst: { name: '360 Burst', from: 'Krav Maga', attack: 'burst', time: 0.88, hits: [hit('RH', 0.26, 0.58)], step: 0.6, damage: 15, guard: 32, stun: 0.55, push: 0.45, cancel: 0.76, heavy: true },
  tackle: { name: 'Double-Leg', from: 'Wrestling', attack: 'shoot', time: 1.0, hits: [hit('HD', 0.3, 0.66)], step: 0.95, damage: 13, guard: 0, stun: 0.6, push: 0.3, cancel: 0.82, heavy: true, low: true, grab: true },

  // The kicks that go through a guard.
  front: { name: 'Front Kick', from: 'Karate', attack: 'front-kick', time: 0.72, hits: [hit('RF', 0.28, 0.6)], step: 0.7, damage: 5, stun: 0.6, push: 0.55, cancel: 0.72, breaks: true },
  side: { name: 'Side Kick', from: 'Taekwondo', attack: 'side-kick', time: 0.76, hits: [hit('LF', 0.26, 0.64)], step: 0.65, damage: 6, stun: 0.6, push: 0.65, cancel: 0.74, breaks: true },
  teep: { name: 'Teep', from: 'Muay Thai', attack: 'teep', time: 0.72, hits: [hit('LF', 0.26, 0.62)], step: 0.6, damage: 5, stun: 0.6, push: 0.7, cancel: 0.72, breaks: true },
  stop: { name: 'Stop Kick', from: 'Jeet Kune Do', attack: 'stop-kick', time: 0.62, hits: [hit('LF', 0.24, 0.54)], step: 0.65, damage: 5, stun: 0.55, push: 0.45, cancel: 0.68, breaks: true, low: true },
  low: { name: 'Groin Kick', from: 'Krav Maga', attack: 'groin-kick', time: 0.64, hits: [hit('RF', 0.26, 0.52)], step: 0.55, damage: 6, stun: 0.65, push: 0.3, cancel: 0.68, breaks: true, low: true },
});

/**
 * Getting out of the way, each art's own: a boxer slips or weaves under, a capoeirista drops into an esquiva, a wrestler
 * sprawls. The rest hop (`hop`: the footwork alone). `attack` is the engine's move, played over the dodge.
 */
export const EVADES = Object.freeze({
  hop: { name: 'Hop', from: 'Taekwondo' },
  slip: { name: 'Slip', from: 'Boxing', attack: 'slip' },
  weave: { name: 'Weave', from: 'Boxing', attack: 'weave' },
  esquiva: { name: 'Esquiva', from: 'Capoeira', attack: 'esquiva' },
  sprawl: { name: 'Sprawl', from: 'Wrestling', attack: 'sprawl' },
});

/** Every move fighter `def` has, by the slot (cast.js) it is in. */
export const movesOf = (def) => [...new Set([...def.chain, def.heavy, def.rush, def.kick, def.far, def.low, def.riposte, ...def.art])];

/** How much more a Splash Page's moves hurt and how much quicker they come. No guard stops them. */
export const ART = Object.freeze({ damage: 1.6, speed: 1.1 });

/**
 * The Last Panels: how the winner ends the match, the one beaten on their knees. `steps` are played one after
 * another, and `strike` is which step, and when in it, the one kneeling goes down (none for a bow).
 */
export const FINISHES = Object.freeze([
  { id: 'bow', name: 'The Bow', cost: 0, sfx: '…', blurb: 'A bow, and you let them up. The readers love a good sport.', steps: [{ bow: 'rei', time: 2.2 }], spare: true },
  { id: 'fullstop', name: 'Full Stop', cost: 250, sfx: 'ドン', blurb: 'One heel, straight down. End of sentence.', steps: [{ attack: 'axe-kick', time: 1.25 }], strike: [0, 0.42], near: 0.85 },
  { id: 'rising', name: 'Rising Action', cost: 450, sfx: 'ゴッ', blurb: 'An uppercut from the bottom of the page to the top.', steps: [{ attack: 'uppercut', time: 1.2 }], strike: [0, 0.34], near: 0.72 },
  { id: 'pageturn', name: 'Page Turn', cost: 800, sfx: 'バキ', blurb: 'All the way round, heel first. Nobody sees the next page.', steps: [{ attack: 'back-kick', time: 1.4 }], strike: [0, 0.52], near: 1.0 },
  { id: 'hundred', name: 'Hundred Panels', cost: 1300, sfx: 'ドドド', blurb: 'Too many punches to draw. They drew them anyway.', steps: [{ attack: 'chain-punch', time: 0.75 }, { attack: 'chain-punch', time: 0.6 }, { attack: 'chain-punch', time: 0.5 }, { attack: 'palm', time: 1.1 }], strike: [3, 0.32], near: 0.78 },
  { id: 'cover', name: 'Cover Shot', cost: 1700, sfx: 'ドーン', blurb: 'The flying punch they put on the front of the magazine.', steps: [{ attack: 'superman', time: 1.5 }], strike: [0, 0.36], near: 1.05 },
]);
export const finishById = (id) => FINISHES.find((c) => c.id === id) ?? FINISHES[0];

/** What is drawn where a blow lands (ink.js). */
export const IMPACTS = Object.freeze([
  { id: 'burst', name: 'Burst', cost: 0, blurb: 'The classic: spikes, all the way round.' },
  { id: 'splat', name: 'Ink Splat', cost: 200, blurb: 'Somebody knocked the bottle over. With your face.' },
  { id: 'star', name: 'Stars', cost: 350, blurb: 'What they see when it lands. Now everybody sees them.' },
  { id: 'crack', name: 'Cracked Page', cost: 600, blurb: 'Hit so hard the paper goes.' },
]);
