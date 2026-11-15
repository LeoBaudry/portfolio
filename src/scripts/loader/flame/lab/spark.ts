import * as THREE from 'three';
import { createLab, query } from './harness';
import { FLAME_GLSL, GROUND_GLSL, LOGO_GLSL, NOISE_GLSL, labMaterial, logoUniforms } from './glsl';
import { groundUniforms, initGround } from './ground';
import { buildLogoSdf, LOGO_H, LOGO_W } from '../logo-sdf';
import { columnCount, EXIT_GLSL, exitAt, GRID_SPAN, GRID_STAGGER, MAX_COLS, STROKES, BURNS } from './exit';

// "L'étincelle qui n'arrive pas à prendre" (Leo's pick, 2026-11-11).
// Black, and sparks thrown from the base of the logo in jolts, like a
// lighter that strikes badly. Each real jump of the load is a strike;
// between jumps it retries, weaker. The story follows the load:
// - 0-5 %: sparks only;
// - 5-50 %: each strike lights a brief flame in the logo - a dry rise, then
//   it falls back in 2-3 hard drops - a little higher every time;
// - 50 %: it catches with a whoomp (shoots past its size, settles), and holds;
// - 50-100 %: the flame grows to full size; each load step makes it jolt
//   (small, light jolts: Leo 2026-11-12 tried big crouch + blast steps and
//   preferred these);
// - 100 %: a last whoomp past full size, then it races (faster, restless)
//   to announce the exit.
//
// Shape (Leo 2026-11-12): the flame is finer than the old 1.9 x the
// reference, so it no longer fills the logo (1.2 was too thin; lab toggle
// "Largeur" compares WIDTHS); the logo's empty inside is a
// ghost barely lighter than the ground (barely darker on light), so the logo
// reads even without the fire. The flame's own little sparks may leave the
// logo above its top now and then (not on the sides).
//
// Grid + exit (2026-11-14, Leo: "comme mon loader actuel", without the
// orange): see exit.ts.
//
// Loading bar (2026-11-11): along the bottom edge of the screen, full width,
// 6 px, filling left to right - hot at its head, cooling behind it in a
// smooth gradient (no steps) and moving smoothly (every frame, not on
// twos). It's HTML/CSS (#load-bar in spark.astro), so it never makes the
// canvas redraw. (Rejected: a hairline under the logo whose head was the
// flint; then a stepped-colour shader bar drawn on twos.)
//
// Default: the flame is seen through the logo (the approved stencil look).
// ?mask=0 shows a bare flame instead, to compare.
//
// Perf: drawn on twos only (12 fps, nothing redrawn in between); pixels
// outside the logo's box only get the cheap background; the flame is only
// computed inside the logo, and the sparks only inside their own bounds.

// Test toggle (2026-11-12). Leo: at full size, through the logo, the
// colour bands roll up like waves and the colours are off. Why: the logo
// only shows the bottom ~60 % of the full-size flame, so (1) the inner
// zones, scrolling ~2 flame heights / s, cross the 120 px logo in ~0.3 s
// (30 px jumps per step on twos), and (2) it sits in the pale core - mostly
// creams / peaches. "corrige", easing in from 50 % to 100 %: the zones' own
// clock slows to 45 % (outline untouched), and the palette shifts warmer
// (v - 0.22, cream glow x0.4). "avant" = Leo's reference unchanged.
// Remembered in this browser; ?zones=avant overrides it.
const ZONE_MODES = ['avant', 'corrige'] as const;
type ZoneMode = (typeof ZONE_MODES)[number];
const ZONE_LABELS: Record<ZoneMode, string> = { avant: 'avant', corrige: 'corrigé' };
const ZONE_KEY = 'lab-spark-zones';

function readZoneMode(): ZoneMode {
  const q = query.get('zones') as ZoneMode;
  if (ZONE_MODES.includes(q)) return q;
  try {
    const saved = localStorage.getItem(ZONE_KEY) as ZoneMode;
    if (ZONE_MODES.includes(saved)) return saved;
  } catch {
    /* blocked storage: default */
  }
  return 'corrige';
}

// Masked flame width over the reference (lab toggle; ?w=1.4 overrides).
const WIDTHS = [1.4, 1.55, 1.7];
const WIDTH_KEY = 'lab-spark-width';

const MAX_SPARKS = 32;
const CATCH = 0.5; // progress at which the flame holds
const IGNITION = { x: 35, y: -5 }; // logo units (y up): the flint, under the logo, on the flame's axis

const fragmentShader = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uT;
uniform float uBgT;
uniform float uLogoPx;
uniform float uMask;
uniform float uH;       // flame height 0-1
uniform float uEmber;   // glow left at the flint after a strike, 0-1
uniform float uFlash;   // strike flash, 0-1 (one step)
uniform float uTz;      // clock of the flame's inner colour zones (see ZONE_MODES)
uniform float uWarm;    // 0-1, warmer palette at full size
uniform float uW;       // silhouette width over the reference (masked; see WIDTHS)
uniform float uWk;      // flame width / full width
uniform vec2 uIgn;
uniform vec4 uBox;      // everything drawn lies in here (logo units: x0, y0, x1, y1)
uniform vec4 uSpBox;    // ... and the sparks in here
uniform float uExiting;  // 1 once the exit has started
uniform int uLogoMode;   // logo over the exit's layer: 0 Encre, 1 Négatif, 2 Solide (LOGO_MODES)
uniform int uSpCount;
uniform vec4 uSp[${MAX_SPARKS}];    // x, y, vx, vy (logo units, /s)
uniform float uSpA[${MAX_SPARKS}];  // age / life
uniform float uBurn;     // exit (Solide): 0-1, the solid logo going up in flames
uniform int uBurnMode;   // how (BURNS): 0 Subtil, 1 Anguleux, 2 Éclats, 3 Paliers
uniform int uFTex;       // flame texture (FLAME_TEXTURES), 0 = none
uniform int uFBlend;     // how it's blended (FLAME_BLENDS)
uniform float uFAmt;     // its strength, 0-1
uniform vec3 uSolidCol;  // colour of the solid logo as it burns out (lab toggle)
uniform float uBurnDz;   // width of the burn-out's dither band (lab slider)
uniform float uBurnDzPx; // its dot size, css px (lab slider)
uniform int uBurnDzN;    // its matrix: 0 = 4x4, 1 = 8x8, 2 = 16x16 (lab toggle)

${NOISE_GLSL}
${GROUND_GLSL}
${FLAME_GLSL}
${LOGO_GLSL}
${EXIT_GLSL}

bool inBox(vec2 p, vec4 b) { return p.x >= b.x && p.y >= b.y && p.x <= b.z && p.y <= b.w; }

float hash12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// value noise with LINEAR interpolation: creased, straight-edged (Brûlure)
float lnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

