// Loader exit for /lab/spark = the CURRENT site loader's exit
// (loader/loader-inline.js, same timings), adapted to the lab's changes:
// 1. the background "turns orange" from the bottom up in every column at
//    once (ORANGE 700 ms, WIPE) - here one plain, very lightly textured
//    colour (layerColor), under the grid lines and the logo. Where it
//    passes, the logo turns solid ink (lab "Logo", default Solide);
// 2. at 60 % of it, Solide: the logo itself goes up in flames (burn) -
//    pulled up into tongues, breaking into chunks, bottom first. Other
//    logo modes: as the site, the strokes carry on along their own axis out of their
//    masks (LOGO_OUT 800 ms, EXPO_IN, 100 ms stagger), taking the flame;
//    the loading bar leaves with them;
// 3. then the columns clear one by one, left to right, each bottom to top
//    (COLUMN_OUT 700 ms, 70 ms stagger), grid lines with them.
//
// (2026-11-14, dropped after Leo's rounds: Mix / Braise / Encre / Panneau /
// Zoom exits, the logo inverting under the swipe, the flame going out in
// flakes before it. Leo: "reprends le loader actuel du site", then see.)
//
// While loading: the homepage reel's grid lines (5 / 3 / 2 columns) draw up
// from the bottom with the progress (same stagger / span) - HTML (.lab-grid),
// moved every frame: in the shader they only moved on twos (choppy).
// Everything is a pure function of the exit's time (exitAt), drawn every
// frame; ?xt=ms freezes any frame.

import { logoStrokes } from '../../../../utils/logo';

export const GRID_STAGGER = 0.08;
export const GRID_SPAN = 0.68;
export const MAX_COLS = 5;

/** CSS cubic-bezier(x1, y1, x2, y2) as a function of x in 0-1. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (bx(mid) < x) lo = mid;
      else hi = mid;
    }
    return by((lo + hi) / 2);
  };
}
const EXPO_IN = cubicBezier(0.7, 0, 0.84, 0);
const WIPE = cubicBezier(0.76, 0, 0.24, 1); // = #page-wipe's ease

/** Strokes (logo.svg order), in shader logo units (y up). */
const ACROSS = { x: 55 / Math.hypot(55, 37), y: 37 / Math.hypot(55, 37) };
export const STROKES = logoStrokes.map(({ d, travel }) => {
  const n = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
  let sx = 0;
  let sy = 0;
  let k = 0;
  for (let j = 0; j + 1 < n.length; j += 2, k++) {
    sx += n[j];
    sy += n[j + 1];
  }
  // centre across the strokes (svg coords); slide out (logo units, y up)
  return { proj: (sx / k) * ACROSS.x + (sy / k) * ACROSS.y, out: { x: travel.x, y: -travel.y } };
});

/** Columns at this width: 5 / 3 / 2, as the site loader's CSS. */
export const columnCount = () => (innerWidth > 900 ? 5 : innerWidth > 600 ? 3 : 2);

export interface ExitState {
  /** per column, 0-1: the layer's height. */
  colFill: number[];
  /** 0-1 per stroke: how far it has slid out of its mask. */
  strokes: number[];
  /** 0-1: the solid logo going up in flames (instead of the slide). */
  burn: number;
  /** per column, 0-1: cleared bottom to top. */
  clear: number[];
  barOut: boolean;
  done: boolean;
}

// = loader-inline.js
const HOLD = 250; // ms at 100 % before anything moves (the last whoomp shows)
const ORANGE = 700;
const LOGO_OUT_AT = 0.6;
const LOGO_OUT = 800;
const LOGO_OUT_STAGGER = 100;
const COLUMN_OUT = 700;
const COLUMN_STAGGER = 70;
const OUT_AT = HOLD + ORANGE * LOGO_OUT_AT;
const BURN_DELAY = 120; // the burn starts a beat after the strokes would (Leo: "décale à peine")

