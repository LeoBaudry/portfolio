import * as THREE from 'three';
import type { LogoSdf } from '../logo-sdf';

// Shared GLSL for the loader lab variants (/lab/burn, trace, spark, cursor).
// The flame is the same port of Leo's flamme_shader_v1.html as
// flame-material.ts (/lab/flame), just wrapped in a function so every
// variant uses the exact same look. Don't reinterpret it here either.

export const NOISE_GLSL = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }

vec3 hexc(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

// palette: edge/top (0) -> core (1). uPalMode 0 = the original (and
// any shader that doesn't set it); otherwise the 7 stops in uPal (spark
// lab toggle "Palette", PALETTES in spark.ts).
uniform int uPalMode;
uniform vec3 uPal[7];
vec3 palette(float v) {
  if (uPalMode > 0) {
    v = clamp(v, 0.0, 1.0) * 6.0;
    int i = int(min(floor(v), 5.0));
    vec3 a = uPal[0], b = uPal[1];
    for (int k = 1; k < 6; k++) if (k == i) { a = uPal[k]; b = uPal[k + 1]; }
    return mix(a, b, v - float(i));
  }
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

// The same hard steps the flame uses inside (floor(v * 5)).
float stepped(float v) { return mix(v, floor(v * 5.0) / 5.0 + 0.1, 0.55); }
// ordered-dither threshold, 4x4 Bayer (recursive 2x2, no lookup table)
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
float bayer16(vec2 a) { return bayer8(0.5 * a) * 0.25 + bayer2(a); }
`;

// The loader's ground: dark (#111111) or light (site paper), and a test
// choice of textures (lab toggle, 2026-11-11 - Leo didn't like the old
// boiling grain nor the "clouds" one). Needs h21 / vnoise / fbm. All sizes
// in CSS px (uDpr), so it reads the same on any screen. Each texture is
// symmetric around the ground colour, so it works dark and light; a light
// ground gets a bit more contrast (the eye sees small steps less on light).
export const GROUND_GLSL = /* glsl */ `
uniform float uTheme; // 0 = dark, 1 = light
uniform float uTex;   // 0 grain, 1 none
uniform float uDpr;

// PCG integer hash. h21 can't be used for the grain: on whole-pixel
// coordinates it loops every 50 x 100 px, and the tile showed (Leo).
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
float pcg01(uint v) { return float(pcg(v)) / 4294967295.0; }

// static film grain, -1..1, triangular distribution (softer than flat)
float groundGrain(vec2 css) {
  uvec2 c = uvec2(ivec2(floor(css)) + 65536);
  uint seed = pcg(c.x + pcg(c.y));
  return pcg01(seed) + pcg01(seed ^ 0x9E3779B9u) - 1.0;
}

vec3 ground(vec2 frag, vec2 res, float bgT) {
  vec3 base = uTheme > 0.5 ? vec3(245.0, 244.0, 241.0) / 255.0 : vec3(17.0 / 255.0);
  // Contrast set by Leo with a test slider (2026-11-11): light 0.02, dark 0.0078.
  float amp = uTheme > 0.5 ? 0.02 : 0.0078;
  if (uTex < 0.5) return base + groundGrain(frag / uDpr) * amp;
  return base;
}
`;

export const FLAME_GLSL = /* glsl */ `
// How the inner colour zones meet (spark lab toggle "Zones"; other
// shaders leave uZone unset = 0 = the original look). 5 bands of v.
uniform int uZone;
float zoneLevel(float v) {
  float x = v * 5.0;
  float i = floor(x);
  float f = fract(x);
  if (uZone == 1) return i / 5.0 + 0.1;                                  // Paliers francs: flat bands
  if (uZone == 2) return (i + 0.5 + 0.5 * smoothstep(0.7, 1.0, f) - 0.5 * smoothstep(0.3, 0.0, f)) / 5.0; // Doux: flat, soft seams
  if (uZone == 3) return v;                                              // Lisse: plain gradient
  if (uZone == 4) return floor(x + (bayer16(gl_FragCoord.xy / uDpr) - 0.5) * 0.7) / 5.0 + 0.1; // Paliers tramés: seams dithered
  if (uZone == 5) return mix(v, floor(v * 10.0) / 10.0 + 0.05, 0.55);    // Bandes fines: 10 bands
  return stepped(v);                                                     // Actuel
}
// Leo's flame. fp = flame space: x from the axis, y up from the base,
// 1 = full-size flame height. k / wk = current height / width over full
// size (it GROWS; the noise keeps the full-size scale). W = silhouette width
// over the reference flame (1 = the reference, 1.9 = widened for the logo).
// rgb = colour, a = crisp coverage. Call it in uniform control flow (fwidth).
// tz = clock of the inner colour zones (= t in Leo's reference; the spark
// lab slows it at full size). warm = 0 (reference) -> 1: fewer creams, more
// pinks (the full-size flame seen through the logo is mostly its pale core).
// flare = 0 (reference) -> 1: a blast - the flame thrashes (stronger warp
// and edge waves) and burns hotter (colours up the palette, brighter core).
vec4 flame(vec2 fp, float t, float k, float wk, float W, float chips, float tz, float warm, float flare) {
  k = max(k, 0.001);
  float x = fp.x;
  float yn = fp.y;
  float y = yn / k;

  float hy = clamp(y, 0.0, 1.2);
  float w1 = fbm(vec2(x * 2.2, yn * 1.6 - t * 1.9));
  float w2 = fbm(vec2(x * 2.2 + 5.3, yn * 1.6 - t * 1.9 + 3.1));
  float thrash = 1.0 + 0.8 * flare;
  vec2 q = vec2(x + (w1 - 0.5) * 0.20 * (0.25 + hy) * thrash, yn + (w2 - 0.5) * 0.10 * thrash);
  float qys = q.y / k;

  float yy = clamp(qys, 0.0, 1.0);
  float largeur = W * wk * 0.235 * pow(max(1.0 - yy, 0.0), 0.75) * (0.62 + 0.38 * smoothstep(0.0, 0.38, yy));
  float d = largeur - abs(q.x);
  d += (fbm(vec2(q.x * 7.0, q.y * 3.5 - t * 2.4)) - 0.5) * 0.09 * (0.4 + hy) * (1.0 + flare);
  float m = vnoise(vec2(q.x * 26.0, q.y * 14.0 - t * 4.0));
  float m2 = vnoise(vec2(q.x * 11.0 + 3.0, q.y * 7.0 - t * 3.0));
  float pres = smoothstep(0.07, 0.0, d);
  float m3 = vnoise(vec2(q.x * 40.0 + 7.0, q.y * 22.0 - t * 5.0));
  d -= pres * (step(0.58, m) * 0.045 * chips + step(0.66, m2) * 0.08 + step(0.6, m3) * 0.025 * chips);
  float cr = fbm(vec2(q.x * 7.0, q.y * 4.5 - t * 2.2));
  d -= smoothstep(0.60, 0.70, cr) * 0.06 * smoothstep(0.25, 0.8, y) * pres;
  d = min(d, yn * 3.0);
  float aa = fwidth(d) * 0.75;
  float masque = smoothstep(-aa, aa, d);

  float coeur = clamp(d / max(largeur, 0.05), 0.0, 1.0);
  float coulee = fbm(vec2(q.x * 4.6 + 1.3, q.y * 1.0 - tz * 2.0));
  float marbre = abs(fbm(vec2(q.x * 6.0 - 2.0, q.y * 1.4 - tz * 2.1)) - 0.5) * 2.0;
  float v = 0.52 - y * 0.95 + coeur * 0.78 + (coulee - 0.5) * 0.75 - marbre * 0.18 - warm * 0.22 + flare * 0.3;
  // Light ground: the palette stops at peach (62 %) and the cream core glow
  // is dropped - the creams vanish on paper. Needs GROUND_GLSL (uTheme).
  bool lightGround = uTheme > 0.5;
  vec3 col = palette(min(zoneLevel(v), 1.0) * (lightGround ? 0.62 : 1.0));

  float xr = x / (W * wk);
  if (!lightGround) col += hexc(255., 232., 205.) * 0.28 * (1.0 - 0.6 * warm + 1.2 * flare) * exp(-length(vec2(xr * 3.2, (y - 0.18) * 1.3)) * 5.5);
  return vec4(col, masque);
}

// The flame's own sparks (fine rising streaks), 0-1.
float flameSparks(vec2 fp, float t, float k, float wk, float W) {
  k = max(k, 0.001);
  float xr = fp.x / (W * wk);
  float y = fp.y / k;
  float etin = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float seed = h21(vec2(fi, 3.7));
    float vie = fract(t * 0.55 + seed);
    vec2 p0 = vec2((seed - 0.5) * 0.9, 0.15 + fi * 0.07);
    vec2 dir = normalize(vec2((h21(vec2(fi, 8.1)) - 0.5) * 1.4, 1.0));
    vec2 pos = p0 + dir * vie * 0.45;
    vec2 rel = vec2(xr, y) - pos;
    float along = dot(rel, dir), across = abs(dot(rel, vec2(-dir.y, dir.x)));
    float len = 0.035 * (1.0 - vie);
    etin = max(etin, step(abs(along), len) * smoothstep(0.004, 0.0, across) * (1.0 - vie));
  }
  return etin;
}
`;

// Logo stencil: signed distance in logo units (70 x 71), p with y UP.
export const LOGO_GLSL = /* glsl */ `
#define LOGO_W 70.0
#define LOGO_H 71.0
uniform sampler2D uSdf;
uniform vec3 uSdfXf;
float logoSd(vec2 p) {
  vec2 suv = vec2(p.x * uSdfXf.x + uSdfXf.y, (LOGO_H - p.y) * uSdfXf.x + uSdfXf.z);
  if (any(lessThan(suv, vec2(0.0))) || any(greaterThan(suv, vec2(1.0)))) return 99.0;
  return texture2D(uSdf, suv).r;
}
`;

export const VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export function logoUniforms(sdf: LogoSdf): Record<string, THREE.IUniform> {
  return {
    uSdf: { value: sdf.texture },
    uSdfXf: { value: new THREE.Vector3(sdf.scale / sdf.size, sdf.padX / sdf.size, sdf.padY / sdf.size) },
  };
}

export function labMaterial(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) },
      uT: { value: 0 },
      uBgT: { value: 0 },
      uProgress: { value: 0 },
      ...uniforms,
    },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending, // the shader writes premultiplied colour straight into a transparent canvas
  });
}
