/**
 * Every menu screen. Each is built from the game (main.js), shown with `game.open(screen)`, and
 * steered by `nav(dir)` and `press(name)` from whichever player it listens to (`screen.player`).
 * What each looks at in 3D behind it (a fighter, a costume, a Last Panel) it asks of `game.preview`.
 */
import { h, list, cycle, esc } from './ui.js';
import { CAST, COSTUMES, castById, isUnlocked } from './cast.js';
import { EVADES, FINISHES, IMPACTS, MOVES, finishById } from './moves.js';
import { ARENAS } from './arena.js';
import { DIFFICULTIES, GRAPHICS, LETTERING, buy, freshSave } from './save.js';

/** Each stance, and the art it is from. */
const STANCES = {
  karate: 'Karate · zenkutsu-dachi', taekwondo: 'Taekwondo · side stance', boxing: 'Boxing · orthodox', muaythai: 'Muay Thai · high guard', krav: 'Krav Maga · open hands', ginga: 'Capoeira · ginga',
  wingchun: 'Wing Chun · yi ji kim yeung ma', sumo: 'Sumo · shiko-dachi', jkd: 'Jeet Kune Do · on guard', tiger: 'Tiger kung fu · bow stance', crane: 'Crane kung fu · one leg', wrestling: 'Wrestling · square', taiji: 'Tai chi · ward-off',
};
const nameOf = (id) => MOVES[id].name;

const inkTag = (save) => h('span', { class: 'money' }, String(save.ink));
const kbd = (s) => `<kbd>${esc(s)}</kbd>`;
const meter = (v, most = 1.6, least = 0.6) => `<div class="meter"><i style="width:${Math.round(100 * Math.min(1, Math.max(0.05, (v - least) / (most - least))))}%"></i></div>`;
const isLocked = (game, def) => !isUnlocked(def, game.save.clears);
/** What it takes to meet a locked fighter. */
const toUnlock = (game, def) => { const n = def.unlock - game.save.clears; return n === 1 ? 'Clear the Arcade once more' : `Clear the Arcade ${n} more times`; };
/** Counts in words, for the title. */
const COUNT = { 9: 'Nine', 10: 'Ten', 11: 'Eleven', 12: 'Twelve', 13: 'Thirteen', 14: 'Fourteen', 15: 'Fifteen', 16: 'Sixteen', 17: 'Seventeen', 18: 'Eighteen', 19: 'Nineteen', 20: 'Twenty' };

/** The press-start screen. */
export function titleScreen(game) {
  const el = h('div', { class: 'screen title-screen' },
    h('div', { class: 'logo', html: 'Manga, <em>Man.</em>' }),
    h('div', { class: 'tag' }, `${COUNT[CAST.length] ?? CAST.length} fighters. ${COUNT[new Set(CAST.map((c) => c.stance)).size]} martial arts. No color, no weapons, no mercy.`),
    h('div', { class: 'press' }, game.touch ? 'Tap to begin' : `Press ${game.label('start')}`),
  );
  el.addEventListener('click', () => game.mainMenu());
  game.preview.title();
  return { el, nav() {}, press(name) { if (name === 'start' || name === 'tap') { game.sound.select(); game.mainMenu(); return true; } return false; } };
}

export function mainMenu(game) {
  const pads = game.pads().length;
  const menu = list([
    { label: 'Arcade', value: () => (game.save.clears ? `<b>${game.save.clears}</b> cleared` : 'Eight fights to win'), pick: () => game.selectFighter({ mode: 'arcade' }) },
    { label: 'Quick Fight', value: () => 'You against one', pick: () => game.selectFighter({ mode: 'quick' }) },
    { label: 'Versus', value: () => (game.pads().length ? 'Two players' : 'Two on one keyboard'), pick: () => game.selectFighter({ mode: 'versus' }) },
    { label: 'Training', value: () => 'Learn every move', pick: () => game.selectFighter({ mode: 'training' }) },
    { label: 'The Studio', value: () => 'Spend your ink', pick: () => game.studio() },
    { label: 'Options', pick: () => game.options() },
    { label: 'How to Play', pick: () => game.howTo() },
  ], { sound: game.sound, start: game.lastMain ?? 0, onFocus: (_, i) => { game.lastMain = i; } });
  const el = h('div', { class: 'screen main-menu' },
    h('div', { class: 'head' }, h('div', { class: 'logo', style: 'font-size:clamp(42px,7vw,84px)', html: 'Manga, <em>Man.</em>' }), inkTag(game.save)),
    menu.el,
    h('div', { class: 'foot', html: `${kbd(game.label('start'))} choose · ${kbd(game.label('back'))} back${pads ? ` · ${pads} controller${pads > 1 ? 's' : ''}` : ''} · Record ${game.save.record.wins}–${game.save.record.losses}` }),
  );
  return { el, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); game.title(); return true; } return menu.press(name); }, refresh: menu.refresh };
}

