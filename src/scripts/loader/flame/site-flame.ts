import { FRAGMENT, MAX_COLS, MAX_SPARKS, VERTEX } from './site-flame-glsl';
import { computeLogoSdf, LOGO_H, LOGO_W } from './logo-sdf-core';

// The REAL site-entry loader's drawing (components/loader/SiteLoader.astro):
// /lab/spark's final look and behaviour (Leo 2026-11-15), on the real load.
// A small module with no dependency (raw WebGL2, no three.js / GSAP), so it
// runs as soon as it's here - before the site's bundle. The real progress
// comes from loader-inline.js (window.__siteLoader.progress()).
//
// "L'étincelle qui n'arrive pas à prendre": sparks thrown from under the
// logo like a lighter that strikes badly. Each jump of the real load is a
// strike; between jumps it retries, weaker.
// - 0-5 %: sparks only;
// - 5-50 %: each strike lights a brief flame in the logo - a dry rise, then
//   2-3 hard drops - a little higher every time;
// - 50 %: it catches with a whoomp and holds;
// - 50-100 %: it grows to full size, jolting at each load step;
// - 100 %: a last whoomp, it races - and the exit plays.
// Around it (HTML): grid lines drawn up with the load, the projects index
// lighting row by row (neon), a log of the site's real files, the count.
//
// Exit (= lab/exit.ts, Logo "Solide", Brûlure "Subtil"): the flame-coloured
// layer rises in every column (700 ms), the logo turns solid paper where it
// passes, then burns up itself (950 ms) while the index, log, count and bar
// leave; then the columns clear one by one, left to right, bottom to top.
//
// Drawn on twos (1/12 s) while loading, every frame during the exit. The
// shown progress never outruns MIN_LOAD (a cached load raced through the
// text and the flame - Leo); a slower real load sets its own pace.
//
// Without WebGL2 (or if the context is lost) the same plays without the
// flame: the logo shows in paper, the accent rises in the columns.

const FPS = 12;
const CATCH = 0.5; // progress at which the flame holds
const IGNITION = { x: 35, y: -5 }; // logo units (y up): the flint, under the logo
// everything drawn around the logo lies in here (logo units): the logo, the
// flint and its sparks, the logo burning up
const BOX = [-40, IGNITION.y - 8, LOGO_W + 40, LOGO_H + 90];
const SPRING_W = 14; // rad/s (~0.45 s period)
const SPRING_ZETA = 0.35; // under-damped: overshoots, settles in ~1 s
const JUMP_GAP = 180; // ms - progress moving faster than this is one jump
// Pace (Leo 2026-11-15: a fast / cached load "c'est pas joli, le texte va
// trop vite, la flamme idem"): what's shown follows the real load but never
// runs faster than 0 -> 100 % in this long (the lab's pace was 6 s; 5 s
// first, then Leo: 3 s).
const MIN_LOAD = 3000;
// a jump (strike / jolt) every time the paced progress has moved this much
// (random in the range) - regular steps even when the real load is instant
const JUMP_MIN = 0.05;
// Creep (Leo, slow 4G: "jumps to 55 %, then pause"): the real progress only
// moves in a few coarse steps, so while it stalls the shown progress keeps
// drifting forward - slowing as it goes, never more than CREEP_LEAD ahead of
// the real one (= the old loader's grid creep, approved 2026-09-23)
const CREEP_LEAD = 0.15;
const CREEP_RATE = 0.35; // share of the remaining lead closed per second
const JUMP_MAX = 0.15;

// Count (= the old loader)
const COUNT_EASE = 0.12; // share of the gap to real progress closed per 60 Hz frame
const DIGIT_MIN_INTERVAL = 55; // ms - at most one digit change per this
const DIGIT = 400;
const DIGIT_STAGGER = 30;
const EXPO_OUT_CSS = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EXPO_IN_CSS = 'cubic-bezier(0.7, 0, 0.84, 0)';

// Grid lines: each starts this much progress later, and takes this much of it
const GRID_STAGGER = 0.08;
const GRID_SPAN = 0.68;

// Index rows' entrance (CSS: 0.9 s, 45 ms per row) - the loader's only floor
const ROW_IN = 900;
const ROW_STAGGER = 45;

