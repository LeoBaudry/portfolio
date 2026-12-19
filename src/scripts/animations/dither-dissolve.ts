// Dither dissolve: a canvas covering something cell by cell with a solid
// colour as `p` goes 0 -> 1. Each cell has a threshold - Bayer 8x8 mixed
// with a smooth noise (so it eats the image in patches), pushed along a
// direction - and is covered once p passes it. Drawn at cell resolution
// and scaled up pixelated (the canvas's CSS: image-rendering: pixelated).
// Tuned in /lab/hero (2026-12-19); first used on the homepage hero
// (projects-reel.ts). The other directions are kept for page transitions.

export type DitherDirection = 'none' | 'down' | 'up' | 'out' | 'in';

export interface DitherOptions {
  /** Cell size, CSS px. */
  cell: number;
  /** 0 = plain Bayer (even), 1 = plain noise (patches). */
  mix: number;
  /** Patch size, CSS px. */
  scale: number;
  /** Where it covers first: down = top first, up = bottom first, out = centre first, in = edges first. */
  direction: DitherDirection;
  /** How much the direction weighs against the pattern, 0-1. */
  directionWeight: number;
  /** The covering colour, #rrggbb. */
  color: string;
}

function bayer8(): number[][] {
  let m = [[0]];
  for (let s = 1; s < 8; s *= 2) {
    const n = Array.from({ length: s * 2 }, () => new Array<number>(s * 2).fill(0));
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = m[y][x] * 4;
        n[y][x] = v;
        n[y][x + s] = v + 2;
        n[y + s][x] = v + 3;
        n[y + s][x + s] = v + 1;
      }
    }
    m = n;
  }
  return m;
}
const B8 = bayer8();

function hash(a: number, b: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

export interface DitherDissolve {
  /** Covered share, 0-1. Cheap when unchanged. */
  draw: (p: number) => void;
  /** Re-measure the canvas (after a resize). */
  resize: () => void;
  /** Build the pattern now (it takes a moment: do it before it's needed). */
  prepare: () => void;
  /** Redraw on the next draw() even at the same coverage - for a canvas
      shared with another dissolve, which drew over it. */
  invalidate: () => void;
}

export function createDitherDissolve(canvas: HTMLCanvasElement, options: DitherOptions): DitherDissolve {
  const ctx = canvas.getContext('2d');
  // Colour as RGBA in a little-endian Uint32 (ImageData's byte order).
  const hex = options.color.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const fill = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

  let thresholds = new Float32Array(0);
  let tMin = 0;
  let tMax = 1;
  let image: ImageData | null = null;
  let built = '';
  let last = -1;

  function build(): void {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!ctx || !w || !h) return;
    const key = `${w}x${h}`;
    if (key === built) return;
    built = key;
    const { cell, mix, direction } = options;
    const scale = options.scale / cell;
    const dirW = direction === 'none' ? 0 : options.directionWeight;
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    canvas.width = cols;
    canvas.height = rows;
    thresholds = new Float32Array(cols * rows);
    tMin = Infinity;
    tMax = -Infinity;
    const cx = cols / 2;
    const cy = rows / 2;
    const rMax = Math.hypot(cx, cy);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const n = noise(x / scale, y / scale) * 0.65 + noise(x / (scale * 0.3), y / (scale * 0.3)) * 0.35;
        let v = ((B8[y & 7][x & 7] + 0.5) / 64) * (1 - mix) + n * mix;
        if (dirW > 0) {
          const rad = Math.hypot(x - cx, y - cy) / rMax;
          // Lowest = covered first.
          const d = direction === 'down' ? y / rows : direction === 'up' ? 1 - y / rows : direction === 'out' ? rad : 1 - rad;
          v = v * (1 - dirW) + d * dirW;
        }
        thresholds[y * cols + x] = v;
        if (v < tMin) tMin = v;
        if (v > tMax) tMax = v;
      }
    }
    image = ctx.createImageData(cols, rows);
    last = -1;
  }

  function draw(p: number): void {
    build();
    if (!ctx || !image) return;
    const level = Math.round(Math.min(1, Math.max(0, p)) * 500) / 500;
    if (level === last) return;
    last = level;
    const px = new Uint32Array(image.data.buffer);
    // Normalised: 0 = nothing covered, 1 = all of it, whatever the options.
    const cut = level <= 0 ? -Infinity : tMin + level * (tMax - tMin) * 1.0001;
    for (let i = 0; i < thresholds.length; i++) px[i] = thresholds[i] < cut ? fill : 0;
    ctx.putImageData(image, 0, 0);
  }

  return {
    draw,
    prepare: build,
    invalidate: () => void (last = -1),
    resize: () => {
      built = '';
      const p = last;
      build();
      if (p >= 0) draw(p);
    },
  };
}
