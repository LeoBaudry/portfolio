# Roadmap

Ordered so that each step only builds on finished ones. Items marked
(Figma) wait on a mockup from Leo before any code.

## NEXT TASKS (Leo, 2026-12-19) - start here next session

1. **Lab page: menus.** /lab/menu (or similar) to try several menu
   variants side by side / switchable. Read menu/menu.ts + the current
   menu components first; reuse the real pieces, minimal lab UI.
2. **Lab page: the section under the homepage's 5 projects.** One short
   section only (contact lives in the footer). Leo wants it PLAYFUL and
   unique, mostly text - e.g. "creating branding experiences and online
   presence that last", but find alternatives (copy AND treatment). No
   "classique IA" sections (Méthode / Expertises / Parcours rejected,
   2026-12-19). Several options switchable in the lab. Replaces the
   placeholder .text-block--pre-footer in pages/index.astro.
3. **Project pages ([slug]): READING | VISUAL toggle.** A two-state
   switch (Leo's ref: black pill, mono caps, active side white with black
   text). VISUAL = images only: every image centred horizontally, one
   under the other, same width; READING = the page as it is now. Needs
   its own animated switch between the two (mask-hide rule).

Later: hero / intro final text (after this page is done).

## (done 2026-12-19 - dither on the wipe canvas) texture the page-transition background

Leo: when the page-to-page transition plays, the coloured background of
the wipe (#page-wipe, components/transitions/PageTransition.astro +
scripts/transitions/page-wipe.ts) should be TEXTURED, not flat. Read the
existing wipe first. Natural fit: the same family as the loader (bayer16
"Dither 16 léger" / soft-light grain from site-flame-glsl.ts, palette
Serré doux) so loader and transition read as one system - propose 2-3
textures (CSS/SVG noise or dither tile vs WebGL) and let Leo pick. Keep it
cheap (it plays on every navigation; no blend over video - see memory),
and give it its own leave animation (mask-hide rule).

## Next session (written 2026-11-15) - flame loader is now the REAL loader