// Exit, ms (= lab/exit.ts, itself the old loader's timings)
const HOLD = 250; // at 100 % before anything moves (the last whoomp shows)
const LAYER = 700;
const LOGO_OUT_AT = 0.6;
const LOGO_OUT = 800;
const LOGO_OUT_STAGGER = 100;
const STROKES = 3;
const BURN_DELAY = 120;
const BURN = 950;
const COLUMN_OUT = 700;
const COLUMN_STAGGER = 70;
const UNCOVERED_AT = 0.6; // share of the column exit after which pages start their entrance
const OUT_AT = HOLD + LAYER * LOGO_OUT_AT;
const BURN_AT = OUT_AT + BURN_DELAY;
const CLEAR_AT = Math.max(
  OUT_AT + Math.max(LAYER * (1 - LOGO_OUT_AT), LOGO_OUT + LOGO_OUT_STAGGER * (STROKES - 1)),
  BURN_AT + BURN * 0.75
);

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
const WIPE = cubicBezier(0.76, 0, 0.24, 1); // = #page-wipe's ease
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Columns at this width: 5 / 3 / 2, as SiteLoader.astro's CSS. */
const columnCount = () => (innerWidth > 900 ? 5 : innerWidth > 600 ? 3 : 2);

// float -> IEEE half (the SDF texture is R16F: filterable everywhere in WebGL2)
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
function toHalf(v: number): number {
  f32[0] = v;
  const x = u32[0];
  const s = (x >>> 16) & 0x8000;
  const e = (x >>> 23) & 0xff;
  const m = x & 0x7fffff;
  if (e < 103) return s;
  if (e > 142) return s | 0x7c00;
  if (e < 113) return s | ((m | 0x800000) >>> (126 - e));
  return s | ((e - 112) << 10) | (m >>> 13);
}

interface Gl {
  gl: WebGL2RenderingContext;
  u: Record<string, WebGLUniformLocation | null>;
}

const UNIFORMS = [
  'uRes', 'uDpr', 'uCenter', 'uLogoPx', 'uT', 'uH', 'uWk', 'uEmber', 'uFlash', 'uTz', 'uWarm', 'uIgn', 'uBox',
  'uSpBox', 'uExiting', 'uSpCount', 'uSp', 'uSpA', 'uBurn', 'uCols', 'uColFill', 'uColClear', 'uOT', 'uSdf', 'uSdfXf',
];

function initGl(canvas: HTMLCanvasElement): Gl | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const vs = shader(gl.VERTEX_SHADER, VERTEX);
  const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[site-loader]', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);

  // one triangle covering the screen
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const u: Gl['u'] = {};
  UNIFORMS.forEach((name) => (u[name] = gl.getUniformLocation(prog, name)));

  // The logo's distance field. 512 / 300 texels is plenty for a logo up to
  // ~140 css px even at 2x (= the lab).
  const sdf = computeLogoSdf(512, 300);
  const half = new Uint16Array(sdf.data.length);
  for (let i = 0; i < half.length; i++) half[i] = toHalf(sdf.data[i]);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  // row 0 = the SVG's top, uploaded unflipped: v grows with SVG y
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, sdf.size, sdf.size, 0, gl.RED, gl.HALF_FLOAT, half);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u.uSdf, 0);
  gl.uniform3f(u.uSdfXf, sdf.scale / sdf.size, sdf.padX / sdf.size, sdf.padY / sdf.size);
  gl.uniform2f(u.uIgn, IGNITION.x, IGNITION.y);
  gl.uniform4f(u.uBox, BOX[0], BOX[1], BOX[2], BOX[3]);
  gl.disable(gl.BLEND); // premultiplied colour written straight into a transparent canvas
  return { gl, u };
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