/**
 * The fighters, three by three, and the one under the cursor shown big. `player` is who picks:
 * 'p1' or 'p2'. `onPick(def)`; `onBack()`.
 */
export function selectScreen(game, { title, player = 'p1', startId, onPick, onBack, costumeFor, note = '' }) {
  let index = Math.max(0, CAST.findIndex((c) => c.id === startId));
  const cards = CAST.map((c, i) => {
    const card = h('div', { class: 'who-card', 'data-kanji': isLocked(game, c) ? '？' : c.kanji },
      isLocked(game, c) ? null : game.portrait(c, 'card'),
      h('b', {}, isLocked(game, c) ? '???' : c.name), h('small', {}, isLocked(game, c) ? `Clear the Arcade ×${c.unlock}` : c.title));
    card.addEventListener('pointerenter', () => { index = i; draw(); });
    card.addEventListener('click', () => { index = i; draw(); pick(); });
    return card;
  });
  const info = h('div', { class: 'card side-panel' });
  function draw() {
    cards.forEach((c, i) => {
      c.classList.toggle(player === 'p2' ? 'p2focus' : 'focus', i === index);
      c.classList.toggle('locked', isLocked(game, CAST[i]));
      c.classList.toggle('done', game.save.cleared.includes(CAST[i].id));
    });
    const c = CAST[index];
    if (isLocked(game, c)) {
      info.innerHTML = `<h2>???</h2><h3>Locked</h3><p>${c.boss ? 'Whoever has been drawing all this. ' : ''}${toUnlock(game, c)}, with anyone, to meet them.</p>`;
      game.preview.none();
      return;
    }
    info.innerHTML = `<h2>${esc(c.name)}</h2><h3>${esc(c.title)}</h3><p>${esc(c.blurb)}</p>
      <div class="stats">
        <span>Health</span>${meter(c.health / 100, 1.4, 0.8)}
        <span>Speed</span>${meter(c.speed, 1.2, 0.8)}
        <span>Power</span>${meter(c.power, 1.25, 0.85)}
        <span>Stance</span><div>${esc(STANCES[c.stance] ?? c.stance)}</div>
        <span>Strike</span><div>${c.chain.map(nameOf).join(' → ')}</div>
        <span>Heavy</span><div>${nameOf(c.heavy)}</div>
        <span>Kick</span><div>${nameOf(c.kick)}</div>
        <span>Evade</span><div>${EVADES[c.evade].name}</div>
        <span>Splash</span><div>${c.art.map(nameOf).join(' → ')}</div>
      </div>`;
    game.preview.fighter(c, costumeFor(c));
  }
  function pick() {
    const c = CAST[index];
    if (isLocked(game, c)) { game.sound.nope(); return; }
    game.sound.select();
    onPick(c);
  }
  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'title' }, title), player === 'p1' ? inkTag(game.save) : h('span', { class: 'who2' }, 'Player 2')),
    h('div', { class: 'cols' }, h('div', { class: 'grid' }, cards), info),
    h('div', { class: 'foot', html: `${note}${kbd(game.label('start', player))} pick · ${kbd(game.label('back', player))} back` }),
  );
  draw();
  return {
    el, player,
    nav(dir) {
      // (As many to a row as the grid shows.)
      const cols = getComputedStyle(cards[0].parentElement).gridTemplateColumns.split(' ').length || 4, n = CAST.length;
      if (dir === 'left') index = (index + n - 1) % n;
      if (dir === 'right') index = (index + 1) % n;
      if (dir === 'up') index = (index + n - cols) % n;
      if (dir === 'down') index = (index + cols) % n;
      game.sound.move();
      draw();
    },
    press(name) {
      if (name === 'start') { pick(); return true; }
      if (name === 'back') { game.sound.back(); onBack(); return true; }
      return false;
    },
  };
}

