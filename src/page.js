/**
 * The page everything is drawn on: the materials the world is inked with, in the hand the engine's manga figures are
 * drawn in (people/shonen/manga.js), so a wall and the fighter in front of it are one drawing. There is no light and no
 * color here, only paper, black, and what comes between them: screentone (dots, set in the page and not on the thing)
 * and hatching. Every material shares `page.uniforms`, set once a frame.
 *
 * - `tone`: flat shapes. How dark each is comes with the geometry (sketch.js): uv.x its gray, uv.y how far the light shades it.
 * - `painted(texture)`: the same from a picture painted in grays (paint.js): its blacks and whites stay, its grays are screened.
 * - `ink`: lines, drawn as ribbons as wide on the screen as a pen is, however far off they are.
 * - `hull`: the outline of round things, the back of a shell pushed out past them.
 * - `halo`, `shadow`: the white cut round a fighter that lifts them off the page, and their hatched shadow on the floor.
 * - `streaks`: speed lines along the path of a fist or a foot.
 * - `fall`: what comes down (petals, rain, spots of ink, scraps of paper).
 */

/** Paper, as the figures' white (linear); #f3f3f3 on the screen. */
export const PAPER = 0.90;
export const PAPER_CSS = '#f3f3f3';

const GLSL = `
uniform float uPixel; uniform float uBoil; uniform float uTime; uniform vec2 uView; uniform float uInvert;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const GLSL_F = `
vec4 page(float v) { float c = v * ${PAPER.toFixed(2)}; return vec4(vec3(OUTPUT_SRGB ? 1.055 * pow(c, 1.0 / 2.4) - 0.055 * step(0.0031308, c) : c), 1.0); }
// Gray g (0 black, 1 paper) as dots: solid at either end.
float screen(vec2 px, float g) {
  float cover = 1.0 - g; vec2 q = vec2(px.x + px.y, px.x - px.y) * 0.7071 / 4.0;
  float d = length(fract(q) - 0.5), r = sqrt(clamp(cover, 0.0, 1.0) / 3.14159);
  float v = smoothstep(r - 0.1, r + 0.1, d);
  return mix(1.0, v, smoothstep(0.03, 0.08, cover)) * (1.0 - smoothstep(0.82, 0.9, cover));
}
// The ink of a hatched shadow, 0..1: strokes side by side, wider the darker it is.
float hatch(vec2 px, float dark) {
  vec2 n = vec2(-0.616, 0.788); float s = dot(px, n) / 4.6, row = floor(s);
  float reach = (hash12(vec2(row, 7.0)) - 0.5) * 0.35, w = 0.6 * smoothstep(0.25, 0.95, dark + reach);
  return 1.0 - smoothstep(w - 0.13, w + 0.13, abs(fract(s) - 0.5) + 0.13);
}
`;
const WGSL = `
fn hash12(p: vec2f) -> f32 { var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
fn vnoise(p: vec2f) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2f(1.0, 0.0)), f.x), mix(hash12(i + vec2f(0.0, 1.0)), hash12(i + vec2f(1.0, 1.0)), f.x), f.y); }
fn page(v: f32) -> vec4f { let c = v * ${PAPER.toFixed(2)}; return vec4f(vec3f(select(c, 1.055 * pow(c, 1.0 / 2.4) - 0.055 * step(0.0031308, c), OUTPUT_SRGB)), 1.0); }
fn screen(px: vec2f, g: f32) -> f32 {
  let cover = 1.0 - g; let q = vec2f(px.x + px.y, px.x - px.y) * 0.7071 / 4.0;
  let d = length(fract(q) - 0.5); let r = sqrt(clamp(cover, 0.0, 1.0) / 3.14159);
  let v = smoothstep(r - 0.1, r + 0.1, d);
  return mix(1.0, v, smoothstep(0.03, 0.08, cover)) * (1.0 - smoothstep(0.82, 0.9, cover));
}
fn hatch(px: vec2f, dark: f32) -> f32 {
  let n = vec2f(-0.616, 0.788); let s = dot(px, n) / 4.6; let row = floor(s);
  let reach = (hash12(vec2f(row, 7.0)) - 0.5) * 0.35; let w = 0.6 * smoothstep(0.25, 0.95, dark + reach);
  return 1.0 - smoothstep(w - 0.13, w + 0.13, abs(fract(s) - 0.5) + 0.13);
}
fn at(p: vec4f) -> vec2f { return vec2f(p.x, -p.y) / material.uPixel; }
`;
// What passes between the two stages, the same for all of them.
const WGSL_V = `
struct V { @builtin(position) position: vec4f, @location(0) a: vec4f, @location(1) b: vec4f };
`;
const VARY = 'varying vec4 vA; varying vec4 vB;\n';

/** The light in the page: from over the reader's left shoulder, as the figures' is, but fixed to the world. */
const LIGHT = 'vec3(-0.46, 0.74, 0.49)';

/** Where a flat or painted thing is, for its fragments: a = (uv, how dark the light leaves it, how far off), b = world. */
const SOLID_VERTEX = {
  glsl: `${VARY}${GLSL}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * w;
  vec3 N = normalize(mat3(modelMatrix) * normal);
  vA = vec4(uv, 1.0 - smoothstep(-0.35, 0.45, dot(N, ${LIGHT})), -mv.z); vB = w;
  gl_Position = projectionMatrix * mv;
}`,
  wgsl: `${WGSL}${WGSL_V}
