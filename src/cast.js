/**
 * The cast. Every fighter is one of the engine's three anime figures (people/shonen.js), redrawn: their face, hair,
 * build and clothes are a design the figure puts on, and in a manga what is black, screened or white is the
 * character (`tones`).
 *
 * Each fights in an art the engine's figures were taught (people/human/martial.js: karate, taekwondo, boxing, Muay
 * Thai, Krav Maga, capoeira, Wing Chun, sumo, Jeet Kune Do, tiger and crane kung fu, wrestling, tai chi), from its
 * `stance`, with its moves (moves.js):
 *
 * - `chain`: the quick ones, one after another; `heavy`; and `rush`, the heavy pushed toward the foe.
 * - `kick`, which goes through a guard; `far`, pushed toward the foe; `low`, pulled away.
 * - `evade`: how they get out of the way (EVADES), and `riposte`, what they come back with.
 * - `art`: the Splash Page, a run of moves no guard stops.
 * - `greet` and `taunt`: a bow, a stance struck, or a move made at nobody. (Neither: a shout.)
 *
 * And how they fight: `health`, `speed` (on their feet), `power`, and the computer's habits (`ai`: how often it
 * presses, guards, sidesteps).
 *
 * Some are met only by clearing the Arcade: `unlock` is how many clears (by anyone) it takes.
 */
import { createShonen, SHONEN_BUILDS as BUILD } from 'madness-engine/people/shonen.js';
import * as HERO from 'madness-engine/people/shonen/data.js';
import * as HEROINE from 'madness-engine/people/shonen/heroine.js';
import * as MODEL from 'madness-engine/people/shonen/model_xx.js';

const FIGURES = { hero: HERO, heroine: HEROINE, model: MODEL };
const HAIRSTYLES = { hero: HERO, heroine: HEROINE, model: MODEL };

