/**
 * Manga, Man.: the stage, the screens, and the fight.
 *
 *     npm install && npm run dev
 *
 * `?renderer=webgl` forces WebGL 2; `?lowres` draws at one pixel per CSS pixel.
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { padLabel } from 'madness-engine/gamepad';

import { FIGHT_VIEW, createFightCamera } from './camera.js';
import { ARENAS, arenaById, buildArena } from './arena.js';
import { CAST, castById, isUnlocked } from './cast.js';
import { MOVES, finishById } from './moves.js';
import { createBrain } from './ai.js';
import { createMatch, CPU_FINISHES, SLOW } from './match.js';
import { DIFFICULTIES, GRAPHICS, PAY, loadSave, writeSave } from './save.js';
import { createPlayerOne, createPadPlayer, createKeysPlayer, connectedPads, livePads, PAD_BUTTONS } from './controls.js';
import { createSound, MENU_MUSIC } from './sound.js';
import { createPage } from './page.js';
import { createStreak } from './shade.js';
import { createInk } from './ink.js';
import { createHud } from './hud.js';
import { createRoster } from './roster.js';
import * as S from './screens.js';

const params = new URLSearchParams(location.search);
const host = document.getElementById('game');
const loading = document.getElementById('loading');
const menuRoot = document.getElementById('menu');
const inking = document.getElementById('inking');
const touch = matchMedia?.('(pointer: coarse)').matches ?? false;

const save = loadSave();
let stage;
try {
  stage = await createStage(host, { view: FIGHT_VIEW.createView(), shadows: false, backdrop: '#f3f3f3', label: 'manga-man', pixelRatio: params.has('lowres') ? 1 : GRAPHICS[save.settings.graphics].pixelRatio });
} catch (err) {
  loading.classList.add('error');
  loading.querySelector('span').textContent = `This browser can't draw the game (it needs WebGPU or WebGL 2): ${err.message}`;
  throw err;
}
const cam = createFightCamera(stage);
const page = createPage(GFX);
const ink = createInk(document.getElementById('ink'), () => save.settings);
const sound = createSound(save.settings);
const hud = createHud();
const roster = createRoster(GFX, page);
const v3 = new GFX.Vector3();
// The lettering is drawn on canvases, which do not wait for a font: have them first.
await Promise.all([document.fonts.load('40px "Dela Gothic One"', '漫拳ドン'), document.fonts.load('40px "Bangers"')]).catch(() => {});

// Sound can start only on a click or a key.
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.wake());
// Tab is the moves list here, not the browser's focus.
addEventListener('keydown', (e) => { if (e.code === 'Tab') e.preventDefault(); });

// ———————————————————————————————————————————————— players

/** Where on the screen a world point is, in CSS pixels. */
function toScreen(x, y, z) {
  v3.set(x, y, z).project(stage.camera);
  return { x: (v3.x * 0.5 + 0.5) * host.clientWidth, y: (-v3.y * 0.5 + 0.5) * host.clientHeight, behind: v3.z > 1 };
}
const p1 = createPlayerOne(host, {
  // On a touch screen, a finger held on the fight pushes your fighter toward it.
  anchor: () => (touch && fight && fight.sides[0].control === 'p1' ? toScreen(fight.fighters[0].x, 1, fight.fighters[0].z) : null),
});
/**
 * Versus: who plays on what. While they pick, every keyboard and controller there is (`devices`:
 * the whole keyboard, and a player for each pad) can steer the screen, and the one that picks a
 * fighter is that player's: `one` and `two`, once both have picked (two on one keyboard: a side each).
 * `from` is whichever is being read, so a pick knows what it came from.
 */
let vs = null;
function versusStart() {
  versusEnd();
  vs = { devices: new Map([['keys', createKeysPlayer('whole')]]), one: null, two: null, oneFrom: null, from: null, split: false };
}
/** Forgets player two's controls (and player one's, if the keyboard was split for them). */
function versusUnpick() {
  if (!vs) return;
  if (vs.split) { vs.one.dispose(); vs.two.dispose(); }
  vs.one = vs.two = null; vs.split = false;
}
function versusEnd() {
  if (!vs) return;
  versusUnpick();
  for (const d of vs.devices.values()) d.dispose?.();
  vs = null;
}
/** The keyboard and the controllers plugged in, each read this frame; and the players, if not among them. */
function versusPoll(dt, yaw) {
  if (!vs) return;
  const pads = connectedPads();
  for (const i of pads) if (!vs.devices.has(i)) vs.devices.set(i, createPadPlayer(i));
  for (const [k, d] of vs.devices) if (k !== 'keys' && !pads.includes(k) && d !== vs.one && d !== vs.two) vs.devices.delete(k);
  const polled = new Set();
  for (const d of [...vs.devices.values(), vs.one, vs.two]) if (d && !polled.has(d)) { polled.add(d); d.poll(dt, yaw); }
}
/** What `d` is, in words, for the screens. */
function versusOn(d) {
  if (!d) return '';
  if (d.keys === 'whole') return 'the keyboard';
  if (d.keys === 'left') return 'the left of the keyboard (WASD; F, G, H, R; Space dodges, left Shift guards)';
  if (d.keys === 'right') return 'the right of the keyboard (the arrows; comma, period, slash, quote; right Ctrl dodges, right Shift guards)';
  const pads = livePads();
  return pads.length > 1 ? `controller ${pads.indexOf(d.index) + 1}` : 'the controller';
}

