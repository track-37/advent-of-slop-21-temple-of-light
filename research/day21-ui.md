# Day 21 — "Temple of light": UI + optical-breadboard research & DESIGN SPEC

Date: 2026-12-20. Door task: *"Temple of light"* (21 December 2026),
https://advent-of-slop.quesma.com/day/21/

User's brief: a **top-down 2D optical-breadboard sandbox**. The table itself must read as a
**realistic aluminum optical breadboard**; the **UI chrome** must feel like **original-iPhone
(2007) era skeuomorphism** — "the way UI was designed for the first iPhones, with the buttons,
and the polished wood and steel look". Desktop and mobile are **equally prioritized**.

TL;DR decisions (details + exact numbers in §5):

- One full-viewport canvas draws **desk (walnut wood) → aluminum breadboard → parts → laser
  beams (additive) → selection UI**; DOM chrome floats on top (matches the day template).
- Chrome materials: **brushed steel** toolbar/panels, **brass** nameplates, **stitched leather**
  headers, **walnut wood** desk + drawer face, **glass** buttons (blue = tools, red = LASER),
  **letterpress** labels, **LCD** readouts. All textures procedural (CSS gradients + SVG noise +
  canvas), zero bitmap assets — the era's own lesson was "a style kept in tokens can be themed;
  a style baked into bitmaps cannot" (Appetite UI, source 1).
- Breadboard: Thorlabs-accurate **M6 tapped holes on 25 mm centers, 12.5 mm edge margin,
  12.7 mm plate**, silver (unanodized) default + matte-black-anodized toggle (Thorlabs'
  catalogue standard is black; silver reads as "aluminum" — ship both, one palette swap).
- Interaction: tool-first placement + direct manipulation, selection ring with **rotate knob**,
  **snap-to-holes toggle**, undo/redo, inspector card, experiment picker on a wood shelf,
  laser control panel with skeuomorphic sliders (spectrum track for λ, steel knob for power).
- Touch: 44 px minimum targets, bottom parts tray + expandable sheet, one-finger drag /
  two-finger rotate / pinch zoom / long-press menu. Mouse: hover glow, right-click menu,
  wheel zoom, full keyboard map (§5.3).

---

## Sources

1. **Appetite UI — "iOS design history: the iPhone interface from 2007 to iOS 27"** (Bob
   Poláček, updated 2026-12-13)
   https://www.appetiteui.com/blog/ios-design-history — era map (skeuomorphism 2007→iOS 6,
   peak iOS 6/2012, flat iOS 7/2013); the material list: "leather and stitching in Find My
   Friends, green felt and wood in Game Center, a reel-to-reel tape deck in Podcasts, wooden
   shelves in Newsstand, linen behind notifications"; iPhone OS 1 Settings had "glossy icons and
   switches that read ON and OFF, toolbars carried a blue gradient, Notes looked like a yellow
   legal pad"; Helvetica Neue as UI font until iOS 9; 44×44 pt touch-target minimum; the
   tokens-vs-bitmaps lesson; iOS 7's overshoot and iOS 7.1's corrections (legibility).
2. **Macworld — "Why I'll miss skeuomorphism in iOS"** (Joel Mathis, 2013-06-18)
   https://www.macworld.com/article/221261/why-ill-miss-skeuomorphism-in-ios.html — Notes'
   leather folio "with fine stitching all around the edges"; Federighi's iOS 7 teardown jokes
   ("Absolutely no cows were harmed…", "We ran out of green felt"); the failure mode: the
   Podcasts reel-to-reel deck "would only be familiar to your 'real' world if you were a 1970s
   TV detective" — metaphor must be *recognizable*, not exotic.
3. **Superdesign — "Skeuomorphism: Definition, CSS Recipe, 2026 Revival"**
   https://superdesign.dev/styles/skeuomorphism — the concrete CSS methodology used below:
   top light source only; 4-layer shadow stack (contact + ambient + inset bevel + inset shade);
   3-stop gradients ~15% luminance spread; letterpress text; SVG feTurbulence noise at 0.04–0.06
   opacity; radius 8–12 px; `:active` depress recipe; accessibility traps (contrast, forced-colors
   strips shadows → keep real 1px borders; knobs are a motor-accessibility tax → always pair with
   a numeric readout; "chrome competes with content"); where it earns its keep: "single-purpose
   tools with physical ancestors" — exactly an optical bench.
4. **Wikipedia — "Aqua (user interface)"** https://en.wikipedia.org/wiki/Aqua_(user_interface) —
   Aqua's goal "incorporate color, depth, and complex textures"; the darker "brushed-metal look"
   (iTunes) as the steel ancestor.
5. **Thorlabs — Solid Aluminum Optical Breadboards** (+ Unanodized / Double-Density /
   High-Density pages) https://www.thorlabs.com/solid-aluminum-optical-breadboards — spec facts:
   M6 tapped holes on **25 mm centers** (imperial: 1/4"-20 on 1"); **matte black anodized**
   finish standard, unanodized (bare aluminum) variant exists; **distance from edge to first
   hole 12.5 mm (0.5")**; plate thickness 12.7 mm (e.g. MB3045/M = 300×450×12.7 mm per
   distributor spec sheets); double-density boards add a **45° offset** hole family; mini-series
   uses 10/12.5 mm pitch with 4-40 (M3) / 8-32 (M4) taps.