// ---------- flame texture (lab toggles "Texture" / "Blend" / "Force"): a
// grey s (0.5 = neutral for the contrast blends) laid over the flame's
// colour b. Screen-space textures are in CSS px so they read the same on
// any screen; Papier is fixed to the logo, Braise flows up with the flame.
// bayer2..16: NOISE_GLSL (glsl.ts)
float flameTexture(vec3 b, vec2 frag, vec2 p, vec2 fp, float t) {
  vec2 css = frag / uDpr;
  float lum = dot(b, vec3(0.299, 0.587, 0.114));
  float tw = floor(t * 12.0); // on twos
  if (uFTex == 1) { // Grain: film grain, re-rolled on twos
    return hash12(floor(css) + tw * vec2(17.0, 31.0));
  } else if (uFTex == 2) { // Trame: halftone dots at 45 deg, size = brightness
    vec2 r = mat2(0.7071, -0.7071, 0.7071, 0.7071) * css / 4.0;
    float d = length(fract(r) - 0.5);
    return 1.0 - smoothstep(-0.06, 0.06, d - 0.62 * sqrt(lum));
  } else if (uFTex == 3) { // Hachures: diagonal lines, thicker where darker
    float v = fract((css.x + css.y) / 4.0);
    return smoothstep(-0.08, 0.08, v - (1.0 - lum) * 0.9);
  } else if (uFTex == 4) { // Papier: fibres fixed to the logo
    float fib = fbm(p * vec2(0.9, 2.6)) * 0.6 + fbm(p * 4.5 + 7.0) * 0.4;
    return clamp(0.5 + (fib - 0.5) * 1.6, 0.0, 1.0);
  } else if (uFTex == 5) { // Tramé: ordered 4x4 dither of the brightness
    return step(bayer4(css / 2.0), lum);
  } else if (uFTex == 6) { // Lignes: horizontal scan lines, 3 px
    return 0.5 + 0.5 * cos(css.y * 3.14159 * 2.0 / 3.0);
  } else if (uFTex == 8) { // Dither 16: 16x16 Bayer (256 levels), 1 css px cells - finer, smoother ramps
    return step(bayer16(css), lum);
  } else if (uFTex == 9) { // Dither 16 léger: same, a touch fewer dark dots
    return step(bayer16(css), lum + 0.12);
  } else if (uFTex == 7) { // Braise: coarse noise rising with the flame
    float n = vnoise(fp * vec2(42.0, 26.0) - vec2(0.0, t * 3.2)) * 0.65 + vnoise(fp * vec2(110.0, 70.0) - vec2(0.0, t * 5.0)) * 0.35;
    return clamp(0.5 + (n - 0.5) * 2.2, 0.0, 1.0);
  }
  return 0.5;
}
vec3 blendTexture(vec3 b, float s) {
  vec3 S = vec3(s);
  vec3 r;
  if (uFBlend == 0) r = b * S; // Multiply
  else if (uFBlend == 1) r = mix(2.0 * b * S, 1.0 - 2.0 * (1.0 - b) * (1.0 - S), step(0.5, b)); // Overlay
  else if (uFBlend == 2) r = 1.0 - (1.0 - b) * (1.0 - S); // Screen
  else if (uFBlend == 3) r = mix(b - (1.0 - 2.0 * S) * b * (1.0 - b), b + (2.0 * S - 1.0) * (sqrt(b) - b), step(0.5, S)); // Soft light
  else if (uFBlend == 4) r = clamp(b + S - 0.5, 0.0, 1.0); // Linear light-ish: add around grey
  else r = clamp(1.0 - (1.0 - b) / max(S, 0.08), 0.0, 1.0); // Color burn
  return mix(b, r, uFAmt);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float upp0 = LOGO_H / uLogoPx; // logo units per device px, at rest
  vec2 p = (frag - uRes * 0.5) * upp0 + vec2(LOGO_W, LOGO_H) * 0.5;
  float upp = upp0;
  float y01 = frag.y / uRes.y;

  // ---------- exit: the columns clearing uncover the page
  float alpha = columnCover(frag);
  if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }

  vec3 col = ground(frag, uRes, uBgT);
  vec3 groundCol = col; // the logo's fill keeps it, over the layer too

  // ---------- the flame-coloured layer (replaces the site loader's orange)
  int ci = columnOf(frag);
  float cf = uColFill[ci];
  float layerA = clamp((cf - y01) * uRes.y + 0.5, 0.0, 1.0) * step(0.0001, cf);
  if (layerA > 0.0) col = mix(col, layerColor(frag, (cf - y01) * uRes.y / uDpr), layerA);

  if (!inBox(p, uBox)) { gl_FragColor = vec4(col * alpha, alpha); return; }
  float t = uT;

  // ---------- exit: each stroke's mask stays put while its content (ghost
  // and flame) slides on along its diagonal - q is where this pixel's
  // content comes from. At rest every offset is 0, so q = p.
  vec2 q = p;
  float sdPx = -1.0;
  if (uMask > 0.5) {
    int si = strokeIndex(p);
    q = p - uStrokeOff[si];
    float content = strokeIndex(q) == si ? logoSd(q) : 99.0;
    sdPx = max(logoSd(p), content) / upp;
  }

  // ---------- the logo's ghost: its empty inside, barely off the ground
  // (the ground's own colour, not the layer's: over the exit's layer the
  // logo stays as at the start, like the site loader's logo on the orange)
  float maskA = clamp(0.5 - sdPx, 0.0, 1.0);
  // Over the exit's layer (Leo 2026-11-14: the flame-coloured logo didn't
  // sit on it) the logo goes monochrome as the layer passes it:
  // 0 Encre: its inside takes the layer, the flame burns in dark greys;
  // 1 Négatif: it keeps the dark ground, the flame burns in light greys.
  vec3 fill = groundCol + (uTheme > 0.5 ? -0.028 : 0.024) * uMask;
  if (uLogoMode != 1) fill = mix(fill, col, layerA);
  col = mix(col, fill, maskA);


  // ---------- the flame (through the logo, or bare). Masked, it's only
  // computed within 2 px of the logo: fwidth compares each pixel with its
  // neighbours, so every pixel next to a visible one must run it too, or
  // the logo's antialiased edge would flicker.
  float W = mix(1.0, uW, uMask);
  vec2 fp = vec2((q.x - LOGO_W * 0.5) / 110.0, (q.y + 6.0) / 110.0);
  float fa = 0.0;
  if (uH > 0.001 && sdPx < 2.0) {
    vec4 f = flame(fp, t, uH, uWk, W, 1.0, uTz, uWarm, 0.0);
    if (uFTex > 0) f.rgb = blendTexture(f.rgb, flameTexture(f.rgb, frag, p, fp, t));
    fa = f.a * maskA;
    // monochrome over the layer: the flame's zones as greys (hot core ->
    // the far end: ink for Encre, off-white for Négatif)
    float lum = smoothstep(0.05, 0.75, clamp((dot(f.rgb, vec3(0.299, 0.587, 0.114)) - 0.3) / 0.6, 0.0, 1.0));
    vec3 mono = uLogoMode == 0 ? mix(vec3(0.36), vec3(17.0 / 255.0), lum) : mix(vec3(0.4), vec3(0.94, 0.93, 0.91), lum);
    col = mix(col, mix(f.rgb, mono, layerA), fa * (uLogoMode == 2 ? 1.0 - layerA : 1.0));
  }
  // 2 Solide: where the layer has passed, the logo is a plain solid shape in
  // the ground's ink - no flame, no ghost. Then it goes up in flames - the
  // LOGO itself, not an overlay (Leo 2026-11-14): each pixel shows the logo
  // from further down (src), lifted more where a slow, vertically-stretched
  // noise is high, so its edges pull up into tongues; it breaks into chunks
  // (a second noise, read at src so each chunk holds together as it rises),
  // the bottom first; the lift accelerates (b^2) until it's all gone.
  // Brûlure modes (BURNS): same lift, timing and size as Subtil - only
  // the shapes change. 1 Anguleux: the licks' noise is linear (no smooth
  // interpolation) and folded, so they come out as straight-edged spikes;
  // chunks are faceted too. 2 Éclats: it cracks into polygonal shards
  // (nearest-point cells), each with its own lift and its own moment to go.
  // 3 Paliers: the licks are posterised - stepped heights in narrow bands,
  // like the flame's hard zones.
  if (uLogoMode == 2) {
    float b = uBurn;
    vec2 src = p;
    float keep = 1.0;
    if (b > 0.0) {
      float bottom = 0.5 * (1.0 - clamp(p.y / LOGO_H, 0.0, 1.0)); // bottom first
      // dither (Leo 2026-11-15): every chunk's edge dissolves through a
      // 16x16 Bayer band instead of cutting clean - same dither as the flame
      vec2 dc = frag / (uDpr * uBurnDzPx);
      float dzT = uBurnDzN == 0 ? bayer4(dc) : uBurnDzN == 1 ? bayer8(dc) : bayer16(dc);
      float dz = (dzT - 0.5) * uBurnDz;
      if (uBurnMode == 1) {
        float tongue = 1.0 - abs(2.0 * lnoise(vec2(p.x * 0.34, p.y * 0.05 - t * 2.6)) - 1.0); // folded: peaks
        tongue = tongue * tongue * tongue;
        float sway = (lnoise(vec2(p.y * 0.12 - t * 3.0, p.x * 0.08)) - 0.5) * (2.0 + 0.12 * max(p.y, 0.0));
        src = p - vec2(sway * b, b * b * (4.0 + 70.0 * tongue));
        float chunks = lnoise(src * vec2(0.26, 0.11) + 13.0) * 0.82 + lnoise(src * vec2(0.6, 0.3) + 4.0) * 0.18;
        keep = step(b * 1.5 - 0.45 + dz + 0.5 * (1.0 - clamp(src.y / LOGO_H, 0.0, 1.0)), chunks);
      } else if (uBurnMode == 2) {
        // shards: the cell a pixel's source falls in sets its lift and fate
        vec2 cellQ = p * vec2(0.16, 0.1);
        vec2 id = floor(cellQ);
        float best = 9.0;
        vec2 bid = id;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 c = id + vec2(float(i), float(j));
          vec2 pt = c + vec2(hash12(c), hash12(c + 7.3));
          float d = length(cellQ - pt);
          if (d < best) { best = d; bid = c; }
        }
        float r = hash12(bid + 3.1);
        float lift = b * b * (6.0 + 75.0 * r);
        src = p - vec2((hash12(bid + 5.7) - 0.5) * 8.0 * b * b, lift);
        // the shard leaves whole: its own threshold, bottom ones first
        keep = step(b * 1.5 - 0.45 + dz + bottom, 0.15 + 0.7 * hash12(bid + 9.9));
      } else {
        float tongue = vnoise(vec2(p.x * 0.34, p.y * 0.05 - t * 2.6));
        tongue *= tongue; // narrower, pointed licks
        float sway = (vnoise(vec2(p.y * 0.12 - t * 3.0, p.x * 0.08)) - 0.5) * (2.0 + 0.12 * max(p.y, 0.0));
        if (uBurnMode == 3) {
          float band = floor(p.x / 3.0) * 3.0; // narrow vertical bands...
          tongue = vnoise(vec2(band * 0.34, p.y * 0.05 - t * 2.6));
          tongue = floor(tongue * tongue * 5.0) / 4.0; // ...lifted in hard steps
          sway = floor(sway / 1.5) * 1.5;
        }
        src = p - vec2(sway * b, b * b * (4.0 + 70.0 * tongue));
        float chunks = vnoise(src * vec2(0.26, 0.11) + 13.0) * 0.82 + vnoise(src * vec2(0.6, 0.3) + 4.0) * 0.18;
        if (uBurnMode == 3) chunks = floor(chunks * 6.0) / 6.0 + 0.08;
        keep = step(b * 1.5 - 0.45 + dz + 0.5 * (1.0 - clamp(src.y / LOGO_H, 0.0, 1.0)), chunks);
      }
    }
    float solid = clamp(0.5 - logoSd(src) / upp, 0.0, 1.0) * keep;
    col = mix(col, uSolidCol, solid * layerA);
  }

  // ---------- the flame's own little sparks: in the logo where there's no
  // fire, and free above its top (never on the sides)
  // (none once the strokes leave)
  if (uH > 0.25 && uExiting < 0.5) {
    bool above = p.y > LOGO_H - 2.0 && p.x > 6.0 && p.x < LOGO_W - 6.0;
    vec2 sfp = vec2((p.x - LOGO_W * 0.5) / 110.0, (p.y + 6.0) / 110.0);
    float vis = uMask > 0.5 ? (above ? 1.0 : maskA) : 1.0;
    float sp = flameSparks(sfp, t, uH, uWk, W) * vis * (1.0 - fa);
    col = mix(col, uTheme > 0.5 ? hexc(154., 52., 79.) : hexc(255., 236., 210.), sp);
  }

  // ---------- ember at the flint: a small hard-stepped glow that fades
  if (uEmber > 0.02) {
    vec2 rel = (p - uIgn) * vec2(1.0, 1.6);
    float ez = floor(uEmber * exp(-length(rel) / 2.2) * 4.0) / 4.0;
    col = mix(col, palette(ez * (uTheme > 0.5 ? 0.5 : 0.8)), step(0.25, ez) * (1.0 - layerA)); // (none over the exit layer)
  }

  // ---------- strike flash: a torn cream burst, one step
  if (uFlash > 0.0) {
    float rr = length(p - uIgn) - 3.2 * uFlash + (vnoise((p - uIgn) * 1.4 + t * 7.0) - 0.5) * 2.4;
    col = mix(col, uTheme > 0.5 ? hexc(179., 85., 102.) : hexc(255., 236., 210.), step(rr, 0.0) * (1.0 - layerA));
  }

  // ---------- flint sparks: crisp streaks along their velocity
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
      // dark ground: cream -> pink -> crimson as they cool; light ground:
      // crimson -> pink -> peach (cooling = fading into the paper)
      vec3 sc = uTheme > 0.5
        ? (a < 0.4 ? hexc(154., 52., 79.) : (a < 0.75 ? hexc(198., 111., 118.) : hexc(224., 158., 140.)))
        : (a < 0.4 ? hexc(255., 236., 210.) : (a < 0.75 ? palette(0.5) : palette(1.0 / 6.0))); // = c3 / c1 of the active palette
      col = mix(col, sc, s * (1.0 - layerA));
    }
  }

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

