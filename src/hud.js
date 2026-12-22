/**
 * The fight's screen: both fighters' health (what was just lost draining after
 * it, in screentone), guard, rounds won and Spirit, the clock, the big words ("Round 2", "Fight!", "K.O."), the
 * prompt for the Last Panel, and the little words that pop off a hit ("Counter", "Parry").
 */
const $ = (sel, root = document) => root.querySelector(sel);

export function createHud(root = document.getElementById('hud')) {
  const sides = ['.side.p1', '.side.p2'].map((s) => {
    const el = $(s, root);
    return { el, name: $('[data-name]', el), title: $('[data-title]', el), life: $('.life', el), now: $('.now', el), lag: $('.lag', el), guard: $('.guard', el), guardFill: $('.guard i', el), pips: $('.pips', el), lagValue: 1, shown: -1, face: $('.face', el) };
  });
  const spirits = ['.spirit.p1', '.spirit.p2'].map((s) => { const el = $(s, root); return { el, fill: $('.bar i', el), label: $('span', el) }; });
  const clock = $('#clock', root), round = $('#round', root), banner = $('#banner', root), prompt = $('#prompt', root);
  const captions = ['.caption.p1', '.caption.p2'].map((q) => $(q, root)), combos = ['.combo.p1', '.combo.p2'].map((q) => $(q, root));
  let bannerFor = 0, rounds = 2;

  const hud = {
    show(on) { root.classList.toggle('on', on); },

    /** A new match: the names, `need` rounds to win, and a small picture of each (`faces`). */
    setup(fighters, need, labels = ['', ''], faces = []) {
      rounds = need;
      fighters.forEach((f, i) => {
        const s = sides[i];
        s.name.textContent = f.def.name;
        s.title.textContent = labels[i] || f.def.title;
        s.lagValue = 1;
        s.pips.innerHTML = '<b></b>'.repeat(need);
        s.face.replaceChildren(...(faces[i] ? [faces[i]] : []));
        s.shown = -1;
      });
      hud.banner(null);
      hud.prompt(null);
    },

    /** Once a frame, from the match. */
    update(m, dt) {
      m.fighters.forEach((f, i) => {
        const s = sides[i];
        const v = Math.max(0, f.health / f.maxHealth);
        // The screentone catches up after a moment, the way it does.
        if (v > s.lagValue) s.lagValue = v;
        else if (f.lastHurt > 0.45) s.lagValue = Math.max(v, s.lagValue - dt * 0.6);
        s.now.style.width = `${(v * 100).toFixed(2)}%`;
        s.lag.style.width = `${(s.lagValue * 100).toFixed(2)}%`;
        s.life.classList.toggle('low', v < 0.25);
        s.guardFill.style.width = `${Math.max(0, f.guard).toFixed(1)}%`;
        s.guard.classList.toggle('broken', f.guard < 30);
        if (s.shown !== m.wins[i]) {
          s.shown = m.wins[i];
          [...s.pips.children].forEach((p, k) => p.classList.toggle('won', k < m.wins[i]));
        }
        const e = spirits[i];
        e.fill.style.width = `${f.spirit.toFixed(1)}%`;
        e.el.classList.toggle('full', f.spirit >= 100);
      });
      clock.textContent = m.clock > 0 && Number.isFinite(m.clock) && m.clock < 1e6 ? String(Math.ceil(m.clock)) : '∞';
      clock.classList.toggle('low', m.clock > 0 && m.clock <= 10 && m.phase === 'fight');
      round.textContent = m.training ? 'Training' : `Round ${m.round}`;
      if (bannerFor > 0) { bannerFor -= dt; if (bannerFor <= 0) banner.classList.remove('show'); }
    },

    /** The big words, for `time` seconds (or until changed); null clears them. */
    banner(text, { sub = '', tone = '', time = 1.4 } = {}) {
      if (!text) { banner.classList.remove('show'); bannerFor = 0; return; }
      banner.className = tone;
      banner.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
      void banner.offsetWidth;
      banner.classList.add('show');
      bannerFor = time;
    },

    /** The prompt under the fight (HTML), or null. */
    prompt(html) {
      if (!html) { prompt.classList.remove('show'); return; }
      prompt.innerHTML = html;
      prompt.classList.add('show');
    },

    /** What a move is called, and the art it comes from, on `side` (0, 1), for a moment. */
    caption(side, name, from) {
      const el = captions[side];
      el.innerHTML = `<b>${name}</b><small>${from}</small>`;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    },

    /** Blows landed without a rest: `n` of them, `total` health, on `side`. */
    combo(side, n, total) {
      const el = combos[side];
      if (n < 2) return;
      el.innerHTML = `<b>${n}</b> hits<small>${total}</small>`;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    },

    /** Little words off a hit, at screen point (x, y). */
    pop(text, x, y) {
      const el = document.createElement('div');
      el.className = 'pop';
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      root.appendChild(el);
      setTimeout(() => el.remove(), 950);
    },
  };
  return hud;
}