@vertex fn vs(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f) -> V {
  var o: V; let w = object.modelMatrix * vec4f(position, 1.0); let mv = object.viewMatrix * w;
  let N = normalize((object.modelMatrix * vec4f(normal, 0.0)).xyz);
  o.a = vec4f(uv, 1.0 - smoothstep(-0.35, 0.45, dot(N, ${LIGHT.replace('vec3', 'vec3f')})), -mv.z); o.b = w;
  o.position = object.projectionMatrix * mv; return o;
}`,
};

const TONE = {
  glsl: { vertex: SOLID_VERTEX.glsl, fragment: `${VARY}${GLSL}${GLSL_F}
void main() {
  vec2 px = gl_FragCoord.xy / uPixel;
  float v = screen(px, vA.x) * (1.0 - hatch(px, vA.z * 0.62) * vA.y);
  gl_FragColor = page(abs(uInvert - v));
}` },
  wgsl: `${SOLID_VERTEX.wgsl}
@fragment fn fs(i: V) -> @location(0) vec4f {
  let px = at(i.position); let v = screen(px, i.a.x) * (1.0 - hatch(px, i.a.z * 0.62) * i.a.y);
  return page(abs(material.uInvert - v));
}`,
};

const PAINTED = {
  glsl: { vertex: SOLID_VERTEX.glsl, fragment: `uniform sampler2D uData; uniform float uFade;
${VARY}${GLSL}${GLSL_F}
void main() {
  vec2 px = gl_FragCoord.xy / uPixel;
  float g = texture(uData, vA.xy).r;
  // (A line gone soft close up is cut back to a line.)
  g = clamp((g - 0.12) / 0.84, 0.0, 1.0);
  g = mix(g, 1.0, smoothstep(uFade, uFade * 2.2, vA.w) * step(0.01, uFade));
  gl_FragColor = page(abs(uInvert - screen(px, g)));
}` },
  wgsl: `${SOLID_VERTEX.wgsl}
@fragment fn fs(i: V) -> @location(0) vec4f {
  var g = textureSampleLevel(dataTex, dataSamp, i.a.xy, 0.0).r;
  g = clamp((g - 0.12) / 0.84, 0.0, 1.0);
  g = mix(g, 1.0, smoothstep(material.uFade, material.uFade * 2.2, i.a.w) * step(0.01, material.uFade));
  return page(abs(material.uInvert - screen(at(i.position), g)));
}`,
};

// A ribbon along a line: position one end, normal the way to the other (its length), uv.x which side, uv.y how thick a pen.
const INK = {
  glsl: { vertex: `${VARY}${GLSL}
