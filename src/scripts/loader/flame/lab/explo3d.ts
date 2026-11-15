import * as THREE from 'three';
import { NOISE_GLSL } from './glsl';

// Loader outro, round 3 (2026-11-12): a 3D explosion, FULL SCREEN, seen
// through an orthographic camera centred on the logo (Leo: "essaie une
// explo en 3D, sur plan ortho centré sur logo"; "soufflée" = the blast's
// shock wave, part of the explosion). Look from his references
// (src/assets/images/explo): billowing round lobes, flat cel shading in
// hard steps (toon), a hot core, dissolving through NEGATIVE holes with a
// dark rim; thorn spikes and a shock ring at the burst.
//
// - the blast wave (souffle): a torn cream ring + radial spikes racing
//   from the logo past the screen edges, first;
// - the fireball: one central puff that grows past the screen's half
//   diagonal (so it fully covers the screen) + satellite puffs in front of
//   it (the lumps). Each puff = an icosphere displaced by 3D noise, toon
//   shaded (3 light steps) through the flame's stepped palette, cooling
//   from cream to crimson to dark plum smoke;
// - then it dissolves through growing holes: the site shows through.
//
// Own transparent canvas (#explo) over the flame canvas; world units =
// CSS px, origin = the logo's centre (the screen centre). Rendered only
// when render(t) is called (on twos, by the lab's step).

const SNOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT), -1..1
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const puffVertex = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uAmp;
varying vec3 vObj;
varying vec3 vView;
${SNOISE_GLSL}
void main() {
  vec3 n = normalize(position);
  // billowing surface: big slow lumps + smaller ones, rolling
  float d = snoise(n * 1.6 + uSeed + vec3(0.0, uTime * 0.7, 0.0)) * 0.22
          + snoise(n * 3.6 + uSeed * 2.0 - vec3(0.0, uTime * 0.9, 0.0)) * 0.09;
  vec3 pos = n * (1.0 + d * uAmp);
  vObj = pos;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const puffFragment = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uHeat;  // base heat of this puff (cools with time)
uniform float uDiss;  // 0 -> 1: holes eat it
uniform float uTheme;
varying vec3 vObj;
varying vec3 vView;
${NOISE_GLSL}
${SNOISE_GLSL}
void main() {
  // faceted normal from the displaced surface (crisp toon facets)
  vec3 N = normalize(cross(dFdx(vView), dFdy(vView)));
  if (N.z < 0.0) N = -N;
  vec3 L = normalize(vec3(-0.45, 0.65, 0.6));
  float ndl = dot(N, L) * 0.5 + 0.5;
  float band = floor(ndl * 3.0) / 3.0;          // 3 hard light steps
  float v = uHeat + (band - 0.45) * 0.5 + (N.z - 0.7) * 0.25;

  // negative holes, with a dark rim
  float hole = snoise(vObj * 2.1 + uSeed + vec3(0.0, -uTime * 0.8, 0.0)) * 0.5 + 0.5;
  if (hole < uDiss) discard;
  if (hole < uDiss + 0.07) v = -0.7;

  vec3 col;
  if (v >= 0.0) {
    col = palette(min(stepped(v), 1.0) * (uTheme > 0.5 ? 0.8 : 1.0));
  } else {
    // below the palette: smoke, dark plum in two steps
    col = v > -0.3 ? hexc(92., 36., 54.) : hexc(46., 24., 32.);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const ringVertex = /* glsl */ `
varying vec2 vP;
uniform vec2 uSize;
void main() {
  vP = position.xy * uSize * 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const ringFragment = /* glsl */ `
uniform float uR;      // ring radius, px
uniform float uFade;   // 0 -> 1
uniform float uFlash;  // > 0: the flash disc, px radius
uniform float uSpikes; // 0 -> 1 -> 0
uniform float uTime;
uniform float uTheme;
varying vec2 vP;
${NOISE_GLSL}
void main() {
  float r = length(vP);
  float ang = atan(vP.y, vP.x);
  vec3 cream = uTheme > 0.5 ? hexc(198., 111., 118.) : hexc(240., 227., 192.);
  vec3 peach = uTheme > 0.5 ? hexc(154., 52., 79.) : hexc(235., 181., 151.);

  // flash disc: one step
  if (uFlash > 0.0) {
    float rr = r - uFlash + (vnoise(vec2(ang * 5.0, 1.0)) - 0.5) * uFlash * 0.35;
    if (rr < 0.0) { gl_FragColor = vec4(cream, 1.0); return; }
  }

  // shock ring: torn, thick at the front, thinning as it fades
  float thick = (8.0 + uR * 0.05) * (1.0 - uFade);
  float torn = (vnoise(vec2(ang * 7.0, uTime * 5.0)) - 0.5) * thick * 1.6;
  float dr = r - uR + torn;
  if (thick > 0.5 && dr < 0.0 && dr > -thick) {
    gl_FragColor = vec4(dr > -thick * 0.45 ? cream : peach, 1.0);
    return;
  }

  // thorn spikes: thin wedges behind the ring
  if (uSpikes > 0.0) {
    for (int k = 0; k < 14; k++) {
      float fk = float(k);
      float th = fk * 0.4488 + (h21(vec2(fk, 2.0)) - 0.5) * 0.3;
      vec2 dir = vec2(cos(th), sin(th));
      float along = dot(vP, dir);
      float across = abs(vP.x * dir.y - vP.y * dir.x);
      float len = uR * (0.75 + 0.3 * h21(vec2(fk, 5.0)));
      float start = len * 0.25;
      float w = (2.0 + 4.0 * h21(vec2(fk, 9.0))) * uSpikes;
      float u = (along - start) / max(len - start, 1.0);
      if (u > 0.0 && u < 1.0 && across < w * (1.0 - u)) {
        gl_FragColor = vec4(cream, 1.0);
        return;
      }
    }
  }
  discard;
}
`;

interface Puff {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  angle: number;
  dist: number; // x half-diagonal
  radius: number; // x half-diagonal
  z: number;
  start: number; // s after the burst
  cool: number; // heat offset (outer puffs cooler)
}

const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface Explosion {
  /** t = s since the burst (negative = nothing yet). */
  render(t: number, theme: number): void;
  clear(): void;
  /** true once the fireball fully covers the screen (flame canvas can go). */
  covers(t: number): boolean;
  /** s after the burst when it's all gone. */
  readonly end: number;
}

export function createExplosion(canvas: HTMLCanvasElement): Explosion {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 20000);
  camera.position.z = 5000; // lumps reach z ~1300: keep them all in front of the camera

  const geo = new THREE.IcosahedronGeometry(1, 6);
  const puffs: Puff[] = [];
  const COUNT = 13;
  for (let i = 0; i < COUNT; i++) {
    const central = i === 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: puffVertex,
      fragmentShader: puffFragment,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: i * 3.17 },
        uAmp: { value: central ? 0.45 : 1 },
        uHeat: { value: 1 },
        uDiss: { value: 0 },
        uTheme: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    puffs.push({
      mesh,
      mat,
      angle: i * 2.39996 + rand(i, 1) * 0.5,
      dist: central ? 0 : 0.25 + 0.6 * rand(i, 2),
      radius: central ? 1.5 : 0.26 + 0.26 * rand(i, 3),
      // central far back (its huge front face must stay behind the lumps);
      // satellites in front of it: the lumps
      z: central ? -8000 : 200 + i * 40,
      start: central ? 0 : 0.03 + 0.15 * rand(i, 4),
      cool: central ? 0 : 0.08 + 0.18 * rand(i, 5),
    });
  }

  const ringMat = new THREE.ShaderMaterial({
    vertexShader: ringVertex,
    fragmentShader: ringFragment,
    uniforms: {
      uSize: { value: new THREE.Vector2(1, 1) },
      uR: { value: 0 },
      uFade: { value: 0 },
      uFlash: { value: 0 },
      uSpikes: { value: 0 },
      uTime: { value: 0 },
      uTheme: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringMat);
  ring.frustumCulled = false;
  ring.renderOrder = 10;
  scene.add(ring);

  let w = 1;
  let h = 1;
  function resize(): void {
    w = window.innerWidth;
    h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
    ringMat.uniforms.uSize.value.set(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  const GROW = 0.75; // s for a puff to bloom
  const DISSOLVE_AT = 0.95;
  const DISSOLVE = 1.1;
  const end = DISSOLVE_AT + DISSOLVE + 0.1;

  function render(t: number, theme: number): void {
    const half = Math.hypot(w, h) / 2;

    // blast wave first: past the screen edges in ~0.55 s
    const rk = Math.min(Math.max(t / 0.55, 0), 1);
    ringMat.uniforms.uR.value = easeOut(rk) * half * 1.3;
    ringMat.uniforms.uFade.value = Math.max(0, (rk - 0.55) / 0.45);
    ringMat.uniforms.uFlash.value = t >= 0 && t < 0.085 ? half * 0.35 : 0;
    ringMat.uniforms.uSpikes.value = t < 0.3 ? Math.sin((t / 0.3) * Math.PI) : 0;
    ringMat.uniforms.uTime.value = t;
    ringMat.uniforms.uTheme.value = theme;
    ring.visible = t >= 0 && rk < 1;

    const diss = Math.min(Math.max((t - DISSOLVE_AT) / DISSOLVE, 0), 1) * 1.02;
    for (const p of puffs) {
      const g = easeOut((t - p.start) / GROW);
      p.mesh.visible = t >= p.start && g > 0.001 && diss < 1;
      const d = p.dist * half * g;
      // satellites drift up a little; the central one stays centred (it must cover)
      const drift = p.dist > 0 ? t * 50 : 0;
      p.mesh.position.set(Math.cos(p.angle) * d, Math.sin(p.angle) * d * 0.85 + drift, p.z);
      p.mesh.scale.setScalar(Math.max(p.radius * half * g, 0.001));
      p.mesh.rotation.set(t * 0.3, t * 0.5 + p.angle, 0);
      const u = p.mat.uniforms;
      u.uTime.value = t;
      u.uHeat.value = 1.2 - t * 0.6 - p.cool;
      u.uDiss.value = diss;
      u.uTheme.value = theme;
    }
    renderer.render(scene, camera);
  }

  return {
    render,
    clear: () => renderer.clear(),
    // the central puff (displacement can't pull it under ~0.86 of its size)
    covers: (t) => easeOut(t / GROW) * 1.5 * 0.85 >= 1 && t < DISSOLVE_AT,
    end,
  };
}
