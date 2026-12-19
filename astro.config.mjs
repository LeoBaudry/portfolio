// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    // Pre-bundle img-auto-parallax at startup: discovered on the fly (it's
    // only imported by a lab page), its optimized file went missing and the
    // page script never ran.
    optimizeDeps: { include: ['img-auto-parallax/define'] }
  }
});