6. **xystress — "Optical Table Designer"** https://xystress.com/simulations/optical-table-designer/
   — the best written description of table physics/visuals found: tables are "a stiff sandwich of
   two steel skins on a honeycomb core… on legs with air isolators"; breadboards are the thinner
   bench version; metric M6@25 mm vs imperial 1/4-20@1" grids "the grid is the first decision";
   **grid set back half a pitch from edges** (a 1200 mm table has 48 holes, not 49); holes named
   by column letter + row number from a datum corner ("D7"); **Ø12.7 mm steel posts** in
   **post holders** with thumbscrews, slotted bases, clamping forks, rails; **beam height**
   commonly 75 mm/3"; mirror tip θ turns the beam 2θ; Gaussian beams w(z), Rayleigh range;
   laser-safety practice (beams below eye level, every beam ended in a dump); the tool itself:
   "choose the table and its hole grid, place lasers, mirrors, lenses, beam splitters and
   cameras, and watch the beam trace through them. Get pictures, drawings and a parts list",
   with **mount-aware snapping** ("the 3D view snaps each part the way its mount would allow").
7. **OpticalSetup** (Luca Genchi, GPL-3.0) https://opticalsetup.com/sketch/ +
   https://github.com/LucaGenchi/opticalsetup — closest existing analogue to our target:
   top-down "virtual optical table"; element palette (search or browse); **select → drag, rotate,
   resize on canvas, or set exact values in an inspector** (focal length, wavelength, angle…);
   live ray-trace while editing; **beam colour follows wavelength**; detector readouts drawn on
   canvas; examples menu with explanatory pages; export SVG/PNG/GIF; **share link + QR**;
   autosave in browser; PWA/offline; component registry model (drawing + optical surfaces +
   defaults per part).
8. **Ray Optics Simulation** (ricktu288, Apache-2.0, 1.8k★) https://phydemo.app/ray-optics/ +
   https://github.com/ricktu288/ray-optics — interaction model: "select a tool and click the
   blank space" to place; each element has handles — drag to move, **drag the ring handle to
   rotate**, scale handles, "+" sets group center; **Ctrl+D duplicates, Delete ungroups**;
   measurement tools (**ruler, protractor**); ray-density slider; extended-ray / image / observer
   view modes; wavelength colour simulation; gallery of interactive examples; SVG import/export;
   WebGPU tracing (beta). UI is functional-but-plain: dense menus, no snap, learning curve.
9. **PhET — Geometric Optics** (U. Colorado)
   https://phet.colorado.edu/sims/html/geometric-optics/latest/geometric-optics_en.html —
   the reference education sim: drag elements (object arrow, converging/diverging lenses,
   concave/convex mirrors) from a left toolbar onto a bench; move optics along the bench;
   **focal length set by dragging focal-point handles**; ruler along the bottom; image forms
   live. Strengths: everything lives *on the bench*, zero modal chrome, direct focal handles.
   Weaknesses for a bench sandbox: no grid/hole snapping, rotation is endpoint-drag (fiddly),
   no undo stack worth speaking of, one fixed scene.
10. **Tinkercad** (Autodesk) — tutorial hub https://www.tinkercad.com/learn/ — workplane with a
    visible grid; drag shapes from a side "helper" panel; **selection = outline + handles,
    rotate via an arc handle above the selection**, corner scale handles; align/distribute panel;
    group/ungroup; undo/redo + duplicate/delete in a top toolbar; camera orbit separate from
    object manipulation. Lesson: keep *place-mode* and *select-mode* visually distinct, and give
    every selected object an unambiguous handle set.
11. **Algodoo** (Algoryx, successor of Phun) https://en.wikipedia.org/wiki/Algodoo — 2D physics
    sandbox: left tool palette, physics runs live from the first stroke (instant feedback),
    scenes saved/shared. Lesson: the simulation should react the moment a part lands, before any
    "run" button.
12. **Figma inspector pattern** — right-hand property panel bound to the current selection,
    layers list, no modal interruption (help.figma.com). Lesson: the inspector is *persistent and
    contextual*, not a dialog.
13. **NN/g — skeuomorphism analysis** https://www.nngroup.com/articles/skeuomorphism/ (cited via
    source 3): textures cost space and rendering budget and date quickly — keep chrome lean,
    spend the realism budget on the few objects that carry the metaphor.

---

## 1. The iPhone-era skeuomorphism catalog → design tokens

### 1.1 What the era actually looked like (2007 → iOS 6)

| Material / control | Where it lived (era) | Notes for us |
|---|---|---|
| Stitched leather | Calendar header, Contacts, Notes cover, Find My Friends (iOS 6) | Warm brown, cream thread, inset stitch line ~6 px from edge |
| Yellow legal pad | Notes | Paper #fdf6d8, red margin, ruled lines — skip (we're a lab, not an office) |
| Green felt + cork | Game Center | Casino-table green — skip |
| Wood shelves | Newsstand, iBooks (iPad) | The "polished wood" the user asked for → desk + drawer faces |
| Linen | Notification backgrounds (iOS 6), Settings texture | Subtle weave → info-card background |
| Brushed metal / steel | Mac OS X Aqua, iTunes "metal" look | The "steel" the user asked for → toolbar, panels, knobs |
| Glossy glass buttons | iOS 1–6 toolbar buttons, switches | Top-half specular sheen, sharp 50% break |
| 3D beveled keys | iPhone Calculator, keyboard | Vertical light→dark gradient, depress on press |
| Letterpress text | All era titles/labels | White text + dark 1 px shadow below (on dark); dark text + white shadow (on light steel = engraved) |
| Hairlines | Tables, lists | 1 px rgba(0,0,0,.16) separators |
| Inset fields | Search bars, text fields | Inner shadow, slightly darker than page |
| ON/OFF switches | Settings | Green glossy track + white ball knob |
| Sliders | Music/iPod volume | Thin inset groove + large ball knob |
| Segmented controls | iOS 4+ | Inset container, raised selected segment |
| Gauges / chrome details | Compass (brass ring + glass), Stocks, Voice Memos mic | Brass plates, LCD windows, knurled knobs → our laser panel |

