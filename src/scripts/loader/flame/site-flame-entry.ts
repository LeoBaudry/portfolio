// Entry of the inlined site loader bundle (inline-bundle.ts): claims the
// loader as soon as the parser reaches it. Deferred one task so the first
// paint (HTML/CSS only: ink, index, count) isn't held up by the SDF +
// shader compile.
import { initSiteFlame } from './site-flame';

setTimeout(initSiteFlame, 0);