void main() {
  vec4 a = modelViewMatrix * vec4(position, 1.0), b = modelViewMatrix * vec4(position + normal, 1.0);
  // (An end behind the eye is drawn in along the line to where it can be seen.)
  if (a.z > -0.12 && b.z < -0.12) a = mix(a, b, (a.z + 0.12) / (a.z - b.z));
  if (b.z > -0.12 && a.z < -0.12) b = mix(b, a, (b.z + 0.12) / (b.z - a.z));
  vec4 p = projectionMatrix * a, q = projectionMatrix * b;
  vec2 d = (q.xy / max(q.w, 1e-3) - p.xy / max(p.w, 1e-3)) * uView;
  d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
  float far = clamp(7.0 / max(-a.z, 0.1), 0.35, 1.35);
  float shake = (vnoise(position.xz * 9.0 + position.y * 5.0 + uBoil * 2.3) - 0.5) * 1.1;
  float w = max(0.55, abs(uv.y) * far * 1.15);
  p.xy += (vec2(-d.y, d.x) * uv.x * w + vec2(shake) + d * 0.4 * -1.0) / uView * p.w;
  // (In front of the face it edges by a hundredth of how far off it is: a depth by itself means different things to WebGL and WebGPU.)
  vec4 near = projectionMatrix * vec4(a.xyz * 0.99, 1.0); p.z = near.z / near.w * p.w;
  gl_Position = p; vA = vec4(uv, 0.0, 0.0); vB = vec4(0.0);
}`, fragment: `${VARY}${GLSL}${GLSL_F}
void main() { gl_FragColor = page(abs(uInvert - (vA.y < 0.0 ? 1.0 : 0.0))); }` },
  wgsl: `${WGSL}${WGSL_V}
@vertex fn vs(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f) -> V {
  var o: V; let m = material;
  var a = object.modelViewMatrix * vec4f(position, 1.0); var b = object.modelViewMatrix * vec4f(position + normal, 1.0);
  if (a.z > -0.12 && b.z < -0.12) { a = mix(a, b, (a.z + 0.12) / (a.z - b.z)); }
  if (b.z > -0.12 && a.z < -0.12) { b = mix(b, a, (b.z + 0.12) / (b.z - a.z)); }
  var p = object.projectionMatrix * a; let q = object.projectionMatrix * b;
  var d = (q.xy / max(q.w, 1e-3) - p.xy / max(p.w, 1e-3)) * m.uView;
  if (length(d) > 1e-4) { d = normalize(d); } else { d = vec2f(1.0, 0.0); }
  let far = clamp(7.0 / max(-a.z, 0.1), 0.35, 1.35);
  let shake = (vnoise(position.xz * 9.0 + position.y * 5.0 + m.uBoil * 2.3) - 0.5) * 1.1;
  let w = max(0.55, abs(uv.y) * far * 1.15);
  let off = (vec2f(-d.y, d.x) * uv.x * w + vec2f(shake) - d * 0.4) / m.uView * p.w;
  let near = object.projectionMatrix * vec4f(a.xyz * 0.99, 1.0);
  p = vec4f(p.xy + off, near.z / near.w * p.w, p.w);
  o.position = p; o.a = vec4f(uv, 0.0, 0.0); o.b = vec4f(0.0); return o;
}
@fragment fn fs(i: V) -> @location(0) vec4f { return page(abs(material.uInvert - select(0.0, 1.0, i.a.y < 0.0))); }`,
};

/** A shell pushed out along the normal by `uWidth` CSS pixels, `uBack` of its distance further from the eye, all of one value. */
const SHELL = {
  glsl: { vertex: `uniform float uWidth; uniform float uBack;
${VARY}${GLSL}
void main() {
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec2 n = (projectionMatrix * vec4(normalMatrix * normal, 0.0)).xy * uView;
  n = length(n) > 1e-5 ? normalize(n) : vec2(0.0);
  p.xy += n * uWidth / uView * p.w; vec4 back = projectionMatrix * vec4((modelViewMatrix * vec4(position, 1.0)).xyz * (1.0 + uBack), 1.0); p.z = back.z / back.w * p.w;
  gl_Position = p; vA = vec4(0.0); vB = vec4(0.0);
}`, fragment: `uniform float uValue;
${VARY}${GLSL}${GLSL_F}
void main() { gl_FragColor = page(abs(uInvert - uValue)); }` },
  wgsl: `${WGSL}${WGSL_V}
