// Shader of the REAL site-entry loader (site-flame.ts): /lab/spark's final
// look (approved by Leo 2026-11-15) with every lab choice baked in as a
// constant - no toggles, no three.js (raw WebGL2, GLSL ES 3.00, so it runs
// before the site's bundle has arrived). Kept in step with lab/spark.ts +
// lab/glsl.ts + lab/exit.ts by hand: if the lab's look changes, port it here.
//
// Baked lab picks: palette "Serré doux"; flame texture "Dither 16 léger"
// in Soft light at 30 %; zones "Paliers tramés"; width 1.7; colours
// "corrigé" (uTz / uWarm from site-flame.ts); dark ground + grain; logo
// "Solide" burning out "Subtil" in WHITE (paper) through a 16x16 dither
// (band 0.6, 1 css px dots).
//
// Differences from the lab, on purpose:
// - the logo's centre and size come from the DOM (uCenter / uLogoPx: the
//   CSS of .site-loader-logo places it - responsive);
// - (none on the ground: it is the lab's #111111, NOT the site's ink
//   #111214 - Leo saw the difference; SiteLoader.astro's columns match it);
// - over the exit layer's 1 px edge the lab blends the flame towards a
//   monochrome for its other logo modes; Solide only needs the plain flame.

export const MAX_SPARKS = 32;
export const MAX_COLS = 5;

export const VERTEX = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
out vec4 fragColor;

uniform vec2 uRes;      // drawing buffer, device px
uniform float uDpr;
uniform vec2 uCenter;   // logo centre, device px (GL: y up)
uniform float uLogoPx;  // logo height, device px
uniform float uT;       // flame clock (on twos)
uniform float uH;       // flame height 0-1
uniform float uWk;      // flame width / full width
uniform float uEmber;   // glow left at the flint after a strike, 0-1
uniform float uFlash;   // strike flash, 0-1 (one step)
uniform float uTz;      // clock of the flame's inner colour zones
uniform float uWarm;    // 0-1, warmer palette at full size
uniform vec2 uIgn;      // the flint (logo units, y up)
uniform vec4 uBox;      // everything drawn lies in here (logo units: x0, y0, x1, y1)
uniform vec4 uSpBox;    // ... and the flint sparks in here
uniform float uExiting; // 1 once the logo starts burning out
uniform int uSpCount;
uniform vec4 uSp[${MAX_SPARKS}];   // x, y, vx, vy (logo units, /s)
uniform float uSpA[${MAX_SPARKS}]; // age / life
uniform float uBurn;    // 0-1, the solid logo going up in flames
uniform float uCols;    // column count (5 / 3 / 2)
uniform float uColFill[${MAX_COLS}];  // flame-coloured layer per column, 0-1
uniform float uColClear[${MAX_COLS}]; // column cleared, bottom to top, 0-1
uniform float uOT;      // s since the exit started (layer texture drift)
uniform sampler2D uSdf;
uniform vec3 uSdfXf;

#define LOGO_W 70.0
#define LOGO_H 71.0
#define WIDTH 1.7

const vec3 INK = vec3(17.0) / 255.0;                  // #111111, the lab's ground
const vec3 PAPER = vec3(245.0, 244.0, 241.0) / 255.0; // --color-paper
const vec3 CREAM = vec3(255.0, 236.0, 210.0) / 255.0;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
// "Serré doux": a tight OKLCH ramp around the site's accent #FD6649,
// edge/top (0) -> core (1)
const vec3 PAL[7] = vec3[7](
  vec3(204.0, 81.0, 65.0) / 255.0,   // #CC5141
  vec3(222.0, 91.0, 68.0) / 255.0,   // #DE5B44
  vec3(235.0, 105.0, 76.0) / 255.0,  // #EB694C
  vec3(247.0, 120.0, 88.0) / 255.0,  // #F77858
  vec3(254.0, 139.0, 103.0) / 255.0, // #FE8B67
  vec3(255.0, 166.0, 131.0) / 255.0, // #FFA683
  vec3(255.0, 196.0, 164.0) / 255.0  // #FFC4A4
);