export function arenaScreen(game, { onPick, onBack, player = 'p1', note = '' }) {
  const choices = [...ARENAS, { id: 'random', name: 'Random', blurb: 'Wherever the story goes.' }];
  const info = h('div', { class: 'card side-panel' });
  const focus = (a) => {
    info.innerHTML = `<h2>${esc(a.name)}</h2>${a.kanji ? `<h3 class="jp">${a.kanji}</h3>` : ''}<p>${esc(a.blurb)}</p>`;
    game.preview.arena(a.id === 'random' ? null : a.id);
  };
  const menu = list(choices.map((a) => ({ label: a.name, pick: () => onPick(a.id === 'random' ? ARENAS[Math.floor(Math.random() * ARENAS.length)].id : a.id) })),
    { sound: game.sound, start: game.lastArena ?? 0, onFocus: (it, i) => { game.lastArena = i; focus(choices[i]); } });
  focus(choices[menu.index]);
  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'title' }, 'Where'), inkTag(game.save)),
    h('div', { class: 'cols' }, menu.el, info),
    h('div', { class: 'foot', html: `${esc(note)}${note ? ' ' : ''}${kbd(game.label('start', player))} fight · ${kbd(game.label('back', player))} back` }),
  );
  return { el, player, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); onBack(); return true; } return menu.press(name); } };
}

/** The Studio's shelves: what is sold (save.js keeps each kind under its `id`). */
const TABS = [
  { id: 'costumes', name: 'Costumes', goods: COSTUMES },
  { id: 'impacts', name: 'Impacts', goods: IMPACTS },
  { id: 'finishes', name: 'Last Panels', goods: FINISHES },
];

/** The Studio: buy and wear costumes, impacts and Last Panels. */
export function studioScreen(game, { onBack }) {
  const save = game.save;
  let tab = game.lastTab ?? 0, menu = null;
  const tabsEl = h('div', { class: 'tabs' }), shop = h('div', { class: 'shop' }), info = h('div', { class: 'card side-panel' }), money = inkTag(save);
  const owned = (kind, g) => save.owned[kind].includes(g.id), worn = (kind, g) => save.wear[kind] === g.id;

  function show(g) {
    const kind = TABS[tab].id;
    const state = worn(kind, g) ? 'In use' : owned(kind, g) ? `Yours · ${kbd(game.label('start'))} to use` : save.ink >= g.cost ? `${g.cost} ink · ${kbd(game.label('start'))} to buy` : `${g.cost} ink · ${g.cost - save.ink} more to go`;
    info.innerHTML = `<h2>${esc(g.name)}</h2><p>${esc(g.blurb)}</p>${g.steps ? `<p>${g.steps.map((s) => (s.bow ? 'A bow' : Object.values(MOVES).find((m) => m.attack === s.attack)?.name ?? '')).join(' → ')}</p>` : ''}<p>${state}</p>`;
    game.preview[kind](g.id);
  }

  function build() {
    game.lastTab = tab;
    const { id: kind, goods } = TABS[tab];
    tabsEl.replaceChildren(h('span', { class: 'kb', html: kbd(game.label('tabL')) }),
      ...TABS.map((t, i) => h('button', { class: i === tab ? 'on' : '', onclick: () => { tab = i; game.sound.move(); build(); } }, t.name)),
      h('span', { class: 'kb', html: kbd(game.label('tabR')) }));
    menu = list(goods.map((g) => ({
      label: esc(g.name),
      value: () => (worn(kind, g) ? '<b>In use</b>' : owned(kind, g) ? 'owned' : `<span class="price${save.ink < g.cost ? ' short' : ''}">${g.cost}</span>`),
      pick: () => {
        if (!owned(kind, g)) {
          if (!buy(save, kind, g.id, g.cost)) { game.sound.nope(); return; }
          game.sound.buy();
        }
        save.wear[kind] = g.id;
        game.persist();
        money.textContent = String(save.ink);
        menu.refresh();
        show(g);
      },
    })), { sound: game.sound, start: Math.max(0, goods.findIndex((g) => worn(kind, g))), onFocus: (_, i) => show(goods[i]) });
    shop.replaceChildren(menu.el);
    show(goods[menu.index]);
  }
  build();

  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'title' }, 'The Studio'), money),
    tabsEl,
    h('div', { class: 'cols' }, shop, info),
    h('div', { class: 'foot', html: `${kbd(game.label('start'))} buy / use · ← → change shelf · ${kbd(game.label('back'))} back` }),
  );
  const turn = (by) => { tab = (tab + by + TABS.length) % TABS.length; game.sound.move(); build(); };
  return {
    el,
    nav(dir) { if (dir === 'left') turn(-1); else if (dir === 'right') turn(1); else menu.nav(dir); },
    press(name) {
      if (name === 'back') { game.sound.back(); onBack(); return true; }
      if (name === 'tabL') { turn(-1); return true; }
      if (name === 'tabR') { turn(1); return true; }
      return menu.press(name);
    },
  };
}

