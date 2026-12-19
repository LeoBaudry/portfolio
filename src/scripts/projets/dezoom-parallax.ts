import gsap from 'gsap';

// /projets vue 2: horizontal parallax inside each card (Leo, 2026-12-19).
//
// Each card's image + video sit in .dezoom-media (overflow hidden), scaled
// up a little and shifted sideways by how far the card is from its own
// "home" - the scroll position that centres it (clamped to the scroll
// range, the same target scrollDezoomToCurrent / centerDezoomItem use).
// So a card at home is shifted 0, and the picture drifts slower than its
// frame as the track scrolls past. Values go through CSS variables on
// .dezoom-media (projets.astro): a video lifted out for a flight leaves the
// wrapper and the transform with it.
//
// Every morph measures the <img> (transitions/morph.ts, the vue 1 <-> 2
// morph), and a scaled img measures bigger than its card: hold() eases a
// card back to plain (scale 1, no shift) before it's measured, release()
// eases it back into the parallax once the morph has landed.

// Shift at the edge of the visible range, as a share of the card's width.
// 0.06 read as no parallax at all, 0.1 still too little (Leo).
const AMP = 0.2;
// Scale, per card: only enough to cover the shift while the card is
// wholly on screen (o up to (W - w) / (W + w)). Past that the gap the shift
// opens is on the side already off screen, and it never outgrows it (both
// linear in o). Floored for wide cards (mobile), where that range is ~0.
const MIN_COVER = 0.25;
const HOLD_EASE = 'power3.inOut';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export interface DezoomParallax {
  update(): void;
  invalidate(): void;
  hold(item: HTMLElement | undefined, duration?: number): Promise<void>;
  release(item: HTMLElement | undefined, duration?: number): void;
}

export function createDezoomParallax(
  panel: HTMLElement,
  items: HTMLElement[],
  scroll: () => number,
  limit: () => number
): DezoomParallax {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const media = items.map((el) => el.querySelector<HTMLElement>('.dezoom-media'));
  // 0 = free (full parallax), 1 = held plain.
  const holds = items.map(() => ({ h: 0 }));
  const last = items.map(() => '');
  // Measured lazily: the panel is display:none while another view is on,
  // and everything measures 0 there.
  let geo: { left: number; width: number }[] | null = null;
  let panelWidth = 0;

  function measure(): void {
    panelWidth = panel.clientWidth;
    geo = items.map((el) => ({ left: el.offsetLeft, width: el.offsetWidth }));
  }

  function update(): void {
    if (reduced) return;
    if (!geo || panelWidth === 0) measure();
    if (panelWidth === 0 || !geo) return;
    const x = scroll();
    const lim = limit();
    items.forEach((_, i) => {
      const m = media[i];
      const g = geo![i];
      if (!m || !g.width) return;
      const home = clamp(g.left - (panelWidth - g.width) / 2, 0, lim);
      // -1..1 over the range where the card is on screen at all.
      const o = clamp((x - home) / ((panelWidth + g.width) / 2), -1, 1);
      const free = 1 - holds[i].h;
      const shift = (o * AMP * g.width * free).toFixed(2);
      const onScreen = Math.max(MIN_COVER, (panelWidth - g.width) / (panelWidth + g.width));
      const scale = (1 + 2 * AMP * onScreen * free).toFixed(4);
      const key = `${shift}|${scale}`;
      if (key === last[i]) return;
      last[i] = key;
      m.style.setProperty('--plx-x', `${shift}px`);
      m.style.setProperty('--plx-s', scale);
    });
  }

  function tweenHold(item: HTMLElement | undefined, to: number, duration: number): Promise<void> {
    const i = item ? items.indexOf(item) : -1;
    if (i < 0 || reduced) return Promise.resolve();
    gsap.killTweensOf(holds[i]);
    if (duration <= 0) {
      holds[i].h = to;
      update();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      gsap.to(holds[i], { h: to, duration, ease: HOLD_EASE, onUpdate: update, onComplete: () => resolve() });
    });
  }

  return {
    update,
    invalidate: () => {
      geo = null;
    },
    hold: (item, duration = 0.5) => tweenHold(item, 1, duration),
    release: (item, duration = 1) => {
      void tweenHold(item, 0, duration);
    },
  };
}