export function initSpark(): void {
  // Settled with Leo 2026-11-15, buttons removed: forget the remembered
  // values so the defaults (= his picks) apply. ?params still override.
  try {
    ['lab-spark-zones', 'lab-spark-width', 'lab-spark-burn-v2', 'lab-spark-logo-v2', 'lab-spark-ftex', 'lab-spark-fblend',
      'lab-spark-famt', 'lab-spark-fzone', 'lab-spark-bdz', 'lab-spark-bdpx', 'lab-spark-bdn'].forEach((k) => localStorage.removeItem(k));
  } catch {
    /* blocked storage: nothing remembered anyway */
  }
  const logoCssPx = Number(query.get('size') ?? 120);
  const bare = query.get('mask') === '0';
  // 512 / 300 texels is plenty for a ~120 px logo (even at 2x) and builds
  // 4x faster than the 1024 default (no hitch when the page opens).
  const sdf = buildLogoSdf(512, 300);
  // The logo, the flint and its sparks (wide: the logo burning up); a bare
  // flame reaches higher.
  const BOX = new THREE.Vector4(-40, IGNITION.y - 8, LOGO_W + 40, bare ? 140 : LOGO_H + 90);
  const material = labMaterial(fragmentShader, {
    ...logoUniforms(sdf),
    uLogoPx: { value: 300 },
    ...groundUniforms(),
    uMask: { value: bare ? 0 : 1 },
    uH: { value: 0 },
    uEmber: { value: 0 },
    uFlash: { value: 0 },
    uTz: { value: 0 },
    uWarm: { value: 0 },
    uW: { value: 1.7 },
    uWk: { value: 0.4 },
    uIgn: { value: new THREE.Vector2(IGNITION.x, IGNITION.y) },
    uBox: { value: BOX.clone() },
    uFTex: { value: 9 },
    uPalMode: { value: 0 },
    uPal: { value: Array.from({ length: 7 }, () => new THREE.Color()) },
    uBurnDz: { value: 0.6 },
    uSolidCol: { value: new THREE.Color() },
    uBurnDzPx: { value: 1 },
    uBurnDzN: { value: 2 },
    uZone: { value: 4 },
    uFBlend: { value: 3 },
    uFAmt: { value: 0.3 },
    uSpBox: { value: new THREE.Vector4() },
    uExiting: { value: 0 },
    uLogoMode: { value: 0 },
    uStrokeProj: { value: new THREE.Vector3(...STROKES.map((st) => st.proj)) },
    uStrokeOff: { value: STROKES.map(() => new THREE.Vector2()) },
    uCols: { value: columnCount() },
    uColFill: { value: new Array(MAX_COLS).fill(0) },
    uColClear: { value: new Array(MAX_COLS).fill(0) },
    uOT: { value: 0 },
    uSpCount: { value: 0 },
    uSp: { value: Array.from({ length: MAX_SPARKS }, () => new THREE.Vector4()) },
    uSpA: { value: new Array(MAX_SPARKS).fill(0) },
    uBurn: { value: 0 },
    uBurnMode: { value: 0 },
  });
  const u = material.uniforms;

  const sparks: Spark[] = [];
  let ember = 0;
  let flash = 0;
  let sinceStrike = 0;
  let nextRetry = 0.6;
  let caught = false;
  let done = false;
  let running = false; // the load has started (no retries during the intro)
  let zoneMode = readZoneMode();
  let zoneClock = 0;
  let lastClock = 0;

  // Flame height. Before it catches: each attempt is a little script - a
  // dry rise in one step, then 2-3 hard drops (`drops`). Once caught: a
  // spring towards the held size, so every push (the catch's whoomp, a
  // jolt per load step, the final rush) overshoots and settles by itself.
  let h = 0;
  let hv = 0; // spring velocity, heights / s
  let drops: { level: number; wait: number }[] = [];
  let agitate = 0; // steps until the next random push, at 100 %
  const SPRING_W = 14; // rad/s (~0.45 s period)
  const SPRING_ZETA = 0.35; // under-damped: overshoots, settles in ~1 s

  // How far along the "won't catch" phase we are, 0-1 (1 = catches).
  const attempt = () => Math.min(lab.state.progress / CATCH, 1);
  const heldSize = () => (done ? 1 : 0.3 + 0.7 * Math.max(0, (lab.state.progress - CATCH) / (1 - CATCH)));

  function burst(power: number): void {
    // A narrow upward jet from the flint - no sparks off to the sides.
    const n = Math.round((5 + 9 * power) * (0.7 + 0.3 * Math.random()));
    for (let i = 0; i < n; i++) {
      const ang = Math.PI / 2 + (Math.random() - 0.5) * 0.7;
      const speed = 25 + Math.random() * 50 * (0.6 + 0.4 * power);
      sparks.push({
        x: IGNITION.x + (Math.random() - 0.5) * 2.4,
        y: IGNITION.y + Math.random() * 1.5,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        age: 0,
        life: 0.15 + Math.random() * 0.25,
      });
    }
    if (sparks.length > MAX_SPARKS) sparks.splice(0, sparks.length - MAX_SPARKS);
    flash = power;
    ember = Math.max(ember, 0.45 + 0.55 * attempt());
  }

  // A strike of the lighter, before the flame holds.
  function strike(power: number): void {
    const a = attempt();
    burst(power);
    sinceStrike = 0;
    // The lighter retries faster as it gets closer to catching.
    nextRetry = 0.9 - 0.4 * a + Math.random() * 0.4;
    if (lab.state.progress <= 0.05) return; // the first strikes: sparks only
    // Each attempt catches a little more: just under the held size at 50 %.
    const peak = (0.06 + 0.26 * a) * (0.7 + 0.3 * power);
    if (peak < h) return;
    h = peak;
    // Dry fall in hard drops; stronger attempts hang on a step or two longer.
    const wait = () => 1 + Math.round(Math.random() * 1.5 + a * 1.5);
    drops = [
      { level: peak * (0.5 + 0.15 * Math.random()), wait: wait() },
      { level: peak * (0.2 + 0.1 * Math.random()), wait: wait() },
      { level: 0, wait: wait() },
    ];
  }

  // The flame took: whoomp - it shoots past its held size, then settles.
  function catchFire(): void {
    caught = true;
    drops = [];
    hv = 6; // ~ +0.35 above the held size at the top of the overshoot
    burst(1);
  }

  function step(dt: number): void {
    if (!caught && lab.state.progress >= CATCH) catchFire();

    if (!caught) {
      const next = drops[0];
      if (next && --next.wait <= 0) {
        h = Math.min(h, next.level);
        drops.shift();
      }
      sinceStrike += dt;
      if (running && sinceStrike > nextRetry) strike(0.45);
    } else {
      // At 100 %: the flame races (faster, random pushes).
      if (done && --agitate <= 0) {
        hv += 1 + Math.random() * 1.5;
        agitate = 2 + Math.floor(Math.random() * 3);
      }
      // Semi-implicit spring, sub-stepped (steps can be up to 1/4 s long).
      const target = heldSize();
      const n = Math.ceil(dt / (1 / 60));
      const sdt = dt / n;
      for (let i = 0; i < n; i++) {
        hv += (SPRING_W * SPRING_W * (target - h) - 2 * SPRING_ZETA * SPRING_W * hv) * sdt;
        h = Math.max(0, h + hv * sdt);
      }
    }

    ember *= Math.exp(-dt / 0.45);

    const drag = Math.exp(-3 * dt);
    for (const s of sparks) {
      s.age += dt;
      s.vx *= drag;
      s.vy = s.vy * drag - 70 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age >= sparks[i].life) sparks.splice(i, 1);
    upload();
  }

  function upload(): void {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    sparks.forEach((s, i) => {
      u.uSp.value[i].set(s.x, s.y, s.vx, s.vy);
      u.uSpA.value[i] = s.age / s.life;
      // the streak trails behind the spark: include its tail
      const len = Math.min(Math.max(Math.hypot(s.vx, s.vy) * 0.04, 0.5), 4) + 1;
      x0 = Math.min(x0, s.x - len);
      y0 = Math.min(y0, s.y - len);
      x1 = Math.max(x1, s.x + len);
      y1 = Math.max(y1, s.y + len);
    });
    u.uSpCount.value = sparks.length;
    u.uSpBox.value.set(x0, y0, x1, y1);
    u.uH.value = h;
    u.uWk.value = 0.4 + 0.6 * Math.min(h, 1);
    u.uEmber.value = ember;
  }

  const barFill = document.getElementById('load-bar-fill');
  let barShown = -1;
  function drawBar(): void {
    const p = lab.state.progress;
    if (!barFill || p === barShown) return;
    barShown = p;
    barFill.style.transform = `translateX(${(p - 1) * 100}%)`;
  }

  // ---------- grid + exit (exit.ts): played at 100 %, or now from the
  // second HUD row's button.
  const loadBar = document.getElementById('load-bar');
  let exitStart = -1; // performance.now() when the exit started, -1 = not yet

  // ---------- left index (spark.astro .ix): its rows light up in turn as
  // the load goes (row k at k / rows of it); the next one is "live" and
  // flickers like an ember (--flk, set on twos in onStep). It rises in at
  // the start and leaves with the strokes (.is-out, see applyExit).
  const ix = document.querySelector<HTMLElement>('.ix');
  const ixRows = Array.from(document.querySelectorAll<HTMLElement>('.ix-row'));
  let ixLit = -1;

  // ---------- count (= the site loader's .site-loader-count, loader-
  // inline.js setDigits): 001 -> 100 with the load, bottom right. Three
  // digit slots, each its own mask: a changed digit leaves up through the
  // top while its replacement rises in from below; leading zeros dimmed.
  // Leaves up through the masks with the logo (countOut).
  const EXPO_OUT_CSS = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const EXPO_IN_CSS = 'cubic-bezier(0.7, 0, 0.84, 0)';
  const slots = Array.from(document.querySelectorAll<HTMLElement>('.lab-digit'));
  let countShown = -1;
  let countChanged = 0;
  let countGone = false;
  function setDigits(value: number, animate: boolean): void {
    const text = String(value).padStart(3, '0');
    const first = text.search(/[1-9]/);
    let changed = 0;
    slots.forEach((slot, i) => {
      slot.classList.toggle('is-leading', first === -1 || i < first);
      const current = slot.lastElementChild as HTMLElement | null;
      if (current && current.textContent === text[i]) return;
      const next = document.createElement('span');
      next.textContent = text[i];
      if (!animate || !current) {
        slot.replaceChildren(next);
        return;
      }
      slot.append(next);
      // leave from wherever it is now - it may still be mid-entrance
      const from = getComputedStyle(current).transform;
      current.getAnimations().forEach((a) => a.cancel());
      const delay = changed++ * 30;
      current
        .animate([{ transform: from === 'none' ? 'translateY(0)' : from }, { transform: 'translateY(-100%)' }], {
          duration: 400, delay, easing: EXPO_OUT_CSS, fill: 'forwards',
        })
        .finished.then(() => current.remove(), () => {});
      next.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], {
        duration: 400, delay, easing: EXPO_OUT_CSS, fill: 'backwards',
      });
    });
  }
  function drawCount(animate = true): void {
    if (countGone) return;
    const p = lab.state.progress;
    const value = p >= 1 ? 100 : Math.max(1, Math.floor(1 + 99 * p));
    const now = performance.now();
    // at most one change per 55 ms (= DIGIT_MIN_INTERVAL), 100 always shows
    if (value === countShown || (animate && value !== 100 && now - countChanged < 55)) return;
    countShown = value;
    countChanged = now;
    setDigits(value, animate);
  }
  function countOut(instant: boolean): void {
    if (countGone) return;
    countGone = true;
    slots.forEach((slot, i) => {
      const d = slot.lastElementChild as HTMLElement | null;
      if (!d) return;
      d.getAnimations().forEach((a) => a.cancel());
      if (instant) d.style.transform = 'translateY(-100%)';
      else d.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], {
        duration: 800, delay: i * 50, easing: EXPO_IN_CSS, fill: 'forwards',
      });
    });
  }
  function countReset(): void {
    countGone = false;
    countShown = -1;
    slots.forEach((slot) => slot.replaceChildren());
    drawCount(false);
  }
  function ixIn(): void {
    if (!ix) return;
    ix.classList.remove('is-in', 'is-out');
    void ix.offsetWidth; // restart the entrance
    ix.classList.add('is-in');
  }
  function drawIndex(): void {
    const p = lab.state.progress;
    const lit = p >= 1 ? ixRows.length : Math.floor(p * ixRows.length);
    if (lit === ixLit) return;
    ixRows.forEach((r, i) => {
      if (i < lit && i >= ixLit && !lab.frozen) ignite(r); // newly lit: misfires first
      if (i >= lit) neon.delete(r), r.style.removeProperty('--neon');
      r.classList.toggle('is-lit', i < lit);
      r.classList.toggle('is-live', i === lit && lab.state.progress > 0);
    });
    ixLit = lit;
    scrollIndex();
  }
  function flickerIndex(): void {
    const flk = String(0.25 + 0.75 * Math.random() ** 0.6);
    ixRows[ixLit]?.style.setProperty('--flk', flk);
    logLive?.style.setProperty('--flk', flk);
  }
  // The index scrolls so the live row (or the last one, once all are lit)
  // sits on the screen's centre line; CSS eases --ix-y (.ix transition).
  function scrollIndex(): void {
    const row = ixRows[Math.min(Math.max(ixLit, 0), ixRows.length - 1)];
    if (row) ix?.style.setProperty('--ix-y', `${-(row.offsetTop + row.offsetHeight / 2)}px`);
  }

  // ---------- neon (Leo: "scintillement néon"): every lit row / log line is
  // a tube. Lighting up plays misfires before it holds; once lit, a rare
  // sputter. Values for --neon, one per 1/12 s step (onStep).
  const IGNITE = [0, 0.9, 0.05, 0.4, 0, 1, 0.55, 1];
  const SPUTTERS = [[0.35, 1], [0.1, 0.7, 0.2, 1], [0.6, 0.25, 1]];
  const neon = new Map<HTMLElement, number[]>();
  const ignite = (el: HTMLElement) => neon.set(el, [...IGNITE]);
  function stepNeon(): void {
    if (Math.random() < 0.035) {
      const lit = [...ixRows.filter((r) => r.classList.contains('is-lit')), ...logEls.filter((l) => l.classList.contains('is-lit'))];
      const el = lit[Math.floor(Math.random() * lit.length)];
      if (el && !neon.has(el)) neon.set(el, [...SPUTTERS[Math.floor(Math.random() * SPUTTERS.length)]]);
    }
    neon.forEach((q, el) => {
      const v = q.shift();
      if (v === undefined) {
        neon.delete(el);
        el.style.removeProperty('--neon');
      } else el.style.setProperty('--neon', String(v));
    });
  }

  // ---------- boot log (spark.astro .log, bottom left): the site's real
  // assets (data-assets: path + size on disk, newest project first), one
  // line per file, spread over the load. The live one counts its bytes up
  // and flickers; done ones light up as neon with their final size. The
  // stack is pushed up by --log-y, eased in tick().
  const ASSETS: [string, number][] = JSON.parse(document.querySelector<HTMLElement>('.log')?.dataset.assets ?? '[]');
  const LOG_SPAN = 0.97 / Math.max(ASSETS.length, 1); // progress per file
  const fmtSize = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(2)} MB`);
  const LOG_KEEP = 7; // lines kept in the DOM (5 shown + the fading ones)
  const logList = document.querySelector<HTMLElement>('.log');
  let logEls: HTMLElement[] = [];
  let logLive: HTMLElement | null = null;
  let logShown = 0; // ASSETS written so far
  let logPush = 0; // px the stack still has to rise (eased to 0 in tick)
  function logLine(k: number, animate: boolean): void {
    if (!logList) return;
    const li = document.createElement('li');
    li.className = 'log-line';
    li.innerHTML = `<span class="log-in"><span class="log-n">${String(k + 1).padStart(2, '0')}</span><span class="log-t"></span><span class="log-s"></span></span>`;
    li.querySelector('.log-t')!.textContent = ASSETS[k][0];
    if (animate) logPush += logEls[0]?.offsetHeight ?? 0;
    logList.append(li);
    logEls.push(li);
    while (logEls.length > LOG_KEEP) logEls.shift()!.remove();
  }
  function finishLive(): void {
    if (!logLive) return;
    const k = Number(logLive.dataset.k);
    logLive.classList.remove('is-live');
    logLive.classList.add('is-lit');
    logLive.querySelector('.log-s')!.textContent = fmtSize(ASSETS[k][1]);
    ignite(logLive);
    logLive = null;
  }
  function drawLog(animate = true): void {
    const p = lab.state.progress;
    while (logShown < ASSETS.length && (p >= 1 || p >= logShown * LOG_SPAN)) {
      finishLive();
      logLine(logShown, animate);
      logLive = logEls[logEls.length - 1];
      logLive.dataset.k = String(logShown);
      logLive.classList.add('is-live');
      logShown++;
    }
    if (p >= 1) finishLive();
    if (!logLive) return;
    // the live file's bytes count up with its slice of the load
    const k = Number(logLive.dataset.k);
    const f = Math.min(Math.max((p - k * LOG_SPAN) / LOG_SPAN, 0), 0.99);
    logLive.querySelector('.log-s')!.textContent = fmtSize(ASSETS[k][1] * f);
  }
  function logReset(): void {
    logList?.classList.remove('is-out');
    logList?.replaceChildren();
    logEls = [];
    logLive = null;
    logShown = 0;
    logPush = 0;
    logList?.style.removeProperty('--log-y');
    neon.clear();
  }
  function logOut(): void {
    if (!logList || logList.classList.contains('is-out')) return;
    logEls.forEach((el, i) => el.style.setProperty('--i', String(i)));
    logList.classList.add('is-out');
  }

  // Grid lines (HTML .lab-grid, = .site-loader-gridline): drawn up from the
  // bottom with the progress, every frame (in the shader they only moved on
  // twos - choppy); in the exit they clear with their column, from the top.
  const gridLines = Array.from(document.querySelectorAll<HTMLElement>('.lab-grid i'));
  function showGridCols(): void {
    const cols = columnCount();
    gridLines.forEach((l, i) => {
      l.style.display = i < cols ? '' : 'none';
      l.classList.toggle('is-last', i === cols - 1);
    });
  }
  showGridCols();
  function drawGrid(full = false): void {
    const p = full ? 1 : lab.state.progress;
    gridLines.forEach((l, i) => {
      l.style.transformOrigin = 'bottom';
      l.style.transform = `scaleY(${Math.min(1, Math.max(0, (p - i * GRID_STAGGER) / GRID_SPAN))})`;
    });
  }


  function applyExit(ms: number): boolean {
    const cols = columnCount();
    const ex = exitAt(ms, cols, BURNS[burnMode].ms);
    u.uOT.value = ms / 1000;
    // the layer's edge in logo units (screen centre = logo centre)
    gridLines.forEach((l, i) => {
      l.style.transformOrigin = 'top';
      l.style.transform = `scaleY(${1 - ex.clear[i]})`;
    });
    u.uExiting.value = ex.barOut ? 1 : 0;
    u.uCols.value = cols;
    // Solide: the logo burns up (uBurn); the other modes slide out as the site
    const burn = u.uLogoMode.value === 2;
    u.uBurn.value = burn ? ex.burn : 0;
    STROKES.forEach((st, i) => {
      const k = burn ? 0 : ex.strokes[i];
      u.uStrokeOff.value[i].set(st.out.x * k, st.out.y * k);
    });
    for (let i = 0; i < MAX_COLS; i++) {
      u.uColFill.value[i] = ex.colFill[i];
      u.uColClear.value[i] = ex.clear[i];
    }
    loadBar?.classList.toggle('is-out', ex.barOut);
    if (ex.barOut) countOut(lab.frozen); // the count leaves with the logo
    if (ex.barOut) ix?.classList.add('is-out'); // the index leaves with the strokes
    if (ex.barOut) logOut(); // and the log
    return ex.done;
  }

  function resetExit(): void {
    exitStart = -1;
    u.uExiting.value = 0;
    u.uStrokeOff.value.forEach((v: THREE.Vector2) => v.set(0, 0));
    if (ix?.classList.contains('is-out')) ixIn();
    if (countGone) countReset();
    if (logList?.classList.contains('is-out')) {
      logReset();
      drawLog(false);
    }
    u.uColFill.value.fill(0);
    u.uColClear.value.fill(0);
    loadBar?.classList.remove('is-out');
    u.uBurn.value = 0;
  }

  // Plays the exit now, from a full flame (also from the HUD buttons).
  function startExit(): void {
    resetExit();
    caught = done = running = true;
    drops = [];
    h = Math.max(h, 1);
    drawGrid(true);
    exitStart = performance.now();
  }

  document.getElementById('exit-play')?.addEventListener('click', startExit);

  // Burn style: lab toggle (exit.ts BURNS; remembered; ?burn=i).
  const BURN_KEY = 'lab-spark-burn-v2'; // v2: Subtil + angular variants
  const burnBtn = document.getElementById('burn-mode');
  let burnMode = 0;
  try {
    const raw = query.get('burn') ?? localStorage.getItem(BURN_KEY);
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isInteger(saved) && saved >= 0 && saved < BURNS.length) burnMode = saved;
  } catch {
    /* blocked storage: default */
  }
  const showBurnMode = () => {
    u.uBurnMode.value = burnMode;
    if (burnBtn) burnBtn.textContent = `Brûlure : ${BURNS[burnMode].label}`;
  };
  burnBtn?.addEventListener('click', () => {
    burnMode = (burnMode + 1) % BURNS.length;
    try {
      localStorage.setItem(BURN_KEY, String(burnMode));
    } catch {
      /* not remembered, that's all */
    }
    showBurnMode();
    startExit();
  });
  showBurnMode();

  // Flame texture: three lab toggles (remembered; ?ftex=i&fblend=i&famt=i).
  // (+ 'Zones': how the flame's inner colour zones meet - glsl.ts zoneLevel)
  const FLAME_TEXTURES = ['Aucune', 'Grain', 'Trame', 'Hachures', 'Papier', 'Tramé', 'Lignes', 'Braise', 'Dither 16', 'Dither 16 léger'];
  const FLAME_BLENDS = ['Multiply', 'Overlay', 'Screen', 'Soft light', 'Add', 'Burn'];
  const FLAME_AMTS = [0.3, 0.6, 1];
  const ftexToggles: [string, string, string[], (i: number) => void][] = [
    ['ftex', 'Texture', FLAME_TEXTURES, (i) => (u.uFTex.value = i)],
    ['fblend', 'Blend', FLAME_BLENDS, (i) => (u.uFBlend.value = i)],
    ['fzone', 'Zones', ['Actuel', 'Paliers francs', 'Doux', 'Lisse', 'Paliers tramés', 'Bandes fines'], (i) => (u.uZone.value = i)],
    ['famt', 'Force', FLAME_AMTS.map((a) => `${Math.round(a * 100)} %`), (i) => (u.uFAmt.value = FLAME_AMTS[i])],
  ];
  ftexToggles.forEach(([key, label, names, apply]) => {
    const btn = document.getElementById(`${key}-mode`);
    const store = `lab-spark-${key}`;
    // Leo's picks 2026-11-15: Dither 16 léger, Soft light, 30 %, Paliers tramés
    let i = ({ ftex: 9, fblend: 3, famt: 0, fzone: 4 } as Record<string, number>)[key] ?? 0;
    try {
      const raw = query.get(key) ?? localStorage.getItem(store);
      const saved = raw === null ? NaN : Number(raw);
      if (Number.isInteger(saved) && saved >= 0 && saved < names.length) i = saved;
    } catch {
      /* blocked storage: default */
    }
    const show = () => {
      apply(i);
      if (btn) btn.textContent = `${label} : ${names[i]}`;
    };
    btn?.addEventListener('click', () => {
      i = (i + 1) % names.length;
      try {
        localStorage.setItem(store, String(i));
      } catch {
        /* not remembered, that's all */
      }
      show();
      lab.invalidate();
    });
    show();
  });

  // Burn-out dither: slider (0 = clean cut; remembered; ?bdz=0.3). Moving
  // it updates a frozen frame live; letting go replays the exit.
  const BDZ_KEY = 'lab-spark-bdz';
  const bdzInput = document.getElementById('bdz') as HTMLInputElement | null;
  const bdzOut = document.getElementById('bdz-val');
  let bdz = 0.6; // Leo 2026-11-15
  try {
    const raw = query.get('bdz') ?? localStorage.getItem(BDZ_KEY);
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isFinite(saved) && saved >= 0 && saved <= 1) bdz = saved;
  } catch {
    /* blocked storage: default */
  }
  const showBdz = () => {
    u.uBurnDz.value = bdz;
    if (bdzInput) bdzInput.value = String(bdz);
    if (bdzOut) bdzOut.textContent = bdz.toFixed(2);
  };
  bdzInput?.addEventListener('input', () => {
    bdz = Number(bdzInput.value);
    showBdz();
    lab.invalidate();
  });
  bdzInput?.addEventListener('change', () => {
    try {
      localStorage.setItem(BDZ_KEY, String(bdz));
    } catch {
      /* not remembered, that's all */
    }
    if (!lab.frozen) startExit();
  });
  showBdz();

  // Its dot size (slider, 1-6 css px, ?bdpx=) and matrix (toggle, ?bdn=).
  const BDPX_KEY = 'lab-spark-bdpx';
  const BDN_KEY = 'lab-spark-bdn';
  const BDN = ['4×4', '8×8', '16×16'];
  const bdpxInput = document.getElementById('bdpx') as HTMLInputElement | null;
  const bdpxOut = document.getElementById('bdpx-val');
  const bdnBtn = document.getElementById('bdn-mode');
  let bdpx = 1;
  let bdn = 2;
  try {
    const rp = Number(query.get('bdpx') ?? localStorage.getItem(BDPX_KEY) ?? NaN);
    if (Number.isFinite(rp) && rp >= 1 && rp <= 6) bdpx = rp;
    const rn = Number(query.get('bdn') ?? localStorage.getItem(BDN_KEY) ?? NaN);
    if (Number.isInteger(rn) && rn >= 0 && rn < BDN.length) bdn = rn;
  } catch {
    /* blocked storage: defaults */
  }
  const showBdMatrix = () => {
    u.uBurnDzPx.value = bdpx;
    u.uBurnDzN.value = bdn;
    if (bdpxInput) bdpxInput.value = String(bdpx);
    if (bdpxOut) bdpxOut.textContent = `${bdpx} px`;
    if (bdnBtn) bdnBtn.textContent = `Matrice : ${BDN[bdn]}`;
  };
  const saveBdMatrix = () => {
    try {
      localStorage.setItem(BDPX_KEY, String(bdpx));
      localStorage.setItem(BDN_KEY, String(bdn));
    } catch {
      /* not remembered, that's all */
    }
  };
  bdpxInput?.addEventListener('input', () => {
    bdpx = Number(bdpxInput.value);
    showBdMatrix();
    lab.invalidate();
  });
  bdpxInput?.addEventListener('change', () => {
    saveBdMatrix();
    if (!lab.frozen) startExit();
  });
  bdnBtn?.addEventListener('click', () => {
    bdn = (bdn + 1) % BDN.length;
    showBdMatrix();
    saveBdMatrix();
    startExit();
  });
  showBdMatrix();

  // ---------- flame palette (lab toggle "Palette", ?pal=i, remembered):
  // variants built around the site's new accent, electric coral #FD6649
  // (2026-11-15), always stop 3 of 7; edge (dark) -> core (cream). Made in
  // OKLCH: lightness climbs, chroma peaks at the accent, the hue drifts
  // like fire (redder at the edge, yellower in the core). The load bar
  // and the index / log / count glows follow (CSS vars on :root).
  // Round 2 (Leo: round 1 "trop loin de la couleur du site" - edges too
  // dark, core too cream, and most of the flame sits in the light stops):
  // tight ranges where the coral dominates.
  // Round 3 (Leo: Serré, "à peine moins agressive"): Serré doux = Serré
  // with chroma x0.84, lightness +0.015, hue +2 (OKLCH) - the default.
  const PALETTES: [string, string[] | null][] = [
    ['Serré doux', ['#CC5141', '#DE5B44', '#EB694C', '#F77858', '#FE8B67', '#FFA683', '#FFC4A4']],
    ['Serré', ['#D33C33', '#E54533', '#F4543A', '#FE6749', '#FE8160', '#FE9E7D', '#FEBD9C']],
    ['Originale', null],
  ];
  const ORIGINAL = ['#9A344F', '#B35566', '#C66F76', '#E09E8C', '#EBB597', '#EECEAB', '#F0E3C0'];
  const PAL_KEY = 'lab-spark-pal-v3'; // v3: Serré doux first
  const palBtn = document.getElementById('pal-mode');
  let palMode = 0;
  try {
    const raw = query.get('pal') ?? localStorage.getItem(PAL_KEY);
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isInteger(saved) && saved >= 0 && saved < PALETTES.length) palMode = saved;
  } catch {
    /* blocked storage: default */
  }
  const rgbTriplet = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
  const showPal = () => {
    const [name, stops] = PALETTES[palMode];
    const p = stops ?? ORIGINAL;
    u.uPalMode.value = stops ? 1 : 0;
    // hex is sRGB: no colour-space conversion (the shader works in sRGB)
    p.forEach((h, i) => u.uPal.value[i].setRGB(...([1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255) as [number, number, number])));
    const root = document.documentElement.style;
    root.setProperty('--pal-bar', `linear-gradient(to left, ${p[6]} 0, ${p[5]} 29px, ${p[4]} 67px, ${p[3]} 117px, ${p[2]} 198px, ${p[1]} 411px, ${p[0]} 100%)`);
    root.setProperty('--glow-a', rgbTriplet(p[2])); // was 198 111 118
    root.setProperty('--glow-b', rgbTriplet(stops ? p[1] : '#AC4C60')); // was 172 76 96
    root.setProperty('--glow-c', rgbTriplet(p[3])); // was 224 158 140
    root.setProperty('--glow-d', rgbTriplet(p[1])); // was 179 85 102
    if (palBtn) palBtn.textContent = `Palette : ${name}`;
  };
  palBtn?.addEventListener('click', () => {
    palMode = (palMode + 1) % PALETTES.length;
    try {
      localStorage.setItem(PAL_KEY, String(palMode));
    } catch {
      /* not remembered, that's all */
    }
    showPal();
    lab.invalidate();
  });
  showPal();

  // Solid logo's colour in the exit (Leo 2026-11-15: white rather than
  // black? - toggle; ?solid=0|1). White = the site's paper.
  const SOLID_COLS: [string, [number, number, number]][] = [
    ['Blanc', [0xf5 / 255, 0xf4 / 255, 0xf1 / 255]],
    ['Noir', [17 / 255, 17 / 255, 17 / 255]],
  ];
  const SOLID_KEY = 'lab-spark-solidcol';
  const solidBtn = document.getElementById('solid-mode');
  let solidMode = 0;
  try {
    const raw = query.get('solid') ?? localStorage.getItem(SOLID_KEY);
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isInteger(saved) && saved >= 0 && saved < SOLID_COLS.length) solidMode = saved;
  } catch {
    /* blocked storage: default */
  }
  const showSolid = () => {
    u.uSolidCol.value.setRGB(...SOLID_COLS[solidMode][1]);
    if (solidBtn) solidBtn.textContent = `Logo sortie : ${SOLID_COLS[solidMode][0]}`;
  };
  solidBtn?.addEventListener('click', () => {
    solidMode = (solidMode + 1) % SOLID_COLS.length;
    try {
      localStorage.setItem(SOLID_KEY, String(solidMode));
    } catch {
      /* not remembered, that's all */
    }
    showSolid();
    startExit();
  });
  showSolid();

  // Logo over the layer: lab toggle (remembered; ?logo=i overrides).
  const LOGO_MODES = ['Solide', 'Encre', 'Négatif'];
  const LOGO_KEY = 'lab-spark-logo-v2'; // v2: Solide added first (the default)
  const logoBtn = document.getElementById('logo-mode');
  let logoMode = 0; // Solide
  try {
    const raw = query.get('logo') ?? localStorage.getItem(LOGO_KEY);
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isInteger(saved) && saved >= 0 && saved < LOGO_MODES.length) logoMode = saved;
  } catch {
    /* blocked storage: default */
  }
  const showLogoMode = () => {
    u.uLogoMode.value = [2, 0, 1][logoMode]; // button order -> shader mode
    if (logoBtn) logoBtn.textContent = `Logo : ${LOGO_MODES[logoMode]}`;
  };
  logoBtn?.addEventListener('click', () => {
    logoMode = (logoMode + 1) % LOGO_MODES.length;
    try {
      localStorage.setItem(LOGO_KEY, String(logoMode));
    } catch {
      /* not remembered, that's all */
    }
    showLogoMode();
    startExit(); // show it right away
  });
  showLogoMode();

  let lastTick = performance.now();
  function tick(now: number): void {
    const dt = Math.min((now - lastTick) / 1000, 0.05);
    lastTick = now;
    const move = !lab.frozen;
    // log stack: rises by the pushed amount, eased out
    if (move && logList) {
      logPush *= Math.exp(-dt * 14);
      if (logPush < 0.3) logPush = 0;
      logList.style.setProperty('--log-y', `${logPush}px`);
    }
    requestAnimationFrame(tick);
  }

  const lab = createLab(material, {
    alpha: true,
    minDuration: 6,
    delay: 0.6,
    redrawOnProgress: false,
    onFrame: () => {
      drawBar();
      drawIndex();
      drawCount();
      drawLog();
      if (exitStart < 0) {
        drawGrid();
        return;
      }
      // the exit moves every frame, not on twos (until it's over)
      if (!applyExit(performance.now() - exitStart)) lab.invalidate();
    },
    onResize: (_w, _h, dpr) => {
      u.uLogoPx.value = logoCssPx * dpr;
      u.uDpr.value = dpr;
    },
    onReset: () => {
      sparks.length = 0;
      h = hv = ember = flash = 0;
      drops = [];
      caught = done = running = false;
      sinceStrike = 0;
      lab.state.clockScale = 1;
      resetExit();
      ixLit = -1;
      ixIn();
      countReset();
      logReset();
      upload();
    },
    onJump: () => {
      running = true;
      if (!caught) {
        strike(1);
      } else {
        // Once lit, each load step makes the flame jolt (and spark a little).
        hv += 2;
        burst(0.5);
      }
    },
    onStep: (dt) => {
      applyZones();
      step(dt);
      flickerIndex();
      stepNeon();
      // A strike's flash shows on exactly one step.
      u.uFlash.value = flash;
      flash = 0;
    },
    onComplete: () => {
      if (!caught) catchFire();
      done = true;
      hv += 4; // last whoomp, past full size
      lab.state.clockScale = 1.5;
      if (exitStart < 0) startExit(); // the exit (exit.ts)
    },
  });

  // Inner-zone clock and warmth for the current mode and progress.
  function applyZones(): void {
    const p = lab.state.progress;
    const f = Math.min(Math.max((p - CATCH) / (1 - CATCH), 0), 1);
    const full = zoneMode === 'corrige' ? f * f * (3 - 2 * f) : 0; // smoothstep
    // Accumulated, so a change of rate never makes the zones jump.
    zoneClock += (lab.state.clock - lastClock) * (1 - 0.55 * full);
    lastClock = lab.state.clock;
    u.uTz.value = zoneClock;
    u.uWarm.value = full;
  }

  const zoneBtn = document.getElementById('zone-mode');
  const showZoneMode = () => {
    if (zoneBtn) zoneBtn.textContent = `Couleurs : ${ZONE_LABELS[zoneMode]}`;
  };
  zoneBtn?.addEventListener('click', () => {
    zoneMode = ZONE_MODES[(ZONE_MODES.indexOf(zoneMode) + 1) % ZONE_MODES.length];
    try {
      localStorage.setItem(ZONE_KEY, zoneMode);
    } catch {
      /* not remembered, that's all */
    }
    showZoneMode();

    applyZones();
    lab.invalidate();
  });
  showZoneMode();

  // ---------- width toggle
  const widthBtn = document.getElementById('width');
  let width = Number(query.get('w'));
  if (!width) {
    try {
      width = Number(localStorage.getItem(WIDTH_KEY)) || 1.7; // Leo's pick 2026-11-15
    } catch {
      width = 1.7;
    }
  }
  const showWidth = () => {
    u.uW.value = width;
    if (widthBtn) widthBtn.textContent = `Largeur : ${width}`;
  };
  widthBtn?.addEventListener('click', () => {
    const i = WIDTHS.indexOf(width);
    width = WIDTHS[(i + 1) % WIDTHS.length];
    try {
      localStorage.setItem(WIDTH_KEY, String(width));
    } catch {
      /* not remembered, that's all */
    }
    showWidth();
    lab.invalidate();
  });
  showWidth();

  // dark only (Leo 2026-11-14: one loader, one gradient - a light version
  // would split its identity); the lab's texture toggle still works
  initGround(u, () => lab.invalidate(), { darkOnly: true });
  ixIn();
  lab.start();
  requestAnimationFrame(tick);
  if (lab.frozen) {
    document.documentElement.classList.add('is-frozen');
    // ?p=0.3&t=3&h=0.2&ember=0.8&sparks=1; &xt=1500 = exit frame (ms in)
    if (query.has('sparks')) strike(1);
    for (let i = 0; i < 2; i++) step(1 / 12); // let the burst fly a little
    h = Number(query.get('h') ?? h);
    zoneClock = lastClock = lab.state.clock;
    applyZones();
    ember = Number(query.get('ember') ?? ember);
    upload();
    drawBar();
    drawGrid();
    drawIndex();
    drawCount(false);
    drawLog(false);
    if (query.has('xt')) {
      applyExit(Number(query.get('xt')));
    }
    lab.invalidate();
  }
  // Column count follows the width; during an exit applyExit redraws all.
  window.addEventListener('resize', () => {
    u.uCols.value = columnCount();
    showGridCols();
    if (lab.frozen && query.has('xt')) applyExit(Number(query.get('xt')));
    else if (exitStart < 0) drawGrid();
    lab.invalidate();
  });
}
