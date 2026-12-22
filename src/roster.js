/**
 * The figures, built once and kept: each is built when first wanted and then handed out again; two of the same (a
 * mirror match) are two figures. A fighter is made fresh for every match round a kept one, in the costume it wears.
 */
import { buildBody, dress } from './cast.js';
import { createFighter } from './fighter.js';
import { shadeFigure } from './shade.js';

export function createRoster(GFX, page) {
  /** By character id: each { body, busy }. */
  const kept = new Map();
  let ratio = 1;
  return {
    /** Whether a figure for `def` is ready without building. */
    has: (def) => (kept.get(def.id) ?? []).some((k) => !k.busy),
    /** A fighter: `def` in costume `costume`. */
    fighter(def, costume = 'own') {
      const list = kept.get(def.id) ?? [];
      kept.set(def.id, list);
      let k = list.find((x) => !x.busy);
      if (!k) { k = { body: buildBody(GFX, def), busy: false }; list.push(k); }
      k.busy = true;
      dress(k.body, costume);
      k.body.setDrawing('manga', { pixelRatio: ratio });
      shadeFigure(GFX, page, k.body).update();
      return createFighter(GFX, def, k.body);
    },
    /** Done with fighter `f`: the figure back on the shelf. */
    release(f) {
      if (!f) return;
      f.root.parent?.remove(f.root);
      f.body.group.parent?.remove(f.body.group);
      for (const k of kept.get(f.def.id) ?? []) if (k.body === f.body) k.busy = false;
    },
    /** Device pixels to a CSS pixel, for the size of the figures' dots and strokes. */
    setRatio(r) { ratio = r; for (const list of kept.values()) for (const k of list) k.body.setDrawing('manga', { pixelRatio: r }); },
  };
}
