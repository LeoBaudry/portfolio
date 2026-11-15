import * as THREE from 'three';
import type { LogoSdf } from './logo-sdf';
import { GROUND_GLSL } from './lab/glsl';
import { groundUniforms } from './lab/ground';

// Loader flame: the flame seen through the logo like a stencil laid over it.
// One ShaderMaterial on a full-screen plane.
//
// The flame itself is a port of Leo's validated shader,
// C:\Users\leoba\Documents\Blender\loader-portfolio\flamme_shader_v1.html
// (hard-edged stepped zones, torn crisp silhouette, cream core glow, sparks).
// Keep it faithful to that file - don't reinterpret the look. Two
// adaptations only:
// - the silhouette is widened (uWidth) so the narrow reference flame covers
//   the logo's slanted bars; the noise is NOT stretched with it;
// - the flame GROWS with the progress (base pinned, height 20 -> 100 %,
//   width 50 -> 100 % of uFlameH / uWidth). Sliding a full-size flame up
//   looked bad (Leo 2026-11-11). Its noise stays at the full-size scale so
//   the drawing never stretches; only the outline and colours follow the
//   current height.
//
// The clock (uT) is advanced by JS in 1/12 s steps ("on twos").

export interface FlameLook {
  /** Flame height, logo units (the logo is 71 tall). */
  flameH: number;
  /** Silhouette width multiplier over the reference flame. */
  width: number;
  /** Fine edge bites (the two smallest notch noises), 0-1. */
  chips: number;
  /** Pink light around the logo, 0-1. */
  halo: number;
  /** How much the empty logo shows before the fire reaches it, 0-1. */
  ghost: number;
}

export const FLAME_LOOK_DEFAULTS: FlameLook = {
  flameH: 110,
  width: 1.9,
  chips: 1,
  halo: 0.35,
  ghost: 0.035,
};

const LOOK_UNIFORMS: Record<keyof FlameLook, string> = {
  flameH: 'uFlameH',
  width: 'uWidth',
  chips: 'uChips',
  halo: 'uHalo',
  ghost: 'uGhost',
};

