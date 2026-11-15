import * as THREE from 'three';

// Signed distance field of the loader logo (logo1svgwhite.svg, "barres
// redressées"), built once from its paths. One texture gives both the crisp
// mask (distance < 0) and the halo (falloff of the distance outside).
// Distances are stored in logo units (the SVG's 70 x 71 viewBox), so the
// shader never has to care about the texture's resolution.
//
// Built at runtime for the prototype (~tens of ms at 1024²). For the real
// loader, precompute it once into an image so first paint doesn't pay for it.

export const LOGO_W = 70;
export const LOGO_H = 71;

export const LOGO_PATHS = [
  'M31.0338 7.39231L32.499 8.8575C32.652 9.0105 32.6892 9.24456 32.5912 9.43749L24.7074 24.9588L19.4258 35.7735L10.5483 54.2499C10.3519 54.6586 10.7573 55.0967 11.18 54.9325L22.7686 50.4301C22.8834 50.3855 22.9777 50.3001 23.0334 50.1903L48.0085 0.974654C48.2161 0.565468 47.809 0.116076 47.3814 0.282388L31.2062 6.57276C30.8697 6.70361 30.7785 7.13703 31.0338 7.39231Z',
  'M32.6053 63.1492L31.1401 61.684C30.9871 61.531 30.9499 61.2969 31.0479 61.104L38.9318 45.5827L44.2134 34.768L52.9808 16.2852C53.1746 15.8767 52.7698 15.4413 52.3482 15.6048L40.8623 20.0606C40.7473 20.1052 40.6529 20.1907 40.5971 20.3007L15.6295 69.5675C15.4222 69.9767 15.8292 70.4258 16.2568 70.2595L32.433 63.9687C32.7695 63.8379 32.8606 63.4045 32.6053 63.1492Z',
  'M42.4335 41.9492L43.8987 43.4144C44.0517 43.5674 44.0889 43.8014 43.991 43.9944L36.1071 59.5157L34.8281 62.135C34.6281 62.5446 35.0357 62.9863 35.46 62.8198L47.1709 58.2251C47.2819 58.1816 47.3737 58.0998 47.4297 57.9945L59.3676 35.5542C59.5853 35.1449 59.177 34.6853 58.7449 34.8533L42.6059 41.1296C42.2694 41.2605 42.1782 41.6939 42.4335 41.9492Z',
];

export interface LogoSdf {
  texture: THREE.DataTexture;
  /** Texture side, in texels. */
  size: number;
  /** Texels per logo unit. */
  scale: number;
  /** Texels between the texture's left/top edge and the viewBox's. */
  padX: number;
  padY: number;
}

const INF = 1e20;

// Felzenszwalb & Huttenlocher's 1D squared distance transform, in place on
// `f` (sampled every `stride` from `offset`).
function edt1d(
  grid: Float64Array, offset: number, stride: number, n: number,
  f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array,
): void {
  for (let q = 0; q < n; q++) f[q] = grid[offset + q * stride];
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r));
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    d[q] = (q - r) * (q - r) + f[r];
  }
  for (let q = 0; q < n; q++) grid[offset + q * stride] = d[q];
}

function edt2d(grid: Float64Array, size: number): void {
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const v = new Int32Array(size);
  const z = new Float64Array(size + 1);
  for (let x = 0; x < size; x++) edt1d(grid, x, size, size, f, d, v, z);
  for (let y = 0; y < size; y++) edt1d(grid, y * size, 1, size, f, d, v, z);
}

/**
 * @param size  texture side in texels
 * @param logoTexels  logo height inside the texture; the rest is padding the
 *   halo can reach into (here (1024 - 600) / 2 / 8.45 ≈ 25 logo units).
 */
export function buildLogoSdf(size = 1024, logoTexels = 600): LogoSdf {
  const scale = logoTexels / LOGO_H;
  const padX = (size - LOGO_W * scale) / 2;
  const padY = (size - LOGO_H * scale) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('logo-sdf: no 2D context');
  ctx.setTransform(scale, 0, 0, scale, padX, padY);
  ctx.fillStyle = '#fff';
  for (const d of LOGO_PATHS) ctx.fill(new Path2D(d));
  const { data } = ctx.getImageData(0, 0, size, size);

  const n = size * size;
  const toInside = new Float64Array(n); // squared distance to the nearest inside texel
  const toOutside = new Float64Array(n); // ... to the nearest outside texel
  for (let i = 0; i < n; i++) {
    const inside = data[i * 4 + 3] > 127;
    toInside[i] = inside ? 0 : INF;
    toOutside[i] = inside ? INF : 0;
  }
  edt2d(toInside, size);
  edt2d(toOutside, size);

  // Row 0 = SVG top; uploaded unflipped, so v grows with SVG y.
  const half = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const out = Math.sqrt(toInside[i]);
    const sd = out > 0 ? out - 0.5 : -(Math.sqrt(toOutside[i]) - 0.5);
    half[i] = THREE.DataUtils.toHalfFloat(sd / scale);
  }

  const texture = new THREE.DataTexture(half, size, size, THREE.RedFormat, THREE.HalfFloatType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return { texture, size, scale, padX, padY };
}
