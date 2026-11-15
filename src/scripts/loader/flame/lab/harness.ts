import * as THREE from 'three';
import { gsap } from 'gsap';

// Shared plumbing for the loader lab pages: full-screen shader plane, a
// clock advanced on twos (1/12 s steps, a frame drawn only when something
// changed), and the same simulated 0-100 % load as /lab/flame (random real
// jumps, smoothed, never faster than minDuration).
//
// Frozen frame for screenshots: ?p=0.5&t=3 (progress, clock s); each page
// may read extra params (e.g. &end=0.4) after createLab().

export const FPS = 12;
export const query = new URLSearchParams(location.search);

export interface LabOptions {
  /** Transparent canvas (the site shows through where alpha < 1). */
  alpha?: boolean;
  /** s: the load never completes faster than this. */
  minDuration?: number;
  /** s between (re)start and the first loading progress (intro). */
  delay?: number;
  /** Redraw as the smoothed % moves (60 fps). Off when the image only
   * changes on the 1/12 s steps anyway - then it's drawn on twos only. */
  redrawOnProgress?: boolean;
  onResize?: (bufferW: number, bufferH: number, dpr: number) => void;
  /** Every animation frame (smooth things: cursor follow). */
  onFrame?: (dt: number) => void;
  /** Every 1/12 s step (things drawn on twos). */
  onStep?: (dt: number) => void;
  /** Real (unsmoothed) progress jumped - one "palier" of the load. */
  onJump?: (real: number) => void;
  onReset?: () => void;
  onComplete?: () => void;
}

export interface Lab {
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  /** clockScale: flame speed multiplier (the page may race it, e.g. at 100 %). */
  state: { progress: number; clock: number; clockScale: number };
  frozen: boolean;
  invalidate(): void;
  /** Starts the simulated load, or applies ?p= / ?t= and freezes. */
  start(): void;
  dpr(): number;
}

export function createLab(material: THREE.ShaderMaterial, opts: LabOptions = {}): Lab {
  const canvas = document.getElementById('flame') as HTMLCanvasElement;
  const percent = document.getElementById('percent') as HTMLElement;
  const minDuration = opts.minDuration ?? 4;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: !!opts.alpha,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const u = material.uniforms;

  const state = { progress: 0, clock: 0, clockScale: 1 };
  let dirty = true;
  const buffer = new THREE.Vector2();

  const lab: Lab = {
    renderer,
    canvas,
    state,
    frozen: false,
    invalidate: () => {
      dirty = true;
    },
    start,
    dpr: () => renderer.getPixelRatio(),
  };

  function resize(): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.getDrawingBufferSize(buffer);
    u.uRes.value.copy(buffer);
    opts.onResize?.(buffer.x, buffer.y, renderer.getPixelRatio());
    dirty = true;
  }
  window.addEventListener('resize', resize);
  resize();

  let lastStep = -1;
  let lastNow = 0;
  function frame(now: number): void {
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
    lastNow = now;
    if (!lab.frozen) opts.onFrame?.(dt);
    const step = Math.floor(now / (1000 / FPS));
    if (!lab.frozen && step !== lastStep) {
      const n = lastStep < 0 ? 1 : Math.min(step - lastStep, 3);
      const sdt = n / FPS;
      state.clock += sdt * (0.85 + 0.3 * state.progress) * state.clockScale; // ~real time, a bit livelier as it fills
      lastStep = step;
      u.uBgT.value = step / FPS;
      opts.onStep?.(sdt);
      dirty = true;
    }
    if (dirty) {
      u.uT.value = state.clock;
      u.uProgress.value = state.progress;
      renderer.render(scene, camera);
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  let stop: (() => void) | null = null;
  function run(): void {
    stop?.();
    state.progress = 0;
    percent.textContent = '0 %';
    opts.onReset?.();
    dirty = true;

    let real = 0;
    let jumpTimer = 0;
    let tick: (() => void) | null = null;

    const cleanup = () => {
      clearTimeout(delayTimer);
      clearTimeout(jumpTimer);
      if (tick) gsap.ticker.remove(tick);
      gsap.killTweensOf(state);
      stop = null;
    };
    const finish = () => {
      cleanup();
      state.progress = 1;
      percent.textContent = '100 %';
      dirty = true;
      opts.onComplete?.();
    };
    const begin = () => {
      const start = performance.now();
      const jump = () => {
        real = Math.min(1, real + Math.random() * 0.3);
        opts.onJump?.(real);
        if (real < 1) jumpTimer = window.setTimeout(jump, 150 + Math.random() * 900);
      };
      jump();
      const to = gsap.quickTo(state, 'progress', {
        duration: 0.9,
        ease: 'power3.out',
        onUpdate: () => {
          percent.textContent = `${Math.round(state.progress * 100)} %`;
          if (opts.redrawOnProgress !== false) dirty = true;
        },
      });
      tick = () => {
        to(Math.min(real, (performance.now() - start) / 1000 / minDuration));
        if (real >= 1 && state.progress > 0.999) finish();
      };
      gsap.ticker.add(tick);
    };
    const delayTimer = window.setTimeout(begin, (opts.delay ?? 0) * 1000);
    stop = cleanup;
  }

  function start(): void {
    if (query.has('p')) {
      lab.frozen = true;
      state.progress = Number(query.get('p'));
      state.clock = Number(query.get('t') ?? 2);
      u.uBgT.value = state.clock;
      percent.textContent = `${Math.round(state.progress * 100)} %`;
      (document.querySelector('.hud') as HTMLElement).style.display = 'none';
      document.title = 'done';
      dirty = true;
      return;
    }
    run();
  }

  document.getElementById('replay')!.addEventListener('click', run);
  return lab;
}