export function initSiteFlame(): void {
  const sl = window.__siteLoader;
  const root = document.getElementById('site-loader');
  if (!sl || !root || root.hidden) return;
  const resolve = sl.claim();
  if (!resolve) return;

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T & Element>(sel) as T | null;
  const $$ = (sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
  const canvas = $<HTMLCanvasElement>('.site-loader-canvas')!;
  const logoEl = $('.site-loader-logo')!;
  const bar = $('.site-loader-bar');
  const barFill = $('.site-loader-bar-fill');
  const slots = $$('.site-loader-digit');
  const ix = $('.site-loader-ix');
  const ixRows = $$('.site-loader-ix-row');
  const logList = $('.site-loader-log');
  const allCols = $$('.site-loader-col');
  const allLines = $$('.site-loader-gridline');

  let G: Gl | null = null;
  try {
    G = initGl(canvas);
  } catch (err) {
    console.warn('[site-loader]', err);
  }
  if (!G) root.classList.add('is-nogl');
  canvas.addEventListener('webglcontextlost', () => {
    G = null;
    root.classList.remove('has-gl');
    root.classList.add('is-nogl');
  });

  // ---------- layout (responsive: the CSS places the logo, we read it)
  let dpr = 1;
  let center = [0, 0];
  let logoPx = 1;
  let cols = columnCount();
  let shownCols: HTMLElement[] = [];
  let shownLines: HTMLElement[] = [];
  let dirty = true;
  function resize(): void {
    cols = columnCount();
    const isShown = (el: HTMLElement) => getComputedStyle(el).display !== 'none';
    shownCols = allCols.filter(isShown);
    shownLines = allLines.filter(isShown);
    if (!G) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(innerWidth * dpr));
    const h = Math.max(1, Math.round(innerHeight * dpr));
    canvas.width = w;
    canvas.height = h;
    G.gl.viewport(0, 0, w, h);
    const r = logoEl.getBoundingClientRect();
    const sx = w / innerWidth;
    const sy = h / innerHeight;
    center = [(r.left + r.width / 2) * sx, h - (r.top + r.height / 2) * sy];
    logoPx = Math.max(1, r.height * sy);
    dirty = true;
  }
  addEventListener('resize', resize);
  resize();

  // ---------- flame state (= lab/spark.ts)
  const sparks: Spark[] = [];
  let progress = 0; // smoothed, 0-1 (what everything shows)
  let value = 1; // the count's 1-100, chasing the real progress
  let clock = 0;
  let clockScale = 1;
  let zoneClock = 0;
  let lastClock = 0;
  let ember = 0;
  let flash = 0;
  let flashShown = 0; // a strike's flash shows on exactly one step
  let sinceStrike = 0;
  let nextRetry = 0.6;
  let caught = false;
  let done = false;
  let running = false; // the load has moved (no retries before)
  let h = 0;
  let hv = 0; // spring velocity, heights / s
  let drops: { level: number; wait: number }[] = [];
  let agitate = 0; // steps until the next random push, at 100 %

  const attempt = () => Math.min(progress / CATCH, 1);
  const heldSize = () => (done ? 1 : 0.3 + 0.7 * Math.max(0, (progress - CATCH) / (1 - CATCH)));

  function burst(power: number): void {
    // a narrow upward jet from the flint - no sparks off to the sides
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

  // a strike of the lighter, before the flame holds
  function strike(power: number): void {
    const a = attempt();
    burst(power);
    sinceStrike = 0;
    nextRetry = 0.9 - 0.4 * a + Math.random() * 0.4; // retries faster as it gets closer
    if (progress <= 0.05) return; // the first strikes: sparks only
    const peak = (0.06 + 0.26 * a) * (0.7 + 0.3 * power);
    if (peak < h) return;
    h = peak;
    // dry fall in hard drops; stronger attempts hang on a step or two longer
    const wait = () => 1 + Math.round(Math.random() * 1.5 + a * 1.5);
    drops = [
      { level: peak * (0.5 + 0.15 * Math.random()), wait: wait() },
      { level: peak * (0.2 + 0.1 * Math.random()), wait: wait() },
      { level: 0, wait: wait() },
    ];
  }

  // the flame took: whoomp - it shoots past its held size, then settles
  function catchFire(): void {
    caught = true;
    drops = [];
    hv = 6;
    burst(1);
  }

  function onJump(): void {
    running = true;
    if (!caught) strike(1);
    else {
      hv += 2; // once lit, each load step makes the flame jolt
      burst(0.5);
    }
  }

  function stepFlame(dt: number): void {
    if (!caught && progress >= CATCH) catchFire();
    if (!caught) {
      const next = drops[0];
      if (next && --next.wait <= 0) {
        h = Math.min(h, next.level);
        drops.shift();
      }
      sinceStrike += dt;
      if (running && sinceStrike > nextRetry) strike(0.45);
    } else {
      if (done && --agitate <= 0) {
        hv += 1 + Math.random() * 1.5;
        agitate = 2 + Math.floor(Math.random() * 3);
      }
      // semi-implicit spring, sub-stepped (steps can be up to 1/4 s long)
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
  }

  // colours "corrigé": from 50 % the inner zones' clock slows to 45 % and the
  // palette warms (accumulated, so a change of rate never makes them jump)
  function applyZones(): number {
    const f = clamp01((progress - CATCH) / (1 - CATCH));
    const full = f * f * (3 - 2 * f);
    zoneClock += (clock - lastClock) * (1 - 0.55 * full);
    lastClock = clock;
    return full;
  }

  // ---------- drawing
  const spData = new Float32Array(MAX_SPARKS * 4);
  const spAge = new Float32Array(MAX_SPARKS);
  const colFill = new Float32Array(MAX_COLS);
  const colClear = new Float32Array(MAX_COLS);
  let warm = 0;
  let exiting = 0;
  let burn = 0;
  let exitT = 0;
  let drawn = false;
  function draw(): void {
    if (!G) return;
    const { gl, u } = G;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    sparks.forEach((s, i) => {
      spData.set([s.x, s.y, s.vx, s.vy], i * 4);
      spAge[i] = s.age / s.life;
      // the streak trails behind the spark: include its tail
      const len = Math.min(Math.max(Math.hypot(s.vx, s.vy) * 0.04, 0.5), 4) + 1;
      x0 = Math.min(x0, s.x - len);
      y0 = Math.min(y0, s.y - len);
      x1 = Math.max(x1, s.x + len);
      y1 = Math.max(y1, s.y + len);
    });
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform2f(u.uCenter, center[0], center[1]);
    gl.uniform1f(u.uLogoPx, logoPx);
    gl.uniform1f(u.uT, clock);
    gl.uniform1f(u.uH, h);
    gl.uniform1f(u.uWk, 0.4 + 0.6 * Math.min(h, 1));
    gl.uniform1f(u.uEmber, ember);
    gl.uniform1f(u.uFlash, flashShown);
    gl.uniform1f(u.uTz, zoneClock);
    gl.uniform1f(u.uWarm, warm);
    gl.uniform4f(u.uSpBox, x0, y0, x1, y1);
    gl.uniform1i(u.uSpCount, sparks.length);
    gl.uniform4fv(u.uSp, spData);
    gl.uniform1fv(u.uSpA, spAge);
    gl.uniform1f(u.uExiting, exiting);
    gl.uniform1f(u.uBurn, burn);
    gl.uniform1f(u.uCols, cols);
    gl.uniform1fv(u.uColFill, colFill);
    gl.uniform1fv(u.uColClear, colClear);
    gl.uniform1f(u.uOT, exitT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!drawn) {
      drawn = true;
      root!.classList.add('has-gl'); // the canvas now shows the logo itself
    }
  }

  // ---------- count: three digit slots, each its own mask - a changed digit
  // leaves up through the top while its replacement rises in from below
  let count = 1;
  let lastChange = 0;
  function setDigits(n: number): void {
    const text = String(n).padStart(3, '0');
    const first = text.search(/[1-9]/);
    let changed = 0;
    slots.forEach((slot, i) => {
      slot.classList.toggle('is-leading', first === -1 || i < first);
      const current = slot.lastElementChild as HTMLElement | null;
      if (!current || current.textContent === text[i]) return;
      const next = document.createElement('span');
      next.textContent = text[i];
      slot.append(next);
      // leave from wherever it is now - it may still be mid-entrance
      const from = getComputedStyle(current).transform;
      current.getAnimations().forEach((a) => a.cancel());
      const delay = changed++ * DIGIT_STAGGER;
      current
        .animate([{ transform: from === 'none' ? 'translateY(0)' : from }, { transform: 'translateY(-100%)' }], {
          duration: DIGIT,
          delay,
          easing: EXPO_OUT_CSS,
          fill: 'forwards',
        })
        .finished.then(() => current.remove(), () => {});
      next.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], {
        duration: DIGIT,
        delay,
        easing: EXPO_OUT_CSS,
        fill: 'backwards',
      });
    });
  }
  function countOut(): void {
    slots.forEach((slot, i) => {
      const d = slot.lastElementChild as HTMLElement | null;
      d?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], {
        duration: 800,
        delay: i * 50,
        easing: EXPO_IN_CSS,
        fill: 'forwards',
      });
    });
  }

  // ---------- neon: every lit row / log line is a tube. Lighting up plays
  // misfires before it holds; once lit, a rare sputter. One value of --neon
  // per 1/12 s step.
  const IGNITE = [0, 0.9, 0.05, 0.4, 0, 1, 0.55, 1];
  const SPUTTERS = [[0.35, 1], [0.1, 0.7, 0.2, 1], [0.6, 0.25, 1]];
  const neon = new Map<HTMLElement, number[]>();
  const ignite = (el: HTMLElement) => neon.set(el, [...IGNITE]);
  function stepNeon(): void {
    if (Math.random() < 0.035) {
      const lit = [...ixRows, ...logEls].filter((el) => el.classList.contains('is-lit'));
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

  // ---------- index: rows light in turn with the load (row k at k / rows);
  // the next one is live and flickers; it scrolls so the live row sits on
  // the window's centre line (CSS eases --ix-y)
  let ixLit = -1;
  function drawIndex(): void {
    const lit = progress >= 1 ? ixRows.length : Math.floor(progress * ixRows.length);
    if (lit === ixLit) return;
    ixRows.forEach((r, i) => {
      if (i < lit && i >= ixLit) ignite(r); // newly lit: misfires first
      if (i >= lit) {
        neon.delete(r);
        r.style.removeProperty('--neon');
      }
      r.classList.toggle('is-lit', i < lit);
      r.classList.toggle('is-live', i === lit && progress > 0);
    });
    ixLit = lit;
    const row = ixRows[Math.min(Math.max(ixLit, 0), ixRows.length - 1)];
    if (row) ix?.style.setProperty('--ix-y', `${-(row.offsetTop + row.offsetHeight / 2)}px`);
  }

  // ---------- log: the site's real files (data-assets: path + size on
  // disk), one line per file spread over the load. The live one counts its
  // bytes up and flickers; done ones light up as neon with their size. The
  // stack is pushed up by --log-y, eased in frame().
  const ASSETS: [string, number][] = JSON.parse(logList?.dataset.assets ?? '[]');
  const LOG_SPAN = 0.97 / Math.max(ASSETS.length, 1); // progress per file
  const LOG_KEEP = 7; // lines kept in the DOM (5 shown + the fading ones)
  const fmtSize = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(2)} MB`);
  let logEls: HTMLElement[] = [];
  let logLive: HTMLElement | null = null;
  let logShown = 0;
  let logPush = 0;
  function logLine(k: number): void {
    if (!logList) return;
    const li = document.createElement('li');
    li.className = 'site-loader-log-line';
    li.innerHTML =
      '<span class="site-loader-log-in"><span class="site-loader-log-n"></span><span class="site-loader-log-t"></span><span class="site-loader-log-s"></span></span>';
    li.querySelector('.site-loader-log-n')!.textContent = String(k + 1).padStart(2, '0');
    li.querySelector('.site-loader-log-t')!.textContent = ASSETS[k][0];
    logPush += logEls[0]?.offsetHeight ?? 0;
    logList.append(li);
    logEls.push(li);
    while (logEls.length > LOG_KEEP) logEls.shift()!.remove();
  }
  function finishLive(): void {
    if (!logLive) return;
    const k = Number(logLive.dataset.k);
    logLive.classList.remove('is-live');
    logLive.classList.add('is-lit');
    logLive.querySelector('.site-loader-log-s')!.textContent = fmtSize(ASSETS[k][1]);
    ignite(logLive);
    logLive = null;
  }
  function drawLog(): void {
    while (logShown < ASSETS.length && (progress >= 1 || progress >= logShown * LOG_SPAN)) {
      finishLive();
      logLine(logShown);
      logLive = logEls[logEls.length - 1];
      logLive.dataset.k = String(logShown);
      logLive.classList.add('is-live');
      logShown++;
    }
    if (progress >= 1) finishLive();
    if (!logLive) return;
    const k = Number(logLive.dataset.k);
    const f = Math.min(Math.max((progress - k * LOG_SPAN) / LOG_SPAN, 0), 0.99);
    logLive.querySelector('.site-loader-log-s')!.textContent = fmtSize(ASSETS[k][1] * f);
  }

  // ---------- grid lines, drawn up from the bottom with the load
  function drawGrid(p: number): void {
    shownLines.forEach((l, i) => {
      l.style.transform = `scaleY(${clamp01((p - i * GRID_STAGGER) / GRID_SPAN)})`;
    });
  }

  // ---------- exit
  let exitStart = -1;
  let out = false;
  let revealed = false;
  let uncovered = false;
  const logoFallback = logoEl.querySelector('svg');
  function applyExit(ms: number): boolean {
    const fill = WIPE((ms - HOLD) / LAYER);
    colFill.fill(fill);
    burn = clamp01((ms - BURN_AT) / BURN);
    exitT = ms / 1000;
    for (let i = 0; i < MAX_COLS; i++) {
      colClear[i] = i < cols ? WIPE((ms - CLEAR_AT - i * COLUMN_STAGGER) / COLUMN_OUT) : 1;
    }
    shownCols.forEach((col, i) => {
      col.style.transform = `scaleY(${1 - colClear[i]})`;
      // without WebGL the flat accent rises in place of the flame layer
      if (!G) (col.firstElementChild as HTMLElement | null)?.style.setProperty('transform', `scaleY(${fill})`);
    });
    shownLines.forEach((l, i) => {
      l.style.transformOrigin = 'top';
      l.style.transform = `scaleY(${1 - colClear[i]})`;
    });
    if (ms >= OUT_AT && !out) {
      out = true;
      exiting = 1;
      bar?.classList.add('is-out');
      countOut();
      ix?.classList.add('is-out');
      logEls.forEach((el, i) => el.style.setProperty('--i', String(i)));
      logList?.classList.add('is-out');
      if (!G) logoFallback?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: EXPO_IN_CSS, fill: 'forwards' });
    }
    const columnsOut = COLUMN_OUT + COLUMN_STAGGER * (cols - 1);
    if (ms >= CLEAR_AT && !revealed) {
      revealed = true;
      resolve!.reveal();
    }
    if (ms >= CLEAR_AT + columnsOut * UNCOVERED_AT && !uncovered) {
      uncovered = true;
      resolve!.uncovered();
    }
    return ms >= CLEAR_AT + columnsOut;
  }

  function finish(): void {
    removeEventListener('resize', resize);
    // free the GPU: the panel is only hidden (persisted), never removed
    G?.gl.getExtension('WEBGL_lose_context')?.loseContext();
    G = null;
    canvas.remove();
    resolve!.done();
  }

  // ---------- frame loop
  const start = sl.start;
  // the floor: the index's entrance (CSS, from the first paint)
  const floorAt = start + ROW_IN + ROW_STAGGER * Math.max(0, ixRows.length - 1);
  let last = performance.now();
  let lastStep = -1;
  let jumpReal = 0;
  let jumpAt = -Infinity;
  let creep = 0; // measured progress + the drift while it stalls
  let jumpStep = 1e-4; // the first move of the load is a strike
  let complete = false;

  function frame(): void {
    // not rAF's timestamp: it can sit before the inline script's start
    const now = performance.now();
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;

    // real progress, paced (MIN_LOAD); each jump is a strike (or a jolt
    // once lit)
    const measured = clamp01(sl!.progress(now));
    creep = Math.max(creep, measured);
    if (measured < 1) {
      const ahead = Math.min(measured + CREEP_LEAD, 0.97);
      if (ahead > creep) creep += (ahead - creep) * (1 - Math.exp((-dt / 1000) * CREEP_RATE));
    }
    const real = Math.min(creep, clamp01((now - start) / MIN_LOAD));
    if (real >= jumpReal + jumpStep && now - jumpAt >= JUMP_GAP) {
      jumpReal = real;
      jumpAt = now;
      jumpStep = JUMP_MIN + Math.random() * (JUMP_MAX - JUMP_MIN);
      onJump();
    }
    // the count chases it a fixed share per frame (60 / 120 Hz alike);
    // everything else follows the count
    const ease = 1 - Math.pow(1 - COUNT_EASE, dt / (1000 / 60));
    const target = 1 + 99 * real;
    value += (target - value) * ease;
    if (target >= 100 && 100 - value < 0.5) value = 100;
    progress = (value - 1) / 99;

    const next = Math.floor(value);
    if (next !== count && (next === 100 || now - lastChange >= DIGIT_MIN_INTERVAL)) {
      count = next;
      lastChange = now;
      setDigits(count);
    }
    if (barFill) barFill.style.transform = `translateX(${(progress - 1) * 100}%)`;
    drawIndex();
    drawLog();
    if (logList && logPush > 0) {
      logPush *= Math.exp((-dt / 1000) * 14);
      if (logPush < 0.3) logPush = 0;
      logList.style.setProperty('--log-y', `${logPush}px`);
    }

    if (count === 100 && !complete) {
      complete = true;
      if (!caught) catchFire();
      done = true;
      hv += 4; // last whoomp, past full size
      clockScale = 1.5; // and it races
      exitStart = Math.max(now, floorAt);
    }
    if (exitStart < 0 || now < exitStart) drawGrid(complete ? 1 : progress);

    // the flame lives on twos
    const step = Math.floor(now / (1000 / FPS));
    if (step !== lastStep) {
      const n = lastStep < 0 ? 1 : Math.min(step - lastStep, 3);
      const sdt = n / FPS;
      clock += sdt * (0.85 + 0.3 * progress) * clockScale; // ~real time, a bit livelier as it fills
      lastStep = step;
      warm = applyZones();
      stepFlame(sdt);
      const flk = String(0.25 + 0.75 * Math.random() ** 0.6);
      ixRows[ixLit]?.style.setProperty('--flk', flk);
      logLive?.style.setProperty('--flk', flk);
      stepNeon();
      flashShown = flash;
      flash = 0;
      dirty = true;
    }

    // the exit moves every frame
    let finished = false;
    if (exitStart >= 0 && now >= exitStart) {
      finished = applyExit(now - exitStart);
      dirty = true;
    }
    if (dirty) {
      draw();
      dirty = false;
    }
    if (finished) finish();
    else requestAnimationFrame(frame);
  }

  // Dev-only frozen frame for screenshots (data-sim is only rendered by the
  // dev server): ?loader-p=0.7 (progress) &loader-t=3 (flame clock)
  // &loader-xt=1300 (exit frame, ms in). The loader then stays up.
  const q = new URLSearchParams(location.search);
  if (root.hasAttribute('data-sim') && q.has('loader-p')) {
    progress = clamp01(Number(q.get('loader-p')));
    value = 1 + 99 * progress;
    count = Math.max(1, Math.floor(value));
    setDigits(count);
    running = true;
    if (progress >= CATCH) catchFire();
    if (q.has('loader-xt')) {
      progress = 1;
      done = true;
    }
    for (let i = 0; i < 36; i++) stepFlame(1 / FPS); // settle the spring
    clock = lastClock = zoneClock = Number(q.get('loader-t') ?? 3);
    warm = applyZones();
    drawIndex();
    drawLog();
    drawGrid(progress);
    if (q.has('loader-xt')) applyExit(Number(q.get('loader-xt')));
    sparks.length = 0;
    // CSS / WAAPI entrances and exits jump to their end state
    setTimeout(() => root.getAnimations({ subtree: true }).forEach((an) => an.finish()), 50);
    // redraw only when a resize cleared the canvas
    const still = () => {
      if (dirty) draw();
      dirty = false;
      requestAnimationFrame(still);
    };
    still();
    return;
  }
  requestAnimationFrame(frame);
}