export function optionsScreen(game, { onBack }) {
  const s = game.save.settings;
  const set = () => { game.persist(); game.applySettings(); };
  const times = [30, 45, 60, 99, 0];
  const levels = Object.keys(DIFFICULTIES);
  let erase = 0;
  const pct = (v) => `<b>${Math.round(v * 100)}%</b>`;
  const step = (k, by) => { s[k] = Math.round(Math.min(1, Math.max(0, s[k] + by)) * 10) / 10; set(); };
  const menu = list([
    { label: 'Difficulty', value: () => `<b>${DIFFICULTIES[s.difficulty].name}</b> · pays ×${DIFFICULTIES[s.difficulty].pay}`, left: () => { s.difficulty = cycle(levels, s.difficulty, -1); set(); }, right: () => { s.difficulty = cycle(levels, s.difficulty, 1); set(); } },
    { label: 'Rounds to Win', value: () => `<b>${s.rounds}</b>`, left: () => { s.rounds = cycle([1, 2, 3], s.rounds, -1); set(); }, right: () => { s.rounds = cycle([1, 2, 3], s.rounds, 1); set(); } },
    { label: 'Round Time', value: () => `<b>${s.time ? `${s.time}s` : 'None'}</b>`, left: () => { s.time = cycle(times, s.time, -1); set(); }, right: () => { s.time = cycle(times, s.time, 1); set(); } },
    { label: 'Music Volume', value: () => pct(s.music), left: () => step('music', -0.1), right: () => step('music', 0.1) },
    { label: 'Effects Volume', value: () => pct(s.sfx), left: () => step('sfx', -0.1), right: () => step('sfx', 0.1) },
    { label: 'Screen Shake', value: () => `<b>${s.shake ? 'On' : 'Off'}</b>`, left: () => { s.shake = !s.shake; set(); }, right: () => { s.shake = !s.shake; set(); } },
    { label: 'Speed Lines', value: () => `<b>${s.lines ? 'On' : 'Off'}</b>`, left: () => { s.lines = !s.lines; set(); }, right: () => { s.lines = !s.lines; set(); } },
    { label: 'KO Flashes', value: () => `<b>${s.flashes ? 'On' : 'Off'}</b>`, left: () => { s.flashes = !s.flashes; set(); }, right: () => { s.flashes = !s.flashes; set(); } },
    { label: 'Sound Effects in', value: () => `<b>${LETTERING[s.lettering].name}</b>`, left: () => { s.lettering = cycle(Object.keys(LETTERING), s.lettering, -1); set(); }, right: () => { s.lettering = cycle(Object.keys(LETTERING), s.lettering, 1); set(); } },
    { label: 'Graphics', value: () => `<b>${GRAPHICS[s.graphics].name}</b>`, left: () => { s.graphics = cycle(Object.keys(GRAPHICS), s.graphics, -1); set(); }, right: () => { s.graphics = cycle(Object.keys(GRAPHICS), s.graphics, 1); set(); } },
    { label: () => (erase ? 'Really erase everything?' : 'Erase Save'), value: () => (erase ? `<b>${kbd(game.label('start'))} again to erase</b>` : 'Ink, costumes, record'), pick: () => {
      if (!erase) { erase = 1; return; }
      erase = 0;
      Object.assign(game.save, freshSave());
      game.persist(); game.applySettings();
      game.sound.back();
    } },
    { label: 'Back', pick: () => onBack() },
  ], { sound: game.sound, onFocus: () => { erase = 0; } });
  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'title' }, 'Options')),
    menu.el,
    h('div', { class: 'foot', html: `← → change · ${kbd(game.label('back'))} back` }),
  );
  return { el, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); onBack(); return true; } return menu.press(name); } };
}