for (const b of document.querySelectorAll('#touch [data-press]')) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.wake(); p1.press(b.dataset.press); });
}
for (const b of document.querySelectorAll('#touch [data-hold]')) {
  const on = (v) => (e) => { e.preventDefault(); e.stopPropagation(); p1.hold(b.dataset.hold, v); b.classList.toggle('held', v); };
  b.addEventListener('pointerdown', on(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, on(false));
}

// ———————————————————————————————————————————————— arenas

const arenas = new Map();
let arena = null;
function useArena(id) {
  const def = arenaById(id);
  if (arena?.def === def) return arena;
  if (arena) stage.scene.remove(arena.group);
  if (!arenas.has(def.id)) arenas.set(def.id, buildArena(GFX, page, def));
  arena = arenas.get(def.id);
  stage.scene.add(arena.group);
  return arena;
}

// ———————————————————————————————————————————————— portraits

/** Each character's face, drawn once from their own figure: `card` (head and shoulders) and `eyes` (for the cut-in). */
const portraits = new Map();
const studio = new GFX.Mesh(new GFX.SphereGeometry(60, 16, 8), page.tone);
studio.geometry.attributes.uv.array.fill(1);
studio.frustumCulled = false;
function takePortrait(def, f = null) {
  if (portraits.has(def.id)) return;
  const own = f ?? roster.fighter(def), was = { x: own.x, z: own.z, yaw: own.yaw, on: own.root.parent };
  own.reset(true);
  own.place(0, 0, 0);
  own.pose(0); own.pose(0.5);
  const hidden = stage.scene.children.filter((c) => c.visible && (c.isGroup || c.isMesh));
  for (const c of hidden) c.visible = false;
  stage.scene.add(own.root, studio);
  own.root.visible = true;
  const shot = (yaw, pitch, up, zoom, tall, wide) => {
    const at = own.joint('head'), view = stage.view, el = stage.renderer.domElement;
    view.aim.yaw = yaw; view.aim.pitch = pitch; view.aim.zoom = zoom; view.step(1, true);
    stage.target.set(at.x, at.y + up, at.z);
    page.update(0, host.clientWidth, host.clientHeight, stage.renderer.getPixelRatio());
    stage.look(); stage.render();
    const c = document.createElement('canvas'), h = Math.round(el.height * tall), w = Math.round(Math.min(el.width, h * wide));
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(el, (el.width - w) / 2, (el.height - h) / 2, w, h, 0, 0, w, h);
    return c;
  };
  // (The figure faces where it looks, not where it stands: from a little to the side the light is on.)
  portraits.set(def.id, { card: shot(-0.3, 0.02, 0.02, 0.2, 0.42, 1), eyes: shot(0.12, 0, 0.055, 0.1, 0.5, 1.7) });
  stage.scene.remove(studio, own.root);
  for (const c of hidden) c.visible = true;
  if (f) { f.place(was.x, was.z, was.yaw); was.on?.add(f.root); } else roster.release(own);
}
/** A copy of `def`'s portrait, to put on a screen. */
function portrait(def, kind) {
  const from = portraits.get(def.id)?.[kind === 'face' ? 'card' : kind];
  if (!from) return null;
  const c = document.createElement('canvas');
  // (Small, its dots run together into real grays: better that than what they turn into when they don't fit.)
  const small = kind === 'face' ? 170 / from.height : 1;
  c.width = Math.round(from.width * small); c.height = Math.round(from.height * small); c.className = 'portrait';
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, 0, 0, c.width, c.height);
  return c;
}

// ———————————————————————————————————————————————— what stands behind the menus

/**
 * A fighter in their stance, showing off their moves, or doing a Last Panel or taking the air apart with an impact.
 * Figures the roster hasn't built yet are built a frame or two after "Inking…" is up.
 */
