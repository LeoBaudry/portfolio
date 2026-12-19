// The page wipe's columns (page-wipe.ts), drawn on a canvas so their edges
// can be dithered: each column rises from the bottom (ink), turns orange
// from the bottom, then clears from the bottom - the same three moves as
// the old DOM columns' scaleY, each edge a dithered band instead of a
// straight line. Settings picked in /lab/transition (Leo, 2026-12-19).
const CELL = 2; // px per dither cell
const MIX = 0.35; // ordered dither <-> smooth noise
const SCALE = 50; // size of the noise's patches, px
// Height of each edge's dithered band, share of the screen height.
const BAND_RISE = 0.4;
const BAND_ORANGE = 0.6;
const BAND_CLEAR = 0.32;

export type WipeColumn = { rise: number; fill: number; clear: number };

const BAYER = (() => {
  let m = [[0]];
  for (let s = 1; s < 8; s *= 2) {
    const n = Array.from({ length: s * 2 }, () => new Array<number>(s * 2).fill(0));
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = m[y][x] * 4;
        n[y][x] = v;
        n[y][x + s] = v + 2;
        n[y + s][x] = v + 3;
        n[y + s][x + s] = v + 1;
      }
    m = n;
  }
  return m;
})();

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
  const top = hash(x0, y0) * (1 - sx) + hash(x0 + 1, y0) * sx;
  const bottom = hash(x0, y0 + 1) * (1 - sx) + hash(x0 + 1, y0 + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

// A CSS colour as an ImageData word (little-endian RGBA).
function colorWord(css: string): number {
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  probe.canvas.width = probe.canvas.height = 1;
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

// An edge's coverage, 0-1, at `from` (the cell's distance from where the
// covering grows, share of the screen) once it has grown by `p`.
function edge(p: number, from: number, band: number): number {
  const v = (p * (1 + band) - from) / band;
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function createWipeCanvas(canvas: HTMLCanvasElement, columnCount: () => number) {
  const ctx = canvas.getContext('2d')!;
  const cols: WipeColumn[] = [];
  let W = 0;
  let H = 0;
  let n = 0;
  let thresholds = new Float32Array(0);
  let colStart = new Int32Array(0);
  let image: ImageData | null = null;
  let curtain = 0;
  let accent = 0;
  let builtFor = '';

  // The cells' thresholds for this viewport (cheap to keep, a few ms to make).
  function build(): void {
    const key = `${innerWidth}x${innerHeight}`;
    if (key === builtFor && image) return;
    builtFor = key;
    const style = getComputedStyle(document.documentElement);
    curtain = colorWord(style.getPropertyValue('--color-curtain').trim() || '#111214');
    accent = colorWord(style.getPropertyValue('--color-accent').trim() || '#fd6649');
    W = Math.ceil(innerWidth / CELL);
    H = Math.ceil(innerHeight / CELL);
    canvas.width = W;
    canvas.height = H;
    const scale = SCALE / CELL;
    thresholds = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const b = (BAYER[y & 7][x & 7] + 0.5) / 64;
        const v = noise(x / scale, y / scale) * 0.65 + noise(x / (scale * 0.35) + 31, y / (scale * 0.35)) * 0.35;
        thresholds[y * W + x] = b * (1 - MIX) + v * MIX;
      }
    n = columnCount();
    while (cols.length < n) cols.push({ rise: 0, fill: 0, clear: 0 });
    colStart = new Int32Array(n + 1);
    for (let i = 0; i <= n; i++) colStart[i] = Math.round((i / n) * W);
    image = ctx.createImageData(W, H);
  }

  let drawn = '';
  function draw(): void {
    build();
    // Nothing moved since the last frame (the logo / name parts of the
    // timelines): no redraw.
    const state = builtFor + cols.map((c) => `${c.rise},${c.fill},${c.clear}`).join(';');
    if (state === drawn) return;
    drawn = state;
    const px = new Uint32Array(image!.data.buffer);
    for (let y = 0; y < H; y++) {
      const fromTop = (y + 0.5) / H;
      const fromBottom = 1 - fromTop;
      const row = y * W;
      for (let c = 0; c < n; c++) {
        const col = cols[c];
        // Per row and column: how covered, how orange.
        const covered = Math.min(edge(col.rise, fromBottom, BAND_RISE), edge(1 - col.clear, fromTop, BAND_CLEAR));
        const orange = col.fill > 0 ? edge(col.fill, fromBottom, BAND_ORANGE) : 0;
        const start = row + colStart[c];
        const end = row + colStart[c + 1];
        if (covered <= 0) {
          px.fill(0, start, end);
        } else if (covered >= 1 && orange <= 0) {
          px.fill(curtain, start, end);
        } else if (covered >= 1 && orange >= 1) {
          px.fill(accent, start, end);
        } else {
          for (let i = start; i < end; i++) {
            const t = thresholds[i];
            px[i] = t >= covered ? 0 : t < orange ? accent : curtain;
          }
        }
      }
    }
    ctx.putImageData(image!, 0, 0);
  }

  // Everything back to uncovered. (The cells are rebuilt only when the
  // viewport changed, at the next draw.)
  function reset(): void {
    cols.forEach((c) => Object.assign(c, { rise: 0, fill: 0, clear: 0 }));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawn = '';
  }

  /** The columns shown at this width (5 / 3 / 2), to tween. */
  const active = () => {
    build();
    return cols.slice(0, n);
  };

  return { active, draw, reset, build };
}