Era rules of thumb (sources 1, 3): **one light source, always from the top**; every raised
element gets the 4-layer shadow stack; gradients are 3-stop with ~15% luminance spread; radii
8–12 px; noise at 4–6% opacity; no pure #fff/#000; textures from tokens, never bitmaps.

### 1.2 Token set (implement verbatim; CSS custom properties)

```css
:root{
  /* ---------- type ---------- */
  --font-ui: "Helvetica Neue", Helvetica, Arial, sans-serif;   /* era font (source 1) */
  --font-readout: "Menlo", "Monaco", "Courier New", monospace; /* LCD/gauge digits */

  /* ---------- brushed steel (light panels, toolbar) ---------- */
  --steel-0:#f4f6f8;  /* top highlight   */
  --steel-1:#dfe3e7;
  --steel-2:#c9ced4;
  --steel-3:#b8bec5;  /* bottom          */
  --steel-edge:#8a9096;          /* 1px border — keeps buttons readable in forced-colors */
  --steel-ink:#33383d;           /* engraved text on light steel (AA on --steel-1) */
  --grad-steel: linear-gradient(180deg,var(--steel-0) 0%,var(--steel-1) 42%,
                 var(--steel-2) 58%,var(--steel-3) 100%);
  --tex-brush: repeating-linear-gradient(180deg,          /* horizontal brush lines */
      rgba(255,255,255,.07) 0 1px, rgba(0,0,0,.045) 1px 2px, transparent 2px 3px);

  /* ---------- dark steel (bottom dock / drawer back) ---------- */
  --dsteel-0:#4a5057; --dsteel-1:#33383e; --dsteel-2:#24272c;
  --grad-dsteel: linear-gradient(180deg,var(--dsteel-0),var(--dsteel-1) 45%,var(--dsteel-2));

  /* ---------- brass (nameplates, trim) ---------- */
  --grad-brass: linear-gradient(180deg,#f2dc94 0%,#d9b45e 45%,#b98f3e 55%,#dcb96a 100%);
  --brass-edge:#7a5f26; --brass-ink:#57431a;

  /* ---------- stitched leather (headers, picker folio) ---------- */
  --grad-leather: radial-gradient(130% 130% at 30% 18%,
                     #7a5232 0%, #5f3f26 55%, #46301d 100%);
  --leather-edge:#2e2013; --stitch:#e7dabc;

  /* ---------- walnut wood (desk, drawer faces, shelf) ---------- */
  --grad-wood: linear-gradient(180deg,#5a4128 0%,#4a3520 50%,#3c2a18 100%);
  --tex-wood: repeating-linear-gradient(92deg,
      rgba(0,0,0,.14) 0 2px, transparent 2px 6px,
      rgba(255,255,255,.045) 6px 7px, transparent 7px 13px);

  /* ---------- grain noise (all large surfaces; source 3) ---------- */
  --tex-noise: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E");

  /* ---------- glass buttons ---------- */
  --grad-glass-blue: linear-gradient(180deg,#8ecdf2 0%,#5aa7dd 48%,#3d87c9 52%,#5b9fd6 100%);
  --glass-blue-edge:#2a5f95;
  --grad-glass-red:  linear-gradient(180deg,#f29a8e 0%,#d95a4a 48%,#c23a2c 52%,#d96a55 100%);
  --glass-red-edge:#8e2a20;

  /* ---------- shadows (source 3's four-layer stack) ---------- */
  --shadow-raise: 0 1px 2px rgba(0,0,0,.25), 0 4px 10px rgba(0,0,0,.18),
                  inset 0 1px 0 rgba(255,255,255,.8), inset 0 -2px 3px rgba(0,0,0,.12);
  --shadow-press: inset 0 2px 5px rgba(0,0,0,.28), inset 0 1px 1px rgba(0,0,0,.22);
  --shadow-panel: 0 2px 8px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.12);

  /* ---------- letterpress ---------- */
  --lp-on-light: 0 1px 0 rgba(255,255,255,.65);  /* engraved into steel/brass */
  --lp-on-dark:  0 1px 1px rgba(0,0,0,.5);       /* white text on leather/blue/red */

  /* ---------- radii ---------- */
  --r-btn:8px; --r-tile:10px; --r-panel:10px; --r-card:12px;

  /* ---------- laser accents ---------- */
  --laser-red:#ff2a1a; --lcd-green:#9fe870;
}
```

### 1.3 Component recipes

**Steel button** (toolbar, tiles, dialogs). Rest = raised; hover = brightness(1.04);
pressed/selected = depressed + 1 px down; selected tool additionally gets a blue tint
(`background-blend` or overlay `rgba(90,167,221,.25)`) — the era's "selected segment" idea.

```css
.btn-steel{
  background: var(--tex-brush), var(--tex-noise), var(--grad-steel);
  border:1px solid var(--steel-edge); border-radius:var(--r-btn);
  box-shadow: var(--shadow-raise);
  color:var(--steel-ink); text-shadow:var(--lp-on-light);
  font:600 11px/1 var(--font-ui); letter-spacing:.04em; text-transform:uppercase;
  transition: transform .08s ease, box-shadow .08s ease, filter .08s ease;
}
.btn-steel:hover{ filter:brightness(1.04); }
.btn-steel:active,.btn-steel[aria-pressed="true"]{
  transform:translateY(1px);
  background: var(--tex-brush), linear-gradient(180deg,#aeb4bb,#c6ccd2);
  box-shadow: var(--shadow-press);
}
.btn-steel:focus-visible{ outline:none;
  box-shadow: var(--shadow-raise), 0 0 0 3px rgba(90,167,221,.55); } /* era blue glow ring */
.btn-steel:disabled{ opacity:.4; }  /* engraved, inert */
```