// ---------- noise
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
// ordered-dither threshold, 16x16 Bayer (recursive 2x2, no lookup table)
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
float bayer16(vec2 a) { return bayer8(0.5 * a) * 0.25 + bayer2(a); }

vec3 palette(float v) {
  v = clamp(v, 0.0, 1.0) * 6.0;
  int i = int(min(floor(v), 5.0));
  return mix(PAL[i], PAL[i + 1], v - float(i));
}

// ---------- ground: ink + static film grain (PCG hash: h21 tiles on whole
// pixels)
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
float pcg01(uint v) { return float(pcg(v)) / 4294967295.0; }
float groundGrain(vec2 css) {
  uvec2 c = uvec2(ivec2(floor(css)) + 65536);
  uint seed = pcg(c.x + pcg(c.y));
  return pcg01(seed) + pcg01(seed ^ 0x9E3779B9u) - 1.0;
}

// ---------- flame (Leo's flamme_shader_v1, see lab/glsl.ts FLAME_GLSL)
// "Paliers tramés": 5 hard zones whose seams are dithered 16x16
float zoneLevel(float v) {
  return floor(v * 5.0 + (bayer16(gl_FragCoord.xy / uDpr) - 0.5) * 0.7) / 5.0 + 0.1;
}
vec4 flame(vec2 fp, float t, float k, float wk, float W, float tz, float warm) {
  k = max(k, 0.001);
  float x = fp.x;
  float yn = fp.y;
  float y = yn / k;

  float hy = clamp(y, 0.0, 1.2);
  float w1 = fbm(vec2(x * 2.2, yn * 1.6 - t * 1.9));
  float w2 = fbm(vec2(x * 2.2 + 5.3, yn * 1.6 - t * 1.9 + 3.1));
  vec2 q = vec2(x + (w1 - 0.5) * 0.20 * (0.25 + hy), yn + (w2 - 0.5) * 0.10);
  float qys = q.y / k;

  float yy = clamp(qys, 0.0, 1.0);
  float largeur = W * wk * 0.235 * pow(max(1.0 - yy, 0.0), 0.75) * (0.62 + 0.38 * smoothstep(0.0, 0.38, yy));
  float d = largeur - abs(q.x);
  d += (fbm(vec2(q.x * 7.0, q.y * 3.5 - t * 2.4)) - 0.5) * 0.09 * (0.4 + hy);
  float m = vnoise(vec2(q.x * 26.0, q.y * 14.0 - t * 4.0));
  float m2 = vnoise(vec2(q.x * 11.0 + 3.0, q.y * 7.0 - t * 3.0));
  float pres = smoothstep(0.07, 0.0, d);
  float m3 = vnoise(vec2(q.x * 40.0 + 7.0, q.y * 22.0 - t * 5.0));
  d -= pres * (step(0.58, m) * 0.045 + step(0.66, m2) * 0.08 + step(0.6, m3) * 0.025);
  float cr = fbm(vec2(q.x * 7.0, q.y * 4.5 - t * 2.2));
  d -= smoothstep(0.60, 0.70, cr) * 0.06 * smoothstep(0.25, 0.8, y) * pres;
  d = min(d, yn * 3.0);
  float aa = fwidth(d) * 0.75;
  float masque = smoothstep(-aa, aa, d);

  float coeur = clamp(d / max(largeur, 0.05), 0.0, 1.0);
  float coulee = fbm(vec2(q.x * 4.6 + 1.3, q.y * 1.0 - tz * 2.0));
  float marbre = abs(fbm(vec2(q.x * 6.0 - 2.0, q.y * 1.4 - tz * 2.1)) - 0.5) * 2.0;
  float v = 0.52 - y * 0.95 + coeur * 0.78 + (coulee - 0.5) * 0.75 - marbre * 0.18 - warm * 0.22;
  vec3 col = palette(min(zoneLevel(v), 1.0));

  float xr = x / (W * wk);
  col += vec3(255.0, 232.0, 205.0) / 255.0 * 0.28 * (1.0 - 0.6 * warm) * exp(-length(vec2(xr * 3.2, (y - 0.18) * 1.3)) * 5.5);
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

// "Dither 16 léger" laid over the flame in Soft light at 30 %
vec3 flameTexture(vec3 b, vec2 frag) {
  vec3 S = vec3(step(bayer16(frag / uDpr), dot(b, LUMA) + 0.12));
  vec3 r = mix(b - (1.0 - 2.0 * S) * b * (1.0 - b), b + (2.0 * S - 1.0) * (sqrt(b) - b), step(0.5, S));
  return mix(b, r, 0.3);
}

// ---------- logo stencil: signed distance in logo units, p with y UP
float logoSd(vec2 p) {
  vec2 suv = vec2(p.x * uSdfXf.x + uSdfXf.y, (LOGO_H - p.y) * uSdfXf.x + uSdfXf.z);
  if (any(lessThan(suv, vec2(0.0))) || any(greaterThan(suv, vec2(1.0)))) return 99.0;
  return texture(uSdf, suv).r;
}

// ---------- exit: columns (5 / 3 / 2, as the homepage reel's grid)
int columnOf(vec2 frag) { return int(min(floor(frag.x / uRes.x * uCols), uCols - 1.0)); }
// 1 where this pixel's column still covers the page (it clears bottom to top)
float columnCover(vec2 frag) {
  return step(uRes.y - frag.y, (1.0 - uColClear[columnOf(frag)]) * uRes.y);
}
// The layer's colour, by distance behind its rising edge (css px): the
// flame palette, light at the edge -> deep behind, soft fbm mottling + grain
vec3 layerColor(vec2 frag, float dEdge) {
  vec2 css = frag / uDpr;
  float v = exp(-max(dEdge, 0.0) / (0.32 * uRes.y / uDpr)) * 0.92 + (fbm(css * 0.003 + vec2(3.0, uOT * 0.08)) - 0.5) * 0.16;
  return palette(v) + groundGrain(css) * 0.022;
}

bool inBox(vec2 p, vec4 b) { return p.x >= b.x && p.y >= b.y && p.x <= b.z && p.y <= b.w; }

void main() {
  vec2 frag = gl_FragCoord.xy;
  float upp = LOGO_H / uLogoPx; // logo units per device px
  vec2 p = (frag - uCenter) * upp + vec2(LOGO_W, LOGO_H) * 0.5;
  float y01 = frag.y / uRes.y;

  float alpha = columnCover(frag);
  if (alpha <= 0.0) { fragColor = vec4(0.0); return; }

  vec3 col = INK + groundGrain(frag / uDpr) * 0.0078;
  vec3 groundCol = col;

  // the flame-coloured layer rising in every column (the old orange)
  float cf = uColFill[columnOf(frag)];
  float layerA = clamp((cf - y01) * uRes.y + 0.5, 0.0, 1.0) * step(0.0001, cf);
  if (layerA > 0.0) col = mix(col, layerColor(frag, (cf - y01) * uRes.y / uDpr), layerA);

  if (!inBox(p, uBox)) { fragColor = vec4(col * alpha, alpha); return; }
  float t = uT;

  // the logo's ghost: its empty inside, barely off the ground
  float sdPx = logoSd(p) / upp;
  float maskA = clamp(0.5 - sdPx, 0.0, 1.0);
  col = mix(col, mix(groundCol + 0.024, col, layerA), maskA);

  // the flame, through the logo - only within 2 px of it (fwidth needs the
  // neighbours of every visible pixel)
  vec2 fp = vec2((p.x - LOGO_W * 0.5) / 110.0, (p.y + 6.0) / 110.0);
  float fa = 0.0;
  if (uH > 0.001 && sdPx < 2.0) {
    vec4 f = flame(fp, t, uH, uWk, WIDTH, uTz, uWarm);
    f.rgb = flameTexture(f.rgb, frag);
    fa = f.a * maskA;
    col = mix(col, f.rgb, fa * (1.0 - layerA));
  }

  // where the layer has passed, the logo is solid paper; then it goes up in
  // flames itself: pulled up into tongues, breaking into chunks bottom
  // first, every chunk's edge dissolving through a 16x16 dither
  vec2 src = p;
  float keep = 1.0;
  if (uBurn > 0.0) {
    float b = uBurn;
    float dz = (bayer16(frag / uDpr) - 0.5) * 0.6;
    float tongue = vnoise(vec2(p.x * 0.34, p.y * 0.05 - t * 2.6));
    tongue *= tongue; // narrow, pointed licks
    float sway = (vnoise(vec2(p.y * 0.12 - t * 3.0, p.x * 0.08)) - 0.5) * (2.0 + 0.12 * max(p.y, 0.0));
    src = p - vec2(sway * b, b * b * (4.0 + 70.0 * tongue));
    float chunks = vnoise(src * vec2(0.26, 0.11) + 13.0) * 0.82 + vnoise(src * vec2(0.6, 0.3) + 4.0) * 0.18;
    keep = step(b * 1.5 - 0.45 + dz + 0.5 * (1.0 - clamp(src.y / LOGO_H, 0.0, 1.0)), chunks);
  }
  if (layerA > 0.0) {
    float solid = clamp(0.5 - logoSd(src) / upp, 0.0, 1.0) * keep;
    col = mix(col, PAPER, solid * layerA);
  }

  // the flame's own little sparks: in the logo where there's no fire, and
  // free above its top (never on the sides); none once it burns out
  if (uH > 0.25 && uExiting < 0.5) {
    bool above = p.y > LOGO_H - 2.0 && p.x > 6.0 && p.x < LOGO_W - 6.0;
    float sp = flameSparks(fp, t, uH, uWk, WIDTH) * (above ? 1.0 : maskA) * (1.0 - fa);
    col = mix(col, CREAM, sp);
  }

  // ember at the flint: a small hard-stepped glow that fades
  if (uEmber > 0.02) {
    vec2 rel = (p - uIgn) * vec2(1.0, 1.6);
    float ez = floor(uEmber * exp(-length(rel) / 2.2) * 4.0) / 4.0;
    col = mix(col, palette(ez * 0.8), step(0.25, ez) * (1.0 - layerA));
  }

  // strike flash: a torn cream burst, one step
  if (uFlash > 0.0) {
    float rr = length(p - uIgn) - 3.2 * uFlash + (vnoise((p - uIgn) * 1.4 + t * 7.0) - 0.5) * 2.4;
    col = mix(col, CREAM, step(rr, 0.0) * (1.0 - layerA));
  }

  // flint sparks: crisp streaks along their velocity, cream -> coral as
  // they cool
  if (uSpCount > 0 && inBox(p, uSpBox)) {
    float wide = max(0.25, upp * 0.8);
    for (int i = 0; i < ${MAX_SPARKS}; i++) {
      if (i >= uSpCount) break;
      vec2 vel = uSp[i].zw;
      float spd = length(vel) + 1e-3;
      vec2 dir = vel / spd;
      vec2 d = p - uSp[i].xy;
      float along = dot(d, dir);
      float across = abs(dot(d, vec2(-dir.y, dir.x)));
      float len = clamp(spd * 0.04, 0.5, 4.0);
      float s = step(-len, along) * step(along, 0.2) * step(across, wide);
      float a = uSpA[i];
      vec3 sc = a < 0.4 ? CREAM : (a < 0.75 ? palette(0.5) : palette(1.0 / 6.0));
      col = mix(col, sc, s * (1.0 - layerA));
    }
  }

  fragColor = vec4(col * alpha, alpha);
}
`;
