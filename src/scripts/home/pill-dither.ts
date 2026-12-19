// The "Voir le projet" pill's dithered fill (projects-reel.ts) - shared with
// its lab, /lab/dither. Picked there 2026-12-19: Bayer 8x8, a ragged front
// whose row offsets keep changing as the fill moves (Leo: the same rows
// always had the same offsets), 1px cells, a band of 45% of the width.

export const FILL_CELL = 1;
export const FILL_BAND = 0.25; // was 0.45 - narrowed (Leo, 2026-12-19)
// How far a row's front can run ahead / lag behind, as a share of the width.
export const FILL_RAGGED = 0.07;

function bayer(n: number): number[][] {
  let m = [[0]];
  for (let size = 1; size < n; size *= 2) {
    const next = Array.from({ length: size * 2 }, () => new Array<number>(size * 2).fill(0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + size] = v + 2;
        next[y + size][x] = v + 3;
        next[y + size][x + size] = v + 1;
      }
    }
    m = next;
  }
  return m;
}
const B8 = bayer(8);
// Threshold of cell (x, y), 0..1.
export const bayerThreshold = (x: number, y: number) => (B8[y & 7][x & 7] + 0.5) / 64;

export function hash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth 2D value noise, 0..1.
function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

// A row's front offset, -1..1: noise over the rows AND the progress, so
// the front's shape keeps changing as the fill moves. `rowScale`: rows per
// noise cell (kept in CSS px, whatever the screen's pixel ratio).
export function raggedOffset(row: number, p: number, rowScale: number): number {
  const broad = valueNoise(row / (4 * rowScale), p * 6, 11);
  const fine = valueNoise(row / (1.5 * rowScale), p * 14, 23);
  return (broad * 0.7 + fine * 0.3) * 2 - 1;
}

// Whether cell (cx, cy) of a cols-wide grid is filled at progress p: solid
// behind, a dithered band ahead (its tip enters at the left at p = 0, its
// solid end leaves the right at p = 1), each row shifted by its offset.
export function fillLit(cx: number, cy: number, cols: number, p: number, rowScale: number, band = FILL_BAND, ragged = FILL_RAGGED): boolean {
  const x = (cx + 0.5) / cols + raggedOffset(cy, p, rowScale) * ragged;
  // Wide enough that the ragged rows are all empty at 0 and full at 1.
  const span = 1 + band + 2 * ragged;
  const density = (p * span - ragged - x) / band;
  if (density <= 0) return false;
  if (density >= 1) return true;
  return bayerThreshold(cx, cy) < density;
}
