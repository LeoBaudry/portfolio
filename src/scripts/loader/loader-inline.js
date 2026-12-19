// Site-entry loader, first part - inlined into the HTML right after
// #site-loader (components/loader/SiteLoader.astro), so it runs while the
// page is still being parsed, long before any JS file has downloaded. Plain
// JS, no imports: anything it waited on would be the delay it measures.
//
// It only MEASURES: the real load progress, from the very start (Resource
// Timing for the head's module scripts, then fonts + on-screen images once
// the body is parsed), and creates window.__siteLoader's three promises.
// Everything you see (flame, count, index, log, grid, exit) is drawn by
// loader/flame/site-flame.ts (raw WebGL2, no three.js), inlined right after
// this script. It claim()s the loader and resolves:
//  - reveal: as the columns start clearing (loader/loader.ts inits the page),
//  - uncovered: once most of the page shows (pages start their entrances -
//    afterSiteLoader),
//  - done: once the columns are gone (the panel is hidden, scrolling back).
// If that module never runs (failed download), everything resolves at
// DOMContentLoaded and the loader simply lifts when the page is ready.
(() => {
  const loader = document.getElementById('site-loader');
  // Astro re-runs body scripts it hasn't seen on client-side navigation;
  // this must only ever run on a hard load.
  if (!loader || loader.hidden || window.__siteLoader) return;

  const resolvers = [];
  const promise = () => new Promise((resolve) => resolvers.push(resolve));
  const resolveAll = () => resolvers.forEach((resolve) => resolve());
  let claimed = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();

  // --- Real progress -------------------------------------------------------
  // Two phases, weighted by where the time actually goes on a slow link:
  //  1. the page's JS - every module script/preload the <head> lists, each
  //     ticked off as its download completes (Resource Timing). All of them
  //     have run by DOMContentLoaded, which closes this phase regardless.
  //  2. the page itself - fonts + every image actually on screen, known only
  //     once the body is parsed. Offscreen images are deliberately left out:
  //     window 'load' would wait on all of them.
  const SCRIPTS_WEIGHT = 0.55;
  // ms - give up waiting on assets after this. Only a guard against an asset
  // that never settles (a failed one already counts as done).
  const MAX_WAIT = 20000;
  const scriptUrls = new Set(
    Array.from(document.querySelectorAll('script[type="module"][src], link[rel="modulepreload"]'), (el) =>
      new URL(el.getAttribute('src') || el.getAttribute('href'), location.href).href
    )
  );
  const scriptTotal = scriptUrls.size;
  try {
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => scriptUrls.delete(entry.name))).observe({
      type: 'resource',
      buffered: true,
    });
  } catch {
    /* no Resource Timing: phase 1 just completes at DOMContentLoaded */
  }

  let parsed = false;
  let pageDone = 0;
  let pageTotal = 0;
  const onParsed = () => {
    parsed = true;
    const vw = innerWidth;
    const vh = innerHeight;
    const images = Array.from(document.querySelectorAll('#transition-root img')).filter((img) => {
      if (img.complete) return false;
      const r = img.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
    });
    const tasks = [
      document.fonts.ready,
      ...images.map(
        (img) =>
          new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          })
      ),
    ];
    pageTotal = tasks.length;
    tasks.forEach((task) => task.then(() => pageDone++));
    // the drawing script claims it one task after the parser reaches it -
    // if it hasn't by now, it never will (it threw)
    setTimeout(() => {
      if (!claimed) resolveAll();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onParsed, { once: true });
  else onParsed();

  // Dev-only preview (data-sim is only rendered by the dev server):
  // `?loader-sim=6` fakes a 6s load arriving in 8 chunks.
  const sim = loader.hasAttribute('data-sim') ? Number(new URLSearchParams(location.search).get('loader-sim')) : 0;

  window.__siteLoader = {
    reveal: promise(),
    uncovered: promise(),
    done: promise(),
    start,
    reduced,
    /** Real load progress, 0-1 (unsmoothed: it moves in jumps). */
    progress(now = performance.now()) {
      if (sim > 0) return Math.min(1, Math.max(0, Math.floor(((now - start) / 1000 / sim) * 8) / 8));
      if (now - start > MAX_WAIT) return 1;
      const scripts = parsed ? 1 : scriptTotal ? (scriptTotal - scriptUrls.size) / scriptTotal : 0;
      const page = parsed ? (pageTotal ? pageDone / pageTotal : 1) : 0;
      return SCRIPTS_WEIGHT * scripts + (1 - SCRIPTS_WEIGHT) * page;
    },
    /** For site-flame.ts: takes the loader over, returns the resolvers. */
    claim() {
      if (claimed || reduced) return null;
      claimed = true;
      const [reveal, uncovered, done] = resolvers;
      return { reveal, uncovered, done };
    },
  };
  if (reduced) resolveAll();
})();