Done 2026-11-15 (Part 5, item 2 below): components/loader/SiteLoader.astro
(markup + responsive CSS) + loader-inline.js (now only measures the real
load + owns window.__siteLoader, claim()) + loader/flame/site-flame.ts
(raw WebGL2, no three/GSAP, 23 KB / 9.8 KB gz, runs before the bundle) +
site-flame-glsl.ts (the lab's final look with every pick baked in).
Responsive: CSS places/sizes .site-loader-logo, the shader reads its box;
phones (<= 600): logo up at 38 %, index in the right column's lower half,
log in the left column (no line numbers); short landscape: 3 log lines.
No WebGL2 / context lost: same sequence without the flame (paper logo,
flat accent rising). Floor = the index's entrance (~1.4 s), no other min.
Dev: ?loader-sim=6 (fake load), ?loader-p=0.7&loader-xt=1300 (frozen
frame). Screenshot-checked 1500x900 / 500x900 / 820x1180 / 844x390 +
exit frames; full real-time run NOT seen end to end (headless too slow,
Chrome extension down) -> FIRST: Leo tests a hard refresh + ?loader-sim=6.
Lab /lab/spark unchanged - port look changes to site-flame-glsl.ts by hand.
Leo: responsive OK; fast loads ugly (text + flame too fast) -> shown
progress capped at 0 -> 100 % in 5 s (site-flame.ts MIN_LOAD), strikes /
jolts every 5-15 % of that paced progress. Leo: 3 s instead; ground back
to the lab's #111111 (not ink #111214); sizes = the lab's (120 px logo,
10.5 px text) on every screen, no vw scaling.
Leo (slow 4G, dev): seconds of nothing, jump to 55 %, pause, 100 % ->
(1) site-flame is now an esbuild IIFE INLINED in the HTML
(flame/inline-bundle.ts + site-flame-entry.ts; as a module it waited on
the ClientRouter module's import graph); (2) creep: shown progress drifts
up to 15 % ahead of the measured one while it stalls. esbuild added as
devDependency. Ask Leo for a build+preview slow-4G test (dev = unbundled).

## Previous (written 2026-11-14) - spark loader: text

/lab/spark is "pas mal" for Leo: ground + flame logo, grid lines (HTML),
right index (projects tracklist), count bottom right, Flamme layer wipe,
Solide logo burning up (toggle "Brûlure": Subtil / Anguleux / Éclats /
Paliers - his pick still to come), columns clear. Details: item 2 below.

1. [ ] NEXT: add more TEXT to the loader and make it livelier (Leo:
   "rajouter du texte, le dynamiser un peu"). Ask him what text / where
   first - ref style = src/assets/images/inspi (glowing tracklist).
   2026-11-15 Leo's picks: "Initialisation etc" lines + neon flicker +
   index that scrolls. Built (spark.astro .log / .ix-win, spark.ts LOG,
   stepNeon, scrollIndex): boot log bottom left (10 stages tied to the
   progress, live line flickers with dots, done = neon "OK", last 5
   shown, stack pushes up, leaves with the strokes); every lit row/line
   is a neon tube (ignition misfires, rare sputters, on twos); index
   scrolls so the live row stays on the centre line, faded window.
   Screenshot-checked at p=0.6. Waiting on Leo (wording of the lines?).
   Leo: the stage lines were "trop cul-cul, classique IA" -> the log now
   lists the site's REAL assets (projets.json paths + sizes on disk, live
   one counts its bytes up), no prose. + Code box under the index (right,
   same width): the loader's own source (spark.ts + glsl.ts ?raw) pouring
   DOWN fast, bursts on load steps; top follows the index's bottom, so it
   grows as the index rises. Screenshot-checked p=0.2 / 0.85.
   Leo: both too fast -> code 480 -> 200 px/s (burst 1400 -> 500), log
   = 3 files per project (cover, 1st image, video) = 24 lines, not 49.
   Leo: log OK; code box "pas fan" -> replaced by a PROBE box (same
   place, grows as the index rises), lab toggle "Boîte": Mesures (live
   height / velocity / ember / sparks / tint swatch, on twos) or Tracé
   (oscilloscope of the flame height, last 6 s, stepped, glow). Waiting
   on Leo's pick. NB: dev server served a stale CSS module -> restarted.
   Leo: neither probe mode -> box REMOVED. New ref (flower under a data
   overlay) -> lab/track.ts: 2D canvas over the flame - nodes on the logo
   contour tracked as the flame level passes them (circle + px coords),
   joined along each stroke; flame tip "+" with H value; 12 seeded
   satellites (line to a contour node, big faint circle, churning formula
   label) appearing with the load; dashed crosshair; dashed box growing
   with the flame + a big one from 50 %; neon appear misfires; retracts
   into the logo in the exit's first 700 ms. + shader mosaic block (uPix,
   moves on every load step, toggle "Pixel") - stripes on the thin
   strokes, to judge. Screenshot-checked p=0.3 / 0.75 / exit.
   Leo: "ça fait trop" -> tracking overlay + mosaic REMOVED (track.ts
   deleted). The right column is back to the index alone; bottom left =
   asset log (kept). Nothing under the index for now.
   Then: flame TEXTURE presets (spark.ts flameTexture / blendTexture, lab
   row above the exit row): Texture Aucune / Grain / Trame / Hachures /
   Papier / Tramé / Lignes / Braise x Blend Multiply / Overlay / Screen /
   Soft light / Add / Burn x Force 30/60/100 %. Remembered; ?ftex=&fblend=
   &famt=. All 8 screenshot-checked (multiply 100 %). Waiting on Leo.
   Leo: try a finer 16x16 dither -> "Dither 16" (ftex=8): 16x16 Bayer,
   1 css px cells, 256 levels. Screenshot-checked (Multiply/Overlay/Soft).
   + "Dither 16 léger" (ftex=9, threshold +0.12). By "blend" Leo meant
   how the flame's INNER ZONES meet -> toggle "Zones" (glsl.ts zoneLevel,
   uZone, ?fzone=): Actuel (stepped(): 55 % steps) / Paliers francs /
   Doux / Lisse / Paliers tramés (seams dithered 16x16) / Bandes fines
   (10 bands). bayer2..16 moved into NOISE_GLSL. All screenshot-checked.
   LEO'S PICKS (2026-11-15, now the lab defaults - carry into Part 5):
   texture Dither 16 léger, Soft light 30 %, zones Paliers tramés,
   Brûlure Subtil, Logo Solide, ground grain, Couleurs corrigé, Largeur
   1.7. Then: dither on the logo's burn-out (dz = 16x16 Bayer band, 0.22,
   added to every burn mode's chunk threshold) - edges dissolve through
   the dither. Screenshot-checked xt=1050/1300/1550. Waiting on Leo.
   + slider "Dither sortie" (exit row, uBurnDz 0-0.8, default 0.22,
   remembered, ?bdz=): live on drag, replays the exit on release.
   + "Points" slider (dot size 1-6 css px, ?bdpx=) + "Matrice" toggle
   (4x4 / 8x8 / 16x16, ?bdn=) for that burn dither. Screenshot-checked.
   Leo's picks: dither sortie 0.6, points 1, matrice 16x16 (defaults).
   ACCENT (2026-11-15): textured gradient = brand material for big
   moments; UI accents FLAT. --color-brand orange #e18314 -> peach
   #e09e8c (global.css; every accent use goes through --color-accent:
   menu link hover + marker square, Contact fill, /projets view switcher
   fill, page-transition columns, current loader). Waiting on Leo. Open:
   page transition = textured gradient (pre-rendered image, no WebGL) or
   flat? - asked, not answered yet.
   Leo: peach "vachement fade" -> /lab/accent compares orange (old),
   pêche, corail #E8735A, corail rouge #E2585E, rose vif #D65C6E, rose
   flamme #C66F76 on ink (hover text + square, Contact, switcher, column,
   contrast). Leo: "go essayer" -> site on CORAIL #e8735a.
   Leo: better but not "électrique" like the old orange -> same chroma in
   fact (OKLCH C 0.151 vs 0.156); orange only reads electric being near
   yellow. Lab now has max-chroma variants at the orange's lightness
   (vermillon #FD682E, corail #FD6649, corail rouge #FD655A, corail rose
   #FD626B, framboise #FC225B). Site on CORAIL ÉLECTRIQUE #fd6649 -
   Leo: "j'aime mieux" (kept). Page transition: tried dark grid lines rising with the accent fill
   (40 %, 5 %, 10 % darker) - Leo: back to WHITE, better. Reverted. 
   FLAME PALETTES around the accent (spark lab toggle "Palette", ?pal=):
   Originale / Corail / Corail chaud / Braise / Néon / Corail rose / Mono
   - 7 OKLCH stops, #FD6649 always stop 3; glsl.ts palette() reads uPal
   when uPalMode > 0 (other shaders: original). Flame, exit layer,
   sparks, load bar (--pal-bar) and index/log/count glows (--glow-a..d)
   follow. Screenshot-checked all 7 + exit layer.
   Round 1 REJECTED ("trop loin de la couleur du site": edges too dark,
   core too cream - most of the flame sits in the light stops). Round 2,
   tight ranges where the coral dominates (key lab-spark-pal-v2): Serré /
   Cœur corail / Corail pur / Corail clair / Rouge corail. Screenshot-
   checked next to a #FD6649 strip.
   Leo: Serré, "à peine moins agressive" -> SERRÉ DOUX (chroma x0.84,
   L +0.015, hue +2; default; toggle Serré doux / Serré / Originale).
   Burning-out solid logo: toggle "Logo sortie" Blanc (paper #f5f4f1,
   default) / Noir (uSolidCol). Settled buttons REMOVED (couleurs,
   largeur, brûlure, logo, texture/blend/force/zones, dither sortie,
   points, matrice; LabShell's Fond/Texture hidden on spark) - their
   remembered values are cleared on load so the picks (= defaults) apply;
   ?params still work. Screenshot-checked.
   Leo: "super" - SERRÉ DOUX + logo sortie BLANC approved (defaults).
   (A view-switcher ghost
   on the homepage after the CSS hot update went away with Ctrl+Shift+R -
   likely HMR on the persisted menu; watch for it on normal navigation.)
2. [x] Part 5 (DONE 2026-11-15, see top): integrate into the real site loader. Brûlure picked
   (Subtil). FINAL LOOK (2026-11-15) to carry over exactly - see the
   lab defaults in spark.ts: palette Serré doux; flame texture Dither 16
   léger, Soft light 30 %, zones Paliers tramés; width 1.7, colours
   corrigé, dark ground + grain; logo Solide burning out in WHITE (paper)
   with dither (band 0.6, 1 px, 16x16); right index scrolling with the
   live row; bottom-left log of real asset files (3 per project); site
   accent --color-brand #fd6649 (electric coral).

## Previous session (written 2026-11-11) - flame loader

Working in /lab/spark (Leo's pick; /lab/flame kept as reference). Done:
ground (static grain, dark/light toggle), full-width CSS loading bar at
the bottom (smooth gradient), light-mode colours, flame behaviour (jolty
attempts, whoomp at 50 %, jolts per load step, races at 100 %).

1. [ ] TO TEST FIRST - Leo: at 100 % the full-size flame seen through the
   logo looks a bit odd - the ripples, it maybe "moves too much". Ideas to
   try: calmer warp / slower clock at full size, less sway at the top, no
   1.5x race (clockScale) at 100 %. Ask him which part bothers him.
   2026-11-12: NOT the motion (actuel/posé/calme toggle: no visible
   difference, removed). Leo: the colour BANDS rolling up like waves + the
   COLOURS. Lab toggle "Couleurs : avant / corrigé" (spark.ts ZONE_MODES:
   zone clock x0.45 + warmer palette at full size) - Leo: "ok".
   Big crouch + blast growth tried: REJECTED ("gros whoomp", he prefers
   the small light jolts - restored). What he meant: a FINER flame -> width
   1.9 -> 1.2, logo ghost (empty inside barely lighter / darker on light),
   flame's little sparks may leave the logo above its top.
   Width: 1.2 too thin -> lab toggle "Largeur" 1.4 / 1.55 / 1.7.
2. [ ] Part 4: loader exit. Round 1 (4 full-screen fire outros) REJECTED:
   too big, fire not his look, bad timing. Round 2 from his refs
   (src/assets/images/explo - 2D FX: cel-shaded billow lobes + negative
   holes, thorn spikes, contained): "Soufflée" (snuffed in hard drops +
   smoke wisp) and "Explosion" (gather, flash, spikes, lobes, holes,
   chips) - REJECTED: he wanted them FULL SCREEN, and "soufflée" = the
   explosion's blast wave. Round 3 (lab/explo3d.ts): 3D toon-shaded
   fireball (noise-displaced icospheres, stepped palette, negative-hole
   dissolve) on an ortho camera centred on the logo, shock ring + spikes
   first; flame canvas hidden once covered, holes open onto the site.
   REJECTED too ("pas du tout"). Round 4 (lab/outro.ts, checked with
   headless Edge screenshots): Fissure (glowing cracks -> shards), Rideau
   (wall of his flames sweeping bottom to top), Étincelles (spark streaks
   burning lines through the ground). explo3d.ts kept, unwired.
   Round 4 REJECTED too - Leo: forget fire-based outros entirely, "quelque
   chose de normal mais super original". Round 5 (lab/outro.ts, screenshot-
   checked): Barre (loading bar swells to full screen, lifts off), Grain
   (ground dissolves through its grain, bottom to top), Logo -> menu (solid
   logo flies into the menu's starting square, panel lifts, bar widens).
   Round 5 REJECTED. Leo: copy the CURRENT site loader exit onto the lab ->
   done (outro.ts: accent fill rises, strokes slide out of their masks
   carrying the flame, columns 5/3/2 clear bottom to top, same timings /
   easings as loader-inline.js exit()). Screenshot-checked.
   Then: no orange, and the flame goes OUT instead of the logo leaving ->
   hard drops to 0 + flint glow, bar slides out, columns clear.
   Then Leo: what he really wants is an explosion EXACTLY in the style of
   the explo refs. Built (lab/outro.ts explo(), iterated on headless
   screenshots): flash burst, cel billows (scalloped outlines, dark
   crescent shadow, lit disc, horned crescent highlight), hot core cooling
   in steps to plum smoke, dark smoke mass behind, irregular holes from the
   centre out; full screen, on twos, ~2.5 s. REJECTED ("tu y arriveras
   jamais") - explosion dropped for good (code backed up in the session
   scratchpad only).
   Round 7, NO flame link, 6 buttons (lab/outro.ts, screenshot-checked):
   Glisse (site slides over, loader sinks back), Compteur (site through a
   giant "100", dive into the 1), Stores (blinds bottom to top), Portes
   (split line, halves part, logo cut), Page (3D sheet lift), Point (logo
   -> dot -> iris). Leo: STORES is the most interesting, the rest "bof".
   Round 8 (strip/column family + something striking): Stores, Colonnes
   choc (piano-key jump, 2-frame negative flash, site column clear),
   Stores glissés (slats shear then race off sideways), Double store
   (crimson blinds under the dark ones), Damier (tiles shrink in a wave
   from the logo, crimson front). "Pas fan".
   Round 9 = Leo's own spec (refs: simonholm.studio, heronaiapp.com,
   nickho-motorsports.nl): a big thin outline of the logo traces itself
   behind the small flame logo with the load; at 100 % the small logo
   shrinks away while the ground shrinks to the centre, revealing the page
   logo exactly under the outline, settling into place. lab/outro.ts +
   spark.ts. Screenshot-checked (the ref sites couldn't be captured
   headless - built from his description). Leo: "c'est flingué, t'as pas
   compris" - PARKED for another session.
   NEXT TIME, before any code: ask Leo for a screen recording (or GIF /
   frame grabs) of the nickho-motorsports.nl and heronaiapp.com loaders -
   I never managed to see them (too heavy for headless capture, Codrops
   article 403) - then reproduce them frame by frame, checking with
   headless screenshots of the lab against his frames.
   2026-11-14 - CLEAN SLATE (Leo): traced outline + outro removed from
   /lab/spark (outro.ts deleted; backup only in that session's
   scratchpad). The lab is back to flame + loading bar, no exit at all.
   explo3d.ts still on disk, unwired.
   Then (Leo, same day): "comme mon loader actuel" - same vertical grid
   lines + almost the same exit, WITHOUT the orange. Built in
   lab/exit.ts: grid lines (5/3/2) draw up with the load; at 100 % a
   0.6 s beat, strokes slide out of their masks carrying the flame, bar
   slides down, columns clear bottom to top, left to right (same
   durations/easings as loader-inline.js). Frozen frames: &xt=<ms>.
   Screenshot-checked.
   Then (2026-11-14): Leo recorded his refs (src/assets/inspiscreenshotvideo,
   read with ffmpeg-static) and asked for a "2nd part" of the exit like the
   site's orange step, in the flame's colours (textured gradient), several
   solutions. Lab now has 5 exits (row "Sortie"): Colonnes (= site loader,
   layer instead of orange), Braise (torn full-screen layer, then columns),
   Encre (red-ink ref: torn up, torn retreat), Panneau (simonholm: page
   slides up over the loader), Zoom (nickho: logo shrinks, logo-shaped hole
   with a burning rim grows past the screen - exact polygon SDF). Toggle
   "Couche": Flamme / Braise (dark plum) / Paliers (hard bands) / Pêche.
   Grid lines moved into the shader. Stand-in page = the real hero.jpg.
   Screenshot-checked dark; waiting on Leo's picks. Perf of the full-screen
   fbm at 60 fps during the exit not measured yet.
   Leo liked layers Flamme + Pêche. Added exit "Mix" (default): columns
   colour one by one (Panneau) + clear one by one (Colonnes); the flame goes
   OUT bottom to top during the fill and the logo keeps its ground-coloured
   fill (readable on the gradient), then strokes slide out. Flame-out also
   added to the other non-Zoom exits. Screenshot-checked.
   Leo: "bof" -> ONLY Colonnes kept (Mix/Braise/Encre/Panneau/Zoom deleted,
   layers Flamme + Pêche only). New sequence: swipe up (all columns, 700 ms);
   where it passes the logo INVERTS - layer inside, flame still burning but
   black (zones as ink core -> wine rim); then that flame goes out from the
   logo's bottom up (1 s, base first: loses intensity + breaks into small flakes, front rising; no reshaping, logo stays), a beat, then the columns clear one by one. No
   stroke slide any more. Screenshot-checked; waiting on Leo's verdict.
   Then: inversion (black, then greyscale flame) dropped - the flame now
   goes out FIRST (base first, flakes, ~1 s, real colours), then the
   curtain rises, then the columns clear.
   Leo: "mouais nan" -> flame-out dropped too. Exit is now the REAL site
   loader exit (loader-inline.js timings): layer rises 700 ms, strokes slide
   out of their masks with the flame at 60 % (800 ms EXPO_IN, 100 ms
   stagger), columns clear one by one. Waiting on Leo.
   + Left index (Leo ref src/assets/images/inspi, glowing tracklist):
   projets.json grouped by year, roman numerals, DM Mono caps; rows light
   with the load (cream + crimson glow), the next one flickers; rises in at
   start, leaves up through masks with the strokes. Waiting on Leo.
   Then: index moved RIGHT, all flush right; layer = ONE gentle gradient
   (palette 0.28-0.58 + fbm + grain), Flamme/Pêche toggle removed; spark is
   DARK ONLY (initGround darkOnly) - Leo: no light/dark split of the
   gradient, it would break the identity. Waiting on Leo.
   Then: logo over the layer = SOLID ink (toggle Solide/Encre/Négatif);
   flame fragments (little stepped-cooling squares) scatter up as the wipe
   crosses the logo; layer = plain lightly-textured colours to pick from
   (Papier/Crème/Pêche/Rose/Cramoisi); grid lines moved to HTML, every
   frame (were choppy on twos in the shader). Waiting on Leo.
   Then: square fragments rejected ("pas un effet superposé") -> Solide logo
   BURNS UP itself (uBurn, 950 ms from OUT_AT, replaces the stroke slide):
   pulled into tongues, breaks into chunks bottom first. Layers = mini
   vertical gradients (Brume/Aube/Sable/Argile/Rosé). Waiting on Leo.
   Then: pale gradients "trop fades" -> layers = Flamme (first one, back) /
   Marque (brand #E18314) / Orange-rose / Rose / Corail; burn a touch more
   flame-like (narrow pointed swaying licks, vertical chunks). Waiting.
   Then: burn starts 120 ms later; toggle "Brûlure" Subtil / Brasier /
   Torche (logo swells 45x into a black wall then burns away) / Cendres /
   Souffle; layers around Flamme: Flamme / Papier brûlé / Incandescent /
   Brasier (fire field, hard zones) / Lave. Waiting on Leo.
   Then: ALL rejected ("tout ce que tu as ajouté est mauvais"): layer back
   to Flamme only (toggle removed); burns = Subtil + same-size angular
   variants Anguleux (linear folded noise) / Éclats (polygon shards) /
   Paliers (posterised bands). Waiting on Leo.
   + Count (= site .site-loader-count): 001->100 DM Mono bottom right on the
   index edge, rolling digit masks, leaves up with the logo. Leo: "on est
   pas mal" - next: his pick of Brûlure, then Part 5 (integration).
3. [ ] Part 5: integrate into the real site loader - raw WebGL (no
   three.js: the loader must show before the bundle), precomputed logo
   SDF image, real progress from loader-inline.js.

## Next session (written 2026-09-27)

Menu (5), file reorganisation (5b) and page transition (6) are done.
FR/EN (item 7) moved to the very end: once all content is prepared and
on the back-end. Next: Phase 3 once Leo's Figma mockups exist, or Phase 4
(interactive footer; light/dark stays at the end). Still waiting on Leo: real values in src/data/site.json
(email, LinkedIn / Behance / GitHub) and public/cv.pdf.

## Menu sessions (2026-09-25 -> 27, done - kept for the record)

Start the menu (item 5 below - full spec there, all questions answered):
1. [x] Role-named colour tokens (done 2026-09-26, global.css): components
   use --color-bg / -text / -line / -curtain / -accent / -bg-inverse /
   -text-inverse; ink / paper / brand are the raw palette only. All
   rgba() -> color-mix() of a role. Computed colours checked identical,
   except temp-nav + back link: #fff -> paper (#f5f4f1).
2. [x] `src/data/site.json` (email, availability toggle + text, CV path,
   socials LinkedIn / Behance / GitHub) - ALL PLACEHOLDERS, Leo to fill:
   real email, profile URLs, and put the CV at public/cv.pdf. `"menu":
   true` on aurore / solstice / mirage (placeholders, the first 3).
   Panel decided 2026-09-26: slightly transparent, NO blur (backdrop-
   filter over video = lag).
3. [x] Menu bar built 2026-09-26 (done 2026-09-27): Menu.astro
   (persisted, in Layout; pages pass pageName) + menu/menu.ts (initSiteMenu
   in main.ts). Dark bar (--color-surface = bg + 8% text; Leo 2026-09-26:
   the light bar felt out of place), 2px radius. Sized in vw (20vw x
   3vw; touch portrait 70vw x 12vw) so browser zoom doesn't change it
   (Leo). Shape = clip-path tweened from numbers (a tweened clip string
   jumped: the browser shortens it). Open (Leo's choreography): logo out
   left, burger out right, name out upwards, shrink to centred square, a
   separate cross rises into the centre; close = cross out upwards, widen,
   name in from below, logo / burger back in from their sides.
   Entrance after the loader (Leo 2026-09-26): the whole menu's clip-path
   reveals a centred square TOP TO BOTTOM with the logo already inside ->
   widens (logo rides left) -> name + burger rise from below (open /
   close keep their own moves: burger out/in on the right). Icon lines
   1.1 (was 1.5). Hiding (if ever needed) = bottom edge rising. Logo 1.4vw (~24px). Top-centre on /, bottom-centre
   elsewhere (FLIP on astro:before-preparation, 0.9s). Name swaps through
   its mask on after-swap: one roll (old up + new from below together;
   out-then-in read as a double animation; 0.85s).
   Panel built 2026-09-26 (Leo to judge): MenuContent.astro (sibling of
   the bar - the bar's clip would clip it), 30vw wide, surface at 92%, no
   blur. Opens with the bar's shrink: clip-path from its edge next to the
   bar, then each line rises in its mask. Content: nav (Accueil, Projets;
   A propos / Contact listed but inactive - no pages yet; current page in
   accent), "Projets a la une" (menu: true), availability dot + text,
   email (click = copy, Copier -> Copie), LinkedIn / Behance / GitHub /
   CV (PDF), FR / EN (static until item 7). Closes: cross, Escape, click
   outside, any navigation (closes while the transition starts, in
   parallel - not "close, then navigate").
   Round 2 (2026-09-26): lines only showed mid-close - GSAP kept the CSS's
   hidden translate as px under its yPercent; fixed (y: 0). More padding /
   spacing (34px pad on a 1705px window, panel 512 x 589). max-height +
   own scroll on short windows. Tiers: desktop vw / touch-portrait tablet
   / phone (<600px), bar and panel alike. Scroll: down hides the bar
   (bottom edge rising), up shows it (top to bottom); any scroll / wheel /
   swipe outside the panel closes an open menu.
   Round 3 (Leo): content inset 38 x 48px; "MENU" label above the nav;
   current page = small orange square in a left gutter (no colour
   change); projects = just the 3 names, bigger and tighter (no title, no
   category / number); bottom = availability + 4 placeholder squares
   (LinkedIn, Behance, GitHub, CV - real icons later) + orange "Contact"
   CTA (mailto for now, the /contact page later). Removed: email copy,
   FR / EN. Panel 512 x 555 on a 1705 x 791 window.
   Round 4 (Leo): panel 21vw (359px), bigger text (nav 1.8vw, projects
   1.3vw); every line on ONE left edge (the nav's masks reach into the
   padding, the current-page square sits there); availability = plain
   mono text, no dot; icon squares centred; nav has no "Contact" (the CTA
   is it); CTA = outline, orange fill rising on hover (scaleY curtain),
   0.9vw text.
   Round 5 (Leo): 3 titled sections MENU (Accueil, Projets, A propos,
   Contact - Contact back in the nav per Leo's outline) / PROJETS (3
   names) / RESEAUX (4 squares, availability, CTA); no separators; nav and
   projects same size (1.5vw); equal gaps between sections; side padding
   58px, panel 24vw (410px); CTA fill rises from the bottom, drains out
   through the top (transform-origin flips on hover).
   Round 6 (Leo): surface = #1a1a1b (--color-ink-raised, bar + panel).
   TRYING a blur behind the panel (backdrop-filter 20px, background 80%) -
   reverses the "no blur" decision: if an open panel over a playing video
   lags, drop it (no blur). Background 90% (Leo).
   Fix: opening the menu while Lenis was still gliding after a scroll
   closed it at once (scroll events closed it). Now only gestures close it
   (wheel / swipe / scroll keys outside the menu), never scroll events.
   Round 7 (Leo): CTA fill = GSAP slide (up in on hover, on out through
   the top on leave, from wherever it is) - the scaleY + flipping
   transform-origin jumped when hovering in/out fast. More room above
   MENU (pad-top 3.2vw). Icon squares 1.9vw. Panel max-width = screen
   minus margins (max-height + own scroll already). Measured with the
   phone sizes: fits at 320x568, 375x667, 390x844 without scrolling.
   Fix: 1px lines left visible (CTA fill at rest, closed panel, and the
   scroll-hidden bar) - sizes aren't whole pixels, clipping / moving
   exactly to the edge left a sub-pixel sliver. Hidden states now go 1px
   past the edge (PAST_EDGE in menu/menu.ts, CTA fill inset -1px).
   Round 8 (Leo): titles bigger (--panel-title-size 0.85u); availability =
   sans, sentence case, 85% white; icon squares left-aligned. Narrow
   desktop windows made the menu unusable (773px wide: 5px text - pure
   vw). Desktop sizes now in --menu-unit = max(1vw, 15px) (global.css;
   plain 1vw on touch screens): zoom-proof on wide windows, floored at
   ~1500px-window sizes. Measured: 773x715, 1280x720 fit (panel 360 x
   577); 1024x640 fits with the panel scrolling inside.
   Round 9 (Leo): nav / projects 1.75u (30px on a 1707 window; tablet
   4.2vw, phone 7vw), line-height 1.15 so the panel still fits a 791px-
   tall window (673px). Faster line masks: PART_IN 0.4 (was 0.5),
   PART_OUT 0.24 (0.3), LINE_STAGGER 0.025 (0.035), panel lines start at
   0.3s (0.4) - PART_* also time the bar's own parts.
   Round 10 (Leo): entrance quicker - square 0.4s (0.6), widen 0.55s
   (0.8) - and the logo holds the CENTRE while the bar widens, then slides
   left (0.5s, from 75% of the widening); name + burger rise as it lands.
   Whole entrance ~1.6s.
   Round 11 (Leo): entrance waits for the loader to be fully GONE
   (afterSiteLoaderDone, loader/loader.ts) - it started over the loader's
   exit. Logo slide later (95% of the widening) and slower (0.65s). Phone
   sizes stop shrinking under 375px (--menu-unit max(1vw, 3.75px) on
   phones): at 320x568 the menu = the 375 one, panel 290 wide, scrolls
   inside (518px of content, 486 of room). temp-nav REMOVED (Layout +
   project-morph hooks). A menu link clicked while open: closes the menu
   FIRST, then navigate() - both at once moved the open menu across the
   screen. Other navigations (back / forward) snap it shut instantly.
   Fix: the closed panel's blur showed for a moment during page
   transitions (clipped away only). visibility: hidden did NOT fix it
   (Leo: still flashing, exactly where the panel sits, every page change,
   even never opened). Now display: none while closed and the blur only
   set under .is-open (menu/menu.ts adds it for the whole open -> close
   run) - confirmed fixed by Leo.
   Dock done 2026-09-27 (confirmed by Leo): MenuExtras.astro (persisted,
   sibling of the bar; z-index 248 ON THE WRAPPER - persisted = view-
   transition-name = stacking context, the page's z-index 1 image covered
   the pieces otherwise). /projets view buttons (far right) + `← Projets`
   (far left, data-morph-back), on the bar's line (phones: just above it).
   Old switcher sizes (36px tiles, 18px icons), tiles 4px apart; active
   view = orange fill rising in its tile. Each tile rises into its own mask
   0.15s after the page shows (0.05s stagger), sinks out on navigation,
   follows the bar's scroll hide (sliding out from behind the bar: rejected).
   Shown by: bar entrance, project-morph landing, wipe at 60% of the lift.
   Icons (menu/view-icons.ts, GSAP): one animation on hover (mouse only,
   repeats, the cycle under way finishes on leave) and click / tap - vue 1
   & 2 a new frame / card pushes the current one out (clipped), vue 3 the
   longest line walks down. view-switcher / project-back removed.
   Also 2026-09-27: bar hide/show counts travel in one direction (12px),
   and only the visitor's own scrolling (the site's scrollTo - vue 3's
   jump - no longer hides it); invisible backdrop while the menu is open
   (a click / tap beside it only closes it - closes on the click, not the
   press, or a tap went through on phones); panel lines sink out downwards
   and the panel collapses only once they're out; phones: dock sinks while
   the menu is open; vue 1 info lifted above the menu line under 1024px /
   on touch screens (--menu-clearance, global.css).

## 2026-09-25 session (all done, confirmed by Leo - kept for the record)

A. **Hide the link preview on hover.** Hovering a project image/video shows
   the browser's own URL bubble bottom-left ("localhost:4321/projets/mirage")
   - Leo wants it gone. It's the browser's status bar for any `<a href>`; no
   CSS/JS setting hides it while the href is there. Options to decide:
   (1) drop the `href` from the image links and navigate in JS (Astro's
   `navigate()`), keeping `role="link"` + `tabindex="0"` + Enter handling -
   loses middle-click / "open in new tab" / right-click link menu, and the
   morph code finds sources by `[href="/projets/<slug>"]` (transitions/morph.ts
   allCopiesOf, targetLink) so it must switch to a `data-href`/`data-slug`;
   (2) keep the href on the text/title only and make the image a JS target;
   (3) keep it. Check SEO: crawlers still need real links somewhere (e.g. the
   titles, or a hidden list).
B. **Reel cursor ring animates out on click.** The ring following the
   cursor on the homepage reel (`.reel-cursor`, progress to next project =
   `strokeDashoffset`, projects-reel.ts setRingProgress) just stays when a
   project is clicked. Make it "unravel" (stroke unwinds back to 0, maybe
   shrinks) as part of the reel leave hook (registerMorphLeaveHook in
   projects-reel.ts). Its show/hide is also a CSS opacity fade
   (`.reel-cursor.is-active`) - move that to the same unravel/wind-up so no
   opacity is left in the reel.
C. **Reel cursor on mobile.** No cursor there, so it's pinned bottom-right
   (`.is-fixed-position`) right on top of the "1 / 5" counter. Make it read
   clearly on touch: e.g. merge it with the counter (ring around it, or a
   progress line under "1 / 5"), or move it (bottom-centre / top-right). Plus
   the same animate-out on click as B.
D. [x] **Remove reel mode B.** Done 2026-09-25: MODE_RIDEAU, buildTransition
   and the `transitions` array gone; settleModeA -> settleProject. The
   hero-recede A/B flag stays.
A. -> Decided 2026-09-25: keep the real links (URL bubble stays).
I. [x] **Mobile = images only in the listings** (Leo, 2026-09-25: slow 4G
   took ~2s per video even after re-encoding). MainVisual mobileVideo=
   {false} (homepage reel, /projets vues 1-3) -> data-desktop-only; on a
   touch device (not pointer:fine, checked live) media/video.ts treats it
   as no video (isSkipped): never loaded/played, whenVideoReady immediate.
   [slug] keeps its videos. A [slug] video flown back into a listing takes
   the slot's flag (landVideo) and stops there. Placeholders re-encoded
   2026-09-25: no audio, crf 28, faststart (-22% total).
J. [x] **Vue 3 = images only, all devices** (Leo, 2026-09-25: vue 3 was
   the only real lag). MainVisual withVideo={false} there - no <video> at
   all; its first image = the video's first frame (real posters), so the
   morph to [slug] reads as the same picture. [slug] -> vue 3 (and -> any
   listing on mobile): the flying video lands, plays on to the END of its
   loop, then settles into the image = its first frame (landVideo /
   settle; data-finishing, loop=false, 'ended'). Settles early if scrolled
   away / its project hidden. Replaced the "frozen frame" (Leo: odd, a
   different picture from the other projects). Rejected: cut to image at
   takeoff, fast-forward to the end. Forward to [slug]: video starts once
   landed (not mid-flight - decoder start would stutter the morph). Mobile images-only rule for homepage /
   vues 1-2 (item I) unchanged.
G. [x] **Vue 2/3 lag with videos.** Confirmed gone by Leo 2026-09-26,
   except G2 below. 2026-09-25 final rule (Leo): vue 2/3
   panels are data-video-play="current" - only the current project's video
   plays (nearest the middle; the line slides to the top/bottom edge at the
   page ends so vue 3's first/last rows get a turn), mouse and touch alike.
   Switches live as you scroll. The entering view's current video is
   started behind its mask (whenVideoReady). Tried and dropped: hover-to-
   play, and switching only once the scroll settled (Leo: worse). Homepage reel /
   vue 1 unchanged (only the current project shows). Before that: max 3 playing (nearest centre), in-viewport only,
   decoder start behind masks. Next steps: measure with the LoAF snippet
   while scrolling vue 3 (is it the videos at all?); test with real exports
   (no audio track - the placeholders have one); try MAX_PLAYING = 1-2.
G2. [x] **Vue 2 lags a bit on re-entry** (Leo, 2026-09-26): switch to
   another view, come back to vue 2, scroll through projects -> slight lag.
   Measured 2026-09-26 (2 runs): re-entry is clean (no loads, no long
   frames). The ~120ms "(no script)" long frames come on the FIRST pass,
   when a card's video decodes its first picture (loadeddata) mid-scroll -
   2 of ~14 loads cost one. Each card only starts loading when the one
   before it becomes current: the preloader (rootMargin 100%, root =
   viewport) can't see ahead inside vue 2's own horizontal scroller.
   Tried 2026-09-26: warm-up DEZOOM_WARM_DELAY after each vue 2 entrance
   - no change for Leo: he scrolls ~0.7s after arriving, the loads landed
   mid-scroll (log). Now (Leo to test): warmDezoomVideos once per /projets
   visit, after the page's own entrance, whatever view shows - each vue 2
   card's first picture loads at idle, one at a time, nearest the current
   project first (warmFirstFrames in media/video.ts). Open question: does
   Chrome decode the first picture while vue 2 is display:none?
   Still lagged "a ton" (Leo). Next: WebCodecs prototype, dev-only page
   /dev/webcodecs-test (src/pages/dev/, worker src/scripts/dev/
   webcodecs-worker.ts, mp4box): vue 2's scroller, videos decoded in a
   worker onto canvases, one decoder at a time; ?mode=video = same page
   with <video>. On-page long-frame counter. Leo to compare both modes. If
   the canvas mode is smooth -> port it to the real views (morphs fly a
   canvas, <video> fallback); either way delete the dev page + mp4box if
   unused. warmDezoomVideos may go too if the worker replaces <video>.
   Result: canvas mode lagged exactly like <video> -> not decoder setup.
   Vue 1 (videos, even slow 4G) never freezes: it never plays/starts a
   video while moving. Fix 2026-09-26: in vue 2 no video plays while the
   row moves, current starts SCROLL_REST_MS (180) after it stops -> Leo:
   "much less lag", but the wait every time felt unnecessary. Now only a
   video's FIRST start waits for the row to rest (waitsForRest; hasPlayed
   = any 'playing' seen); already-played ones switch live mid-scroll. If vue 2 still
   lags -> it's the sideways scroller itself (test ?mode=image on the dev
   page), and warmDezoomVideos + the WebCodecs prototype can go.
   New lead (Leo): vue 3 -> [slug] -> back, the landed video finishing its
   loop made vue 3 lag while scrolling; gone once it settled. ONE playing
   video + scroll = lag -> not loading/decoder. Audit: no per-frame JS on
   videos; suspect = mix-blend-mode: difference on the fixed .temp-nav
   (Layout, every page) and [slug]'s back link - forces a full-screen
   re-blend per video frame + scroll frame. Removed both 2026-09-26, Leo
   to test. Same class, not touched: backdrop-filter blur on the reel's
   "Voir le projet" pill (homepage). Doesn't explain the dev test page
   (no blend, still lagged) - check it again if this helps.
   SOLVED 2026-09-26 (Leo: no more lag, even slow 4G) by removing the
   blend. Leftovers built on the wrong (decoder) diagnosis - REMOVED
   2026-09-26:
   /dev/webcodecs-test page + worker + mp4box dependency; warmDezoomVideos
   (downloads all vue 2 videos on every /projets visit). waitsForRest
   (180ms rest before a video's first start) also removed 2026-09-26 at
   Leo's request - confirmed: no lag without it.
K. [x] **Flash on first back from [slug]** (fixed, confirmed by Leo 2026-09-26) (Leo, 2026-09-26): first load /
   hard reload, homepage reel -> click project -> [slug] (fine) -> "<-"
   back: animates out but a quick flash shows under the page. Only once.
   "<-" goes to /projets vue 1 (not the homepage): its full-width <img>
   is cached (same URL as the clone) but not decoded on a first visit, so
   the clone -> image swap on landing showed it popping in. Fix 2026-09-26
   (Leo to test): morphTo keeps the clone on top until the destination
   decodes (TARGET_DECODE_TIMEOUT 400ms cap), transitions/morph.ts.
H. [x] **Poster flash on return** (confirmed fixed by Leo 2026-09-26) (Leo, 2026-09-25): coming back from
   [slug] or switching views, project 1's poster image sometimes shows
   briefly before its video. Cause: the video layer only appears once it
   has a frame; until then the poster shows, and the placeholder posters
   are unrelated pictures, not the videos' first frames. It happens when
   the video didn't fly with the morph (liftVideo skips a paused video,
   e.g. [slug] scrolled down so the hero video was paused) or the new
   page's video element hasn't decoded yet. Real posters (first frame,
   docs/video-export.md) make that swap invisible - confirm then.
   2026-09-25: main cause fixed - liftVideo now flies a PAUSED video too
   (on its paused frame; data-flying="paused"|"playing", the after-swap
   safety net only resumes "playing"). Reproduced by Leo: project 4,
   scroll to bottom, back -> poster flew instead of the video.
B/C. [x] Built 2026-09-25, look approved by Leo 2026-09-26. Desktop: ring replaced by
   a "Voir le projet" pill following the pointer, inverted fill uncovered
   left to right with the scroll (clip-path on the pill - tiny box), pill
   scales in/out + label mask, fill unwinds on click (unwindIndicator in
   the morph leave hook). Pill: 2px radius, roomy padding. Touch: segments
   at the top were tried and dropped (clashed with the grid lines); the
   same pill sits fixed bottom-centre instead, project text + counter
   moved to the vertical middle (text stacked left, counter right).
   Leo's other idea, if the counter ever goes: a column of small bars on
   the right, one per project, the current one longer.
F. [~] **Reel resize broke project 1's curtain** (fixed 2026-09-25): the
   resize handler rebuilt the bars but curtainOpenTl kept the old ones. Now
   rebuilt only on a --cols change, curtain timeline rebuilt with them.
E. [x] **Homepage resize bugs** (2026-09-25, confirmed by Leo): (1) intro text
   showed mid-screen after a resize - SplitText autoSplit re-creates the
   lines unmasked; onSplit now re-places them (placeIntroLines). (2) scroll
   stopped mid-intro after a resize - likely Lenis's limit measured before
   ScrollTrigger rebuilt the pin spacing; smooth-scroll.ts now calls
   lenis.resize() on every ScrollTrigger 'refresh'. Not reproduced live
   (test tab was hidden), so confirm by resizing mid-reel.

## Phase 1 — Media foundation (no design input needed)

0. [x] **Site-entry loader.** Done 2026-09-23: logo strokes slide into
   their masks (CSS), count + bottom line + grid lines follow real progress
   (loader/loader-inline.js), background turns orange at 100, exits column by
   column along the reel grid. Plays on every hard load; a cached refresh is
   naturally fast. Dev preview: `?loader-sim=6`.
0b. [x] **Favicon set.** Done 2026-09-24, generated from `src/assets/logo.svg`
   with sharp: adaptive transparent `favicon.svg` (ink / paper in dark mode),
   ink transparent `favicon.ico` (16+32), ink-tile + paper-logo
   apple-touch-icon + android-chrome 192/512, `site.webmanifest`, head links.
0c. [x] **/projets: no opacity transitions between views.** Done 2026-09-24,
   confirmed by Leo: fadePanel removed. Vue 1/2 <-> vue 3 now use
   vue 3's own technique: an ink `.view-curtain` per item animated with
   transform scaleY (origin flipped bottom/top), NOT clip-path (first try
   used clip-path on the images - laggy, repaints every frame). Leaving:
   text sinks, then curtains close upward (vue 2 left to right). Arriving:
   curtains open upward, text rises last. See hide/showCarouselView,
   hide/showDezoomView in projets/page.ts. View switch ignored mid
   carousel step. Entering vue 3 (switch, reload, back from a project)
   reveals every row with any part on screen (onScreenListeRows), not just
   those >= 40% - the 40% rule is only for rows scrolled into view.
1. [x] **Main visual + mobile variant.** Each project gets a `main` visual
   (desktop + optional mobile version) separate from its gallery `images`.
   The main visual is what shows in the homepage reel, /projets vue 1 and 2,
   the first image of vue 3 rows, and the [slug] hero. The mobile version is
   served when the screen is portrait (taller than wide); projects without one
   keep the desktop file everywhere.
2. [x] **Videos in [slug] content.** Done 2026-09-24 (Leo to check in
   browser). An `images` entry in projets.json can be a video: a path ending
   in .mp4/.webm, or `{ "desktop": "...mp4", "mobile": "...mp4" }` (mobile
   served when portrait, like `main`). Files go in `public/`.
   `ProjectMedia.astro` renders ProjectImage or a muted/looping/playsinline
   `<video preload="none">` whose box ratio is read from the MP4 header at
   build time (no layout jump). project/page.ts loads it ahead of view,
   reveals it with the same mask as images once it has a frame, plays it only
   while on screen; reduced motion = first frame, no autoplay. Vue 3 thumbs
   skip videos (thumbsOf in projets.astro). Test data: Aurore's first
   content item = placeholder-video-1 (desktop) / -2 (mobile).
   Later, if needed: playable/focusable videos with controls (Leo: "we'll
   see").
3. [x] **Video as main visual.** Done 2026-09-25, confirmed by Leo. Test data:
   Aurore's `main.video` (placeholder videos). How to export real videos
   (format, sizes, ffmpeg, first-frame posters): `docs/video-export.md`.
   - Data: `main` gets an optional `video: { desktop, mobile? }`; its images
     stay and are the poster (real posters = the video's FIRST FRAME, or the
     poster -> video swap shows).
   - `MainVisual.astro`: ProjectImage + `<video data-main-video>` layered
     exactly over it, shown once it has a frame (`visibility: inherit`,
     never `visible` - a visible child leaks through vue 1's / the reel's
     hidden stacked items). Muted via the property too (the attribute alone
     plays with sound after a client-side navigation).
   - Playing (`media/video.ts`): "shown" is judged on the video's <img> (not
     the video - hidden until its first frame; not the parent -
     .morph-link is display:contents). Vue 1 / reel toggle visibility, so
     projets/page.ts (carousel steps) and projects-reel.ts
     (MutationObserver on project styles) call refreshMainVideos().
   - 2026-09-25: warm-up / off-screen playback REMOVED (Leo: never play
     off screen). Now: play only while shown AND in the viewport, capped
     at MAX_PLAYING = 3 (nearest the viewport centre), else paused; a
     reveal beyond the cap only loads the first frame (vue 3 lagged with
     every on-screen row playing). whenVideoReady starts the video and waits for
     its first presented frame (requestVideoFrameCallback) behind the still-
     closed mask, so the decoder start-up is hidden. Every project now has
     a placeholder main video (stress test). Placeholders carry an audio
     track - real exports must use -an (docs/video-export.md). Not covered
     by whenVideoReady: vue 1 wheel steps and the homepage reel's
     project changes (video starts as the curtain opens).
   - (Superseded) Scroll freeze fix (measured: long frames, no script, as a video
     (re)started): warmUpVideos() STARTS every shown video ~1.2s after a
     page/view settles (one per idle period), and a warm video keeps
     playing off screen while shown; paused only when hidden. Reverses
     "pause when out of view" - pending the stress test; revert = drop the
     `warm` flag. Applies to [slug] content videos too: every muted loop
     carries `data-loop-video` (playback), main visuals also
     `data-main-video` (morphs). Refreshes batched to one per frame. The
     approach preloader (starts downloads ~1 screen ahead) must stay: it
     covers the window before the warm-up reaches a video - removing it
     brought the first-load freeze back.
   - Reveals wait for the video's first frame (whenVideoReady, 1s cap):
     vue 2 cards (openDezoomMask / revealDezoomCard), view curtains, vue 3
     curtains. Not vue 1's wheel step.
   - Morphs fly the <img> clone plus the PLAYING video itself: liftVideo
     moves the real <video> (same task = not paused) into
     #morph-video-host (Layout, transition:persist, z just above the
     clone); landVideo drops it into the destination slot. Vue 1 <-> 2:
     the entering view's copy is swapped into the leaving slot.
   - Vue 2 clip-path masks are on `.dezoom-image` (not the img) so the
     video is masked too. /projets view switches unlock once the new view
     is in place; reveal tails play on in the background.

## Phase 2 — Site-wide structure

4. [moved] Light/dark mode -> end of Phase 4 (Leo, 2026-09-24: "the kind
   of thing to do in the very end"). Its prerequisite, role-named colour
   tokens (background / text / line / curtain instead of ink / paper), can
   still be done any time as a quick session so the menu and transition
   screen are built on them.
5. [x] **Menu.** (Done 2026-09-27, confirmed by Leo.) Spec agreed with Leo 2026-09-25 (supersedes the older
   "pill + split on [slug]" idea):
   - **Bar (closed):** on load it appears masked as a SQUARE with Leo's
     logo, then widens left and right into a bar: logo left, current page
     name centre (ACCUEIL / PROJETS / the project's name on [slug]...),
     hamburger (3 bars) right. Opaque.
   - **Position:** top-centre on the homepage, bottom-centre everywhere
     else (animates between them on navigation).
   - **Open:** clicking the hamburger shrinks the bar back to a square with
     a cross; at the same time a larger PANEL pops out with a small-medium
     gap - below the bar on the homepage, above it elsewhere. Panel slightly
     transparent, NO blur (decided 2026-09-26: backdrop-filter over
     playing video = the same lag as the removed mix-blend-mode). Clicking a link: back to the bar, then the
     usual page transitions.
   - **Panel content:** navigation (Accueil, Projets, A propos, Contact);
     3 featured projects (`"menu": true` in projets.json); availability
     line, toggle + custom text (e.g. "Recherche d'alternance - Paris,
     sept. 26"); email copied on click ("Copie"); socials as mono text
     links - LinkedIn + Behance placeholders (NOT Instagram / Dribbble).
     Also: CV (PDF) download link, GitHub (both yes, Leo 2026-09-25); a
     small "FR / EN" switch at the bottom of the panel (Leo: "let's try,
     not sure" - easy to drop; the real switching comes with item 7).
     Site-wide settings (email, socials, availability) go in
     `src/data/site.json`, never hard-coded.
   - **/projets:** once the bar is in place, the vue 1/2/3 buttons rise
     out from under it (mask) and slide to the far right.
   - **[slug]:** menu stays bottom-centre. /projets -> [slug]: the 3 view
     buttons slide back and sink under the menu (reverse of their entry),
     then `← PROJETS` rises out of it and slides to the bottom-left. Same
     in reverse going back.
   - Every element animates with the site's mask logic (no opacity).
   - Replaces today's temp-nav / view-switcher / project-back, so the morph
     code's chrome hide/reveal hooks must move to it.
5b. [x] **File reorganisation** (done 2026-09-27). Feature folders,
   mirrored for components and scripts: components/ menu/Menu.astro,
   menu/MenuContent.astro (the panel), menu/MenuExtras.astro (view
   buttons + `← Projets` - Leo's name; "dock" is gone from the code too),
   footer/Footer.astro, home/ProjectsReel.astro,
   media/{MainVisual,ProjectImage,ProjectMedia}.astro,
   animations/RevealText.astro. scripts/ main.ts, menu/menu.ts,
   menu/view-icons.ts, footer/footer.ts, home/projects-reel.ts,
   projets/page.ts (+ the existing projets/ modules), project/page.ts,
   transitions/page-wipe.ts, transitions/morph.ts, media/video.ts,
   loader/loader.ts + loader/loader-inline.js, scroll/smooth-scroll.ts,
   animations/reveal-text.ts. Moved with git mv; imports, comments and
   this file updated.
6. [x] **Page transition redesign.** (Done 2026-09-27, confirmed by Leo:
   the loader in miniature - components/transitions/PageTransition.astro +
   transitions/page-wipe.ts. Ink columns rise from the bottom, left to
   right (vertical: the page's 10vh parallax opens a strip at the bottom a
   sideways sweep left showing); logo strokes slide into their masks; the
   new page's name rises letter by letter under it (33px sans, absolutely
   placed so the logo never moves); orange fills rise; strokes / name
   leave; columns clear bottom to top, left to right. body is now the dark
   curtain colour (every section sets its own background) so any strip
   the parallax uncovers is dark. The overlay catches clicks while shown;
   a menu link keeps the page blocked until its navigation starts.
   Logo stroke geometry shared with the loader: utils/logo.ts.)
   Original note: brand colour + logo centred instead of
   the plain black wipe.
7. [ ] **FR/EN - MOVED TO THE VERY END (Leo, 2026-09-27):** done last,
   once all the content is prepared and put on the back-end - see the
   "Last" section after Phase 4. Original note: Astro i18n routing,
   language picked from the browser
   language (not region) on first visit, plus a manual switch. Texts written
   by Leo in both languages rather than machine-translated. Why keep a
   manual switch (asked 2026-09-25): English browsers read by French
   speakers, shared links, and Google crawls in English - it recommends
   visible links between language versions, not auto-redirect only.

## Phase 3 — Content layouts (Figma)

8. [ ] Homepage: layout of the two text sections. (Figma)
9. [ ] [slug] page: title, description, alignment, how images/videos are
   laid out. (Figma)
10. [ ] About page. (Figma)

## Phase 4 — Polish

11. [ ] Interactive footer (ASCII / dithered idea). Not a priority.
12. [ ] **Light/dark mode** (moved from item 4). The site WILL have a light
   version (Leo 2026-09-26). Leo's leaning: the menu stays dark in both
   modes - try it at the end. Open questions, asked
   2026-09-24, unanswered: OS setting only or + manual switch (in the
   menu)? Loader stays dark or follows the theme? Light palette = straight
   paper/ink swap or Leo's own values?

## Back-end - PocketBase (added 2026-11-15, before FR/EN)

13. [ ] **Move the content from src/data/projets.json to PocketBase.**
   Leo's pick. Waiting on: his PocketBase URL + the collection's field
   names. Plan agreed 2026-11-15:
   - fetched at BUILD time (Astro content collection with a loader, or
     a fetch of /api/collections/<name>/records in one shared data module
     that replaces the projets.json imports) - the site stays static, the
     loader's text stays in the HTML (no request, no pop-in, works even if
     PocketBase is down). Every page reading projets.json switches there:
     loader (index + asset log), /projets, [slug], menu.
   - auto rebuild: a PocketBase JS hook (onRecordAfterCreate/Update/
     DeleteSuccess) calls the host's build hook (Netlify / Vercel /
     Cloudflare Pages).
   - asset log sizes: PocketBase stores only the file name -> HEAD each
     file at build (content-length), once, free for visitors.
   - asset log NAMES: PocketBase renames uploads as <name>_<10 random
     chars>.<ext> (e.g. 1_k3j2h4g5qz.jpg) -> strip that suffix at build to
     show the name Leo uploaded; file URLs =
     /api/files/<collection>/<recordId>/<filename>.

## Last - FR/EN (moved here 2026-09-27)

Item 7 (Phase 2 above, full notes there): only once all the content is
prepared and put on the back-end. Decisions to take then: URL scheme
(French at /, English under /en/ - English words in English URLs?), where
the language switch lives (menu panel / footer), where the texts live.

## Before launch — test once the site is finished and online

- [ ] **Video stress test:** give EVERY project a main video (placeholders
  are fine), rebuild (`npm run build` + `npm run preview`, not dev), check
  scroll freezes, CPU/battery with many warm videos playing off screen
  (media/video.ts warm-up), mobile. Decide then whether to keep "play off
  screen once warm" or cap it. Also watch vue 2's clip-path masks (reveal /
  morph-sibling crop on `.dezoom-image`), which now clip playing videos -
  clip-path repaints every frame; move them to curtains if they stutter.

- [ ] **Delete placeholder videos** `public/placeholder-video-1.mp4` /
  `-2.mp4` and remove/replace Aurore's `main.video` in projets.json.

- [ ] **Favicons / icons.** Only testable for real on the deployed site
  (browsers cache icons hard - use a private window):
  - `favicon.svg` in Chrome/Firefox/Edge tabs, with the OS in light AND dark
    mode (ink logo / paper logo).
  - `favicon.ico` (ink) in Safari and any older browser that ignores the SVG.
  - iPhone: Share > Add to Home Screen -> `apple-touch-icon.png` looks sharp,
    margins OK.
  - Android: Chrome > Add to Home screen / Install -> icon (192), splash
    screen (512 + ink background), label from `site.webmanifest` (check the
    name "Léo Baudry"), ink status bar.
  - Regenerate script: logo -> all icons with sharp (ask Claude to redo it if
    `src/assets/logo.svg` changes).

---

# TODO / Known issues — /projets page

`src/pages/projets.astro` and `src/scripts/projets/page.ts` hold the current
three-view (carousel / dezoom / liste) implementation with a working
vue1<->vue2 morph transition. Vue 3 (liste) is done, no changes needed there.

Previous items 1-4 (sibling text caught in image mask, ~5% image left
hidden after reveal, entering choreography sequencing/easing, leaving
choreography's extra siblings'-text phase) are done - fixed in
`morphBetweenCarouselAndDezoom()` / `initDezoomObserver()`.

Vue 3 (liste) now has its own enter/leave transition (row stagger, distinct
from the vue1<->vue2 morph and from the page wipe) - see transitionListe()
in projets/page.ts.

/projets/[slug].astro added: individual project pages, reached from any of
the 3 views via a morph transition (clicked image grows into the page's
hero) - see src/scripts/transitions/morph.ts.

## 2026-09-22 session — chrome masking, vue3 perf, dezoom centering

Fixed this session, all still need a real-browser confirm (see "Next
session" below):

- Vue1's info text wasn't animating out when opening a project (it worked
  fine for the vue1<->vue2 view switch). Root cause: vue1's carousel image
  is already full-bleed, so transitions/morph.ts's floating clone appeared
  already at ~its final size/position - it covered the whole screen the
  instant it became visible, before the leave-out animations (which ran
  concurrently, not before) had a chance to actually play or be seen.
- Same root cause explained `#temp-nav` and `.view-switcher` (bottom-right
  icons) popping away instantly instead of animating - nothing was ever
  animating them at all, they just happened to be covered by the clone.
  transitions/morph.ts's event.loader is now sequenced so all of the leave
  animations (info text, temp-nav, view-switcher/project-back) actually
  play - visible, on the real outgoing page - *before* the clone is ever
  shown/covers anything. temp-nav and view-switcher/project-back now slide
  off toward their nearest viewport edge (same eases as
  hideInfoParts/revealInfoParts) instead of just vanishing on swap, and
  slide back in once the morph settles on the other side - see
  hideChromeEl/revealChromeEl in transitions/morph.ts.
- Vue3 (liste) leaving was genuinely laggy, not just slow-feeling: each row
  was animating up to 4 separate `<img>` clip-paths at once (clip-path
  forces a repaint per animated element per frame), so several visible rows
  staggering at the same time meant a dozen-plus concurrent repaints.
  hideListeRow/showListeRow now animate the row's single `.liste-images`
  wrapper instead of each image - same visual result (the images sit flush
  against it with no gap), a fraction of the animation count.
- Dezoom card centering before its morph: implemented via a new
  registerMorphCenterHook in transitions/morph.ts, called before the source
  rect is captured - projets/page.ts's handleMorphCenter recenters a
  clicked dezoom card (if it wasn't already centered) and corrects
  `current`/sessionStorage to the card that was actually clicked (previously
  whatever currentFromDezoom() guessed from the scroll position *before*
  the click, which could be a different, more-centered card).

## 2026-09-22 session, round 2 - chrome mask technique + curtain-based vue3

User feedback on the round 1 fixes above, addressed:

- `.project-back` was flashing fully visible on arriving at a project page,
  then getting covered by the still-mid-flight clone, then popping visible
  again at settle - because it's freshly mounted on the incoming page (not
  persisted like `#temp-nav`), so it started fully visible with nothing
  hiding it first. Fixed with `snapChromeHidden()` in transitions/morph.ts -
  snaps it to its hidden position the instant the swap happens, before
  anything can paint. Same latent bug existed for `.view-switcher` on the
  backward arrival at /projets; fixed the same way.
- The round 1 chrome hide/reveal (`#temp-nav`, `.view-switcher`,
  `.project-back`) just translated the whole element toward the nearest
  viewport edge - it animated, but didn't read as "mask" the way the rest
  of the site does (info text sinking under a fixed overflow:hidden
  boundary). Reworked to match exactly: each now has its own dedicated
  overflow:hidden mask ancestor (`#temp-nav` itself, `.view-switcher`
  itself, new `.project-back-mask`) sized to fit it, and what animates is
  an inner element sliding down by its own height, swallowed by the mask's
  bottom edge - same technique, same eases, as
  hideInfoParts/revealInfoParts. Required a small markup split in
  Layout.astro / projets.astro / [slug].astro (see `.temp-nav-inner`,
  `.view-switcher-inner`, `.project-back-mask`).
- Vue3 (liste) was still laggy after round 1's "1 clip-path per row instead
  of 4" fix - user correctly suspected clip-path itself, not just the
  count: it forces a repaint of the image's own pixels every frame, and
  isn't compositor-only work the way a transform is, unlike most other
  animations on this page. Replaced entirely with two solid
  `var(--color-ink)` curtain divs per row (`.liste-images-curtain-top/
  -bottom`, in projets.astro) animating only `transform: scaleY()` -
  fully GPU/compositor-driven, same visual crop (verified the scaleY math
  reproduces the exact original clip-path crop, not an approximation) and
  identical timing. See hideListeRow/showListeRow's comment in
  projets/page.ts for the derivation.

Live-tested this round via a Chrome tab: confirmed via instrumented
`astro:after-swap` logging that `.project-back`/`.view-switcher-inner`
start already-hidden (non-zero translateY) at the very moment they're
mounted, not visible-then-hidden; confirmed both settle back to identity
transform; confirmed vue3 renders and transitions with no visible artifacts
and no new console errors (only the same known
`document.hidden`-related `InvalidStateError` from the flaky automation
tab, not a real bug - see feedback_browser_test_tooling_flaky).

## 2026-09-22 session, round 3 - user feedback on round 2

- Vue3 leaving: a thin white line was showing right under each row's image
  band - the row's own `border-bottom` (a faint near-white line, always
  there, normally hidden by the photo's own visual noise) became visible
  once the curtain covering it was solid ink, and a curtain flush with the
  image's exact box (`inset: 0`) left a sub-pixel rounding gap right at
  that edge. Fixed by overshooting the curtain 2px past the image band on
  every edge (`top/bottom: -2px` instead of `inset: 0`) - invisible against
  the photo itself, plugs the gap.
- `.view-switcher`'s mask didn't fully cover, and only the icons were
  masked, not the panel+background as a unit - both from the same
  structural mistake: `.view-switcher` was simultaneously the mask
  (overflow:hidden) *and* had its own padding, while a separate
  `.view-switcher-inner` (just the icons) was what actually translated -
  so translating by the icons' own height left a padding-sized sliver
  uncovered, and the background panel never moved at all. Restructured:
  new `.view-switcher-mask` (fixed, overflow:hidden, no padding/size of its
  own) wraps `.view-switcher` (now just the panel - background, padding,
  radius, buttons, unchanged from before this whole feature started), and
  `.view-switcher` itself is what transitions/morph.ts translates - whole
  panel moves as one piece, and since the mask has no extra padding its
  height matches the panel's exactly, so a full-height translate clears it
  completely. Verified via `getBoundingClientRect()`: mask and panel rects
  are now identical.
- Vue3 -> project page and back looked harsh compared to a normal vue1/2
  -> vue3 switch - because it was structurally different: on this return
  path, every row was set instantly fully open on page load except the
  current row's *text* (images always popped instantly, no defer at all),
  whereas a normal switch runs the full staggered showListeRows() reveal.
  Fixed by making the backward-restore path structurally match a normal
  entrance: applyRestoredView now closes *every* row (not just leaves the
  current one deferred), and revealAfterMorphSettle calls showListeRows()
  itself once the clone settles - same staggered curtain-grow-open + text
  reveal, same function, as switching into vue3 normally. Confirmed live
  via an astro:page-load listener that rows are genuinely in the closed
  (scaleY(1)) state right after restore, before the deferred reveal runs -
  not just reaching the same end state by a different (instant) path.

## 2026-09-22 session, round 4 - vue3 leaving looked broken, wrong scroll

User report: leaving vue3 (liste) for a project page "looked very bad,
nothing fits, shows halfway scroll through", and once landed, all the
project's extra images popped in at once instead of one at a time on
scroll - the ask was "going to a new project page should always be at the
top of it".

Root cause: `lenis` in smooth-scroll.ts is a single instance that lives for
the *entire session* (module scope, never torn down between page
navigations) and its raf loop never stops running on its own. The existing
`window.scrollTo(0, 0)` reset on swap moved the real scroll position, but
not Lenis's own remembered target - so a couple of frames later Lenis would
smoothly "correct" the page back toward wherever it used to be scrolled
(e.g. deep in the liste), which is exactly what read as "halfway scroll
through" while leaving, and as several `.project-extra` blocks landing
already in view (triggering their IntersectionObserver reveals all at once)
instead of the page genuinely sitting at the top.

Fixed with a new `resetPageScroll()` in smooth-scroll.ts (Lenis-aware:
`lenis.scrollTo(0, {immediate:true, force:true})` when Lenis exists, a raw
`window.scrollTo(0,0)` otherwise), used by both transitions/page-wipe.ts and
transitions/morph.ts instead of the raw call. Also `pageLenis.stop()`/`start()`
now bracket the whole morph transition in transitions/morph.ts (stopped when a
morph nav starts, so Lenis can't keep drifting the still-visible outgoing
page during the leave animations either; restarted once forward lands on a
project page, or immediately if the transition gets aborted mid-flight -
backward intentionally leaves the restart to projets/page.ts's own
view-specific pageLenis start()/stop(), which already existed).

That stop() surfaced a real, easy-to-miss bug of its own: liste's own
`scrollListeToCurrent()` calls `pageLenis.scrollTo(target, {immediate:true})`
*without* `force: true` - Lenis silently no-ops a scrollTo while stopped
unless forced, and this now runs while transitions/morph.ts has just stopped
it (it only restarts pageLenis for liste a few lines later in the same
init function) - so a backward-morph restore into liste was quietly
landing at the top instead of the actual saved row. Fixed by adding
`force: true` there too. Lesson: adding a `.stop()` anywhere in a codebase
with a session-long singleton like this Lenis instance means auditing
*every* existing `scrollTo` call against that instance, not just the new
code path - `force: true` is easy to forget on the ones that already
"worked" only because the instance happened to always be running before.

Confirmed live in Chrome: scrolled deep into liste, clicked a row, landed
scrollY:0 on the project page and it stayed 0 (no drift), then confirmed
going back restored the actual clicked row (not the top) with the fix.

## 2026-09-22 session, round 5 - "nothing changed" + missing content below hero

Two real, separate bugs found after the user reported round 4's backward
(project page -> vue3) fix hadn't changed anything, and separately asked
whether missing content below a project's hero image was normal (it
wasn't):

- **Project pages: every image below the hero was permanently stuck
  unloaded.** `.project-extra img` had `loading="lazy"`, but
  `initProjectPage` (project/page.ts) sets every one of those images'
  `clip-path` to fully hidden (`inset(100% 0 0 0)`) the instant it runs -
  combined with no explicit width/height (so `height: auto` collapses to
  0px before the image has loaded and its aspect ratio is known), this
  left the browser's native lazy-load distance heuristic with nothing to
  ever trigger on: 0 visible area, 0 layout height, nothing "getting
  close". Confirmed live (`img.complete`/`naturalWidth` stayed 0/false
  indefinitely, even scrolled to the very bottom of the page - setting
  `img.loading = 'eager'` on one made it load in under a second). Fixed by
  dropping `loading="lazy"` - the custom IntersectionObserver reveal
  already staggers *when* each image animates in, native lazy-load was
  redundant and, combined with the clip-path, actively broken. Doing this
  properly (keep lazy loading, give images real dimensions so they don't
  collapse) needs actual width/height data this project doesn't have yet -
  see the old "images selon width : picture d'astro" note below, still
  open.
- **Round 4's liste-restore fix was wrong: closing every row (not just the
  current one) during the backward morph left the whole page solid ink for
  the ~0.8s the clone takes to shrink back**, which is why the user saw no
  improvement - a closed row and "nothing rendered" look identical since
  the curtain color matches the page background. The actual clone only
  ever targets a row's *first* image (see allCopiesOf's comment in
  transitions/morph.ts) - every other image, in every row including the
  current one, was never covered by anything and never needed hiding.
  Reverted applyRestoredView's liste branch and revealAfterMorphSettle back
  to the pre-round-3 shape: only the current row's *text* defers/reveals
  (exactly matching how dezoom only ever defers its current item + visible
  siblings, never the whole view), every row's images stay open/visible
  the whole time. Confirmed live via a page-load listener that rows are
  open (not closed) immediately after restore now.
- Also restarted the dev server mid-session (`astro dev stop` + `astro dev
  --background`) per [[feedback_browser_test_tooling_flaky]] - big rewrite,
  wanted to rule out stale HMR state before concluding "nothing changed"
  meant the code itself was wrong.

## 2026-09-22 session, round 6 - unified scroll-reveal for vue3 rows

User asked for: (1) liste rows revealing in sequence (bottom-to-top mask)
during the backward morph instead of popping in all at once, and (2) rows
animating in the same way the *first* time they're scrolled to during
normal vertical scrolling, not just during transitions. Implemented both
with one mechanism instead of two:

- New `initListeRevealObserver()` in projets/page.ts: a single
  IntersectionObserver, set up once and left running for the page's
  lifetime, that reveals any not-yet-`revealed` row (via the existing
  `showListeRow`) the moment it's scrolled into view - whether that
  scrolling happens during a transition (the clone still mid-flight) or
  from a user just scrolling down normally, long after any transition
  ended.
- `dataset.revealed` (set in `setListeRowOpenInstant`/`showListeRow`,
  cleared in `setListeRowClosedInstant`/`hideListeRow`) is what the
  observer checks before acting, and it resets whenever a row is hidden
  again - so re-entering liste later replays the reveal, same as dezoom
  already does, matching "first time" to mean "first time this visit",
  not "once ever in the session".
- `applyRestoredView`'s liste branch and `transitionListe`'s
  entering-liste branch got much simpler as a result: they only need to
  handle the *current* row specially (instantly open, since the clone
  covers its first image - see round 5's note) or the *currently-visible*
  rows (still get the nice staggered showListeRows() call on a normal
  switch) - every other row is just left closed and the persistent
  observer picks it up whenever the user actually gets there. `showListeRow`
  itself is unchanged.
- Also fixed a related bug this surfaced: `hideListeRows`/`showListeRows`'s
  old "instantly force offscreen rows to the target state" behavior could
  strand an already-revealed row (closed it, but revealed stayed true, so
  the observer would then refuse to ever reopen it - see setListeRowClosedInstant's
  comment). Now offscreen rows are only touched if they're not yet revealed
  (nothing to do) or already revealed (left alone, correct either way).

**Real bug found and fixed via this round's testing, not by design:** a
`let listeRevealObserver` was declared *after* the line that first called
`initListeRevealObserver()` (which reads it) - `let`/`const` are in their
temporal dead zone until their own declaration line runs, unlike a
`function` declaration, so this threw `ReferenceError: Cannot access
'listeRevealObserver' before initialization` on **every single page
load**, silently aborting the rest of `initProjetsPage()` - meaning
`registerMorphLeaveHook`/`registerMorphCenterHook` and everything after
the crash point never ran. This is what actually caused the confusing,
inconsistent test results this round (view switches "not sticking",
sessionStorage reads/writes seemingly not happening, backward restores
landing on the wrong view) - not real transition bugs, just an uncaught
exception wiping out half of every page's setup. Fixed by moving the
declaration above its first use. `astro check` does not catch this kind
of runtime-only TDZ ordering issue - only live testing did.

**Still open, not resolved this round:** a white line reported appearing
"a few px above the large 1st project image" shortly after starting to
leave an individual project page (before the swap to vue3). Investigated
extensively (zoomed screenshots at various points via an artificially
slowed-down transition, computed-style audits of every element near the
hero's top edge, background-color checks) without finding a structural
cause or reproducing it live - every audited element in that region is
ink-colored with no border, and the "few px" symptom didn't show up in
any capture. Best-effort hypothesis if it resurfaces: `body`'s own
background is `--color-paper` (near-white, see global.css) and is the
only near-white candidate anywhere in the page, so if this is still
happening, look for a sub-pixel gap that exposes body's background
somewhere in the leave sequence - but this needs a live browser
(ideally the user describing/recording it) to actually pin down, the
automation tab's `document.hidden`-while-testing behavior makes catching
a specific animation frame very unreliable (see
feedback_browser_test_tooling_flaky.md).

## 2026-09-22 session, round 7 - per-image stagger, real mask fix, pacing

More user feedback on vue3 <-> [slug] and the scroll-reveal:

- `.liste-row .item-info` was missing `overflow: hidden` - the ONE masked
  text on the site without it (`.carousel-info`, `.dezoom-item .item-info`
  all have it). Without it, hideInfoParts/revealInfoParts's translateY had
  nothing to clip against, so the "hidden" state was just the title sitting
  there in plain view, shifted down ("appears instant, and too low") -
  explains "you went the easy way, it just slides" too. Added the missing
  `overflow: hidden` in projets.astro.
- Only the *clicked* row ever animated on leaving vue3 for a project page;
  every other visible row's text/images just vanished with the page swap.
  `handleMorphLeave`'s liste-row branch now calls the same `hideListeRows()`
  used when leaving liste via the view switcher, so every visible row
  closes together.
- The clicked row's images were popping open instantly on the way back
  (`setListeRowOpenInstant`), not doing the real reveal. Split
  `showListeRow` into `revealListeRowImages` + text, so the current row's
  images can reveal properly (concurrent with the clone, same as any other
  row) while its *text* alone still waits for the clone to settle
  (`hideCurrentInfoInstant` -> revealed in `revealAfterMorphSettle`) -
  matches "title should only animate after the image is done", since with
  the mask fix above the wait is now actually invisible instead of showing
  text sitting in the wrong spot.
- The 4 images in a row were one shared curtain pair (a round 1/2 perf
  consolidation, back when this was clip-path-based and every extra
  animated element was expensive) - now `transform`-only, so cost isn't
  the concern it was. Restructured to a curtain pair *per image*
  (`.liste-image` wrapping each `<img>`, in projets.astro) and gave each a
  100ms stagger behind the previous one (`LISTE_IMAGE_STAGGER` in
  projets/page.ts) - the "in line, slightly delayed compared to each
  other" ask.
- Scroll-reveal threshold raised 0.15 -> 0.4 (`initListeRevealObserver`) -
  rows are tall, and revealing at only 15% visible meant most of the row
  (and the reveal animation) was still below the fold when it played,
  reading as underwhelming rather than as a real "it opens" moment.
- Pacing bumped modestly (transitions/morph.ts): `MORPH_DURATION` 0.8 -> 0.95,
  `CHROME_HIDE_DURATION` 0.32 -> 0.38, `CHROME_REVEAL_DURATION` 0.38 ->
  0.45.

Verified with a single, minimal live check this round (navigate, switch to
liste, screenshot, check console) rather than the exhaustive multi-step
testing of previous rounds - the user asked to cut back on
claude-in-chrome usage given the token cost, so the rest of this round
relies on code review + `astro check` (0 errors) rather than an end-to-end
click-through. Worth the user's own pass, more than previous rounds.

**Still open:** the white line above the project hero on leaving (see
round 6's note - unreproduced, no structural cause found).

## 2026-09-22 session, round 8 - the real "nonsense" bug + full choreography

Round 7's `handleMorphLeave` change (call `hideListeRows()` for every visible
row, including the clicked one) was a real regression: it closed the
clicked row's *first* image - the exact image the morph clone is supposed
to grow from - via its own curtain, before the clone ever became visible.
So the sequence read as "image vanishes, then a new image pops in from
nowhere and morphs" instead of one continuous photo growing into the hero.
Confirmed live this round that the fix holds: the clicked row's first image
now stays fully visible throughout, untouched by any curtain.

Full requested choreography for vue3 -> [slug] via `handleListeRowMorphLeave`
(new, in projets/page.ts) - clicked row's title first (small nudge +
curtain, not a full slide) -> every other visible row's title right behind
it -> *then* images close, skipping only the clicked row's first:

- Image curtains (and the new title curtain) simplified from two
  (top-anchored + bottom-anchored, meeting in the middle) to one per
  element, with `transform-origin` flipped in JS right before each
  animation - reveal is top-anchored shrinking to 0 (bottom-to-top,
  unchanged, already praised as "perfect"), hide is now bottom-anchored
  growing to 1 (also bottom-to-top, replacing the old symmetric
  meet-in-the-middle close) - matches the explicit "mask disappearance
  bottom to top" request for both directions.
- New `.liste-title-curtain` (projets.astro) gives titles the same
  curtain-based masking as images, instead of the old full-height
  translateY slide - fixes "you went the easy way, it just slides" for
  real this time, plus a small `LISTE_TITLE_NUDGE_PX` (10px) secondary
  motion per "without moving too much, just going down a little bit".
- Backward restore's current-row title-defer (`hideCurrentInfoInstant`/
  `revealAfterMorphSettle`) now uses `setListeTitleClosedInstant`/
  `revealListeTitle` (the curtain) instead of the old generic
  translateY-based helpers.
- `handleMorphCenter` extended to liste rows: clicking a project row now
  auto-scrolls (`alignListeRowToBottom`) so that row's image band lines up
  with the viewport's bottom edge before the morph starts, same mechanism
  already used for dezoom card centering. Untouched: what "except the
  first one" in the request meant exactly wasn't fully clear - implemented
  as a plain align-to-bottom-if-needed with no special-casing for row 0;
  worth confirming this matches intent.
- Deliberately did NOT touch reveal-text.ts/RevealText - the destination
  [slug] page's own intro text uses GSAP ScrollTrigger with `start: 'top
  85%'`, which should already fire close to immediately once the page
  loads (the text is at the top, already "in view"), concurrent with the
  clone's own continued travel to the hero position after the swap - this
  is very likely already happening as asked ("text starts appearing while
  only the 1st image is still on screen"), just not independently verified
  this round.

**A second TDZ bug** (same class as round 6's, see
[[feedback_lenis_singleton_stop_force]]-style lesson but for ordering, not
force): `LISTE_IMAGE_STAGGER`/`LISTE_TITLE_NUDGE_PX` were declared *after*
the "close every row" init step that (transitively) reads them, throwing
`ReferenceError` on every page load again. Moved both constants above
`const listeRows = ...`. Caught this one via live testing before reporting
done - `astro check` does not catch it.

Per the user's request this round, live verification was intentionally
kept to the minimum needed to confirm the core regression was actually
fixed (not the full multi-phase choreography timing, which needs a human's
eyes/judgment anyway) - see
[[feedback_minimize_browser_automation_tokens]]. Worth the user's own full
pass on: title-then-titles-then-images pacing, the small title nudge
amount, and the new bottom-to-top hide direction actually reading as
intended.

## Next session - real-browser confirm

Still true from round 1, now covering rounds 2 through 6's changes too:
nothing here has been judged for *smoothness/timing* by a human in a real
foreground tab. First thing next time:
- Click through all 3 views' forward+backward morph and confirm the
  chrome (temp-nav, view-switcher, project-back) now reads as sinking
  under a mask, not sliding, and that view-switcher's whole panel moves
  together (not just the icons) with full coverage.
- Confirm vue3's leaving/entering curtains genuinely feel less laggy, and
  that the white-line-under-each-row artifact is actually gone (not just
  structurally patched).
- Confirm vue3 -> project page -> back now feels like a normal vue3
  entrance (staggered reveal), not a harsh instant pop.
- Clicking an off-center dezoom card recenters it before morphing, and
  `current` survives correctly (back button lands on the right card).

Scroll lock during the morph transition - `toggleScrollLock(true)` fires on
every morph nav in transitions/morph.ts and intercepts wheel/touchmove/keydown
at the window level with `capture: true`, ahead of Lenis entirely - reading
the code, this should already hold regardless of Lenis's own state, but
still worth a real scroll-during-morph check since it's never been
confirmed live.