@vertex fn vs(@location(0) position: vec3f, @location(1) normal: vec3f) -> V {
  var o: V; let m = material; var p = object.projectionMatrix * object.modelViewMatrix * vec4f(position, 1.0);
  var n = (object.projectionMatrix * vec4f(object.normalMatrix * normal, 0.0)).xy * m.uView;
  if (length(n) > 1e-5) { n = normalize(n); } else { n = vec2f(0.0); }
  let back = object.projectionMatrix * vec4f((object.modelViewMatrix * vec4f(position, 1.0)).xyz * (1.0 + m.uBack), 1.0);
  o.position = vec4f(p.xy + n * m.uWidth / m.uView * p.w, back.z / back.w * p.w, p.w); o.a = vec4f(0.0); o.b = vec4f(0.0); return o;
}
@fragment fn fs(i: V) -> @location(0) vec4f { return page(abs(material.uInvert - material.uValue)); }`,
};

// A figure pressed flat on the floor away from the light, and hatched (solid at the feet, breaking up as it goes).
const SHADOW = {
  glsl: { vertex: `${VARY}${GLSL}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); float h = max(w.y, 0.0);
  vec3 g = vec3(w.x + h * 0.42, 0.012, w.z - h * 0.34);
  gl_Position = projectionMatrix * viewMatrix * vec4(g, 1.0); vA = vec4(h, 0.0, 0.0, 0.0); vB = vec4(g, 1.0);
}`, fragment: `${VARY}${GLSL}${GLSL_F}
void main() {
  vec2 px = gl_FragCoord.xy / uPixel;
  if (hatch(px, 1.02 - vA.x * 0.28) < 0.5) discard;
  gl_FragColor = page(uInvert);
}` },
  wgsl: `${WGSL}${WGSL_V}
@vertex fn vs(@location(0) position: vec3f) -> V {
  var o: V; let w = object.modelMatrix * vec4f(position, 1.0); let h = max(w.y, 0.0);
  let g = vec3f(w.x + h * 0.42, 0.012, w.z - h * 0.34);
  o.position = object.projectionMatrix * object.viewMatrix * vec4f(g, 1.0); o.a = vec4f(h, 0.0, 0.0, 0.0); o.b = vec4f(g, 1.0); return o;
}
@fragment fn fs(i: V) -> @location(0) vec4f {
  if (hatch(at(i.position), 1.02 - i.a.x * 0.28) < 0.5) { discard; }
  return page(material.uInvert);
}`,
};

// uv.x: how old (0 at the fist, 1 where it has gone); uv.y: across the path.
const STREAKS = {
  glsl: { vertex: `${VARY}${GLSL}
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vA = vec4(uv, 0.0, 0.0); vB = vec4(0.0); }`,
  fragment: `${VARY}${GLSL}${GLSL_F}
void main() {
  float row = floor(vA.y * 13.0), f = abs(fract(vA.y * 13.0) - 0.5), h = hash12(vec2(row, 3.0 + uBoil));
  float w = 0.46 * (1.0 - vA.x / (0.35 + 0.65 * h)) * (0.45 + 0.55 * h);
  if (f > w || vA.x > 0.98) discard;
  gl_FragColor = page(abs(uInvert - (f > w * 0.55 || h < 0.3 ? 1.0 : 0.0)));
}` },
  wgsl: `${WGSL}${WGSL_V}
@vertex fn vs(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f) -> V {
  var o: V; o.position = object.projectionMatrix * object.modelViewMatrix * vec4f(position, 1.0); o.a = vec4f(uv, 0.0, 0.0); o.b = vec4f(normal * 0.0, 0.0); return o;
}
@fragment fn fs(i: V) -> @location(0) vec4f {
  let row = floor(i.a.y * 13.0); let f = abs(fract(i.a.y * 13.0) - 0.5); let h = hash12(vec2f(row, 3.0 + material.uBoil));
  let w = 0.46 * (1.0 - i.a.x / (0.35 + 0.65 * h)) * (0.45 + 0.55 * h);
  if (f > w || i.a.x > 0.98) { discard; }
  return page(abs(material.uInvert - select(0.0, 1.0, f > w * 0.55 || h < 0.3)));
}`,
};

// Scraps: position the middle at the start, normal the corner's offset, uv.x a seed, uv.y black (0) or paper (1).
const FALL = {
  glsl: { vertex: `uniform float uSpeed; uniform float uDrift; uniform float uSpin; uniform float uTop;