const vertexShader = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragmentShader = /* glsl */ `
precision highp float;

uniform vec2 uRes;        // drawing buffer, px
uniform float uT;         // flame clock, s (stepped by JS)
uniform float uBgT;       // background clock, s (stepped too)
uniform float uProgress;  // 0-1
uniform float uLogoPx;    // logo height in drawing-buffer px
uniform sampler2D uSdf;
uniform vec3 uSdfXf;      // texels-per-unit / size, padX / size, padY / size
uniform float uMask;      // 1 = seen through the logo, 0 = bare flame
uniform float uFlameH;
uniform float uWidth;
uniform float uChips;
uniform float uHalo;
uniform float uGhost;

#define LOGO_W 70.0
#define LOGO_H 71.0

// ---------- noise (as in flamme_shader_v1.html)
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }

${GROUND_GLSL}

vec3 hexc(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

// palette: edge/top (0) -> core (1)
vec3 palette(float v) {
  vec3 c0 = hexc(154., 52., 79.);   // #9A344F
  vec3 c1 = hexc(179., 85., 102.);  // #B35566
  vec3 c2 = hexc(198., 111., 118.); // #C66F76
  vec3 c3 = hexc(224., 158., 140.); // #E09E8C
  vec3 c4 = hexc(235., 181., 151.); // #EBB597
  vec3 c5 = hexc(238., 206., 171.); // #EECEAB
  vec3 c6 = hexc(240., 227., 192.); // #F0E3C0
  v = clamp(v, 0.0, 1.0) * 6.0;
  if (v < 1.0) return mix(c0, c1, v);
  if (v < 2.0) return mix(c1, c2, v - 1.0);
  if (v < 3.0) return mix(c2, c3, v - 2.0);
  if (v < 4.0) return mix(c3, c4, v - 3.0);
  if (v < 5.0) return mix(c4, c5, v - 4.0);
  return mix(c5, c6, v - 5.0);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float upp = LOGO_H / uLogoPx; // logo units per pixel
  vec2 p = (frag - uRes * 0.5) * upp + vec2(LOGO_W, LOGO_H) * 0.5;
  float t = uT;

  // ---------- ground: dark / light + texture (lab toggles, lab/ground.ts)
  vec3 fond = ground(frag, uRes, uBgT);

  // ---------- logo stencil
  vec2 suv = vec2(p.x * uSdfXf.x + uSdfXf.y, (LOGO_H - p.y) * uSdfXf.x + uSdfXf.z);
  bool inTex = all(greaterThanEqual(suv, vec2(0.0))) && all(lessThanEqual(suv, vec2(1.0)));
  float sd = inTex ? texture2D(uSdf, suv).r : 99.0;
  float maskA = 1.0;
  if (uMask > 0.5) {
    // Far from the logo: background only. (fwidth below is undefined on the
    // quads straddling this cut, but those pixels are masked out anyway.)
    if (sd > 24.0) { gl_FragColor = vec4(fond, 1.0); return; }
    maskA = clamp(0.5 - sd / upp, 0.0, 1.0);
  }

  // ---------- the flame GROWS with the progress: base pinned under the
  // logo, height and width rise. Two spaces:
  // - noise space (x, yn): fixed scale (full-size flame), so bites and
  //   zones keep their size while it grows - nothing stretches;
  // - shape space (y): 0 at the base -> 1 at the CURRENT tip; drives the
  //   outline and the colours, so the tip stays crimson at every size.
  float k = mix(0.2, 1.0, uProgress);              // current height / full height
  float wk = mix(0.5, 1.0, uProgress);             // current width / full width
  float base = -6.0;
  float yn = (p.y - base) / uFlameH;
  float y = yn / k;
  float x = (p.x - LOGO_W * 0.5) / uFlameH;

  // ---------- warp: everything rises and sways, more at the top
  float hy = clamp(y, 0.0, 1.2);
  float w1 = fbm(vec2(x * 2.2, yn * 1.6 - t * 1.9));
  float w2 = fbm(vec2(x * 2.2 + 5.3, yn * 1.6 - t * 1.9 + 3.1));
  vec2 q = vec2(x + (w1 - 0.5) * 0.20 * (0.25 + hy), yn + (w2 - 0.5) * 0.10); // noise space
  float qys = q.y / k;                                                          // shape space

  // ---------- silhouette: wide low-middle, fine tip
  float yy = clamp(qys, 0.0, 1.0);
  float largeur = uWidth * wk * 0.235 * pow(max(1.0 - yy, 0.0), 0.75) * (0.62 + 0.38 * smoothstep(0.0, 0.38, yy));
  float d = largeur - abs(q.x);
  // edge waviness (big notches)
  d += (fbm(vec2(q.x * 7.0, q.y * 3.5 - t * 2.4)) - 0.5) * 0.09 * (0.4 + hy);
  // crisp bites near the edge (small notches, torn chips)
  float m = vnoise(vec2(q.x * 26.0, q.y * 14.0 - t * 4.0));
  float m2 = vnoise(vec2(q.x * 11.0 + 3.0, q.y * 7.0 - t * 3.0));
  float pres = smoothstep(0.07, 0.0, d);
  float m3 = vnoise(vec2(q.x * 40.0 + 7.0, q.y * 22.0 - t * 5.0));
  d -= pres * (step(0.58, m) * 0.045 * uChips + step(0.66, m2) * 0.08 + step(0.6, m3) * 0.025 * uChips);
  // big dark bites at the top and sides
  float cr = fbm(vec2(q.x * 7.0, q.y * 4.5 - t * 2.2));
  d -= smoothstep(0.60, 0.70, cr) * 0.06 * smoothstep(0.25, 0.8, y) * pres;
  // clean cut at the base
  d = min(d, yn * 3.0);
  float aa = fwidth(d) * 0.75;
  float masque = smoothstep(-aa, aa, d);

  // ---------- inner zones: offset vertical streaks, stepped
  float coeur = clamp(d / max(largeur, 0.05), 0.0, 1.0);
  float coulee = fbm(vec2(q.x * 4.6 + 1.3, q.y * 1.0 - t * 2.0));
  float marbre = abs(fbm(vec2(q.x * 6.0 - 2.0, q.y * 1.4 - t * 2.1)) - 0.5) * 2.0;
  float v = 0.52 - y * 0.95 + coeur * 0.78 + (coulee - 0.5) * 0.75 - marbre * 0.18;
  float marches = floor(v * 5.0) / 5.0;
  float vz = mix(v, marches + 0.1, 0.55);
  // Light ground: palette stops at peach, no cream glow (creams vanish on paper).
  bool lightGround = uTheme > 0.5;
  vec3 col = palette(min(vz, 1.0) * (lightGround ? 0.62 : 1.0));

  // ---------- light: glowing cream core (follows the current size)
  float xr = x / (uWidth * wk);
  if (!lightGround) col += hexc(255., 232., 205.) * 0.28 * exp(-length(vec2(xr * 3.2, (y - 0.18) * 1.3)) * 5.5);

  // ---------- sparks: a few fine rising streaks
  float etin = 0.0;
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    float seed = h21(vec2(fk, 3.7));
    float vie = fract(t * 0.55 + seed);
    vec2 p0 = vec2((seed - 0.5) * 0.9, 0.15 + fk * 0.07);
    vec2 dir = normalize(vec2((h21(vec2(fk, 8.1)) - 0.5) * 1.4, 1.0));
    vec2 pos = p0 + dir * vie * 0.45;
    vec2 rel = vec2(xr, y) - pos;
    float along = dot(rel, dir), across = abs(dot(rel, vec2(-dir.y, dir.x)));
    float len = 0.035 * (1.0 - vie);
    float s = step(abs(along), len) * smoothstep(0.004, 0.0, across) * (1.0 - vie);
    etin = max(etin, s);
  }

  // What the stencil shows (no pink veil inside the logo: read as smoke).
  vec3 inside = mix(fond, hexc(154., 52., 79.), uGhost * uMask);
  inside = mix(inside, col, masque);
  inside = mix(inside, lightGround ? hexc(154., 52., 79.) : hexc(255., 236., 210.), etin * (1.0 - masque));

  // Outside the logo: faint pink halo, only where the fire is. Driven by the
  // SMOOTH envelope (no noise): height-based it glowed around the empty top
  // of the logo, and the torn outline drew a ragged pink ghost of the flame
  // beside the logo - both read as smoke.
  float sdo = max(sd, 0.0);
  float yc = clamp(y, 0.0, 1.0);
  float env = uWidth * wk * 0.235 * pow(1.0 - yc, 0.75) * (0.62 + 0.38 * smoothstep(0.0, 0.38, yc)) - abs(x);
  float near = smoothstep(-0.12, 0.05, env) * smoothstep(1.0, 0.75, y) * step(0.0, yn);
  float halo = uHalo * mix(0.3, 1.0, uProgress) * near
             * exp(-sdo / mix(3.0, 8.0, uProgress)) * smoothstep(24.0, 12.0, sdo);
  // halo: lightens a dark ground (screen); tints a light one (multiply)
  vec3 outside = lightGround
    ? mix(fond, fond * hexc(198., 111., 118.), 0.6 * halo)
    : 1.0 - (1.0 - fond) * (1.0 - hexc(198., 111., 118.) * 0.6 * halo);

  gl_FragColor = vec4(mix(outside, inside, maskA), 1.0);
}
`;

export function createFlameMaterial(sdf: LogoSdf, look: FlameLook = FLAME_LOOK_DEFAULTS): THREE.ShaderMaterial {
  const uniforms: Record<string, THREE.IUniform> = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uT: { value: 0 },
    uBgT: { value: 0 },
    uProgress: { value: 0 },
    uLogoPx: { value: 300 },
    uSdf: { value: sdf.texture },
    uSdfXf: { value: new THREE.Vector3(sdf.scale / sdf.size, sdf.padX / sdf.size, sdf.padY / sdf.size) },
    uMask: { value: 1 },
    ...groundUniforms(),
  };
  for (const key of Object.keys(LOOK_UNIFORMS) as (keyof FlameLook)[]) {
    uniforms[LOOK_UNIFORMS[key]] = { value: look[key] };
  }
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
}

export function setFlameLook(material: THREE.ShaderMaterial, look: Partial<FlameLook>): void {
  // Iterate the known keys, not `look`'s: callers may pass a wider object.
  for (const key of Object.keys(LOOK_UNIFORMS) as (keyof FlameLook)[]) {
    const value = look[key];
    if (value !== undefined) material.uniforms[LOOK_UNIFORMS[key]].value = value;
  }
}
