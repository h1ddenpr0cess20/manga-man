/**
 * Every sound in the game, made on the spot (the engine's audio.js: no samples), and the music: the game's own
 * score (music.js), a piece for the menus and one for each arena, that grows as a fight heats up.
 */
import { createAudio } from 'madness-engine/audio';
import { createScore, PIECE_FOR } from './music.js';

const rand = (a, b) => a + Math.random() * (b - a);

export function createSound(settings) {
  let wanted = null, score = null, heat = 0;
  const audio = createAudio({
    storageKey: 'manga-man.muted',
    glue: true,
    volume: { music: settings.music, sfx: settings.sfx },
    onWake: () => { if (wanted) play(wanted); },
  });
  let playing = null;
  /** Plays the music for `where`: 'menu', or an arena's id. */
  function play(where) {
    wanted = where;
    if (!audio.ctx) return;
    score ??= createScore(audio.ctx, audio.music, audio.noise);
    const id = PIECE_FOR[where] ?? PIECE_FOR.menu;
    if (playing === id && score.playing) return;
    score.start(id);
    score.intensity(heat);
    playing = id;
  }

  const s = {
    audio,
    wake: () => audio.wake(),
    /** Plays the music for 'menu' or an arena (by id), unless it is already playing. */
    music: play,
    /** How hot the fight is, 0..1 (music.js: the parts that wait for it come in). */
    intensity(v) { heat = v; score?.intensity(v); },
    stopMusic() { wanted = null; playing = null; score?.stop(); },
    setVolume(which, v) { audio.setVolume(which, v); },
    toggleMute() { audio.setMuted(!audio.muted); return audio.muted; },

    /** A fist through the air: a short breath of cloth, lower and longer for a heavy. */
    swing(heavy = false) {
      const f = heavy ? 420 : 700;
      audio.burst({ length: heavy ? 0.24 : 0.13, type: 'bandpass', freq: f, q: 1.1, gain: heavy ? 0.34 : 0.22, sweep: f * 2.4 });
    },
    /** A leg going out: lower, and a snap of the trouser at the end of it. */
    kick() {
      audio.burst({ length: 0.2, type: 'bandpass', freq: 320, q: 1, gain: 0.3, sweep: 900 });
      audio.burst({ at: 0.13, length: 0.03, type: 'highpass', freq: 2600, gain: 0.16 });
    },
    /** Taken on the arms: a dull knock. */
    guard(heavy = false) {
      audio.tone({ freq: heavy ? 150 : 210, to: 90, length: 0.1, type: 'triangle', gain: 0.4 });
      audio.burst({ length: 0.05, type: 'bandpass', freq: heavy ? 700 : 1100, q: 1.4, gain: 0.5 });
    },
    /** A parry: a slap aside, and a high string struck. */
    parry() {
      audio.burst({ length: 0.05, type: 'highpass', freq: 2200, gain: 0.5 });
      audio.jingle([88, 95], { step: 0.05, type: 'triangle', length: 0.5, gain: 0.08 });
    },
    /** A blow landing: the smack, and the weight under it. */
    hit(heavy = false) {
      audio.burst({ length: heavy ? 0.13 : 0.07, type: 'bandpass', freq: heavy ? 1100 : rand(1500, 2000), q: 0.8, gain: heavy ? 0.8 : 0.6, sweep: 400 });
      audio.burst({ length: 0.02, type: 'highpass', freq: 3000, gain: 0.3 });
      audio.tone({ freq: heavy ? 105 : 150, to: 42, length: heavy ? 0.3 : 0.14, type: 'sine', gain: heavy ? 0.65 : 0.4 });
    },
    /** A kick landing, or a guard broken. */
    thud() {
      audio.tone({ freq: 95, to: 38, length: 0.24, type: 'sine', gain: 0.55 });
      audio.burst({ length: 0.08, type: 'lowpass', freq: 900, gain: 0.4 });
    },
    /** Someone hitting the floor. */
    fall() {
      audio.tone({ freq: 70, to: 30, length: 0.4, type: 'sine', gain: 0.5 });
      audio.burst({ at: 0.04, length: 0.25, type: 'lowpass', freq: 500, gain: 0.35 });
    },
    /** A footstep out of a dodge. */
    step() { audio.burst({ length: 0.07, type: 'lowpass', freq: 700, gain: 0.18 }); },
    /** The Splash Page let go: a pen dragged the width of it. */
    art() {
      audio.jingle([62, 69, 74, 81], { step: 0.05, type: 'sawtooth', length: 0.2, gain: 0.06 });
      audio.burst({ length: 0.5, type: 'bandpass', freq: 600, q: 0.8, gain: 0.3, sweep: 4000 });
    },
    /** The Spirit meter full. */
    ready() { audio.jingle([76, 83], { step: 0.07, type: 'triangle', length: 0.25, gain: 0.08 }); },
    /** The bell for a round. */
    bell() {
      for (const [r, g] of [[1, 0.22], [2.4, 0.12], [3.9, 0.06], [5.2, 0.04]]) audio.tone({ freq: 620 * r, length: 1.6, type: 'sine', gain: g });
    },
    /** A knockout: the bell twice, and the floor. */
    ko() {
      s.bell();
      audio.tone({ at: 0.25, freq: 620, length: 1.4, type: 'sine', gain: 0.2 });
      audio.tone({ freq: 55, to: 28, length: 0.9, type: 'sine', gain: 0.5 });
    },
    /** A Last Panel's blow: everything stops, and then it lands. */
    lastPanel() {
      audio.burst({ length: 0.55, type: 'bandpass', freq: 600, q: 1.4, gain: 0.5, sweep: 6000 });
      s.hit(true);
      audio.tone({ freq: 60, to: 30, length: 1.2, type: 'sine', gain: 0.5 });
    },
    /** The shout of a taunt. */
    taunt() { audio.tone({ freq: rand(180, 220), to: 140, length: 0.4, type: 'sawtooth', gain: 0.07, vibrato: 6 }); },
    /** A page turned. */
    page() { audio.burst({ length: 0.22, type: 'bandpass', freq: 1400, q: 0.6, gain: 0.22, sweep: 5200 }); },
    // The menus.
    move() { audio.tone({ freq: 880, length: 0.04, type: 'triangle', gain: 0.07 }); },
    select() { audio.jingle([72, 79], { step: 0.06, type: 'triangle', length: 0.12, gain: 0.1 }); },
    back() { audio.jingle([74, 67], { step: 0.06, type: 'triangle', length: 0.12, gain: 0.08 }); },
    buy() { audio.jingle([72, 76, 79, 84], { step: 0.06, type: 'square', length: 0.12, gain: 0.07 }); },
    nope() { audio.tone({ freq: 160, length: 0.2, type: 'square', gain: 0.08 }); },
    win() { audio.jingle([67, 72, 76, 79, 84], { step: 0.12, type: 'square', length: 0.24, gain: 0.08 }); },
    lose() { audio.jingle([67, 63, 60, 55], { step: 0.18, type: 'triangle', length: 0.4, gain: 0.1 }); },
  };
  return s;
}

/** The menus' music. */
export const MENU_MUSIC = 'menu';