const preview = (() => {
  let shown = null; // { kind, key, fighter, panel?, impact? }
  let pending = null;
  let clock = 0;
  const holder = new GFX.Group();
  stage.scene.add(holder);

  function clear() { if (shown) roster.release(shown.fighter); shown = null; }

  /**
   * Shows what `make` makes, as `key`. One that takes building (`slow`) waits until the cursor has rested on it
   * a moment, so running the cursor along the fighters builds none of those it passes over.
   */
  function want(kind, def, costume, more = {}) {
    const key = [kind, def.id, costume, ...Object.values(more).map((m) => m.id ?? m)].join(':');
    if (shown?.key === key || pending?.key === key) return;
    const slow = !roster.has(def);
    pending = {
      kind, key, slow, wait: slow ? 0.3 : 0, sign: false,
      make: () => { const f = roster.fighter(def, costume); f.reset(false); f.place(0, 0, 0); f.yaw = 0; holder.add(f.root); return { fighter: f, ...more }; },
    };
    inking.classList.remove('on');
  }
  const you = () => castById(save.fighter);
  const none = () => { pending = null; clear(); inking.classList.remove('on'); };

  return {
    get shown() { return shown; },
    title() { useArena(ARENAS[(save.record.wins + save.record.losses) % 4].id); want('title', you(), save.wear.costumes); },
    fighter(def, costume) { want('fighter', def, costume); },
    costumes(id) { want('costume', you(), id); },
    impacts(id) { want('impact', you(), save.wear.costumes, { impact: id }); },
    finishes(id) { want('panel', you(), save.wear.costumes, { panel: finishById(id) }); },
    arena(id) { if (id) useArena(id); },
    none, clear: none,

    update(dt) {
      clock += dt;
      if (pending) {
        pending.wait -= dt;
        if (pending.wait <= 0 && pending.slow && !pending.sign) { pending.sign = true; inking.classList.add('on'); }
        else if (pending.wait <= 0) {
          const p = pending;
          pending = null;
          clear();
          shown = { kind: p.kind, key: p.key, ...p.make() };
          inking.classList.remove('on');
          dt = 0;
        }
      }
      if (!shown) return;
      const view = stage.view, f = shown.fighter;
      if (shown.panel) stepPanel(f, shown, dt); else showOff(f, shown, dt);
      f.pose(dt);
      // The camera round the front of them, the fighter to the right of the menus.
      const yaw = shown.panel ? 1.0 + Math.sin(clock * 0.2) * 0.2 : 0.55 + Math.sin(clock * 0.3) * 0.3, wide = host.clientWidth / host.clientHeight;
      view.aim.yaw = yaw;
      view.aim.pitch = shown.panel ? 0.12 : 0.05;
      view.aim.zoom = shown.panel ? 0.42 : 0.35;
      // (How far across the page to stand: clear of the panels, which take more of it on some screens than others.)
      const off = wide < 1 ? 0 : -view.aim.zoom * 6.5 * wide * (shown.kind === 'fighter' ? 0.36 : shown.kind === 'title' ? 0.28 : 0.31);
      stage.target.set(Math.cos(yaw) * off, 0.98, -Math.sin(yaw) * off);
      view.step(dt);
    },
  };

  /** Their moves, one after another, a breath between: strikes, kicks, the way they dodge. */
  function showOff(f, s, dt) {
    if (f.state === 'attack') {
      const m = f.move;
      m.t += dt / m.time;
      const w = m.def.hits[0];
      if (!s.struck && m.t >= (w.from + w.to) / 2) {
        s.struck = true;
        if (s.impact) { const p = f.limbs[w.limb]?.[1]; if (p) { const at = toScreen(p.x, p.y, p.z); ink.impact(at.x, at.y, s.impact, 80); } sound.hit(m.def.heavy); }
      }
      if (m.t >= 1) { f.move = null; f.to('idle'); s.rest = s.impact ? 0.35 : 1.1; }
      return;
    }
    s.rest = (s.rest ?? 0.9) - dt;
    if (s.rest > 0) return;
    const d = f.def, list = s.impact ? [d.chain[0], d.heavy, d.kick] : [...d.chain, d.heavy, d.far, d.rush, d.riposte, d.low];
    s.at = ((s.at ?? -1) + 1) % list.length;
    s.struck = false;
    f.attack(list[s.at]);
  }

  /** A Last Panel in the Studio, done on nobody, over and over. */
  function stepPanel(f, s, dt) {
    if (!f.finish) {
      s.rest = (s.rest ?? 0.6) - dt;
      if (s.rest > 0) return;
      f.finish = { def: s.panel, steps: s.panel.steps, i: 0, t: 0 };
      f.to('finish');
    }
    const c = f.finish;
    c.t += dt / c.steps[c.i].time;
    if (c.t >= 1) {
      if (c.i < c.steps.length - 1) { c.i++; c.t = 0; } else { f.finish = null; f.to('idle'); s.rest = 1.2; }
    }
  }
})();

/** What `def` wears: your costume if it is you (`mine`), else their own. */
const costumeFor = (mine) => (mine ? save.wear.costumes : 'own');

// ———————————————————————————————————————————————— screens

let screen = null;
function open(s) {
  screen = s;
  menuRoot.innerHTML = '';
  if (s) {
    menuRoot.append(s.el);
    menuRoot.className = `on${s.dim ? ' dim' : ''}`;
  } else menuRoot.className = '';
}

/** The game, as the screens see it. */
const game = {
  save, sound, touch, preview, portrait,
  lastMain: 0,
  open,
  pads: livePads,
  persist: () => writeSave(save),
  label(action, player = 'p1') {
    // In Versus, once both have picked: on what each of them plays.
    if (vs?.two && (player === 'p1' || player === 'p2')) return (player === 'p2' ? vs.two : vs.one).label(action);
    return p1.label(action);
  },
  padLabel(action) { return padLabel(PAD_BUTTONS[action] ?? action, p1.pad?.family ?? 'generic'); },
  applySettings() {
    const s = save.settings;
    sound.setVolume('music', s.music);
    sound.setVolume('sfx', s.sfx);
    // (Only on a change: setting it reallocates the drawing buffer.)
    const ratio = params.has('lowres') ? 1 : Math.min(globalThis.devicePixelRatio || 1, GRAPHICS[s.graphics].pixelRatio);
    if (stage.renderer.getPixelRatio() !== ratio) stage.renderer.setPixelRatio(ratio);
    roster.setRatio(ratio);
  },
  resetCamera() { cam.reset(); },
  title() { versusEnd(); leaveFight(); sound.intensity(0); sound.music(MENU_MUSIC); open(S.titleScreen(game)); },
  mainMenu() { versusEnd(); leaveFight(); sound.intensity(0); sound.music(MENU_MUSIC); preview.title(); open(S.mainMenu(game)); },
  studio() {
    open(S.studioScreen(game, { onBack: () => game.mainMenu() }));
  },
  options() { preview.title(); open(S.optionsScreen(game, { onBack: () => game.mainMenu() })); },
  howTo() { preview.title(); open(S.howToScreen(game, { onBack: () => game.mainMenu() })); },
  selectFighter(opts) { selectFlow(opts); },
};