${VARY}${GLSL}
void main() {
  float s = uv.x, t = uTime * uSpeed * (0.7 + 0.6 * s);
  vec3 c = position; c.y = mod(c.y - t, uTop); c.x += sin(uTime * 0.7 + s * 40.0) * uDrift; c.z += cos(uTime * 0.5 + s * 23.0) * uDrift;
  float a = uSpin * (uTime * (1.0 + s) + s * 30.0); vec3 o = normal;
  o.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * o.xy; o.x *= mix(1.0, cos(a * 1.7 + s * 9.0), step(0.001, uSpin));
  vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xyz += o; gl_Position = projectionMatrix * mv; vA = vec4(uv, 0.0, 0.0); vB = vec4(0.0);
}`, fragment: `${VARY}${GLSL}${GLSL_F}
void main() { gl_FragColor = page(abs(uInvert - vA.y)); }` },
  wgsl: `${WGSL}${WGSL_V}
@vertex fn vs(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f) -> V {
  var o: V; let m = material; let s = uv.x; let t = m.uTime * m.uSpeed * (0.7 + 0.6 * s);
  var c = position; c.y -= t; c.y -= m.uTop * floor(c.y / m.uTop); c.x += sin(m.uTime * 0.7 + s * 40.0) * m.uDrift; c.z += cos(m.uTime * 0.5 + s * 23.0) * m.uDrift;
  let a = m.uSpin * (m.uTime * (1.0 + s) + s * 30.0);
  var x = cos(a) * normal.x - sin(a) * normal.y; let y = sin(a) * normal.x + cos(a) * normal.y; x *= mix(1.0, cos(a * 1.7 + s * 9.0), step(0.001, m.uSpin));
  let mv = object.modelViewMatrix * vec4f(c, 1.0);
  o.position = object.projectionMatrix * vec4f(mv.xyz + vec3f(x, y, normal.z), 1.0); o.a = vec4f(uv, 0.0, 0.0); o.b = vec4f(0.0); return o;
}
@fragment fn fs(i: V) -> @location(0) vec4f { return page(abs(material.uInvert - i.a.y)); }`,
};

export function createPage(GFX) {
  const uniforms = {
    uPixel: { value: 1 }, uBoil: { value: 0 }, uTime: { value: 0 }, uView: { value: new GFX.Vector2(640, 360) }, uInvert: { value: 0 },
  };
  const make = (name, code, own = {}, more = {}) => new GFX.ShaderMaterial({ name: `page ${name}`, uniforms: { ...uniforms, ...own }, glsl: code.glsl, wgsl: code.wgsl, ...more });
  const shell = (name, width, back, value) => make(name, SHELL, { uWidth: { value: width }, uBack: { value: back }, uValue: { value } }, { side: GFX.BackSide });
  return {
    uniforms,
    tone: make('tone', TONE, {}, { side: GFX.DoubleSide }),
    ink: make('ink', INK, {}, { side: GFX.DoubleSide }),
    hull: shell('hull', 1.5, 0, 0),
    halo: shell('halo', 5.5, 0.1, 1),
    shadow: make('shadow', SHADOW, {}, { side: GFX.DoubleSide }),
    streaks: make('streaks', STREAKS, {}, { side: GFX.DoubleSide }),
    /** A picture painted in grays (a canvas) as a drawing; past `fade` meters off it pales to paper (0: never). */
    painted(canvas, { fade = 0, repeat = false } = {}) {
      const map = new GFX.CanvasTexture(canvas);
      if (repeat) map.wrapS = map.wrapT = GFX.RepeatWrapping;
      map.anisotropy = 8;
      map.needsUpdate = true;
      return make('painted', PAINTED, { uData: { value: map }, uFade: { value: fade } }, { side: GFX.DoubleSide });
    },
    /** What falls: `speed` m/s, `drift` meters side to side, `spin`, from `top` meters up. */
    fall: ({ speed = 1, drift = 0.3, spin = 1, top = 8 } = {}) => make('fall', FALL, { uSpeed: { value: speed }, uDrift: { value: drift }, uSpin: { value: spin }, uTop: { value: top } }, { side: GFX.DoubleSide }),
    /** Once a frame: the clock, and the picture's size (`width` × `height` CSS pixels at `ratio`). */
    update(time, width, height, ratio) {
      uniforms.uTime.value = time;
      uniforms.uBoil.value = Math.floor(time * 6) % 64;
      uniforms.uView.value.set(width / 2, height / 2);
      uniforms.uPixel.value = ratio;
    },
  };
}