export const CAST = Object.freeze([
  {
    id: 'ren', splash: 'Hundredfold Storm', name: 'Ren Arashi', title: 'The Main Character', kanji: '嵐', blurb: 'Late for school, behind on rent, and the only one who can win the tournament. He has read this story before.',
    figure: 'hero', design: {},
    stance: 'karate', chain: ['jab', 'cross', 'round'], heavy: 'overhand', rush: 'palm', kick: 'front', far: 'side', low: 'sweepkick', riposte: 'chop', evade: 'hop', greet: { bow: 'rei' }, taunt: { stance: 'beckon' }, art: ['cross', 'chop', 'knee', 'uppercut'],
    health: 100, speed: 1, power: 1, ai: { press: 0.55, guard: 0.6, side: 0.4 },
  },
  {
    id: 'aya', splash: 'Falling Moon', name: 'Aya Tsukino', title: 'The Rival', kanji: '月', blurb: 'First in the class, first in the bracket. She only fights you because nobody else is worth the page count.',
    figure: 'heroine', design: { tones: { gi: 'white', pants: 'white', belt: 'black' } },
    stance: 'taekwondo', chain: ['jab', 'round', 'side'], heavy: 'axe', rush: 'spin', kick: 'front', far: 'side', low: 'sweepkick', riposte: 'round', evade: 'slip', greet: { bow: 'deep' }, taunt: { stance: 'crane' }, art: ['round', 'side', 'axe', 'spin'],
    health: 92, speed: 1.12, power: 0.98, ai: { press: 0.5, guard: 0.55, side: 0.55 },
  },
  {
    id: 'dano', splash: 'Closing Time', name: 'Dano Vega', title: 'The Slugger', kanji: '拳', blurb: 'Six round knockouts, all in the first. Trains in a gym with no heating and no second song.',
    figure: 'hero', design: { look: { uniform: 'tracksuit', eyes: 'fierce' }, face: { shape: 'square', nose: 'broad', jaw: 0.5, eyeSize: -0.35 }, shape: { ...BUILD.athletic, hair: 0.85 }, tones: { hair: 'white', gi: 'white', pants: 'black', belt: 'black' } },
    stance: 'boxing', chain: ['jab', 'cross', 'hook'], heavy: 'uppercut', rush: 'overhand', kick: 'stop', far: 'teep', low: 'stop', riposte: 'hook', evade: 'weave', greet: { bow: 'salute' }, taunt: {}, art: ['jab', 'cross', 'hook', 'uppercut'],
    health: 106, speed: 1.02, power: 1.08, ai: { press: 0.7, guard: 0.5, side: 0.3 },
  },
  {
    id: 'chai', splash: 'Bangkok Thunder', name: 'Chai Suthep', title: 'Eight Limbs', kanji: '八', blurb: 'Three hundred fights before he was twenty. He smiles at the bell, and that is the last warning you get.',
    figure: 'hero', design: { look: { hairstyle: 'model' }, face: { shape: 'long', nose: 'straight', cheeks: -0.4 }, shape: { ...BUILD.lean, height: 1.04 }, tones: { hair: 'black', gi: 'dark', pants: 'white', belt: 'black', skin: 'tone' }, wear: { shoulders: false } },
    stance: 'muaythai', chain: ['jab', 'cross', 'elbow', 'knee'], heavy: 'highround', rush: 'knee', kick: 'teep', far: 'teep', low: 'low', riposte: 'elbow', evade: 'slip', greet: { bow: 'deep' }, taunt: { stance: 'beckon' }, art: ['teep', 'elbow', 'knee', 'highround'],
    health: 98, speed: 1.05, power: 1.06, ai: { press: 0.65, guard: 0.5, side: 0.35 },
  },
  {
    id: 'noa', splash: 'No Rules', name: 'Noa Barak', title: 'Transfer Student', kanji: '転', blurb: 'Joined in the middle of the term. Nobody has asked where she learned that, twice.',
    figure: 'model', design: { look: { uniform: 'tracksuit' }, tones: { hair: 'tone', gi: 'dark', pants: 'black', belt: 'white' } },
    stance: 'krav', chain: ['cross', 'hammer', 'elbow', 'knee'], heavy: 'burst', rush: 'headbutt', kick: 'low', far: 'teep', low: 'low', riposte: 'burst', evade: 'weave', greet: { stance: 'fence' }, taunt: { stance: 'fence' }, art: ['low', 'hammer', 'elbow', 'headbutt'],
    health: 97, speed: 1.06, power: 1.02, ai: { press: 0.65, guard: 0.6, side: 0.4 },
  },
  {
    id: 'caio', splash: 'Roda do Trovão', name: 'Caio Luz', title: 'The Rhythm', kanji: '舞', blurb: 'Hears drums nobody else can. By the time you find the beat, his heel is on it.',
    figure: 'hero', design: { look: { hairstyle: 'heroine' }, face: { shape: 'oval', nose: 'snub', mouthWidth: 0.5 }, shape: { ...BUILD.lean, arms: 0.95 }, tones: { hair: 'dark', gi: 'white', pants: 'white', belt: 'dark', skin: 'tone' } },
    stance: 'ginga', chain: ['palm', 'sweepkick', 'moon'], heavy: 'moon', rush: 'spin', kick: 'front', far: 'side', low: 'sweepkick', riposte: 'moon', evade: 'esquiva', greet: { bow: 'salute' }, taunt: { attack: 'esquiva' }, art: ['moon', 'round', 'spin', 'moon'],
    health: 93, speed: 1.15, power: 0.98, ai: { press: 0.5, guard: 0.35, side: 0.75 },
  },
  {
    id: 'mei', splash: 'Butterfly Storm', name: 'Mei Lin', title: 'Thousand Hands', kanji: '千', blurb: 'Runs the noodle shop on the corner. Punches the way she chops: small, quick, and all afternoon.',
    figure: 'heroine', design: { look: { hairstyle: 'model' }, face: { shape: 'round', nose: 'button', eyeSize: 0.3 }, shape: { ...BUILD.young, height: 0.93, head: 1.06 }, tones: { hair: 'dark', gi: 'black', pants: 'white', belt: 'white' } },
    stance: 'wingchun', chain: ['chain', 'palm', 'chop'], heavy: 'backfist', rush: 'chain', kick: 'stop', far: 'side', low: 'stop', riposte: 'chain', evade: 'slip', greet: { bow: 'salute' }, taunt: { stance: 'horse' }, art: ['chain', 'elbow', 'chain', 'burst'],
    health: 90, speed: 1.12, power: 0.95, ai: { press: 0.7, guard: 0.7, side: 0.35 },
  },
  {
    id: 'tetsu', splash: 'Mountain Moves', name: 'Tetsu Oyama', title: 'The Mountain', kanji: '山', blurb: 'Asked to leave sumo for moving too little and winning too much. Has not been moved since.',
    figure: 'hero', design: { look: { hairstyle: 'model' }, face: { shape: 'round', nose: 'broad', jaw: 0.6, cheeks: 0.7, eyeSize: -0.4 }, shape: { ...BUILD.powerhouse, waist: 1.2, chest: 1.2, hips: 1.18, neck: 0.85, hair: 0.88 }, tones: { hair: 'black', gi: 'white', pants: 'dark', belt: 'black' } },
    stance: 'sumo', chain: ['slap', 'palm', 'hammer'], heavy: 'headbutt', rush: 'slap', kick: 'front', far: 'front', low: 'sweepkick', riposte: 'palm', evade: 'hop', greet: { attack: 'shiko' }, taunt: { attack: 'shiko' }, art: ['slap', 'slap', 'headbutt', 'tackle'],
    health: 128, speed: 0.84, power: 1.12, ai: { press: 0.6, guard: 0.6, side: 0.1 },
  },
  {
    id: 'vince', splash: 'The Interception', name: 'Vince Lo', title: 'The Movie Star', kanji: '龍', blurb: 'Does his own stunts. Does everyone else’s, too. Never needed a second take or a second punch.',
    figure: 'hero', design: { look: { uniform: 'tracksuit', hairstyle: 'model' }, face: { shape: 'diamond', nose: 'straight', browHeight: 0.3 }, shape: { ...BUILD.lean, shoulders: 1.05 }, tones: { hair: 'black', gi: 'tone', pants: 'tone', belt: 'black' } },
    stance: 'jkd', chain: ['lead', 'lead', 'cross', 'hook'], heavy: 'backfist', rush: 'lead', kick: 'stop', far: 'side', low: 'low', riposte: 'lead', evade: 'slip', greet: { bow: 'salute' }, taunt: { stance: 'beckon' }, art: ['stop', 'lead', 'chain', 'spin'],
    health: 94, speed: 1.14, power: 1.02, ai: { press: 0.6, guard: 0.5, side: 0.55 },
  },
  {
    id: 'hu', splash: 'Tiger Comes Down', name: 'Old Man Hu', title: 'The Tiger', kanji: '虎', blurb: 'Every school has a groundskeeper. Only one has a groundskeeper who was in volume one.',
    figure: 'hero', design: { face: { shape: 'long', nose: 'aquiline', cheeks: -0.7, browHeight: -0.4 }, shape: { ...BUILD.lean, height: 0.97 }, tones: { hair: 'white', gi: 'black', pants: 'black', belt: 'white' }, wear: { crest: false } },
    stance: 'tiger', chain: ['claw', 'claw', 'knee'], heavy: 'overhand', rush: 'claw', kick: 'low', far: 'front', low: 'sweepkick', riposte: 'claw', evade: 'hop', greet: { bow: 'salute' }, taunt: { stance: 'cat' }, art: ['claw', 'sweepkick', 'claw', 'overhand'],
    health: 96, speed: 1, power: 1.1, ai: { press: 0.5, guard: 0.8, side: 0.4 },
  },
  {
    id: 'shiori', splash: 'White Wing', name: 'Shiori Hane', title: 'The White Crane', kanji: '鶴', blurb: 'Library aide. Returns everything she is given, usually to the throat.',
    figure: 'heroine', design: { face: { shape: 'heart', nose: 'pointed', eyeTilt: 0.4 }, shape: { ...BUILD.tall, height: 1.05 }, tones: { hair: 'white', gi: 'white', pants: 'white', belt: 'black', midnight: 'black' } },
    stance: 'crane', chain: ['beak', 'beak', 'round'], heavy: 'axe', rush: 'beak', kick: 'side', far: 'side', low: 'sweepkick', riposte: 'beak', evade: 'hop', greet: { bow: 'deep' }, taunt: { stance: 'taiji' }, art: ['beak', 'chop', 'spin', 'axe'],
    health: 92, speed: 1.1, power: 1.05, ai: { press: 0.45, guard: 0.7, side: 0.6 }, unlock: 1,
  },
  {
    id: 'bruno', splash: 'The Whole Ring', name: 'Bruno Kade', title: 'The Heel', kanji: '悪', blurb: 'Wrestled his way out of a better manga. Wears the stripes because he likes being pointed at.',
    figure: 'model', design: { look: { uniform: 'tracksuit', hairstyle: 'hero' }, face: { shape: 'chiseled', nose: 'aquiline', jaw: 0.7 }, shape: { ...BUILD.powerhouse, height: 1.1 }, tones: { hair: 'tone', gi: 'black', pants: 'black', belt: 'white' } },
    stance: 'wrestling', chain: ['cross', 'elbow', 'hammer'], heavy: 'headbutt', rush: 'tackle', kick: 'front', far: 'front', low: 'low', riposte: 'tackle', evade: 'sprawl', greet: {}, taunt: {}, art: ['elbow', 'headbutt', 'uppercut', 'tackle'],
    health: 118, speed: 0.92, power: 1.14, ai: { press: 0.7, guard: 0.4, side: 0.2 }, unlock: 2,
  },
  {
    id: 'sensei', splash: 'Final Draft', name: 'The Author', title: 'Whoever Drew You', kanji: '筆', blurb: 'Knows how you fight, because of who wrote it. The last page is due in the morning.',
    figure: 'model', design: { look: { hairstyle: 'heroine', eyes: 'sunken' }, face: { shape: 'long', nose: 'aquiline' }, shape: { ...BUILD.tall, height: 1.12, shoulders: 1.06 }, tones: { hair: 'white', gi: 'black', pants: 'black', belt: 'black', emblem: 'white', skin: 'white', wraps: 'black' }, ink: 1.3 },
    stance: 'taiji', chain: ['palm', 'chop', 'chain'], heavy: 'backfist', rush: 'overhand', kick: 'side', far: 'teep', low: 'sweepkick', riposte: 'burst', evade: 'weave', greet: { stance: 'taiji' }, taunt: { stance: 'horse' }, art: ['claw', 'moon', 'chain', 'axe', 'uppercut'],
    health: 116, speed: 1.08, power: 1.12, ai: { press: 0.65, guard: 0.85, side: 0.5 }, unlock: 3, boss: true,
  },
]);