/** What each button does, for the pad and the keys. */
function controlsTable(game) {
  const pad = (a) => kbd(game.padLabel(a));
  const rows = [
    ['Move', 'Left stick', 'WASD / arrows'],
    ['Strike (press again to chain on)', pad('light'), `${kbd('J')} or ${kbd('Z')}`],
    ['Heavy', pad('heavy'), `${kbd('K')} or ${kbd('X')}`],
    ['Rush: heavy, pushed toward them', `Toward + ${pad('heavy')}`, `Toward + ${kbd('K')}`],
    ['Kick (breaks a guard)', pad('kick'), `${kbd('L')} or ${kbd('V')}`],
    ['Long kick, low kick', `Toward or away + ${pad('kick')}`, `Toward or away + ${kbd('L')}`],
    ['Dodge (with a direction to sidestep)', pad('dodge'), kbd('Space')],
    ['Counter: strike out of a dodge', `${pad('dodge')} then ${pad('light')}`, `${kbd('Space')} then ${kbd('J')}`],
    ['Guard (hold)', `${pad('block')} or ${kbd(game.padLabel('rt'))}`, kbd('Shift')],
    ['Splash Page (when your Spirit is full)', pad('art'), kbd('U')],
    ['Taunt', pad('taunt'), kbd('T')],
    ['Camera: turn and tilt', 'Right stick', `${kbd('Q')} ${kbd('E')} · right-drag`],
    ['Camera: zoom', 'D-pad up / down', `${kbd('+')} ${kbd('−')} · wheel`],
    ['Camera: back to the fight', 'Right stick press', kbd('C')],
    ['Pause', pad('pause'), kbd('Esc')],
    ['Moves', pad('moves'), kbd('Tab')],
    ['Mute', '', kbd('M')],
  ];
  return `<table><tr><th></th><th>Controller</th><th>Keys</th></tr>${rows.map(([a, p, k]) => `<tr><td>${a}</td><td>${p}</td><td>${k}</td></tr>`).join('')}</table>`;
}

export function howToScreen(game, { onBack }) {
  const body = h('div', { class: 'help card', html: `
    <h2>The fight</h2>
    <p>Take their health to nothing to win a round; win enough rounds to win the match. If the clock runs out, whoever has more left takes the round.</p>
    <p><b>Strike</b> starts your chain; press it again as each one lands to run it on. <b>Heavy</b> is slow and hits hard, and knocks a fighter down if it catches them winding up (a counter). Push toward them with it for your <b>rush</b>.</p>
    <p>A <b>kick</b> goes straight through a guard. Push toward them for a longer one, or away for a low one: a sweep takes the legs from anybody not guarding.</p>
    <p><b>Guard</b> takes blows on your arms instead of your face, high or low as they come; they wear the guard down, and an empty guard breaks. Put it up just as the blow arrives and it is a <b>parry</b>: they are thrown off, open for you. A wrestler's double-leg goes under any guard, so get out of its way.</p>
    <p><b>Dodge</b> the way your art does it: slip, weave, esquiva, sprawl. Push sideways to go round a blow, or not at all to go back from it. For a moment in it, nothing touches you. Strike out of it for your <b>counter</b>.</p>
    <p>Landing blows, taking them and guarding fill your <b>Spirit</b>. Full, the Splash Page button lets go a run of moves no guard can stop.</p>
    <h2>The Last Panel</h2>
    <p>The blow that wins the match puts them on their knees. You have a moment: press <b>Heavy</b> for your Last Panel. Buy more in the Studio, or bow and let them up.</p>
    <h2>Ink</h2>
    <p>Rounds, matches, perfect rounds and Last Panels pay ink, more on harder difficulties. Spend it in the Studio on costumes, impacts and Last Panels.</p>
    <h2>Controls</h2>
    ${controlsTable(game)}` });
  const el = h('div', { class: 'screen' }, h('div', { class: 'head' }, h('h1', { class: 'title' }, 'How to Play')), body,
    h('div', { class: 'foot', html: `${kbd(game.label('back'))} back` }));
  return {
    el,
    nav(dir) { if (dir === 'up') el.scrollBy(0, -80); if (dir === 'down') el.scrollBy(0, 80); },
    press(name) { if (name === 'back' || name === 'start') { game.sound.back(); onBack(); return true; } return false; },
  };
}