**Glass button** (primary actions: LASER, Run-experiment). Top-half sheen via ::before,
sharp break at 50% — the Aqua/iPod gloss.

```css
.btn-glass{ position:relative; border-radius:var(--r-btn);
  background:var(--grad-glass-blue); border:1px solid var(--glass-blue-edge);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.55), 0 1px 2px rgba(0,0,0,.3);
  color:#fff; text-shadow:var(--lp-on-dark); }
.btn-glass::before{ content:""; position:absolute; inset:1px 1px 50% 1px;
  border-radius:7px 7px 2px 2px;
  background:linear-gradient(180deg,rgba(255,255,255,.6),rgba(255,255,255,.06)); }
.btn-glass:active{ transform:translateY(1px);
  box-shadow: inset 0 2px 5px rgba(0,0,0,.4); }
.btn-glass.red{ background:var(--grad-glass-red); border-color:var(--glass-red-edge); }
```

**Leather panel with stitching** (inspector header, experiment-picker folio):

```css
.leather{ position:relative; background:var(--tex-noise),var(--grad-leather);
  border:1px solid var(--leather-edge); border-radius:var(--r-panel);
  box-shadow: var(--shadow-panel); color:#f3e9d2; text-shadow:var(--lp-on-dark); }
.leather::after{ content:""; position:absolute; inset:6px; pointer-events:none;
  border:2px dashed var(--stitch); border-radius:6px; opacity:.9;
  filter: drop-shadow(0 1px 0 rgba(0,0,0,.5)); }  /* thread depth */
```

**Wood** (desk background, drawer faces, shelf lip):

```css
.wood{ background: var(--tex-wood), var(--tex-noise), var(--grad-wood); }
.shelf-lip{ height:10px; background:linear-gradient(180deg,#6a4a2a,#3a2814);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.25), 0 -2px 6px rgba(0,0,0,.35); }
```

**Brass nameplate** (title, experiment labels — museum-specimen vibe, ties to "Temple"):

```css
.plate-brass{ background:var(--tex-brush),var(--grad-brass);
  border:1px solid var(--brass-edge); border-radius:4px;
  box-shadow: inset 0 1px 0 rgba(255,240,200,.7), 0 1px 3px rgba(0,0,0,.4);
  color:var(--brass-ink); text-shadow:0 1px 0 rgba(255,240,200,.55);
  font:700 12px/1 var(--font-ui); letter-spacing:.08em; text-transform:uppercase;
  padding:5px 10px; }
```

**ON/OFF switch** (laser master; 64×36 px, knob ≥ 30 px → touch-safe):

```css
.switch{ position:relative; width:64px; height:36px; border-radius:18px;
  background:linear-gradient(180deg,#c9ced4,#e8eaed);
  border:1px solid #7d838a;
  box-shadow: inset 0 2px 4px rgba(0,0,0,.35), inset 0 -1px 0 rgba(255,255,255,.6); }
.switch[aria-checked="true"]{ background:linear-gradient(180deg,#82d254,#4f9e33); }
.switch .knob{ position:absolute; top:2px; left:2px; width:30px; height:30px; border-radius:50%;
  background:radial-gradient(circle at 35% 28%,#fff,#e6e8ea 55%,#c3c8cd);
  box-shadow:0 1px 3px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.9);
  transition:left .15s ease; }
.switch[aria-checked="true"] .knob{ left:30px; }
```

**Slider** (power + wavelength; groove inset, steel ball knob, always a numeric readout
beside it — the "knob tax" rule from source 3):

```css
.slider-track{ height:10px; border-radius:5px;
  background:linear-gradient(180deg,#9aa0a7,#c3c8cd);
  box-shadow: inset 0 1px 3px rgba(0,0,0,.5), inset 0 -1px 0 rgba(255,255,255,.4); }
.slider-track.spectrum{ /* 380→700 nm, see §2.4 table */
  background:linear-gradient(90deg,#7a00ff,#4400ff,#0066ff,#00ccaa,#33bb33,
             #cccc00,#ff6600,#ff0000); }
.slider-knob{ width:26px; height:26px; border-radius:50%;
  background:radial-gradient(circle at 32% 26%,#fdfdfd,#d3d8dd 55%,#98a0a8);
  border:1px solid #6f767d;
  box-shadow:0 2px 4px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.85); }
```

**Inset field / search** (parts-bin filter): `background:#d9dde1; border-radius:8px;
box-shadow: inset 0 1px 3px rgba(0,0,0,.25);` placeholder `#7d838a`.

**Hairline list** (inspector rows): row `border-bottom:1px solid rgba(0,0,0,.16)` +
`box-shadow: inset 0 -1px 0 rgba(255,255,255,.7)` on the row below; label 11 px uppercase
`#6f767d` engraved, value 13 px `--steel-ink`.

**Segmented control** (view modes: beams / rays / none): container `background:#dfe3e7;
border-radius:8px; padding:2px; box-shadow: inset 0 1px 3px rgba(0,0,0,.25)`; selected
segment = white raised `linear-gradient(180deg,#fff,#e8e8e8)` + `border:1px solid #a8aeb4`
+ `0 1px 2px rgba(0,0,0,.25)`; unselected = transparent, `#6f767d` text.

