// Builds every character once, in every costume, to catch a design the figure refuses.
import * as GFX from 'madness-engine/gfx';
import { CAST, COSTUMES, buildBody, dress } from '../src/cast.js';
for (const c of CAST) {
  const t = performance.now();
  try { const b = buildBody(GFX, c); for (const k of COSTUMES) dress(b, k.id); console.log(c.id, 'ok', (performance.now() - t).toFixed(0), 'ms'); }
  catch (e) { console.log(c.id, 'FAILED', e.message); process.exitCode = 1; }
}