/** Choosing who fights, by mode, then off to the fight. */
function selectFlow({ mode }) {
  p1.usePad(null);
  // (Anyone newly met has their portrait taken now.)
  for (const c of CAST) if (isUnlocked(c, save.clears)) takePortrait(c);
  const training = mode === 'training';
  const versus = mode === 'versus';
  if (versus) versusStart(); else versusEnd();
  // In Versus, every keyboard and controller steers the picking (main.js: step).
  const show = (s) => { s.vs = versus; open(s); };
  const who = (n) => (!versus ? '' : n === 1 ? 'Player one: pick on the keyboard or a controller. '
    : 'Player two: pick on yours (pick for both on one, and player two gets the other). ');

  const back = () => game.mainMenu();
  const pickYou = () => { versusUnpick(); if (vs) vs.oneFrom = null; show(S.selectScreen(game, {
    title: mode === 'arcade' ? 'Arcade' : versus ? 'Player 1' : training ? 'Training · You' : 'Quick Fight · You',
    startId: save.fighter,
    costumeFor: () => costumeFor(true),
    note: mode === 'arcade' ? 'Eight fights, the last one hard. ' : who(1),
    onBack: back,
    onPick: (you) => {
      // What picked it is player one's (a click: the keyboard).
      if (vs) vs.oneFrom = vs.from ?? vs.devices.get('keys');
      save.fighter = you.id;
      game.persist();
      if (mode === 'arcade') startArcade(you);
      else pickFoe(you);
    },
  })); };
  /**
   * What picked player two's fighter is theirs. If it is what player one picked on (one picking for
   * both), player two gets the other: another controller, or the keyboard, or (player one on the
   * keyboard and no controller) half of it each.
   */
  const claimTwo = () => {
    // (Only a controller someone has used: not every device that says it is one is.)
    const live = livePads(), one = vs.oneFrom, pads = [...vs.devices.values()].filter((d) => live.includes(d.index));
    let two = vs.from ?? vs.devices.get('keys');
    if (two === one) two = pads.find((d) => d !== one) ?? (one.keys ? null : vs.devices.get('keys'));
    if (two) { vs.one = one; vs.two = two; vs.split = false; }
    else { vs.one = createKeysPlayer('left'); vs.two = createKeysPlayer('right'); vs.split = true; }
  };
  const pickFoe = (you) => { versusUnpick(); show(S.selectScreen(game, {
    title: versus ? 'Player 2' : training ? 'Training · With' : 'Quick Fight · Against',
    player: mode === 'versus' ? 'p2' : 'p1',
    startId: game.lastFoe ?? CAST.filter((c) => isUnlocked(c, save.clears)).find((c, i, list) => list[i - 1]?.id === you.id)?.id ?? CAST[0].id,
    costumeFor: () => costumeFor(false),
    note: who(2),
    onBack: pickYou,
    onPick: (foe) => { game.lastFoe = foe.id; if (vs) claimTwo(); pickArena(you, foe); },
  })); };
  const pickArena = (you, foe) => show(S.arenaScreen(game, {
    player: versus ? 'both' : 'p1',
    note: vs?.two ? `Player one on ${versusOn(vs.one)}. Player two on ${versusOn(vs.two)}.` : '',
    onBack: () => pickFoe(you),
    onPick: (arenaId) => startFight({
      mode,
      sides: [
        { def: you, costume: costumeFor(true), finish: save.wear.finishes, control: 'p1' },
        { def: foe, costume: 'own', finish: mode === 'versus' ? save.wear.finishes : CPU_FINISHES[foe.id], control: mode === 'versus' ? 'p2' : 'cpu' },
      ],
      arena: arenaId,
    }),
  }));
  pickYou();
}

// ———————————————————————————————————————————————— arcade

let arcade = null;
/** How many fights an Arcade run is before the last. */
const ARCADE_FOES = 7;
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function startArcade(you) {
  // Seven of the others, then whoever has been drawing them.
  const others = shuffle(CAST.filter((c) => c.id !== you.id && !c.boss && isUnlocked(c, save.clears)).map((c) => c.id)).slice(0, ARCADE_FOES);
  const ladder = you.boss ? others : [...others, 'sensei'];
  arcade = { you: you.id, ladder, at: 0, earned: 0 };
  nextArcade();
}
function nextArcade() {
  const you = castById(arcade.you), foe = castById(arcade.ladder[arcade.at]);
  const last = arcade.at === arcade.ladder.length - 1;
  startFight({
    mode: 'arcade',
    sides: [
      { def: you, costume: costumeFor(true), finish: save.wear.finishes, control: 'p1' },
      { def: foe, costume: 'own', finish: CPU_FINISHES[foe.id], control: 'cpu' },
    ],
    arena: last ? 'page' : ARENAS[arcade.at % 4].id,
    card: S.ladderCard(game, { at: arcade.at, total: arcade.ladder.length, foe }),
  });
}

// ———————————————————————————————————————————————— the fight

let fight = null;
let paused = false;

function leaveFight() {
  if (!fight) return;
  for (const f of fight.fighters) roster.release(f);
  for (const t of fight.streaks.flat()) t.dispose();
  for (const f of fight.fighters) f.training = false;
  ink.clear();
  host.classList.remove('flash');
  hud.show(false);
  hud.banner(null);
  hud.prompt(null);
  fight = null;
  paused = false;
  stage.shake = 0;
}

const frames = (n) => new Promise((resolve) => { const step = () => (n-- <= 0 ? resolve() : requestAnimationFrame(step)); step(); });

