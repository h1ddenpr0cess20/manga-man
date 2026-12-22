/**
 * The fight camera. On its own it frames both fighters from the side, the way a fighting game
 * does, from low down, as a manga does: it looks at the middle between them, stands off far enough to keep both in the picture,
 * and swings round with them as they circle (always the short way, so it never flips). The player
 * turns it, tilts it and zooms it on top of that (right stick, right-drag, Q/E, the wheel); those
 * turns are kept relative to the fighters, so a view chosen stays chosen as they move. C (or the
 * right stick pressed) puts it back.
 */
import { defineView } from 'madness-engine/view';
import { LENS } from 'madness-engine/stage';

export const FIGHT_VIEW = defineView({
  home: { yaw: 0, pitch: 0.08, zoom: 0.5 },
  limits: { pitch: [0.03, 1.3], zoom: [0.15, 2.2] },
});

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createFightCamera(stage) {
  const cam = {
    /** The player's own turn, tilt and zoom, over the automatic framing. */
    yaw: 0, pitch: 0.08, zoom: 1,
    /** Which side of the fighters' line the camera is on (+1 or −1), kept until they turn it round. */
    side: 1,
    /** A close look (a knockout, a Last Panel): how far in, 0..1. */
    close: 0,
    focus: null,

    reset() { cam.yaw = 0; cam.pitch = 0.08; cam.zoom = 1; },

    /** The player's change this frame (input.view(dt)). */
    steer({ turn, tilt, zoom }) {
      cam.yaw += turn;
      cam.pitch = Math.min(1.25, Math.max(0.03, cam.pitch + tilt));
      cam.zoom = Math.min(2.4, Math.max(0.45, cam.zoom * zoom));
    },

    /** Frames fighters `a` and `b`; `jump` cuts straight to it. */
    frame(a, b, dt, jump = false) {
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const dx = b.x - a.x, dz = b.z - a.z, sep = Math.hypot(dx, dz);
      // Square to the line between them, on whichever side the camera already is.
      const line = Math.atan2(dx, dz);
      const options = [line + Math.PI / 2, line - Math.PI / 2];
      const view = stage.view;
      const current = view.aim.yaw - cam.yaw;
      // On a cut to it (a round starting), the side that has `a` (player one) on the left, under their bar;
      // after that, whichever side it is already on, so it never swings across them.
      const near = jump ? 1 : Math.abs(wrap(options[0] - current)) <= Math.abs(wrap(options[1] - current)) ? 0 : 1;
      let yaw = options[near] + cam.yaw;
      // The short way round from where it is aiming.
      yaw = view.aim.yaw + wrap(yaw - view.aim.yaw);
      const distance = Math.max(4.15, sep * 1.15 + 2.8) * (1 - 0.1 * cam.close);
      const pitch = cam.pitch * (1 - 0.4 * cam.close);
      view.aim.yaw = yaw;
      view.aim.pitch = Math.min(1.25, Math.max(0.03, pitch));
      view.aim.zoom = (distance / LENS.distance) * cam.zoom;
      view.step(dt, jump);
      const k = jump ? 1 : 1 - Math.exp(-6 * dt);
      const fx = cam.focus ? cam.focus.x : mx, fz = cam.focus ? cam.focus.z : mz;
      stage.target.x += (fx - stage.target.x) * k;
      stage.target.y += (1.06 - 0.02 * cam.close - stage.target.y) * k;
      stage.target.z += (fz - stage.target.z) * k;
    },
  };
  return cam;
}
