import * as THREE from 'three';
import { computeLogoSdf } from './logo-sdf-core';

// Signed distance field of the loader logo (logo1svgwhite.svg, "barres
// redressées"), built once from its paths. One texture gives both the crisp
// mask (distance < 0) and the halo (falloff of the distance outside).
// Distances are stored in logo units (the SVG's 70 x 71 viewBox), so the
// shader never has to care about the texture's resolution.
//
// Built at runtime for the prototype (~tens of ms at 1024²). For the real
// loader, precompute it once into an image so first paint doesn't pay for it.

export { LOGO_W, LOGO_H, LOGO_PATHS } from './logo-sdf-core';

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

/**
 * @param size  texture side in texels
 * @param logoTexels  logo height inside the texture; the rest is padding the
 *   halo can reach into (here (1024 - 600) / 2 / 8.45 ≈ 25 logo units).
 */
export function buildLogoSdf(size = 1024, logoTexels = 600): LogoSdf {
  const { data, scale, padX, padY } = computeLogoSdf(size, logoTexels);
  // Row 0 = SVG top; uploaded unflipped, so v grows with SVG y.
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);

  const texture = new THREE.DataTexture(half, size, size, THREE.RedFormat, THREE.HalfFloatType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return { texture, size, scale, padX, padY };
}