/** Builds the fighters (behind "Inking…" if any is new) and starts the match. */
async function startFight(cfg) {
  open(null);
  ink.turn();
  sound.page();
  preview.clear();
  leaveFight();
  ink.turn();
  const needsBuild = cfg.sides.some((s) => !roster.has(s.def)) || (cfg.sides[0].def.id === cfg.sides[1].def.id);
  hud.show(true);
  const training = cfg.mode === 'training', rounds = training ? 1 : save.settings.rounds;
  hud.setup(cfg.sides.map((s) => ({ def: s.def })), rounds);
  if (cfg.card) hud.banner(cfg.card, { time: 99 });
  if (needsBuild) { inking.classList.add('on'); await frames(3); }
  useArena(cfg.arena);
  sound.music(arena.def.id);
  const fighters = cfg.sides.map((s) => roster.fighter(s.def, s.costume));
  for (const f of fighters) takePortrait(f.def, f);
  inking.classList.remove('on');
  for (const f of fighters) { stage.scene.add(f.root); f.training = training; }
  const level = DIFFICULTIES[save.settings.difficulty];
  const sides = cfg.sides.map((s, i) => ({ ...s, brain: s.control === 'cpu' ? createBrain(fighters[i], level) : null }));
  // (Two to a fighter: a move can strike with two limbs.)
  const streaks = fighters.map(() => [0, 1].map(() => createStreak(GFX, page, stage.scene)));
  fight = { cfg, sides, fighters, streaks, training, dummy: 0, combo: [0, 0], hitstop: 0, time: 0, closeness: 0, over: false };
  fight.match = createMatch(fighters, {
    rounds, time: training ? 0 : save.settings.time,
    finishes: sides.map((s) => s.finish), cpu: sides.map((s) => s.control === 'cpu'),
    emit: onEvent,
  });
  fight.match.training = training;
  hud.setup(fighters, rounds, cfg.mode === 'versus' ? ['Player 1', 'Player 2'] : ['', ''], fighters.map((f) => portrait(f.def, 'face')));
  fight.match.start();
  cam.reset();
  cam.close = 0;
  cam.focus = null;
  for (let i = 0; i < 2; i++) { for (const f of fighters) f.pose(0); }
  cam.frame(fighters[0], fighters[1], 0, true);
}

const human = (i) => fight && fight.sides[i].control !== 'cpu';
const sideOf = (f) => fight.fighters.indexOf(f);

function popAt(f, text) {
  const at = toScreen(f.x, 2.05, f.z);
  if (!at.behind) hud.pop(text, at.x, at.y);
}
/** Where on the screen a blow landed (`at`, in the world), and how big a meter is there. */
function onPage(at) {
  const p = toScreen(at.x, at.y, at.z), up = toScreen(at.x, at.y + 1, at.z);
  return { ...p, meter: Math.abs(p.y - up.y) || 100 };
}
/** The mark a blow leaves on the page: its burst, and what it sounded like. */
function mark(d, word, size = 0.2) {
  const p = onPage(d.at);
  if (p.behind) return;
  const mine = human(sideOf(d.a)) && fight.cfg.mode !== 'versus' ? save.wear.impacts : 'burst';
  ink.impact(p.x, p.y, word === 'block' ? 'star' : mine, p.meter * size);
  if (word) ink.word(word, p.x, p.y, Math.min(110, p.meter * size * 1.25));
}
/** The whole page turned negative, for `ms`. */
let flashing = 0;
function flash(ms) {
  if (!save.settings.flashes) return;
  host.classList.add('flash');
  clearTimeout(flashing);
  flashing = setTimeout(() => host.classList.remove('flash'), ms);
}
/** A blow that got through: whose, what it is called, and how many in a row. */
function tell(d) {
  const i = sideOf(d.a), def = d.a.move?.def;
  fight.combo[i] = d.a.combo > 1 ? fight.combo[i] + d.damage : d.damage;
  hud.combo(i, d.a.combo, fight.combo[i]);
  if (def) hud.caption(i, def.name, def.from);
}

function shake(amount) { if (save.settings.shake) stage.shake = Math.max(stage.shake, amount); }

function rumble(f, strong, weak, duration) {
  const i = sideOf(f);
  const c = fight.sides[i].control;
  if (c === 'p1') (vs?.one ?? p1).rumble({ strong, weak, duration });
  else if (c === 'p2') vs?.two?.rumble({ strong, weak, duration });
}