/** A character's moves, with the buttons for them. */
export function moveList(game, def, finishId) {
  const k = (a) => kbd(game.label(a)), move = (id) => `<b>${nameOf(id)}</b> <i>${MOVES[id].from}</i>`, chain = (ids) => `<b>${ids.map(nameOf).join(' → ')}</b>`;
  const row = (keys, html) => `<dt>${keys}</dt><dd>${html}</dd>`;
  return `<dl class="moves">
    ${row(def.chain.map(() => k('light')).join(' '), chain(def.chain))}
    ${row(k('heavy'), move(def.heavy))}
    ${row(`toward ${k('heavy')}`, move(def.rush))}
    ${row(k('kick'), move(def.kick))}
    ${def.far !== def.kick ? row(`toward ${k('kick')}`, move(def.far)) : ''}
    ${def.low !== def.kick ? row(`away ${k('kick')}`, move(def.low)) : ''}
    ${row(k('dodge'), `<b>${EVADES[def.evade].name}</b> <i>${EVADES[def.evade].from}</i>`)}
    ${row(`${k('dodge')} ${k('light')}`, move(def.riposte))}
    ${row(k('block'), '<b>Guard</b>, or just as it lands, <b>Parry</b>')}
    ${row(k('art'), chain(def.art))}
    ${row(k('taunt'), '<b>Taunt</b>, for a little Spirit')}
    ${row(k('heavy'), `on the last knockout: <b>${esc(finishById(finishId).name)}</b>`)}
  </dl>`;
}

export function pauseScreen(game, { def, finishId, dummy = null, onResume, onQuit, onRestart }) {
  const moves = h('div', { class: 'card side-panel', html: `<h2>${esc(def.name)}</h2><h3>${esc(def.title)}</h3>${moveList(game, def, finishId)}` });
  const menu = list([
    { label: 'Resume', pick: onResume },
    ...(dummy ? [{ label: 'Partner', value: () => `<b>${dummy.name}</b>`, left: () => dummy.turn(-1), right: () => dummy.turn(1) }] : []),
    { label: 'Restart', pick: onRestart },
    { label: 'Reset Camera', pick: () => { game.resetCamera(); onResume(); } },
    { label: 'Quit to Menu', pick: onQuit },
  ], { sound: game.sound });
  const el = h('div', { class: 'screen' }, h('div', { class: 'head' }, h('h1', { class: 'title' }, 'Paused')), h('div', { class: 'cols' }, menu.el, moves));
  return { el, dim: true, nav: menu.nav, press(name) { if (name === 'back' || name === 'pause') { game.sound.back(); onResume(); return true; } return menu.press(name); } };
}

/** After a match: who won, what it paid, what is new, and where next. */
export function resultsScreen(game, { title, tone = '', lines = [], total = null, news = [], options }) {
  const earn = lines.length ? h('div', { class: 'earn', html: lines.map(([a, b]) => `<span>${esc(a)}</span><span>${b}</span>`).join('') + (total !== null ? `<span class="total">Ink</span><span class="total">${total}</span>` : '') }) : null;
  const menu = list(options.map((o) => ({ label: o.label, pick: o.pick })), { sound: game.sound });
  const el = h('div', { class: 'screen results' },
    h('div', { class: `big`, 'data-tone': tone }, title),
    earn,
    news.map((n) => h('div', { class: 'news' }, n)),
    h('div', { style: 'margin-top:16px' }, menu.el),
  );
  return { el, dim: true, nav: menu.nav, press: menu.press };
}

/** A line on the results when the ink now buys something new in the Studio, or null. */
export function affordable(save) {
  for (const { id, goods } of TABS) { const g = goods.find((x) => !save.owned[id].includes(x.id) && x.cost <= save.ink); if (g) return `Ink enough for ${g.name}`; }
  return null;
}

/** Before an Arcade fight: who is next, and how far there is to go. */
export function ladderCard(game, { at, total, foe }) {
  return `${esc(foe.name)}<small>Chapter ${at + 1} of ${total}${foe.boss ? ', the last' : ''}: ${esc(foe.title)}</small>`;
}

export { castById };
