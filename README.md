# Manga, Man.

A one-on-one 3D fighting game drawn as a black-and-white manga, on the
[Madness Engine](https://github.com/h1ddenpr0cess20/madness-engine). The bare-handed sibling of *Swords, Man.*: no
weapons, thirteen martial arts, and nothing on the screen but ink, paper and dots.

```bash
npm install
npm run dev
```

`npm test` runs the tests, `npm run build` makes the site in `dist/`. `?renderer=webgl` forces WebGL 2, and `?lowres`
draws at one pixel to a CSS pixel.

## The fight

| | Keys | Controller |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Strike (press on to chain) | J | X |
| Heavy, or your rush when pushed toward them | K | Y |
| Kick; long pushed toward them, low pulled away | L | B |
| Dodge; strike out of it for a counter | Space | A |
| Guard, or parry just as it lands | Shift | RB or RT |
| Splash Page, when Spirit is full | U | LT |
| Taunt | T | LB |

A guard goes high or low as the blow does. A kick breaks it, and a double-leg takedown goes under it. The blow that wins
the match leaves them on their knees: press Heavy for your **Last Panel**.

## The cast

Every unarmed move the engine's figures know is somebody's (`test/data.test.js` checks it).

| Fighter | Art | Splash Page |
| --- | --- | --- |
| Ren Arashi | Karate | Hundredfold Storm: cross, shuto, knee, uppercut |
| Aya Tsukino | Taekwondo | Falling Moon: roundhouse, side kick, axe kick, spinning back kick |
| Dano Vega | Boxing | Closing Time: jab, cross, hook, uppercut |
| Chai Suthep | Muay Thai | Bangkok Thunder: teep, elbow, knee, heavy roundhouse |
| Noa Barak | Krav Maga | No Rules: groin kick, hammer fist, elbow, headbutt |
| Caio Luz | Capoeira | Roda do Trovão: meia lua, roundhouse, spinning back kick, meia lua |
| Mei Lin | Wing Chun | Butterfly Storm: chain punches, elbow, chain punches, 360 burst |
| Tetsu Oyama | Sumo | Mountain Moves: tsuppari, tsuppari, headbutt, double-leg |
| Vince Lo | Jeet Kune Do | The Interception: stop kick, straight lead, chain punches, spinning back kick |
| Old Man Hu | Tiger kung fu | Tiger Comes Down: tiger claw, sweep, tiger claw, superman punch |
| Shiori Hane | Crane kung fu | White Wing: crane beak, shuto, spinning back kick, axe kick |
| Bruno Kade | Wrestling | The Whole Ring: elbow, headbutt, uppercut, double-leg |
| The Author | Tai chi, and everyone else's | Final Draft: tiger claw, meia lua, chain punches, axe kick, uppercut |

Shiori, Bruno and the Author are met by clearing the Arcade. **Training** has a partner who stands, guards, dodges or
fights back, a full Spirit meter, and names each move and its art as you throw it. Ink earned in fights buys costumes, impacts and
Last Panels in **the Studio**.

## How it is drawn

- The fighters are the engine's anime figures in its `manga` drawing.
- `src/page.js` is the page they are printed on: materials for everything else that turn a gray into screentone, a shadow into
  hatching and an edge into a pen line, all fixed to the paper, in GLSL and WGSL.
- `src/sketch.js` builds scenery with its ink lines; `src/paint.js` paints the backdrops, floors and signs on canvases, in
  grays the page then screens; `src/arena.js` is the five places.
- `src/ink.js` draws on top: impacts, sound effects (Japanese, English or none), focus lines, the Splash Page cut-in.
- Every sound and the music are made in code (`src/sound.js`, `src/music.js`).

Tools: `tools/reach.mjs` (which moves land from where), `tools/splash.mjs` (Splash Pages), `tools/sim.mjs` (computer against
computer), `tools/fonts.py` (cuts the Japanese face down to the characters used; run it after adding any).

Fonts: Bangers, Comic Neue and Dela Gothic One, under the SIL Open Font License (`public/fonts`).
