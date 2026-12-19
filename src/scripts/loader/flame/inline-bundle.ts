import path from 'node:path';
import { build } from 'esbuild';

// The site loader's drawing (site-flame.ts) is INLINED into the HTML, as an
// IIFE bundled by esbuild at render time (Leo 2026-11-15, slow 4G: as a
// <script type="module"> it ran only after the ClientRouter module before it
// in the document and that one's whole import graph - seconds of a frozen
// loader). Inline, it runs the moment the parser reaches it. ~23 KB raw /
// ~10 KB gzip per page.
//
// Built once per production build (cached); re-bundled on every render in
// dev so edits show on a refresh (esbuild takes a few ms). Dev: no HMR for
// this file - refresh the page by hand.

let cached: Promise<string> | null = null;

async function bundle(): Promise<string> {
  const result = await build({
    entryPoints: [path.resolve('src/scripts/loader/flame/site-flame-entry.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    minify: import.meta.env.PROD,
    legalComments: 'none',
  });
  // never let the bundle close the <script> it's inlined in
  return result.outputFiles[0].text.replace(/<\/script/gi, '<\/script');
}

export function siteFlameScript(): Promise<string> {
  if (!import.meta.env.PROD) return bundle();
  return (cached ??= bundle());
}