**LCD readout** (power mW, λ nm — the era's "gauge/chrome detail"):

```css
.lcd{ background:linear-gradient(180deg,#1a1e18,#242a20); border:1px solid #0c0e0a;
  border-radius:4px; box-shadow: inset 0 2px 6px rgba(0,0,0,.8),
  inset 0 -1px 0 rgba(255,255,255,.06);
  color:var(--lcd-green); text-shadow:0 0 6px rgba(120,255,120,.5);
  font:700 13px/1 var(--font-readout); padding:4px 8px; }
```

### 1.4 Accessibility & taste guardrails (sources 1, 3)

- **Real 1px borders on every interactive element** — forced-colors/High-Contrast strips
  shadows and gradients; the border is the fallback affordance.
- **Contrast**: letterpress white-on-steel fails 4.5:1 — use dark ink (`--steel-ink`) on light
  steel; reserve white letterpress for leather/blue/red/glass. Check each pair against the
  gradient stop *behind* the text, not the average.
- **Every knob/slider gets a numeric readout** (LCD) — rotational drag is a motor-accessibility
  tax; the readout + keyboard arrows are the escape hatch.
- **Chrome budget**: panels + toolbar ≤ ~25% of the viewport; the breadboard is the content
  (source 3's "chrome competes with content" — the real reason flat design won).
- `prefers-reduced-motion`: kill sheen shimmer, knob bounce, beam flicker.
- iOS 7's lesson (source 1): realism must not cost legibility — if a texture fights a label,
  the texture loses.

---

## 2. Optical-table visual language (the canvas half)

### 2.1 Real-world facts to honor (sources 5, 6)

- **Grid**: M6 tapped holes on **25 mm centers**; edge margin **12.5 mm** (half a pitch —
  Thorlabs: "distance from edge to first hole 0.5\"/12.5 mm"; xystress: "the grid is usually
  set back half a pitch from the edges"). A 600×400 mm board therefore carries **24×16 holes**
  at `x = 12.5 + 25·i`, `y = 12.5 + 25·j` mm. (Imperial variant: 1/4"-20 on 1" centers.)
- **Plate**: 12.7 mm thick aluminum; Thorlabs' catalogue finish is **matte black anodized**
  ("black, minimally reflective"), with an **unanodized** bare-aluminum variant. We default to
  **silver** (reads as "aluminum" to the user) and ship a **finish toggle** (silver / black
  anodized) — one palette swap, big authenticity payoff, and it matches the real product range.
- **Mounts**: Ø**12.7 mm** steel posts in post holders (thumbscrew), slotted bases, clamping
  forks; setups run at a **beam height** (~75 mm) — in top-down 2D this is thematic: posts and
  holders are drawn *under* the optic they carry.
- **Hole addressing**: column letter + row number from a datum corner ("D7") — use it in the
  inspector readout and snap feedback (source 6). It makes the grid feel *engineered*.
- **Physics flavor**: turning a mirror by θ turns the beam by 2θ (source 6) — worth a tooltip
  on the rotate knob; Gaussian spread (a 1 mm red beam stays collimated over metres) justifies
  drawing beams as near-parallel lines with a gentle divergence option.

### 2.2 Canvas rendering recipe (world units = mm; default zoom fits the board)

Paint order: **desk → board shadow → plate → brush texture → holes → mounts → parts → beams
(additive) → bloom → impact glows → selection UI → vignette (CSS overlay)**.

- **Desk**: CSS body wood (§1.3) — the canvas can be transparent around the board, or paint the
  wood itself; either way the board *sits on* the desk with a contact shadow:
  `shadowColor rgba(0,0,0,.55), shadowBlur 28, shadowOffsetY 12` on the plate rect.
- **Plate (silver)**: base `#c7ccd1`; vertical light gradient `#d6dbe0 → #b9bfc5`; brush
  streaks pre-rendered once to an offscreen canvas: horizontal lines every 3 px, alternating
  `rgba(255,255,255,.05)` / `rgba(0,0,0,.04)`, plus a few longer random streaks at α .03.
  **Plate (black anodized)**: base `#26282b`, streaks α .03/.05, edge highlight
  `rgba(255,255,255,.10)` only on the top edge.
- **Plate edge**: bottom side band 8 px (`#8f959c → #6f757c` silver; `#141517 → #0c0d0e`
  black) → the 12.7 mm thickness reads in silhouette. Corner radius 6 px.
- **Holes** (per grid point, at default scale ≈ 1.44 px/mm → 36 px cells):
  - chamfer ring: circle r = 5.2 px, stroke 1 px — top arc `rgba(255,255,255,.28)`,
    bottom arc `rgba(0,0,0,.35)` (countersink catches light unevenly);
  - hole: circle r = 3.6 px, fill `#17191b`; inner shadow = darker arc on the top inside
    (`rgba(0,0,0,.5)`, 1.5 px); tiny bottom-edge highlight `rgba(255,255,255,.12)`.
  - On black boards the hole stays `#0c0d0e` and the chamfer ring brightens to α .4.
- **Counterbored mounting holes**: 4× at (25,25)-style inset positions, Ø 10 mm ring +
  darker center — the real boards have them aligned with the grid (source 5).
- **Posts/mounts**: post = circle Ø 12.7 mm (r ≈ 9 px at default), radial gradient
  `#3a3d40 → #141516`, specular ellipse top-left `rgba(255,255,255,.35)`; post holder =
  20×14 mm rounded rect `#26282b` with a Ø 6 mm thumbscrew circle; all black-anodized
  regardless of plate finish (real mounts are).
- **Parts** (laser head, mirror, lens, splitter, dump, detector): drawn as black-anodized
  bodies + steel trim + a glass element (lens = pale blue ellipse pair with a white specular
  sliver; mirror = bright steel face line; splitter = half-transparent plate). Each part casts a
  2 px soft shadow (`rgba(0,0,0,.3)`, offset y+2) so it sits *on* the plate.

### 2.3 Laser beams (the money shot)

- **Wavelength → RGB** (Bruton-style approximation; also drives the spectrum slider track):

```
400nm #7a00ff · 445 #4400ff · 480 #0066ff · 510 #00ccaa · 532 #33bb33
560 #88cc00 · 589 #cccc00 · 610 #ff9900 · 632 #ff6600 · 650 #ff2a1a · 680 #ee0000 · 700 #8a0000
```

- **Additive multi-pass stroke** (`ctx.globalCompositeOperation = 'lighter'`), `p` = power 0–1:
  1. halo: width 10 px, `rgba(rgb, .10·p)`
  2. body: width 4.5 px, `rgba(rgb, .28·p)`
  3. core: width 1.8 px, color = mix(rgb, white, .6), `rgba(…, .95)`
- **Bloom**: draw passes 1–2 to a ¼-resolution offscreen canvas, `ctx.filter='blur(5px)'`,
  composite back with `'lighter'` at α `.7·p`. (Cheap, stable, no shader needed.)
- **Impact/exit glows**: radial gradient r = 8–14 px, `rgba(rgb,.8) → transparent`, at every
  surface hit and at beam-dump absorption (a dump *swallows* the beam — draw a scorch dot).
- **Beam flicker**: ±3% width jitter at 8 Hz, disabled under `prefers-reduced-motion`.
- **Vignette**: CSS overlay div, `radial-gradient(ellipse at 50% 45%, transparent 52%,
  rgba(8,6,4,.42) 100%)`, `pointer-events:none` — darkens the desk corners, pulls the eye to
  the plate.

### 2.4 Scale & units

- 1 world unit = 1 mm. Default zoom: fit 600×400 mm board into the canvas minus chrome,
  clamp zoom 0.5×–3×. Cell = 25 mm. Post Ø 12.7 mm. Hole visual Ø ~7 mm (M6 tap + chamfer).
- Snap radius: 8 mm from a hole center; rotation snap increments 15° when snap is on.

---

## 3. UX patterns from sandbox + optics sims (what to copy, what to avoid)

| Source | Placement | Rotation | Selection | Verdict for us |
|---|---|---|---|---|
| PhET Geometric Optics (9) | drag from left toolbar | focal-point handles; mirror = endpoint drag | click element | **Copy**: everything on the bench, focal handles. **Avoid**: no snap, fiddly rotation, no undo |
| Ray Optics Sim (8) | tool → click to place | ring handle + scale handles | click; group ops (Ctrl+D, Del) | **Copy**: explicit handle set, ruler/protractor, gallery examples. **Avoid**: dense menus, plain chrome |
| OpticalSetup (7) | palette (search/browse) → place | drag-rotate on canvas + inspector values | select → canvas handles *or* inspector | **Copy wholesale**: palette+inspector split, live trace, beam colour = λ, detector readouts on canvas, examples with explanations, share link, autosave |
| xystress Table Designer (6) | parts + hole grid first | mount-aware snapping | select | **Copy**: grid as first-class (hole IDs "D7"), mount snapping, parts list, "end every beam" safety hint |
| Tinkercad (10) | side helper panel → drag | arc handle above selection | outline + handles | **Copy**: distinct place-mode vs select-mode; unambiguous handles. **Avoid**: 3D orbit complexity |
| Algodoo (11) | tool palette | n/a | select tool | **Copy**: physics reacts the instant a part lands — no "Run" button |
| Figma (12) | — | — | right inspector | **Copy**: persistent contextual inspector, never a modal |

Extracted interaction spec:

1. **Two modes, visually distinct**: *Place* (a part is armed; a ghost follows the pointer/cursor
   at 50% alpha, snapped; tap/click drops it) vs *Select* (tap a part → steel selection ring +
   handles). Mode switch = toolbar button, `Tab`, or Esc after placing.
2. **Selection affordances** (Tinkercad/Ray-Optics pattern): dashed steel ring around the part
   bounding circle; **rotate knob** = knurled steel ball orbiting at radius (partRadius + 18 px)
   with a faint arc track; drag body = move; drag knob = rotate (15° detents when snap on);
   long-press / right-click = context menu (Duplicate, Delete, Flip, Bring to front, Send to
   back); a small ✕ on the ring deletes (touch-friendly alternative to the menu).
3. **Snap-to-holes toggle** (magnet icon, `G`): while dragging, the nearest hole within 8 mm
   lights up (soft blue glow ring) and the part's mount snaps to it; inspector shows the hole ID
   ("D7") live. Off = free placement.
4. **Undo/redo**: command stack over place/move/rotate/delete/param-change; toolbar buttons
   (disabled = engraved 40%); `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`.
5. **Layering**: top-down breadboard = mount stack (plate → holder → post → optic). Overlaps
   resolve by z = mount order; inspector offers Bring forward / Send back; beams always paint
   above parts, selection UI above beams.
6. **Inspector card** (persistent, right side; bottom sheet on mobile): leather header with
   stitched border + brass nameplate (part name), steel body, hairline rows: position (hole ID +
   mm), angle (° + LCD), part params (focal length, split ratio, λ for lasers…), buttons
   Duplicate / Delete. Empty state: "Select a component" engraved on linen.
7. **Experiment picker**: modal "field guide" — wood shelf background, experiments as **brass
   nameplates** on the shelf (Michelson interferometer, 4f spatial filter, Keplerian telescope,
   beam-walk alignment, periscope, grating spectrum…). Loading one places the full setup and
   opens its info card (OpticalSetup's "examples with explanatory pages" pattern).
8. **Info card**: same leather/steel card, one per experiment or per part type; shows the goal
   ("Fold the beam twice so it exits the dump"), the physics note (mirror ×2 rule), and a
   "clear board" action.
9. **Laser control panel** (bottom wood strip on desktop; sheet on mobile): master **red glass
   LASER switch** + green ON/OFF toggle; **power slider** (steel knob, LCD "12 mW");
   **wavelength slider** (spectrum track, LCD "650 nm"); per-laser when one is selected, else
   master. Beam colour + glow update live (OpticalSetup pattern).
10. **Persistence**: autosave scene to localStorage (OpticalSetup); share = scene JSON in the
    URL hash + a copy-link button on the picker (their share-link pattern, minus QR).
11. **Safety flavor** (xystress): a beam that leaves the board or isn't dumped gets a gentle
    amber toast ("beam is loose — end it in a dump"), never a modal.

---

## 4. Layout: desktop + mobile, equal priority

Principles: canvas always ≥ 60% of the viewport; chrome docks to edges; every touch target
≥ 44 px (source 1's era minimum); the parts bin is a *drawer* on desktop, a *tray + sheet* on
mobile; the inspector is a side card on desktop, a card above the tray on mobile.

### 4.1 Landscape / desktop (and tablet landscape)

- **Top toolbar** — steel, 52 px: left = brass nameplate "TEMPLE OF LIGHT" (+ day badge lives
  top-right per template, above the toolbar); center = mode group [Select][Place][Pan];
  right = [Undo][Redo][Snap magnet][Finish toggle ☾/☀][Sound][?]. Tool buttons 44×44,
  glass-blue when active.
- **Left drawer** — parts bin, 84 px wide (collapsed rail 28 px with category glyphs):
  categories Sources / Mirrors / Lenses / Splitters / Mounts / Detectors; each part = 72×72
  steel tile, engraved icon, 10 px label; search field on top; drag-from-tile OR tap-to-arm.
- **Right column** — 280 px: inspector card (top), experiment-picker button (brass), info card
  (when open). Collapses to icons-only below 1100 px width.
- **Bottom strip** — wood, 64 px: laser control panel (switch, power, λ, LCDs) + zoom
  controls [−][%][+] at the right end.
- **Canvas** — fills the middle; desk wood visible as a 24 px margin around the plate.

### 4.2 Portrait / mobile

- **Top toolbar** — steel, 48 px: [☰ menu][brass title][Undo][Snap][Laser shortcut].
- **Canvas** — breadboard, pinch-zoom + one-finger pan; plate fits width with 8 px margin.
- **Inspector** — appears as a card floating above the tray when a part is selected (slides up
  180 px, dismiss by tapping empty board).
- **Bottom tray** — dark steel, 76 px: horizontal scroll of 64×64 part tiles + a "Parts ▴"
  button that expands the **bottom sheet** (full category list, 45% viewport height, drag
  handle = shelf-lip wood strip). Laser controls live behind the toolbar's Laser shortcut →
  sheet with the two sliders (large, 44 px knobs).
- Long-press anywhere on a part = context menu (steel, hairline rows, 48 px rows).

### 4.3 Responsive rules

- `orientationchange` / ResizeObserver re-flows (never chase HUD height with CSS vars —
  workspace day-18 lesson): toolbar and tray are fixed-height flex rows; canvas is `flex:1`.
- Breakpoints: ≥ 1100 px = full desktop; 700–1100 px = desktop with icon-rail drawer;
  < 700 px or portrait = mobile layout. Both layouts are first-class, not fallbacks.

---

## 5. DESIGN SPEC (implement this)

### 5.1 Tokens

Use §1.2 verbatim. Additional canvas-side tokens:

```
PLATE_SILVER_BASE #c7ccd1 · gradient #d6dbe0→#b9bfc5 · edge #8f959c→#6f757c
PLATE_BLACK_BASE  #26282b · edge #141517→#0c0d0e
HOLE_DARK #17191b (silver) / #0c0d0e (black) · chamfer ring α .28/.40
MOUNT_BLACK #26282b · post gradient #3a3d40→#141516
GLOW core-mix = mix(λ-color, #ffffff, .6)
VIGNETTE rgba(8,6,4,.42) at 100%, transparent ≤52%
```

### 5.2 ASCII wireframes

Landscape (desktop ≥ 1100 px):

```
+---------------------------------------------------------------------------+
| [TEMPLE OF LIGHT]      [Select][Place][Pan]   [↶][↷][⌗][◐][♪][?]        |  steel 52px
+--------+----------------------------------------------------+-------------+
| PARTS  |                                                    | INSPECTOR   |
| [🔍]   |              ALUMINUM BREADBOARD                  | (leather hd) |
|--------|   o  o  o  o  o  o  o  o  o  o  o  o  o  o        +-------------+
| Sources|   o  o  o  o  o  o  o  o  o  o  o  o  o  o        | name plate  |
| [laser]|   o  o  o [LASER]--->--[MIRROR]                   | pos  D7     |
| [led]  |   o  o  o              |                         | ang  30° LCD |
| Mirrors|   o  o  o            [LENS]                      | f=50mm --o-- |
| [flat] |   o  o  o              |                         | [Dup][Del]   |
| [curv] |   o  o  o          [DUMP]                        +-------------+
| Lenses |   o  o  o  o  o  o  o  o  o  o  o  o  o  o        | EXPERIMENTS |
| [conv] |   o  o  o  o  o  o  o  o  o  o  o  o  o  o        | [brass plate|
| [div]  |   o  o  o  o  o  o  o  o  o  o  o  o  o  o        |  list]      |
| Splitt.|   o  o  o  o  o  o  o  o  o  o  o  o  o  o        |             |
| Mounts |   o  o  o  o  o  o  o  o  o  o  o  o  o  o        |  INFO CARD  |
| Detec. |                                                    |  (optional) |
+--------+----------------------------------------------------+-------------+
| LASER [==ON==]  POWER [====o====] 12mW   λ [=spectrum==o=] 650nm   [-][100%][+] | wood 64px
+---------------------------------------------------------------------------+
```

Portrait (mobile):

```
+------------------------------+
| [☰] [TEMPLE]   [↶] [⌗] [🔴] |  steel 48px
+------------------------------+
|                              |
|        BREADBOARD            |
|       (pinch / pan)          |
|                              |
|   +----------------------+   |
|   | INSPECTOR (selected) |   |  floats above tray
|   | MIRROR  D7  30° [x]  |   |
|   +----------------------+   |
+------------------------------+
| [laser][mirror][lens][split][dump][det][Parts ▴] → | dark steel 76px tray
+------------------------------+
   (Parts ▴ → bottom sheet, 45vh, wood drag-lip)
```

### 5.3 Gesture & input map

| Action | Touch | Mouse | Keyboard |
|---|---|---|---|
| Select part | tap part | hover glow (150 ms) + click | `Tab` cycles parts |
| Move part | 1-finger drag on part | left-drag | arrows = 1 mm, `Shift`+arrows = 1 hole |
| Rotate | 2-finger rotate on part, or drag ring knob | drag ring knob; `[` `]` = ∓15° | `R` / `Shift+R` = ±15° |
| Pan board | 1-finger drag on empty plate | middle-drag, or `Space`+drag | — |
| Zoom | pinch | wheel at cursor; `+`/`−` | `+` / `−` / `0` = reset |
| Place part | tap tile → tap plate | click tile → click plate | `1`–`9` arm part, then click |
| Deselect / cancel | tap empty plate | `Esc` | `Esc` |
| Delete | long-press → menu, or ring ✕ | right-click → Delete; ring ✕ | `Delete` / `Backspace` |
| Duplicate | long-press → Duplicate | right-click → Duplicate; `Alt`+drag | `Ctrl/Cmd+D` |
| Undo / redo | toolbar | toolbar | `Ctrl/Cmd+Z` / `+Shift` |
| Snap toggle | toolbar magnet | toolbar | `G` |
| Laser on/off | LASER switch / sheet | click switch | `L` |
| Context menu | long-press 350 ms | right-click | `Shift+F10` |

Pointer-capture rules (workspace-known pitfalls): wrap `setPointerCapture` in try/catch
(inactive pointers throw and kill the gesture); two-finger rotate = track both pointer ids,
angle delta around centroid, 15° detents when snap on; pinch = distance ratio around centroid,
clamp 0.5–3×; never let a drag that started on chrome reach the canvas (stopPropagation).

### 5.4 Builder notes (from workspace history — expect these bugs)

- Canvas sizing from `clientWidth/Height` + `ResizeObserver` + `visualViewport` (mobile
  100vh ≠ innerHeight stretched paint on day 1).
- `ctx.setTransform(faceMatrix)` wipes the DPR transform — compose with `ctx.transform`
  (day 16). Derive backing store from the CSS box, set `devicePixelRatio` scale once.
- Wrap the rAF body in try/catch, stash `window.lastFrameError` (day 14).
- TS7: null-narrowing doesn't carry into closures — alias pattern.
- `pnpm preview` squatting: check `ss -tlnp | grep 4173` and `/proc/<pid>/cwd` before
  trusting a preview URL; use `--strictPort`.
- Headless verification: real taps via `page.click` on a phone viewport + assert computed
  display (day 16's `Ui.showCard` lesson); poll state each second for sim/trace checks.
- Entry contract: rewrite `index.html` title/desc/og + `<advent-badge day="21"
  name="Temple of light">`, relative paths only, no server, `public/preview.png` 1200×630,
  README sources + tokens.

### 5.5 Content suggestions (experiments, from sources 6–8)

1. **Beam walk** — two mirrors, two irises: align by the 2θ rule (the classic real-lab first
   exercise; xystress's beam-walk description is the tutorial text).
2. **Michelson interferometer** — splitter + 2 mirrors + screen; "λ/2 mirror move = one fringe".
3. **4f spatial filter** — lens, iris at shared focus, lens.
4. **Keplerian telescope** — two lenses f apart; magnification = f1/f2.
5. **Periscope** — two 45° mirrors lift the beam (beam-height lesson).
6. **Grating spectrum** — grating disperses λ; pair with the wavelength slider.
7. **End the beam** — tutorial: every beam must die in a dump (safety flavor, source 6).

---

*End of spec. Tokens in §1.2/§5.1 are copy-paste ready; wireframes §5.2 and gesture map §5.3
are the layout contract; §2 is the canvas recipe. Verify against real Thorlabs breadboard
photos during build (silver plate, dark chamfered holes, black anodized mounts).*