/**
 * How the solid logo goes up in flames (lab toggle "Brûlure"; shader
 * uBurnMode). All the same size and motion as Subtil - only the look of
 * the licks changes, angular like the flame's own hard zones (Leo
 * 2026-11-14: the exaggerated ones and the rounded look were rejected).
 */
export const BURNS = [
  { label: 'Subtil', ms: 950 }, // soft pointed licks, rounded chunks
  { label: 'Anguleux', ms: 950 }, // straight-edged spikes, faceted chunks
  { label: 'Éclats', ms: 950 }, // breaks into shards along straight cracks
  { label: 'Paliers', ms: 950 }, // stepped, posterised licks (= the flame's zones)
] as const;
const CLEAR_AT =
  OUT_AT + Math.max(ORANGE * (1 - LOGO_OUT_AT), LOGO_OUT + LOGO_OUT_STAGGER * (STROKES.length - 1));
const span = (ms: number, at: number, dur: number) => (ms - at) / dur;

/** The exit at ms since it started (pure: any frame can be frozen). */
export function exitAt(ms: number, cols: number, burnMs = 950): ExitState {
  const burnAt = OUT_AT + BURN_DELAY;
  // the columns wait for most of a long burn
  const clearAt = Math.max(CLEAR_AT, burnAt + burnMs * 0.75);
  return {
    colFill: new Array(MAX_COLS).fill(WIPE(span(ms, HOLD, ORANGE))),
    strokes: STROKES.map((_, i) => EXPO_IN(span(ms, OUT_AT + i * LOGO_OUT_STAGGER, LOGO_OUT))),
    burn: Math.min(Math.max(span(ms, burnAt, burnMs), 0), 1),
    clear: new Array(MAX_COLS)
      .fill(0)
      .map((_, i) => (i < cols ? WIPE(span(ms, clearAt + i * COLUMN_STAGGER, COLUMN_OUT)) : 1)),
    barOut: ms >= OUT_AT,
    done: ms >= clearAt + COLUMN_OUT + COLUMN_STAGGER * (cols - 1),
  };
}

// Shader side. Needs NOISE_GLSL, GROUND_GLSL (groundGrain, uDpr), LOGO_GLSL
// (LOGO_H) and the flame palette.
export const EXIT_GLSL = /* glsl */ `
uniform vec3 uStrokeProj;   // strokes' centres across them (svg units)
uniform vec2 uStrokeOff[3]; // each stroke's current slide (logo units, y up)
uniform float uCols;        // column count (5 / 3 / 2)
uniform float uColFill[${MAX_COLS}]; // layer per column, 0-1
uniform float uColClear[${MAX_COLS}];
uniform float uOT;          // s since the exit started (texture drift)

int strokeIndex(vec2 p) {
  float q = dot(vec2(p.x, LOGO_H - p.y), normalize(vec2(55.0, 37.0)));
  vec3 d = abs(uStrokeProj - q);
  return d.x < d.y ? (d.x < d.z ? 0 : 2) : (d.y < d.z ? 1 : 2);
}

int columnOf(vec2 frag) { return int(min(floor(frag.x / uRes.x * uCols), uCols - 1.0)); }

// 1 where this pixel's column still covers the page.
float columnCover(vec2 frag) {
  return step(uRes.y - frag.y, (1.0 - uColClear[columnOf(frag)]) * uRes.y);
}

// The layer's colour, by distance behind its leading edge (dEdge, css px):
// the flame palette, cream at the rising edge -> crimson behind, soft fbm
// mottling + the ground's fine grain. (Leo 2026-11-14 kept this one; the
// flat colours, pale gradients, portfolio colours, Papier brûlé /
// Incandescent / Brasier / Lave were all rejected.)
vec3 layerColor(vec2 frag, float dEdge) {
  vec2 css = frag / uDpr;
  float v = exp(-max(dEdge, 0.0) / (0.32 * uRes.y / uDpr)) * 0.92 + (fbm(css * 0.003 + vec2(3.0, uOT * 0.08)) - 0.5) * 0.16;
  return palette(v) + groundGrain(css) * 0.022;
}
`;