export const castById = (id) => CAST.find((c) => c.id === id) ?? CAST[0];
/** Whether `def` can be picked after `clears` clears of the Arcade. */
export const isUnlocked = (def, clears) => clears >= (def.unlock ?? 0);

/**
 * Costumes for your own fighter, bought in the Studio: a uniform and its tones, over whoever wears it (their hair,
 * face and build stay theirs). 'own' is what they came in.
 */
export const COSTUMES = Object.freeze([
  { id: 'own', name: 'As Drawn', cost: 0, blurb: 'What the artist put you in.' },
  { id: 'blank', name: 'Blank Page', cost: 200, uniform: 'gi', tones: { gi: 'white', pants: 'white', belt: 'white', midnight: 'white' }, blurb: 'A white gi, white belt and all. Every spot shows.' },
  { id: 'inked', name: 'Fully Inked', cost: 300, uniform: 'gi', tones: { gi: 'black', pants: 'black', belt: 'black', midnight: 'black' }, blurb: 'Solid black. The assistants went through a whole bottle.' },
  { id: 'track', name: 'Track Team', cost: 400, uniform: 'tracksuit', tones: { gi: 'white', pants: 'white', belt: 'black' }, blurb: 'A white track suit with the stripes down the side. Good for running laps, or your mouth.' },
  { id: 'delinquent', name: 'Delinquent', cost: 500, uniform: 'tracksuit', tones: { gi: 'black', pants: 'black', belt: 'white' }, blurb: 'A black track suit. Squatting outside the store sold separately.' },
  { id: 'screentone', name: 'Screentone', cost: 650, uniform: 'gi', tones: { gi: 'tone', pants: 'dark', belt: 'white', midnight: 'black' }, blurb: 'Every dot of it cut out and rubbed down by hand.' },
  { id: 'halfpage', name: 'Half and Half', cost: 800, uniform: 'gi', tones: { gi: 'black', pants: 'white', belt: 'dark', midnight: 'dark' }, blurb: 'Black over white. Looks best mid-kick.' },
  { id: 'deadline', name: 'Deadline', cost: 1000, uniform: 'tracksuit', tones: { gi: 'dark', pants: 'tone', belt: 'black' }, blurb: 'What you wear when it is four in the morning and there are nine pages to go.' },
]);
export const costumeById = (id) => COSTUMES.find((c) => c.id === id) ?? COSTUMES[0];

/** `def`'s figure, in manga. */
export function buildBody(GFX, def) {
  const others = Object.fromEntries(Object.entries(HAIRSTYLES).filter(([k]) => k !== def.figure));
  const body = createShonen(GFX, { figure: FIGURES[def.figure], hairstyles: others, design: def.design, drawing: 'manga' });
  body.def = def;
  return body;
}

/** Puts costume `id` on `body` (or back into their own clothes). */
export function dress(body, id = 'own') {
  const def = body.def, c = costumeById(id);
  if (body.costume === c.id) return;
  body.costume = c.id;
  const tones = def.design.tones ?? {};
  const cloth = Object.fromEntries(['gi', 'pants', 'belt', 'midnight'].map((k) => [k, c.tones?.[k] ?? tones[k] ?? null]));
  body.customize({ look: { uniform: c.uniform ?? def.design.look?.uniform ?? null }, tones: cloth });
}