/** What the match says happened: the sound, the ink, the words. */
function onEvent(name, d) {
  if (!fight) return;
  const m = fight.match;
  switch (name) {
    case 'intro': hud.banner(`${fight.fighters[0].def.name}<small>versus ${fight.fighters[1].def.name}</small>`, { time: 2 }); break;
    case 'ready':
      hud.banner(d.last ? 'Final Round' : `Round ${d.round}`, { time: 1.4 });
      // Back to their marks: the camera with them, player one on the left again.
      if (d.round > 1) cam.frame(fight.fighters[0], fight.fighters[1], 0, true);
      break;
    case 'fight': hud.banner('Fight!', { tone: 'burst', time: 0.8 }); sound.bell(); break;
    case 'swing': case 'kick': {
      const def = d.move?.def;
      if (/[FK]$/.test(def?.hits[0].limb ?? '')) sound.kick(); else sound.swing(def?.heavy);
      if (def && fight.training && human(sideOf(d))) hud.caption(sideOf(d), def.name, def.from);
      break;
    }
    case 'dodge': sound.step(); break;
    case 'taunt': sound.taunt(); if (d.def.taunt?.attack === 'shiko') setTimeout(() => { if (!fight) return; sound.fall(); shake(0.06); const p = toScreen(d.x, 0.1, d.z); ink.word('stamp', p.x, p.y, 60); }, 900); break;
    case 'art':
      // The page is cut across, and everything waits for it.
      sound.art();
      ink.cutin(portraits.get(d.def.id)?.eyes, d.def.splash, sideOf(d) ? 1 : -1);
      fight.hitstop = 0.8;
      break;
    case 'spiritReady': sound.ready(); if (human(sideOf(d)) && !fight.training) popAt(d, 'Spirit full!'); break;
    case 'hit':
      sound.hit(d.heavy || d.art);
      mark(d, d.heavy || d.art ? 'heavy' : d.combo % 2 ? 'hit' : null, d.heavy ? 0.27 : 0.17);
      tell(d);
      fight.hitstop = d.heavy || d.art ? 0.1 : 0.055;
      shake(d.heavy ? 0.08 : 0.035);
      if (d.heavy || d.counter) { const p = onPage(d.at); ink.focus(p.x, p.y, 0.24, { count: 60 }); }
      if (d.counter) popAt(d.b, 'Counter!');
      rumble(d.b, d.heavy ? 0.8 : 0.4, 0.6, d.heavy ? 220 : 120);
      rumble(d.a, 0.1, 0.3, 80);
      break;
    case 'block':
      sound.guard(d.heavy);
      mark(d, 'block', 0.12);
      fight.hitstop = 0.035;
      rumble(d.b, 0.15, 0.4, 70);
      break;
    case 'parry':
      sound.parry();
      mark(d, 'parry', 0.17);
      fight.hitstop = 0.14;
      flash(60);
      popAt(d.b, 'Parry!');
      rumble(d.b, 0.2, 0.7, 120);
      break;
    case 'break':
      sound.thud();
      mark(d, 'break', 0.24);
      fight.hitstop = 0.07;
      shake(0.06);
      popAt(d.b, 'Guard break!');
      rumble(d.b, 0.6, 0.6, 180);
      break;
    case 'down': {
      sound.hit(true);
      mark(d, d.trip ? 'trip' : 'heavy', 0.3);
      tell(d);
      fallSoon(d.b, 450);
      const p = onPage(d.at);
      ink.focus(p.x, p.y, 0.4);
      fight.hitstop = 0.12;
      shake(0.1);
      if (d.counter) popAt(d.b, 'Counter!');
      rumble(d.b, 1, 0.8, 300);
      break;
    }
    case 'ko': {
      sound.ko();
      mark(d, 'ko', 0.4);
      tell(d);
      fallSoon(d.b, 1500);
      const p = onPage(d.at);
      ink.focus(p.x, p.y, 1.1, { count: 130, gap: 0.28 });
      flash(120);
      fight.hitstop = 0.18;
      shake(0.14);
      rumble(d.b, 1, 1, 450);
      break;
    }
    case 'roundKo': hud.banner('K.O.', { sub: d.perfect ? 'Perfect' : '', time: 2 }); break;
    case 'time': hud.banner('Time', { sub: d.winner === null ? 'A draw' : `${fight.fighters[d.winner].def.name} takes it`, time: 2 }); break;
    case 'finish': {
      hud.banner('K.O.', { sub: d.perfect ? 'Perfect' : '', time: 1.4 });
      if (human(d.winner)) {
        const who = fight.sides[d.winner].control;
        setTimeout(() => { if (fight?.match.phase === 'finish') hud.prompt(`Last Panel: ${finishById(d.panel).name} &nbsp;<kbd>${esc(game.label('heavy', who))}</kbd>`); }, 600);
      }
      break;
    }
    case 'lastPanel': hud.prompt(null); hud.banner(d.panel.name, { time: 1.6 }); break;
    case 'finishStrike': {
      sound.lastPanel();
      m.slow = SLOW.time * 1.3;
      const at = d.b.joint('head'), p = onPage(at);
      ink.focus(p.x, p.y, 1.4, { count: 150, gap: 0.26 });
      mark({ a: d.a, at }, 'ko', 0.45);
      flash(150);
      shake(0.1);
      break;
    }
    case 'finishFall': fallSoon(d.b, 500); break;
    case 'noFinish': hud.prompt(null); break;
    case 'over': fight.over = true; setTimeout(() => results(d.winner), 200); break;
    default: break;
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The thump of `f` reaching the floor, `ms` from now. */
function fallSoon(f, ms) {
  const of = fight;
  setTimeout(() => { if (fight !== of) return; sound.fall(); const p = toScreen(f.x, 0.2, f.z); ink.word('fall', p.x, p.y, 48); }, ms);
}

/** The match is over: pay out, and the screen for what next. */
function results(winner) {
  if (!fight) return;
  const { cfg, match } = fight;
  const mode = cfg.mode;
  const level = DIFFICULTIES[save.settings.difficulty];
  const lines = [];
  const news = [];
  const youWon = winner === 0;
  if (mode === 'versus') {
    lines.push(['A match played', PAY.versus]);
  } else {
    const won = match.results.filter((r) => r.winner === 0).length;
    const lost = match.results.filter((r) => r.winner === 1).length;
    const perfect = match.results.filter((r) => r.winner === 0 && r.perfect).length;
    if (won) lines.push([`Rounds won × ${won}`, Math.round(won * PAY.round * level.pay)]);
    if (lost) lines.push([`Rounds lost × ${lost}`, Math.round(lost * PAY.roundLost * level.pay)]);
    if (perfect) lines.push([`Perfect × ${perfect}`, Math.round(perfect * PAY.perfect * level.pay)]);
    if (youWon) lines.push(['The match', Math.round(PAY.match * level.pay)]);
    if (youWon && match.finishDone) lines.push([`Last Panel: ${finishById(match.finishDone).name}`, Math.round(PAY.finish * level.pay)]);
    save.record[youWon ? 'wins' : 'losses']++;
    if (youWon && match.finishDone) save.record.finishes++;
  }
  let total = lines.reduce((s, [, v]) => s + v, 0);
  const options = [];
  let title = mode === 'versus' ? `Player ${winner + 1} wins` : youWon ? 'You win' : 'You lose';
  let tone = mode === 'versus' ? '' : youWon ? 'gold' : 'blood';
  const again = () => startFight(cfg);
  const change = () => selectFlow({ mode });
  const menu = () => { arcade = null; game.mainMenu(); };
  // Off to spend it, between Arcade fights; back to the results after.
  const studioNow = () => { leaveFight(); open(S.studioScreen(game, { onBack: () => { preview.title(); open(shown); } })); };
  if (mode === 'arcade') {
    if (youWon) {
      arcade.at++;
      if (arcade.at >= arcade.ladder.length) {
        const bonus = Math.round(PAY.arcade * level.pay);
        lines.push(['Arcade cleared', bonus]);
        total += bonus;
        if (!save.cleared.includes(arcade.you)) save.cleared.push(arcade.you);
        save.clears++;
        title = 'Arcade cleared';
        // Who that lets in.
        for (const c of CAST.filter((c) => c.unlock === save.clears)) news.push(`${c.name}, ${c.title}, will fight for you now.`);
        const next = CAST.filter((c) => !isUnlocked(c, save.clears)).sort((a, b) => a.unlock - b.unlock)[0];
        if (next) news.push(`Clear it ${next.unlock - save.clears === 1 ? 'once more' : `${next.unlock - save.clears} more times`} to meet someone new.`);
        options.push({ label: 'Main Menu', pick: menu });
      } else {
        options.push({ label: `Next: ${castById(arcade.ladder[arcade.at]).name} (${arcade.at + 1}/${arcade.ladder.length})`, pick: () => nextArcade() });
        options.push({ label: 'The Studio', pick: studioNow });
        options.push({ label: 'Quit Arcade', pick: menu });
      }
    } else {
      options.push({ label: 'Continue', pick: () => nextArcade() });
      options.push({ label: 'The Studio', pick: studioNow });
      options.push({ label: 'Give Up', pick: menu });
    }
  } else {
    options.push({ label: 'Rematch', pick: again });
    options.push({ label: 'Change Fighters', pick: change });
    options.push({ label: 'Main Menu', pick: menu });
  }
  save.ink += total;
  game.persist();
  // What the ink will now buy.
  const can = S.affordable(save);
  if (can) news.push(can);
  // The fighters stay behind the results, the winner crowing.
  const shown = S.resultsScreen(game, { title, tone, lines, total, news, options });
  hud.show(false);
  open(shown);
}

// ———————————————————————————————————————————————— pausing

/** What a training partner does. */
const DUMMY = ['Stands there', 'Guards', 'Dodges', 'Fights back'];

function pause() {
  if (!fight || fight.over || paused) return;
  paused = true;
  const side = fight.sides[0];
  open(S.pauseScreen(game, {
    def: side.def, finishId: side.finish,
    dummy: fight.training ? { get name() { return DUMMY[fight.dummy]; }, turn(by) { fight.dummy = (fight.dummy + by + DUMMY.length) % DUMMY.length; } } : null,
    onResume: () => { paused = false; open(null); },
    onRestart: () => { paused = false; startFight(fight.cfg); },
    onQuit: () => { paused = false; arcade = null; game.mainMenu(); },
  }));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.querySelector('#touch [data-press="pause"]')?.addEventListener('click', () => pause());

// ———————————————————————————————————————————————— the loop

const none = () => ({ mx: 0, mz: 0, light: false, heavy: false, kick: false, art: false, dodge: false, taunt: false, block: false });
let time = 0;

/** How long the game's own work takes a frame, in milliseconds (a running average). */
const perf = { ms: 0, dt: 0 };
function frame(dt) {
  const t0 = performance.now();
  step(dt);
  perf.ms += (performance.now() - t0 - perf.ms) * 0.05;
  perf.dt += (dt - perf.dt) * 0.05;
}

function step(dt) {
  time += dt;
  const yaw = stage.view.yaw;
  p1.poll(dt, yaw);
  // (Which controllers are being used: a device that only says it is one is never handed a player.)
  livePads();
  versusPoll(dt, yaw);
  if (p1.has('mute')) sound.toggleMute();

  // The menus, steered by whoever they listen to.
  let menuTook = false;
  if (screen) {
    menuTook = true;
    // A press that opens another screen is spent on it: the one it opens hears nothing till next frame
    // (or player two's pick in Versus would pick the arena too, the same button still down).
    const shown = screen, still = () => screen === shown;
    if (vs && screen.vs) {
      // Versus picks: any keyboard or controller steers, and the one that picks is that player's (vs.from).
      for (const d of vs.devices.values()) {
        vs.from = d;
        for (const n of d.nav) if (still()) screen.nav(n);
        for (const p of d.presses) if (!still() || screen.press(p)) break;
        if (!still()) break;
      }
      vs.from = null;
      // Escape backs out, whoever's screen it is.
      if (still() && p1.has('back')) screen.press('back');
    } else {
      for (const d of p1.nav) if (still()) screen.nav(d);
      for (const p of p1.presses) if (!still() || screen.press(p)) break;
    }
  }

  if (fight) updateFight(dt, menuTook);
  else preview.update(dt);
  ink.update(paused ? 0 : dt);
  page.update(time, host.clientWidth, host.clientHeight, stage.renderer.getPixelRatio());
  stage.shake *= Math.exp(-dt * 14);
}

/** A training partner that does one thing (DUMMY). */
function partner(f, foe, dt) {
  const out = none();
  if (fight.dummy === 1) out.block = true;
  if (fight.dummy === 2 && foe.state === 'attack' && f.state === 'idle' && foe.move.t < foe.move.def.hits[0].from) {
    fight.sway = (fight.sway ?? 0) + dt;
    if (fight.sway > 0.05) { fight.sway = 0; const side = Math.random() < 0.5 ? 1 : -1; out.dodge = true; out.mx = side * Math.cos(f.yaw); out.mz = -side * Math.sin(f.yaw); }
  }
  return out;
}

function updateFight(dt, menuTook) {
  const { match, fighters, sides, streaks } = fight;
  if (!menuTook && !paused && !screen && ['pause', 'moves'].some((k) => p1.has(k) || vs?.one?.has(k) || vs?.two?.has(k))) pause();
  if (p1.has('home')) cam.reset();

  if (!paused) {
    let scale = 1;
    if (fight.hitstop > 0) { fight.hitstop -= dt; scale = 0.04; }
    const gdtGuess = dt * scale * match.scale;
    const intents = sides.map((s, i) => {
      if (fight.over) return none();
      if (s.control === 'p1') return vs?.one ? vs.one.intent() : p1.intent();
      if (s.control === 'p2') return vs?.two ? vs.two.intent() : none();
      if (fight.training && fight.dummy < 3) return partner(fighters[i], fighters[1 - i], dt);
      return s.brain(gdtGuess, fighters[1 - i]);
    });
    const gdt = match.update(dt * scale, intents);
    if (fight.training) for (const f of fighters) { f.spirit = Math.max(f.spirit, human(sideOf(f)) && !f.art ? 100 : 0); if (f.lastHurt > 1.2) f.health = Math.min(f.maxHealth, f.health + dt * 120); }

    // Speed lines, behind fists and feet on their way.
    fighters.forEach((f, i) => {
      const m = f.move, w = m?.def.hits, going = save.settings.lines && (f.state === 'finish' || (f.state === 'attack' && m && m.t > w[0].from - 0.16 && m.t < w.at(-1).to + 0.03));
      const names = going ? Object.keys(f.limbs) : [];
      streaks[i].forEach((s, k) => { const l = f.limbs[names[k]]; if (l) s.push(l[1], gdt, /[FK]$/.test(names[k]) ? 0.075 : 0.055, stage.camera.position); else s.fade(dt, stage.camera.position); });
    });
  }

  // The camera: the player's turn and zoom over the framing; in close for a Last Panel.
  cam.steer(p1.view(dt));
  const close = ['finish', 'lastPanel'].includes(match.phase) || (match.phase === 'over' && match.finishDone) ? 1 : 0;
  fight.closeness += (close - fight.closeness) * (1 - Math.exp(-dt * 2.5));
  cam.close = fight.closeness;
  // The music heats with the fight: up as the health runs down, hottest in a deciding round and at its end.
  const low = Math.min(...fighters.map((f) => f.health / f.maxHealth));
  const deciding = match.wins.some((w) => w >= save.settings.rounds - 1);
  sound.intensity(['finish', 'lastPanel', 'over'].includes(match.phase) ? 1 : 0.35 + 0.45 * (1 - low) + (deciding ? 0.25 : 0));
  const [a, b] = fighters;
  cam.frame(a, b, dt);
  hud.update(match, dt);
  if (match.phase !== 'finish') hud.prompt(null);
}

// ———————————————————————————————————————————————— go

game.applySettings();

// The cast is drawn here, behind the loading screen, and each has a portrait taken (which has their shaders compiled
// and their meshes sent too): a figure takes a third of a second to make the first time, and in the menus that would
// hold the cursor.
{
  useArena(ARENAS[(save.record.wins + save.record.losses) % 4].id);
  const label = loading.querySelector('span');
  // (Those not yet met are made when they are: there is nothing to see of them till then.)
  const met = CAST.filter((c) => isUnlocked(c, save.clears));
  for (const [i, c] of met.entries()) {
    label.textContent = `Inking the cast: ${i + 1} of ${met.length}`;
    // (A frame between each, so the loading screen is drawn and stays alive.)
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
    takePortrait(c);
  }
}

open(S.titleScreen(game));
sound.music(MENU_MUSIC);
// The game's own loop, at most 60 frames a second: a faster screen gets no more work than a 60 Hz one.
{
  let last = null, due = 0;
  stage.renderer.setAnimationLoop((now) => {
    // (A millisecond early counts, so a screen at that rate draws every frame.)
    if (now < due - 1) return;
    due = Math.max(due + 1000 / 60, now - 1000 / 60);
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt);
    stage.look();
    stage.render();
  });
}
loading.classList.add('hidden');

// For tests and the curious.
globalThis.mangaman = { game, ink, page, portraits, MOVES, stage, useArena, perf, get fight() { return fight; }, roster, save, startFight, castById };
