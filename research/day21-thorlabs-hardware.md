# Day 21 — "Temple of Light": Thorlabs hardware research

Research for a top-down 2D optical-breadboard game. Thorlabs (thorlabs.com) is the primary
catalog source. Everything below was pulled live from thorlabs.com on 2026-12-20/21 via:

- **Algolia search API** (the site's own search backend): app `TDDBKZ98JB`, indexes
  `products_en` / `familypages_en`, search-only key `a1937531c100eee2b1920e01075885c4`,
  endpoint `https://tddbkz98jb-dsn.algolia.net/1/indexes/*/queries` (needs
  `Origin/Referer: https://www.thorlabs.com`). Reusable scripts: `/tmp/opencode/tlq.py`,
  `tlbatch.py`, `tlproduct.py`, `tlfetch.py`.
- **Site GraphQL** (`https://www.thorlabs.com/graphql`, ops `GetSlugInfo` + `GetProduct`):
  resolves any part number → full product JSON (name, weight, images, datasheet/CAD assets).
  Slug format for GetSlugInfo: `item/<partnumber-lowercased, "/"→"_">`.
- **Rendered family pages** (headless Chromium; the site is a Vue SPA, curl gets a shell):
  family pages carry the spec tables. ~80 pages cached in `/tmp/opencode/tlpages/`.

Product URL pattern: `https://www.thorlabs.com/item/<slug>` (slug = part number, lowercase,
`/`→`_`). Family URL pattern: `https://www.thorlabs.com/<family-slug>`.

---

## 0. Executive summary for the builder

- The game's "standard 1/4-20 optical bench" maps 1:1 to Thorlabs' **current solid-aluminum
  breadboard family**: matte **black anodized** aluminum plate, **through-tapped 1/4"-20 (M6)
  holes on 1" (25 mm) centers**, first hole 0.5" (12.7 mm) from each edge, 4 counterbored
  mounting holes inset 1" at the corners (+ a 5th center hole on boards ≥18"/450 mm wide),
  0.5" (12.7 mm) or 0.75" (19.05 mm) thick.
  https://www.thorlabs.com/solid-aluminum-optical-breadboards
- The brief's example part numbers are **legacy/discontinued**: `MB2525.4-C` and `MB4722.6M`
  return zero hits in Thorlabs' current catalog. The old `B24xx` naming survives inside the
  "Nexus" / "Optimized Damping 60 mm" honeycomb family (e.g. B2436F is still sold).
  Current small-board part numbers are `MB4`…`MB18xx` (imperial) and `MB…_M` (metric).
- The universal mounting grammar of the whole catalog: **Ø12.7 mm (Ø1/2") posts** in
  **Ø1/2" post holders (PH series)**, or **SM1-threaded (1.035"-40) mounts/tubes** that screw
  onto lens tubes or cage plates. Mirrors/lenses/apertures all speak SM1 or Ø1" substrates.
- Thorlabs **does sell slits** (fixed S-series, double SD-series, adjustable VA100) — the
  brief's worry about slits is resolved; see §3.6.
- Thorlabs does **not** sell ceramic viewing cards; the closest are **post-mountable white
  polystyrene viewing screens (EDU-VS1/2)** and **ground-glass diffusers (DG series)**. §3.12.
- The old **HR gold-ruled grating series is gone**; current ruled gratings (GR series) are
  bare-aluminum on soda-lime glass, with gold/MgF2 overcoats only as a custom option. §3.8.

---

## 1. Optical breadboards & tables (the game's bench)

### 1.1 Solid aluminum breadboards — the canonical game bench

Family: https://www.thorlabs.com/solid-aluminum-optical-breadboards

| Spec | Imperial boards | Metric boards |
|---|---|---|
| Material | aluminum plate (non-magnetic) | same |
| Finish | **matte black anodized** (low-reflectance) | same |
| Thickness | 0.5" (12.7 mm) or 0.75" (19.05 mm) | 12.7 mm / 19.05 mm |
| Flatness | ±0.006" over 1 ft² | ±0.15 mm over 0.09 m² |
| **Hole size & spacing** | **1/4"-20 tapped holes on 1" centers** | **M6 tapped holes on 25 mm centers** |
| Edge offset to first hole | 0.5" all sides | 12.5 mm all sides |
| Counterbores | four 1/4"-20 at corners, inset 1"; 5th center hole on boards ≥18" wide | four M6 at corners, inset 25 mm; 5th on boards ≥450 mm |
| Hole depth | **through-tapped** (threaded completely through; components mount on both sides) | same |

Source: family page spec table + overview text (above). Anodizing thickness on circular boards
is quoted as 0.00015"–0.00020" (15 µm min): https://www.thorlabs.com/circular-solid-aluminum-optical-breadboards-double-density-holes

Representative current part numbers (imperial, 1/2" thick, 1/4"-20 taps):
MB4 (4"×6", $52), MB6, MB8, MB12 (12"×12", $184, 7.07 lb), MB612, MB618, MB624, MB636,
MB648, MB1012, MB1218, MB1224, MB1236, MB1248, MB1445, MB1456, MB18, MB1824, MB1830…
(item pages e.g. https://www.thorlabs.com/item/mb12 , https://www.thorlabs.com/item/mb1224 )

Metric equivalents: MB2025_M (200×250 mm), MB3030_M (300×300), MB6060_M (600×600), …
(https://www.thorlabs.com/item/mb2025_m , https://www.thorlabs.com/item/mb3030_m ,
https://www.thorlabs.com/item/mb6060_m )

**Game recommendation:** draw the bench as a black-anodized plate with a square grid of small
dark through-holes at 1" (or 25 mm) pitch, 0.5" margin, plus 4–5 slightly larger counterbored
holes (corner + center). See §5 for surface look.

### 1.2 Double-density solid aluminum boards

Family: https://www.thorlabs.com/solid-aluminum-optical-breadboards-double-density-holes
- "Two offset grids of 1/4"-20 (M6) tapped holes" — i.e. the same 1" (25 mm) pitch but with a
  second grid offset by 0.5" (12.7 mm) in both axes → effectively 0.5" staggered grid.
- Same spec table: black anodized, 0.5" thick, ±0.006"/ft², 1/4"-20 @ 1" (M6 @ 25 mm).
- Parts: MB612 (6"×12"), MB1530_M (150×300 mm), MB3030D_M (300×300), M45B series with a 45°
  rotated pattern: https://www.thorlabs.com/double-density-aluminum-breadboards-with-45-degree-hole-pattern-
  (M45B1015_M, M45B1515_M, M45B1530_M …).
- Circular double-density: MBR6 / MBR12 (Ø6"/Ø12"), MBR150_M / MBR300_M (Ø150/Ø300 mm),
  0.5" thick: https://www.thorlabs.com/circular-solid-aluminum-optical-breadboards-double-density-holes

### 1.3 Mini-Series (high-density) breadboards

Family: https://www.thorlabs.com/high-density-optical-breadboards-mini-series-and-standard-series-taps
- Hole spacing **0.4" or 0.5" (10.0 / 12.5 mm)** — "high-density".
- Two tap options: **4-40 (M3)** for Mini-Series components (Ø6 mm posts), or
  **both 8-32 (M4) and 1/4"-20 (M6)** for standard + mini components.
- 9.5 mm thick (e.g. MSB1015_M = 100×150×9.5 mm, "M4 and M6 high-density taps",
  https://www.thorlabs.com/item/msb1015_m ); matte black anodized or unanodized.
- 2/4/5 counterbored mounting holes depending on size; 5th at center for rigidity.
- Mini-Series post holders: MSL1/MSL1.5/MSL2 swivel-base (1/4"-20/M6 slot).

### 1.4 Honeycomb breadboards (the "real" optical tables)

- **Intrinsically damped, 58 mm thick**: https://www.thorlabs.com/optical-breadboards-intrinsically-damped-58-mm-thick
  - Plated **steel honeycomb core**, **stainless steel top/bottom skins**, uPVC side panels;
    1/4"-20 @ 1" centers (imperial) / M6 @ 25 mm (metric); first hole 0.5"/12.5 mm from edge;
    **max screw depth 54 mm** (16.0 mm for border holes); sizes 300×450 mm up to 900×1800 mm.
  - Example: B60120AX = 600×1200×58 mm, M6×1.0: https://www.thorlabs.com/item/b60120ax
- **Optimized damping, 60 mm (2.4") thick** ("Nexus" line):
  https://www.thorlabs.com/optical-breadboards-optimized-damping-60-mm-2.4-inch--thick
  - B6090A = 600×900×60 mm, M6×1.0 holes: https://www.thorlabs.com/item/b6090a
  - Legacy-style part numbers still live here: **B2436F** "Nexus Breadboard, 24"×36"×2.4",
    1/4"-20 mounting holes" ($1,440): https://www.thorlabs.com/item/b2436f — this is the
    modern descendant of the old B24xx tables the brief mentions.
  - Also 110 mm (4.3") thick versions and sealed-hole versions (family list on that page).
- **UltraLight Series II** (honeycomb, 55 mm): https://www.thorlabs.com/unanodized-aluminum-breadboards-enhanced-stiffness-55-mm-2.2-inch--thick
  - AHB6060B_M (600×600×55), AHB6090B_M, AHB7590B_M, AHB90120B_M, AHB90150B_M … M6 taps.
- Tutorial on why tables are built this way (honeycomb sandwich, resonance >100 Hz vs. 4–100 Hz
  ambient vibration, isolation systems): https://www.thorlabs.com/optical-tables-tutorial

### 1.5 Unanodized (vacuum/modify-friendly) boards

Family: https://www.thorlabs.com/unanodized-solid-aluminum-optical-breadboards
- 5083 aluminum, **never anodized** (easier to machine; bare finish), precision-ground surface,
  1" or 25 mm hole pattern, 0.5"/12.5 mm edge offset, 12.7 mm thick.
- Parts: MB1015U/M, MB1515U/M, MB2020U/M, MB2025U/M, MB2530U/M, MB3030U/M, MB3045U/M,
  MB3060U/M, MB4560U/M (e.g. https://www.thorlabs.com/item/mb3030u_m — 300×300×12.7 mm,
  M6 taps, $203).

### 1.6 Supports & accessories (flavor)

- PFM lightweight support frames / workstations: https://www.thorlabs.com/item/pfm52501 (600×900 board)
- Sorbothane isolators, breadboard feet/seats, handles, right-angle adapters, enclosures
  (families listed under Optomechanics → Optical Tables, Breadboards, and Supports).
- Laser-safety aluminum screens (TPS series): https://www.thorlabs.com/aluminum-protective-screens
  (TPS4 8"×6", TPS5 12"×12", TPS6 24"×12"; magnetic TPSM1/TPSM2) — these are *protective*,
  not viewing, screens (§3.12).

---

## 2. Mounting hardware as seen from above

All dimensions from family pages + product API. Top-down footprint notes in §5.

### 2.1 Posts (Ø1/2" / Ø12 mm)

Family: https://www.thorlabs.com/optical-posts-half-inch-and-12-mm
- Precision-ground **stainless steel** (or low-reflectivity aluminum, non-magnetic) posts,
  **Ø12.7 mm (Ø1/2")** or Ø12 mm.
- Threading options: **8-32 (M4) setscrew**, **1/4"-20 (M6) tap** (bottom), or #8 (M4)
  counterbore + alignment-pin holes; "top threaded posts feature 1/4"-20 (M6) bottom thread".
- Lengths (TR series, metric names): TR30_M (30 mm), TR40_M (40), TR50_M (50), TR75_M (75),
  TR100_M (100) — e.g. TR75_M = "Ø12.7 mm Optical Post, SS, M4 Setscrew, M6 Tap, L = 75 mm"
  (https://www.thorlabs.com/item/tr75_m ). Imperial TR3/TR75 variants exist (LB1 beam block
  ships with a TR3 post; ID25 iris mounts on TR3/TR75).
- Special forms: graduated posts, hex-top posts, translating posts, vacuum-compatible posts
  with M4 setscrew or counterbores, PLS series (posts for threaded mounts, M4 counterbore,
  e.g. PLS-HC496_M), post spacers, spanner wrench.
- From above: a small circle (Ø12.7 mm) — black-oxide or bright steel; the post holder's
  thumbscrew knob sits beside it.

### 2.2 Post holders

Family: https://www.thorlabs.com/half-inch-post-holders
- **PH series**: Ø1/2" post holders with spring-loaded or solid **hex-locking thumbscrew**;
  "extra wide relief cut provides a highly stable two-line contact with the mating post".
  - PH1 (L=1"), PH1.5, PH2, PH3, PH6 (L=6"); pedestal versions PH1.5E, PH6E (taller, for
    stacking over knobs); 5-packs PH1-P5 etc. (https://www.thorlabs.com/item/ph1 )
  - Vacuum-compatible Ø12.7 mm versions: PH20V_M, PH40V_M, PH50V_M, PH75V_M
    (https://www.thorlabs.com/item/ph75v_m ).
- Mini-Series: MSL1/MSL1.5/MSL2 swivel-base post holders (1/4"-20 slot).
- Swivel base adapter UPHA (tilts the whole post).
- From above: a rectangular block (~Ø1/2" bore) with a round thumbscrew head on one side;
  the post appears as a circle inside the bore.

### 2.3 Lens tubes (SM1 system)

Family: https://www.thorlabs.com/1-inch-lens-tubes
- **SM1 thread standard = 1.035"-40** (Thorlabs' universal small-optics thread); tubes accept
  Ø1" (25.4 mm) optics and are "designed for use with our 30 mm cage systems".
- SM1L03 (0.30" thread depth), SM1L05 (0.50"), SM1L10 (1.00") — each ships with one
  **SM1RR retaining ring** (https://www.thorlabs.com/item/sm1l05 , https://www.thorlabs.com/item/sm1l10 ).
- Adjustable SM1 lens tubes (bellows-like) exist: https://www.thorlabs.com/adjustable-sm1-lens-tubes
- Lens tube mounts/clamps for posts: https://www.thorlabs.com/lens-tube-mounts
- SM1-compatible cage plates: https://www.thorlabs.com/sm1-lens-tube-compatible-cage-plates
- Laser-diode collimation tubes: LT series (LT110P-B, LT230P-B … for Ø5.6/Ø9 mm diodes,
  f = 4.5–6.24 mm, NA 0.40–0.55).
- From above: a **black anodized cylinder Ø25.4 mm** — reads as a circle with a knurled/thread
  ring; the optic inside shows as a smaller circle (lens) or a ring (retaining ring).

### 2.4 Mirror mounts

Family: https://www.thorlabs.com/kinematic-mirror-mounts-with-two-adjusters
- **KM100** (Ø1" optics) / **KM200** (Ø2"): kinematic mounts with **two adjusters**, setscrew
  or SM-threaded optic retention; also Ø7 mm, Ø10 mm, Ø1/2" versions
  (https://www.thorlabs.com/item/km100 , https://www.thorlabs.com/item/km200 ).
- **KS1** "Ø1" Precision Kinematic Mirror Mount, 3 Adjusters" (precision line).
- **Polaris** line (e.g. POLARIS-K1E "ultra-stable kinematic mirror mount") — referenced by
  the grating family page.
- **KCB1C / KCB2C**: right-angle kinematic mounts with smooth cage-rod bores (30/60 mm cage,
  SM1/SM2 compatible): https://www.thorlabs.com/item/kcb1c_m
- **KM100C / KM100CL**: right-handed/left-handed kinematic *rectangular* optic mounts —
  the direct mount for square gratings (grating family page).
- Kinematic grating mount adapters that fit any Ø1" mirror mount:
  https://www.thorlabs.com/kinematic-grating-mount-adapters-for-1-inch-mirror-mounts
- Right-angle cage mounts for round mirrors:
  https://www.thorlabs.com/right-angle-kinematic-cage-mounts-for-round-mirrors
- From above: KM100 = round-ish black base (~1.9" square platform variant KM100B below) with
  the mirror ring held by two thumbscrews/adjusters on one side; the mirror face reads as a
  circle with a bright edge. Polaris mounts are squarer with 3 adjusters.

### 2.5 Rotation stages

- **PR01** "High-Precision Rotation Stage": **continuous 360° manual rotation**, micrometer +
  vernier scale, **5 arcmin resolution**, mounts horizontally or vertically, 1/4"-20 + 6-32 taps
  (https://www.thorlabs.com/high-precision-rotation-stage , https://www.thorlabs.com/item/pr01 ).
  Adapter plates PR01A/PR01A_M.
- **RP01 / RP01_M**: Ø2" manual rotation stage (economy).
- **TTR001(/M)**: tip-tilt & rotation stage.
- Motorized: KPRM1E (Ø1" motorized precision rotation w/ servo driver).
- From above: a round stage body with a vernier ring and a micrometer drum sticking out
  radially; the payload sits on the central rotating platform.

### 2.6 Iris diaphragms & apertures

- **SM1D12** (lever-actuated, Ø1.0–12.0 mm), **SM1D12D** (ring-actuated, Ø0.8–12.0),
  **SM1D12C** (graduated ring): https://www.thorlabs.com/lever-actuated-sm-threaded-iris-diaphragms
- **SM2D25/SM2D25D**: Ø1.4–25.0 mm (SM2 = larger thread).
- **CP20D**: 30 mm cage-system iris, Ø0.8–20 mm.
- **ID12 / ID15 / ID25**: post-mountable standard irises (TR3 or TR75 post, or M4/8-32 stud;
  IDA25 = stud version, 5-pack): https://www.thorlabs.com/post-mountable-iris-diaphragms
- Zero-aperture and stainless-steel-blade versions exist.
- From above: SM1 irises are Ø1" cylinders (same footprint as lens tubes) with a small lever
  or ring; the aperture is a tiny dark circle in the middle. Post-mount ID25 = square-ish
  body on a post with a lever.

### 2.7 Kinematic platforms & stages

- **KM100B** (1.92"×1.92") / **KM200B** (2.9"×2.9") kinematic platform mounts (3 adjusters):
  https://www.thorlabs.com/kinematic-platform-mounts (https://www.thorlabs.com/item/km100b )
- **Polaris-K1M4** kinematic platform, 2 adjusters, M4 holes.
- **PT3A**: 1" XYZ translation stage with DM12 differential micrometers, 1/4"-20 taps
  (https://www.thorlabs.com/1-inch-25-mm-travel-translation-stages , https://www.thorlabs.com/item/pt3a )
- Motorized XY: M30XY(/M) (Kinesis 30 mm), M150XY(/M) (150 mm brushless).
- B4CRP: 30 mm cage precision kinematic rotation platform.
- From above: a square/round plate on three (or more) adjuster screws around the perimeter;
  micrometer heads (PT3A) read as small drums on two orthogonal sides.

### 2.8 Cage system (adjacent grammar)

- 30 mm cage rods/plates (CP36 etc.), compact cubes **CCM1-…** (30 mm cage cubes for prisms/BS,
  M4 or 8-32 taps): https://www.thorlabs.com/compact-cage-cubes-for-prisms-and-beamsplitters
- 60 mm cage line (KCB2C etc.).
- The game doesn't need cage system, but CCM1 cubes are how Thorlabs ships cage-ready BS cubes.

---

## 3. Parts catalog to model

### 3.1 Laser sources

**Compact collimated laser diode modules (CPS series)** — the game's "laser" primitive.
Family: https://www.thorlabs.com/compact-laser-modules-with-phono-jack
("Wavelengths from 405 nm to 980 nm; collimated and adjustable-focus versions; compact Ø8 mm
or Ø11 mm housing options"; phono-jack power connector.)

| Part | λ | Power | Beam | Housing |
|---|---|---|---|---|
| CPS405 | 405 nm | 4.5 mW | elliptical | Ø11 mm |
| CPS450 | 450 nm | 4.5 mW | elliptical | Ø11 mm |
| CPS520 | 520 nm | 4.5 mW | elliptical | Ø11 mm |
| CPS532 | 532 nm (DPSS) | 4.5 mW | round | Ø11 mm |
| CPS532-C2 | 532 nm (DPSS) | 0.9 mW | round | Ø11 mm |
| CPS635 | 635 nm | 4.5 mW | elliptical | Ø11 mm |
| CPS635R | 635 nm | 1.2 mW | round | Ø11 mm |
| CPS635S / CPS635F | 635 nm | 4.5 mW | elliptical / adjustable focus | Ø8 mm / Ø11 mm |
| CPS650F | 650 nm | 4.5 mW | elliptical, focus-adjustable | Ø11 mm |
| CPS670F | 670 nm | 4.5 mW | elliptical | Ø11 mm |
| CPS780S / CPS830 / CPS850 / CPS980 | 780–980 nm | 2.5–4.5 mW | elliptical | Ø8/Ø11 mm |

(item pages e.g. https://www.thorlabs.com/item/cps405 , https://www.thorlabs.com/item/cps532 ,
https://www.thorlabs.com/item/cps635 , https://www.thorlabs.com/item/cps650f )
Note: **no 445 nm CPS**; the blue is 450 nm. The old **MPL series is discontinued** (0 catalog
hits) — do not model "MPL" as a current part.

**LDM series — compact laser diode modules with shutter** (SM1-threaded, lens-tube compatible):
family https://www.thorlabs.com/compact-laser-diode-modules ("Max power 4.0–20 mW; six versions
405–1550 nm; SM1-threaded").
- LDM405 (405 nm, 4.0 mW), LDM635 (635 nm, 4.0 mW), LDM670 (670 nm, 5.5 mW),
  LDM785 (785 nm, 20 mW), LDM850 (850 nm, 20 mW), LDM1550 (1550 nm, 4.5 mW).
- Also "Laser Diode Modules with USB" variant family.

**532 nm DPSS packages**: 10 mW or 40 mW, Ø9.5 mm package with M9×0.5 threading, hermetically
sealed: https://www.thorlabs.com/532-nm-diode-pumped-solid-state-dpss-lasers

**HeNe lasers** (the classic red source): family https://www.thorlabs.com/hene-lasers-red
("Operating lifetimes up to 40,000 hours; output powers 0.8 mW to 22.5 mW; low-intensity noise").
- HNL020LB / HNL050LB / HNL100LB / HNL210LB: 632.8 nm, 2 / 5 / 10 / 21 mW, polarized,
  100–240 VAC supply included (https://www.thorlabs.com/item/hnl020lb …).
- HNLS008L(-EC): self-contained 0.8 mW, 120/230 VAC.
- HRS015B: **stabilized** HeNe, 632.992 nm (vacuum wavelength), 1.2 mW, polarized
  (https://www.thorlabs.com/item/hrs015b ).
- Mounts: V-clamp mounts, HeNe adapters, cage-system mount, 4-bolt-to-fiberport adapter HCL.

**Game note:** the fixed top-left laser can be a CPS-style Ø11 mm cylinder with a colored
dot (beam λ) and a phono-jack cable, or an HNL-style long tube with a key switch. Both read
well top-down.

### 3.2 Flat mirrors

**Metallic mirrors** (family: https://www.thorlabs.com/metallic-zerodur-r-mirrors ):

| Coating | Reflectance | Typical part |
|---|---|---|
| UV-enhanced aluminum | >90% (250–450 nm) | (UV alu family) |
| Protected aluminum | >90% (450 nm–2 µm), >95% (2–20 µm) | PF…-G01 style |
| **Protected silver** | **>97% (450 nm–2 µm), >95% (2–20 µm)** | PF10-03-P01 (Ø1"), PF05-03-P01 (Ø1/2"), PF20-03-P01 (Ø2") |
| Protected gold | >96% (800 nm–20 µm) | PF…-M01 style |

- Substrates: **Zerodur®** (low CTE; PF1011-P01 etc.) or N-BK7; sizes Ø1/2", Ø1", Ø2",
  D-shaped, rectangular (PFR10-P01 25×36 mm).
- Example: https://www.thorlabs.com/item/pf1011-p01 ("Ø1" Zerodur Protected Silver Mirror"),
  https://www.thorlabs.com/item/pf05-03-p01 ("Ø1/2" Protected Silver Mirror").
- The brief's `PF05-01-M01` is legacy; current small silver mirror = PF05-03-P01 / PF0511-P01.

**Dielectric mirrors** (BB series; family https://www.thorlabs.com/zerodur-r-broadband-dielectric-mirrors
and https://www.thorlabs.com/fused-silica-broadband-dielectric-mirrors ):
- "Ravg > 99% for S- and P-polarizations, AOI 0°–45°" (fused-silica family page).
- Broadband bands: 350–400 nm, 400–750 nm, 750–1100 nm (and UV/NIR variants).
- **BB01-E01 → now BB1-E01** (Ø1" broadband dielectric, 350–400 nm); BB05-E02 (Ø1/2",
  400–750 nm); 10-packs BB1-E01-10 etc. (https://www.thorlabs.com/item/bb1-e01-10 ).
- Game note: metal mirrors = neutral gray/silver face; dielectric = slight color tint +
  "99% R" label; both are just circles in a mount.

### 3.3 Beamsplitters

**Cube NPBS (400–700 nm)** — family https://www.thorlabs.com/non-polarizing-cube-beamsplitters-400---700-nm :
- Split ratios **10:90, 30:70, 50:50, 70:30, 90:10 (R:T)**; coating 400–700 nm;
  AR coating all four input/output faces (Ravg < 0.5% at 0° AOI); substrate **N-BK7**;
  dimensional tol +0.0/−0.2 mm; **reflected beam deviation 90° ± 5 arcmin**; surface quality
  40-20 scratch-dig.
- Parts: BS013 (1" 50:50), BS025 (1" 10:90), BS031 (2" 50:50), BS016 (20 mm), BS032/BS033
  (700–1100 / 1100–1600 nm cubes). (https://www.thorlabs.com/item/bs013 , https://www.thorlabs.com/item/bs031 )
- **Cage versions**: CCM1-BS013/BS014/BS015/BS019…BS024 (30 mm cage cubes, M4 or 8-32 taps):
  https://www.thorlabs.com/non-polarizing-beamsplitter-cubes-in-30-mm-cage-cubes
  (The brief's CCM1-BS018 no longer exists; the series skips to BS019+.)
- Mounting: BS127CAM / BS20CAM adapters, empty CCM1-4ER cubes, kinematic platform/prism mounts.

**Polarizing beamsplitter cubes (PBS)** — family
https://www.thorlabs.com/broadband-polarizing-beamsplitter-cubes :
- Sizes 5 mm, 10 mm, 1/2" (12.7), 20 mm, 1" (25.4), 2" (50.8); **reflects S-polarization by
  90°**; five wavelength ranges.
- PBS251 (1", 420–680 nm), PBS122 (1/2", 620–1000 nm); cage: CCM1-PBS251(/M), CCM1-PBS252,
  CCM1-PBS255 (https://www.thorlabs.com/item/pbs251 , https://www.thorlabs.com/item/ccm1-pbs251 ).
- High-power & high-extinction variants exist (related families).

**Wire-grid PBS cubes**: WPBS254-VIS (1", 400–700 nm), CCM1-WPBS254(/M)
(https://www.thorlabs.com/wire-grid-polarizing-beamsplitter-cube ).

**Plate beamsplitters**:
- Economy visible: 450–650 nm, "optimized to provide a 50:50 or 30:70 split where
  polarization…" (unpolarized light): https://www.thorlabs.com/economy-visible-beamsplitters
- Polarizing plate BS (Brewster-angle style, hard-coated, nine design wavelengths):
  https://www.thorlabs.com/polarizing-plate-beamsplitters
- UV fused-silica broadband plate BS (400–700 / 700–1100 nm):
  https://www.thorlabs.com/uv-fused-silica-broadband-plate-beamsplitters-coating-400---700-nm
- Selection guide: https://www.thorlabs.com/beamsplitter-guide

**Dichroic (longpass/shortpass) mirrors**:
- Longpass dichroic mirrors/BS: https://www.thorlabs.com/longpass-dichroic-mirrorsbeamsplitters
- Shortpass dichroic: https://www.thorlabs.com/shortpass-dichroic-mirrors-beamsplitters
- Hot/cold mirrors (soda-lime or UVFS substrate): https://www.thorlabs.com/hot-and-cold-mirrors-uv-fused-silica-substrate
- Multi-band dichroic: https://www.thorlabs.com/multi-band-dichroic-mirrorsbeamsplitters

### 3.4 Lenses

**Achromatic doublets** — family https://www.thorlabs.com/unmounted-achromatic-doublets-ar-coated-400---700-nm :
- AC254-050-A (f=50 mm, Ø1"=25.4 mm, ARC 400–700 nm), AC254-100-A (f=100), AC254-200-A (f=200);
  mounted SM1 versions AC254-050-A-ML etc.; IR variants AC254-…-D/E (1.65–3 µm, 3–5 µm),
  Si-Ge variants AC254-050-E. (https://www.thorlabs.com/item/ac254-050-a )
- Naming: **AC<dia-code>-<focal>-<coating>**: AC254 = Ø25.4 mm (1"), AC508 = Ø50.8 mm (2").
  Ø2" parts: AC508-075-A / -100-A / -150-A / -180-AB / -300-AB (f = 75–300 mm, mounted -ML).
  For the game: achromats come in Ø1" and Ø2", f ≈ 25…500 mm, ARC 400–700 nm default.

**Aspheric lenses** — family https://www.thorlabs.com/molded-glass-aspheric-lenses-350---700-nm-ar-coating :
- "High NA (0.15 to 0.7), diffraction-limited design, broadband AR 350–700 nm (-A coating)".
- Mounted in **non-magnetic 303 stainless steel cells**, metric thread, SM1-compatible via
  adapters; unmounted also available.
- Current part naming: **C230TMD-A/B** (f=4.5 mm, NA=0.55, WD=2.4 mm),
  **C240TMD** (f=8.0 mm, NA=0.50, WD=3.8 mm), **C330TMD** (f=3.1 mm, NA=0.70, WD=1.8 mm),
  **A375TM** (f=7.50 mm, NA=0.30, WD=5.59 mm), **A240TM** (f=8.00 mm, NA=0.50);
  small EFL=1.5 mm parts (354140-A, C140TMD-A, NA 0.53–0.58).
  (https://www.thorlabs.com/item/c230tmd-a , https://www.thorlabs.com/item/c330tmd-b ,
  https://www.thorlabs.com/item/a375tm-b )
- **The old ACL series (ACL2516-U-50M etc.) is discontinued** (0 hits); the spatial-filter
  tutorial now references C560TME-B / AL2520-A style parts.
- Large-diameter aspheres AL2520-A/B/C (Ø25 mm, f=20 mm) for spatial filters.

**Spherical singlets** — family https://www.thorlabs.com/n-bk7-mounted-spherical-singlet-lens-kits :
- N-BK7 plano-convex (LA… style; tutorial example LA1131-B, f=50 mm @ 633 nm design),
  plano-concave, etc. Lens tutorial comparison (singlet vs achromat vs aspheric):
  https://www.thorlabs.com/lens-tutorial

**Plano-concave**: N-BK7 LC series — LC1715-A (Ø1", f=−50 mm, ARC 350–700), LC1054-A
(Ø1/2", f=−25), LC1582-A (f=−75), LC1120-A (f=−100); IR variants -B/-C.
(https://www.thorlabs.com/item/lc1715-a )

**Cylindrical lenses**: plano-convex cylindrical N-BK7 families (AR 350–700 / uncoated /
650–1050): https://www.thorlabs.com/plano-convex-cylindrical-lenses-n-bk7-ar-coated-350-700-nm

**Ball lenses / axicons / zone plates / Fresnel**: Thorlabs sells ball lenses (SML… style —
verify current naming in catalog before modeling), axicons, and zone plates exist in the
optics tree; for the game, ball lens = tiny sphere on a post, axicon = cone-ish circle.
(Not deep-verified; flag for builder.)

**Microscope objectives / tube lenses**: reflective + imaging objective families exist
(https://www.thorlabs.com/imaging-microscope-objectives ,
https://www.thorlabs.com/infinity-corrected-tube-lenses ); mounted aspheres can serve as drop-in
objectives with the MO adapter tube (aspheric family page).

### 3.5 Apertures, pinholes

**Iris diaphragms**: see §2.6 (SM1D12 family Ø1.0–12.0 mm; SM2D25 Ø1.4–25.0; CP20D cage
Ø0.8–20; post-mount ID12/ID15/ID25).

**Pinholes** — family https://www.thorlabs.com/circular-precision-pinholes-stainless-steel-foils :
- "Pinhole sizes from Ø1 μm to Ø9.00 mm; **blackened stainless steel foils** for increased
  absorbance on both sides; unmounted or in aluminum housings; Ø1/2" and Ø1" mounted available
  in kits."
- Stainless: P10K (10±1 µm), P25K (25±2), P50K (50±3), P100K (100±4), P200K (200±6),
  P1000K (1.00±0.01 mm) — all "Ø1" mounted" (https://www.thorlabs.com/item/p10k … p1000k );
  Ø1/2" versions P10HK/P25HK…; SM1-threaded Ø1.20" versions P10K1/P25K1…
- Exotic foils: **tungsten** (P25W), **gold-plated copper** (P10CB), molybdenum; high-power
  housings; vacuum-compatible versions.
- Kits: https://www.thorlabs.com/precision-pinhole-kits
- From above: a Ø1" (or Ø1/2") aluminum cylinder with a tiny dark hole in the center.

### 3.6 Slits — YES, Thorlabs sells them

**Fixed precision slits** — family https://www.thorlabs.com/precision-optical-slits :
- "Slit widths from **5 to 500 µm**; **3 mm or 10 mm slit length**; stainless steel foils
  blackened on both sides; unmounted foils or mounted in aluminum housings."
- Parts: S5K (5±1 µm × 3 mm), S10K (10±1 × 3), S20K (20±2 × 3), S50K (50±3 × 3),
  S20LK/S50LK/S100LK/S200LK (20/50/100/200 µm × 10 mm long)
  (https://www.thorlabs.com/item/s50k , https://www.thorlabs.com/item/s100lk ).

**Double slits** — family https://www.thorlabs.com/precision-double-slits :
- "Slit width: **40, 50, or 100 µm**; slit spacing: **3 or 6 times slit width**; 3 mm slit
  length; blackened stainless steel."
- SD40K3 (40 µm wide, 120 µm spacing), SD50K3 (50/150), SD100K3 (100/300),
  SD40K6 (40/240), SD50K6 (50/300), SD100K6 (100/600)
  (https://www.thorlabs.com/item/sd40k3 , https://www.thorlabs.com/item/sd100k6 ).
- **This is the game's double-slit for Young's experiment** — real part numbers, real spacing.

**Adjustable slits** — family https://www.thorlabs.com/adjustable-mechanical-slits :
- **VA100** (8-32 tap, imperial micrometer) / **VA100_M** (M4 tap, metric): "1-to-1 micrometer
  to slit width adjustment, **0.00" to 0.24" (0.0–6.0 mm) slit size**, SM05-threaded aperture"
  (https://www.thorlabs.com/item/va100 ).
- **VA100CP / VA100CP_M**: 30 mm cage-system version with micrometer
  (https://www.thorlabs.com/item/va100cp ).
- VS100/VS100_M = superseded predecessors.
- **Multi-slit: not sold.** Closest = double slits (chain two in-game, or draw a custom
  multi-slit mask as a "chrome-on-glass" style part — Thorlabs' Fourier kit uses
  chrome-on-glass patterns, §4).

### 3.7 Diffraction gratings

**Ruled (blazed) gratings** — families
https://www.thorlabs.com/visible-ruled-reflective-diffraction-gratings (400/500 nm blaze) and
https://www.thorlabs.com/near-ir-ruled-reflective-diffraction-gratings (750–1600 nm blaze):
- "**Aluminum reflective coating**" (bare, no overcoat; **custom MgF2 or gold** overcoats via
  Tech Support — gold "offers high performance in the IR");
- "**Soda lime glass substrate with 300 to 1200 grooves/mm**";
- "High grating efficiency of **60% to 80% at the blaze wavelength**"; "low ghosting, <0.5% of
  parent line"; produced from ruled originals.
- Example part table: GR25-1204 = 25×25×6 mm, 400 nm blaze, **1200 grooves/mm**, blaze angle
  **13°53'**, dispersion 0.81 nm/mrad. Others: GR25-1205 (1200/mm, 500 nm blaze),
  GR25-1208 (1200/mm, 750 nm blaze), GR25-0605/0616 (600/mm, 500 nm / 1.6 µm blaze),
  GR25-0305 (300/mm, 500 nm blaze). Sizes 25×25×6 mm (GR13… smaller sizes exist in family).
- **The old "HR" gold-ruled series is gone** (0 hits for "HR grating"); gold-ruled ≈ custom
  gold overcoat on GR today.
- Mounting: KM100C/KM100CL rectangular kinematic mounts, or kinematic grating adapters for any
  Ø1" mirror mount (§2.4). Warning from family page: gratings are damage-prone; handle by
  sides, blow-only cleaning.

**Holographic gratings** — family https://www.thorlabs.com/reflective-holographic-gratings :
- "Free from random spacing errors… **45% to 65% efficiencies**… relatively independent of AOI;
  substrate: **Borofloat**; three sizes: 12.7×12.7×6.0, 25×25×6.0, 50×50×9.5 mm;
  groove densities **600 to 3600 lines/mm**" (UV + visible optimized).
- GH13-06U/12U/18U/24U/36U (12.7 mm), GH25-… (25 mm); visible: GH13-12V/18V/24V, GH25-12V/18V/24V
  (1200/1800/2400 per mm); UV: 3600/mm. (https://www.thorlabs.com/item/gh13-12v ,
  https://www.thorlabs.com/item/gh25-24v )
- Dispersion example: GH13-12U = 1.22 mrad/nm @ 250 nm.

**VPH transmission gratings**: GP1018F/GP2018F/GP3518F (532 nm DWL, 1800 lines/mm, 28.6° AOI)
— for completeness, not needed for the game.

**Grating equation & blaze** (from the tutorial, §4): d(sin θm ± sin θi) = mλ; Littrow
configuration θi = γ gives max efficiency for blazed gratings.

### 3.8 ND filters & colored glass filters

**Fixed ND** — family https://www.thorlabs.com/nd-filters-mounted-ar-coated-for-350---700-nm :
- "Mounted Ø25 mm round filter; **optical densities ranging from 0.1 to 6.0**; ideal for
  low-power applications (<1 W)."
- NE10A-A (OD 1.0, ARC 350–700, SM1 mount), NE10A-B (OD 1.0, ARC 650–1050), NE20A-A/B
  (OD 2.0), NE30A-A/B (OD 3.0)… (https://www.thorlabs.com/item/ne10a-a ,
  https://www.thorlabs.com/item/ne20a-a )
- Unmounted ND families: https://www.thorlabs.com/nd-filters-unmounted-ar-coated-for-350---700-nm
  and NIR absorptive: https://www.thorlabs.com/unmounted-nir-absorptive-nd-filters
- OD meaning: T = 10^−OD (OD 1 = 10%, OD 2 = 1%, OD 3 = 0.1%).

**Variable ND** — family https://www.thorlabs.com/round-continuously-variable-metallic-neutral-density-filters :
- **NDC-50C-4M**: mounted continuously variable ND, Ø50 mm, **OD 0.04 – 4.0** (metric, M6);
  NDC-50C-2M (OD 0.04–2.0); unmounted NDC-50C-4; AR-coated variants -A/-B
  (https://www.thorlabs.com/item/ndc-50c-4m ).
- Linear variable ND also exists (linear-variable family in optics tree).

**Colored glass filters** — family https://www.thorlabs.com/unmounted-longpass-colored-glass-filters :
- "Ø1/2" round, Ø25 mm round, 2"×2" square, or 6"×6" square; economic alternative to thin-film
  interference filters; available in kits."
- Thorlabs part numbers map 1:1 to Schott glass names (table from family page):
  - FGL280Tb (280 nm, N-WG280), FGL400Tb (GG400), FGL420Tb (GG420), FGL435Tb (GG435),
    FGL455Tb (GG455), FGL495Tb (GG495), **FGL515Tb (OG515)**, FGL530Tb (OG530), FGL550Tb
    (OG550), FGL570Tb (OG570), FGL590Tb (OG590), **FGL610Tb (RG610)**, FGL630Tb (RG630),
    **FGL645Tb (RG645 — the brief's "red 645")**, FGL665Tb (RG665), FGL695Tb (RG695),
    FGL715Tb (RG715), FGL9Tb (RG9, 721 nm cut-on c).
  - Unmounted round: FGL495 (GG495, Ø25 mm), FGL515 (OG515), FGL610 (RG610), FGL830 (RG830),
    FGL850 (RG850)…; SM1-mounted FGL515M; SM05 FGL515TM; square FGL515S (2").
    (https://www.thorlabs.com/item/fgl515 , https://www.thorlabs.com/item/fgl495 )
- The brief's "FG(VIS10)" is Schott naming; Thorlabs' visible-band equivalent = the FGL/GG/OG/RG
  series above (no single "FG(VIS10)" part).
- Bandpass colored glass: https://www.thorlabs.com/unmounted-bandpass-colored-glass-filters ;
  mounted: https://www.thorlabs.com/mounted-bandpass-colored-glass-filters
- Thin-film edgepass: hard-coated VIS/NIR/UV bandpass families
  (https://www.thorlabs.com/hard-coated-vis-bandpass-filters ,
  https://www.thorlabs.com/hard-coated-nir-bandpass-filters ); edgepass kits:
  https://www.thorlabs.com/hard-coated-edgepass-filter-kits ; linear variable edgepass:
  https://www.thorlabs.com/linear-variable-edgepass-filters

### 3.9 Polarizers & waveplates

**Film polarizers** — family https://www.thorlabs.com/economy-film-polarizers-with-windows :
- "Polarizing film between two AR-coated N-BK7 windows; designed for 400–700, 600–1100, or
  1050–1700 nm; three sizes Ø1/2", Ø1", Ø2"; **polarization efficiency in excess of 99%**;
  output polarization marked with a line on the side."
- **LPVISE100-A** = "Ø1" Linear Polarizer with N-BK7 Windows, 400–700 nm" (the brief's part —
  still Active): https://www.thorlabs.com/item/lpvise100-a
- LPNIRE100-B (600–1100 nm); sheet form LPVISE2X2 (2"×2" dichroic film, no windows, for
  cutting).
- Nanoparticle film polarizers (newer line): LPVIS100-MP2 (Ø25 mm SM1-mounted, 550–1500 nm),
  LPVIS050-MP2, LPNIR100-MP2 (650–2000), LPVISC100-MP2 (510–800):
  https://www.thorlabs.com/nanoparticle-linear-film-polarizer
- Wire-grid polarizers on glass: WP25M-VIS (420–700 nm), WP25M-UB1 (300 nm–3.2 µm):
  https://www.thorlabs.com/wire-grid-polarizers-on-glass-substrates

**Crystal (Glan) polarizers** — family https://www.thorlabs.com/glan-laser-calcite-polarizers :
- "Designed for high-power laser applications; **extinction ratio of 100,000:1**; four
  AR-coated options."
- **GL10-A**: mounted Glan-Laser calcite polarizer, Ø10 mm clear aperture, ARC 350–700 nm
  (https://www.thorlabs.com/item/gl10-a ); GL10 (uncoated), GL10-B (650–1050).
- Alpha-BBO variants for UV: GLB10 (SLAR MgF2, 210–450 nm), GLB10-UV (220–370 nm).
- Calcite is temperature-sensitive (cracks on thermal shock — family page warning).
- The brief's "TP series" doesn't exist; Glan = GL series.

**Waveplates** — families https://www.thorlabs.com/mounted-zero-order-half-wave-plates and
https://www.thorlabs.com/mounted-quartz-zero-order-achromatic-wave-plates :
- Zero-order HWP (WPH10M-532 etc.): "compound zero-order operation achieved by using two
  multi-order plates" (fast axis of one aligned with slow axis of other, etched SS spacer
  ring); **retardance accuracy < λ/300**, **beam deviation < 10 arcsec**, surface quality
  20-10 scratch-dig; AR coatings for design wavelengths 266–2020 nm; housing engraved with
  **fast-axis line**, design wavelength; SM05 or SM1 mounts; Ø1/2" or Ø1" optics.
  (https://www.thorlabs.com/item/wph10m-532 — Ø1" zero-order HWP, SM1, 532 nm.)
- Achromatic quartz QWP/HWP (AQWP10M-580, AHWp10M-580/980, AHWp05M-980): "flat retardance over
  broad wavelength ranges, low reflectance and beam deviation; Ø10 mm or Ø22.6 mm clear
  aperture"; ranges 260–410, 350–850, 400–800, 690–1200, 1100–2000 nm.
  (https://www.thorlabs.com/item/aqwp10m-580 )
- Polymer LCP achromatic waveplates (450–700 / 450–750 / 700–1300 / 1200–2000 nm) and
  superachromatic (310–1100, 600–2700 nm): family page
  https://www.thorlabs.com/choosing-a-wave-plate (selection guide, §4).
- Retardance spec for the game: λ/4 = 90°, λ/2 = 180° at design λ; zero-order = exact.

### 3.10 Prisms

**Equilateral dispersive prisms** — family https://www.thorlabs.com/equilateral-dispersive-prisms :
- "High refractive index, low Abbe Vd number for maximum dispersion; material: **F2, N-F2,
  N-SF11, CaF2, or ZnSe**; sizes 10–50 mm; typically used at the **minimum angle of deviation**
  (beam parallel to base, i≈r; near Brewster for p-pol)."
- PS852 (F2, 25 mm), PS853 (N-SF11, 25 mm), PS858 (N-F2, 20 mm), PS863 (CaF2, 25 mm)
  (https://www.thorlabs.com/item/ps852 , https://www.thorlabs.com/item/ps853 ).
- F2 transmission range 385 nm–2 µm (family page). "Create less stray light than gratings,
  eliminating higher-order problems."

**Right-angle prisms** — family https://www.thorlabs.com/right-angle-prisms :
- "Deviate beam or image by 90° or 180°; material N-BK7, UV fused silica, CaF2, or ZnSe;
  AR-coated versions available."
- PS605 (UVFS, L=3 mm), PS611 (UVFS, 25 mm), PS613 (UVFS, 60 mm); PS911 (N-BK7, 25 mm),
  PS913 (N-BK7, 60 mm) (https://www.thorlabs.com/item/ps605 , https://www.thorlabs.com/item/ps911 ).
- Knife-edge right-angle prism mirrors: https://www.thorlabs.com/knife-edge-right-angle-prism-mirrors
- Penta prism PS934 (60 mm, 42 mm CA); TIR retroreflector prisms:
  https://www.thorlabs.com/tir-retroreflector-prisms
- Polarizing prism mounts: SM1PM10 (SM1 lens-tube mount for 8/10 mm mounted polarizing prisms).
- **Rochon prisms**: RPM10 (MgF2, 1.5° beam separation), RPV10 (YVO4, 10.6°).
- **Wollaston prisms**: WP10-A/B (calcite, 20° separation, AR 350–700 / 650–1050),
  WP10 (uncoated calcite, 350 nm–2.3 µm), WPQ10 (quartz, 1° separation).
- Dispersion note for the game: equilateral prism spread ∝ dispersion (F2 < N-SF11 < …);
  minimum-deviation geometry is the drawable convention.

### 3.11 Beam dumps

Family: https://www.thorlabs.com/beam-blocks-and-traps ("Solutions for up to 500 W; essential
component for laser lab safety"):

| Part | Input | λ range | Max avg power | Notes |
|---|---|---|---|---|
| BT600(/M) | CW | 200 nm–3 µm | 80 W | trap, 30 mJ/cm² |
| BT610(/M) | CW & pulsed | 400 nm–2.5 µm | 30 W | trap |
| BT620(/M) | CW & pulsed | 1–12 µm | 50 W | trap |
| BTC30 | CW | 200 nm–3 µm | 5 W | compact trap |
| LB1(/M) | CW & pulsed | 400 nm–2 µm | 10 W | **block**, ships with TR3(/M) post |
| LB2(/M) | CW & pulsed | 1–12 µm | 80 W | block, M4 taps |
| LB2L(/M) | CW & pulsed | 1–12 µm | 500 W | liquid-cooled block |
| LB3L | — | — | 100 W | (family table) |

(https://www.thorlabs.com/item/lb1 , https://www.thorlabs.com/item/bt600_m )
- Also **UVFS prism beam attenuators** ATT30(/M): 29–34 dB, 50 W (AR 245–400) / 200 W
  (uncoated 200 nm–2 µm), 1/4"-20 or M6 tap — a prism-stack "beam dump" for UV.
- Fixed-angle absorbers: the LB/BT series are the fixed-angle (45°-ish) absorbers; game draw =
  black angled block with a cavity, on a post or with taps.

### 3.12 Screens, diffusers, viewing cards

- **Post-mountable viewing screens** (the game's "screen"): family
  https://www.thorlabs.com/post-mountable-viewing-screens — "75 mm or 150 mm square plastic
  viewing screens; **8-32 (M4) tapped hole for post mounting**; front and back surface finishes
  are ideal for observing **interference fringes, spectra, and images**."
  - EDU-VS1(/M): 5.91"×5.91" (150 mm); EDU-VS2(/M): 2.95"×2.95" (75 mm)
    (https://www.thorlabs.com/item/edu-vs1_m , https://www.thorlabs.com/item/edu-vs2 ).
  - **No ceramic screens exist in the catalog** — polystyrene cards are the closest real part.
- **Detector/viewer cards** (IR viewing): VRC2 (VIS/IR 400–640 & 800–1700 nm), VRC5
  (IR 700–1400), VRC6S/H (MIR liquid-crystal 1.5–>13.2 µm); infrared viewers VWR1B/2B/3B
  (350–1300/1700/2000 nm) — cards you sweep across a beam to see where it hits.
- **Ground-glass diffusers**: family https://www.thorlabs.com/unmounted-n-bk7-ground-glass-diffusers
  — "120, 220, 600, and 1500 grit polishes; polished for greater uniformity than sand blasting;
  round and square." DG10-120/220/600/1500 (Ø1" unmounted N-BK7); SM1-mounted DG10-…-MD;
  gold-coated reflective DG10-1500-M01.
  (https://www.thorlabs.com/item/dg10-1500 )
- **Frosted alignment disks**: DG10-1500-H1 (Ø1" frosted glass with Ø1 mm hole), SM1-mounted
  DG10-1500-H1-MD, Ø2" DG20-1500-H2 — the classic "beam passes through the hole = aligned" tool.
- **Magnified viewing screen system** SIVS (for Ø1–10 mm beams).
- **Laser safety screens** (aluminum, NOT for viewing): TPS4/5/6, magnetic TPSM1/2:
  https://www.thorlabs.com/aluminum-protective-screens
- Projection screens: none found as a distinct product; the polystyrene EDU-VS cards fill that
  role in Thorlabs' education line.

### 3.13 For later (not in the prototype, per brief)

- **Photodetectors**: S120C/S121C (Si photodiode power sensors, 400–1100 nm, 50 nW–50 mW /
  500 nW–500 mW), S122C (Ge, 700–1800), S120VC (UV-extended Si), S130C/S132C (slim sensors),
  S116C (compact). Power/energy meter consoles: PM100D (4" LCD), PM100D3 (touchscreen, BT),
  PM160T (thermal, 190 nm–10.6 µm).
  (https://www.thorlabs.com/item/s120c , https://www.thorlabs.com/item/pm100d )
- **Fiber couplers**: 1×2 SM TD1315R5A1 (1310/1550, 50:50, FC/APC), TD1315R2A1 (90:10),
  wideband TW560R5A1 (560±50 nm, 50:50); fiber collimators, patch cables, FiberBench.
- **Optical isolators**: free-space IO-3D-780-VLP (780 nm, Ø2.7 mm beam, 0.7 W), IO-5-780-VLP
  (Ø4.7 mm, 1.7 W), IOT-5-780-VLP (tandem), IO-3D-405-PBS (405 nm); fiber-coupled & IR lines.
  (https://www.thorlabs.com/item/io-3d-780-vlp )
- Others that could join later: motorized stages (M30XY, Kinesis), SLMs (video topic exists),
  galvos, beam profilers (BP209 scanning-slit), shearing interferometers (SI035…SI254),
  wavemeters, integrating spheres (4P3/4P4), autocorrelators.

---

## 4. Thorlabs learning-center resources (formulas & concepts)

Thorlabs' "Technical Resources / Insights" pages are server-rendered enough to scrape; formulas
are JPGs but the surrounding text + alt-text give the variables. Key pages:

### 4.1 Diffraction & gratings
- **Diffraction Gratings Tutorial**: https://www.thorlabs.com/diffraction-gratings-tutorial
  - Grating equation: a grating with spacing **d** deflects light at discrete angles **θm**
    depending on λ, where **m** is the order of principal maxima → `d·(sin θm ∓ sin θi) = mλ`
    (transmission: minus; reflection: plus when incident/diffracted beams are on opposite sides
    of the normal, per the page's sign convention).
  - **Blaze**: blazed (ruled/echelette) gratings concentrate efficiency in one order; blaze
    wavelength, groove spacing d, and **blaze angle θB** (angle between surface structure and
    surface parallel) are the three characteristics; specular reflection from a blazed facet
    occurs at the blaze geometry, not the surface normal; at θi = 0 the grating equation at
    twice the blaze angle applies; **Littrow configuration** (θi = γ) = peak efficiency, used
    in monochromators/spectrometers.
- Grating family pages (§3.7) carry efficiency/dispersion tables per part.
- **Fourier Optics Educational Kit** (EDU-FOP2(/M)): "understand the principles of Fourier
  optics using a **4f optical setup**; manipulate images of **14 chrome-on-glass
  microstructured patterns**" — https://www.thorlabs.com/fourier-optics-educational-kit
  (imperial/metric versions; manual included). This is the closest real product to the game's
  Fourier-plane gameplay.

### 4.2 Gaussian beams
- **Modified Thin-Lens Equation for Laser Light**:
  https://www.thorlabs.com/modified-thin-lens-equation-for-laser-light
  - For laser light, use the diffraction-aware (Gaussian/q-parameter) version of the thin-lens
    equation: object = input waist at distance s, image = output waist at s'; beam radius W(z)
    and wavefront radius R(z) referenced to the waist; Rayleigh range zR = distance from waist
    where radius grows by √2. (Standard form: 1/s' + … with zR terms; q-out via
    1/q' = 1/q − 1/f … the page's Eq. images are `equation_*.jpg`.)
- **Collimated Light's Non-Zero Beam Divergence**:
  https://www.thorlabs.com/collimated-lights-non-zero-beam-divergence
  - Broadband/extended source at focal distance f: full divergence angle **θ ~ d/f** (d = source
    diameter). Laser: output waist zR' depends on Wo, f, λ; "increasing the focal length, or
    decreasing the wavelength, increases zR' and decreases the overall output beam divergence."
- **Expanding a Collimated Beam's Diameter Reduces Beam Divergence**:
  https://www.thorlabs.com/expanding-a-collimated-beams-diameter-reduces-beam-divergence
  - Expander converts small-waist/high-divergence → large-waist/low-divergence; beam diameter
    still grows with distance due to diffraction.
- **Spatial Filters Tutorial**: https://www.thorlabs.com/spatial-filters-tutorial
  - Focused Gaussian → central spot + side fringes (noise); pinhole on axis cleans it.
  - **Diffraction-limited spot size at the 99% contour** formula (page's Eq. image): scales as
    λ·f/(π·r) style — page example: 650 nm, f = 13.86 mm (C560TM-B), r = 0.6 mm → spot ≈ 15 µm;
    **"the pinhole should be chosen so that it is approximately 30% larger than D"** (example →
    19.5 µm → recommend P20K).
  - **Beam expansion = f(output)/f(input)**; output plano-convex f chosen from the fringe-angle
    triangle (example: 2.48° → f ≈ 50 mm → LA1131-B).
  - Related: Pinhole Spatial Filter System https://www.thorlabs.com/pinhole-spatial-filter-system ,
    Fiber Coupling and Spatial Filter Systems https://www.thorlabs.com/fiber-coupling-and-spatial-filter-systems
- M² / beam quality: Complete M² Measurement Systems
  https://www.thorlabs.com/complete-m-measurement-systems ; MFD vs NA articles:
  https://www.thorlabs.com/mode-field-diameter-mfd-matters-when-coupling-into-single-mode-fibers ,
  https://www.thorlabs.com/numerical-aperture-is-not-a-good-parameter-for-single-mode-fibers
- **Lens Tutorial** (singlet vs achromat vs aspheric comparison, Table 1.1):
  https://www.thorlabs.com/lens-tutorial

### 4.3 Interference
- **Michelson Interferometer Educational Kit**:
  https://www.thorlabs.com/michelson-interferometer-educational-kit (kit + free educational
  materials; related: Quantum Eraser, Bomb Tester kits).
- **Fabry-Perot Interferometer Tutorial**:
  https://www.thorlabs.com/fabry-perot-interferometer-tutorial — resonance condition for a
  Gaussian-beam resonator ("all other wavelengths… destructively interfere").
- **Quantum Eraser Demonstration Kit**: https://www.thorlabs.com/quantum-eraser-demonstration-kit
- **Bomb Tester Demonstration Kit** (interaction-free measurement):
  https://www.thorlabs.com/bomb-tester-demonstration-kit
- **Quantum Cryptography Analogy Demonstration Kit** (polarization):
  https://www.thorlabs.com/quantum-cryptography-analogy-demonstration-kit
- Shearing interferometers (wavefront sensing): https://www.thorlabs.com/shearing-interferometers
- Fringe observation is exactly what the EDU-VS viewing screens are for (§3.12).

### 4.4 Polarization
- **Using the Poincaré Sphere to Represent the Polarization State**:
  https://www.thorlabs.com/using-the-poincare-sphere-to-represent-the-polarization-state
  - States mapped by **azimuth ψ** (0…π, from S1 axis) and **ellipticity χ** (±π/4, from
    equator); radius = degree of polarization (1 = fully polarized).
  - **Stokes parameters**: `S1 = cos(2χ)·cos(2ψ)`, `S2 = cos(2χ)·sin(2ψ)`, `S3 = sin(2χ)`.
  - Equator = linear, poles = circular, rest = elliptical; any two states connect by a single
    arc (spherical trig → predict state after a polarizing element).
- **Choosing a Wave Plate**: https://www.thorlabs.com/choosing-a-wave-plate
  - Retardance families: zero-order, multi-order, **zero-order achromatic** (3-element
    precision), **superachromatic**; LCP polymer vs quartz (quartz: higher surface quality,
    retardance accuracy, smaller beam deviation, higher damage threshold).
  - Ranges: LCP ZOA 450–700 nm; precision LCP 450–750/700–1300/1200–2000; quartz achromatic
    260–410/350–850/400–800/690–1200/1100–2000; superachromatic 310–1100 & 600–2700 nm.
- **Polarizing Plate Beamsplitters** (Brewster geometry, hard-coated):
  https://www.thorlabs.com/polarizing-plate-beamsplitters ; **Brewster Windows**:
  https://www.thorlabs.com/brewster-windows
- **Retroreflectors Lab Facts** (polarization change on retroreflection; sextant geometry,
  ~55° AOI per face): https://www.thorlabs.com/retroreflectors-lab-facts
- **Measure the Faraday Effect / Verdet Constant** (magneto-optical rotation lab):
  https://www.thorlabs.com/measure-the-faraday-effect-and-calculate-the-verdet-constant-of-a-sample
- Polarimeter systems (Stokes measurement): https://www.thorlabs.com/polarimeter-systems-with-high-dynamic-range

### 4.5 Tables, handling, videos
- **Optical Tables Tutorial**: https://www.thorlabs.com/optical-tables-tutorial — why honeycomb
  sandwich (rigid, flat, light), resonance >100 Hz vs 4–100 Hz ambient, isolation systems,
  Nexus cross-section (top skin/bottom skin/side trim/side panels/honeycomb core).
- **Optics Handling and Care Tutorial**: https://www.thorlabs.com/optics-handling-and-care-tutorial
- **Photonics Lab Instructional Videos**: https://www.thorlabs.com/photonics-lab-instructional-videos
  — "How to Align a Laser"; polarizer axis alignment; "Create Circularly Polarized Light Using
  a QWP"; "Distinguish the Fast and Slow Axes of a QWP"; polarimeter/Stokes build; Brewster's
  angle; waveplate retardance via wavelength tuning; polarization change on metal mirror
  reflection; shear-plate collimation; laser speckle for focus; spatial light modulator phase
  calibration; isolator alignment; "Tips for Bolting Post Holders to Optical Tables";
  "Mounting your Optomech: Bases, Post Holders, and Posts".
- Optical Spectrum Analyzer Tutorials (resolution/Rayleigh-criterion context):
  https://www.thorlabs.com/optical-spectrum-analyzer-tutorials

---

## 5. Visual notes for the artist/builder (top-down)

General surface language (from family pages + product photos):
- **Breadboard**: matte **black anodized** aluminum — *not* shiny, *not* brushed-bright. The
  hole grid reads as a field of small dark circles (through-holes) at 1" pitch with a 0.5"
  margin; corner/center **counterbores** read as slightly larger, shallow recesses (often with
  a hex-socket screw in them when mounted). Metric boards: identical but 25 mm pitch.
  Honeycomb/Nexus boards: same black top skin, thicker edge showing the steel core at the
  sides. Unanodized boards: bare gray aluminum, precision-ground (slight sheen), same holes.
  Reference photos: https://www.thorlabs.com/item/mb12 (image
  https://media.thorlabs.com/globalassets/items/m/mb/mb1/mb12/0020.webp ),
  https://www.thorlabs.com/item/b6090a , https://www.thorlabs.com/item/mb3030u_m .
- Everything metal is **black anodized aluminum** except posts (stainless = bright/gray or
  black-oxide) and optic faces (silver/metallic or coated-glass tint).

Per-part top-down reads (footprints are real dimensions from §2–3):
- **Laser module (CPS)**: Ø11 mm (≈0.43") black cylinder, ~1.5" long, colored aperture dot at
  the front, phono-jack cable stub at the back; from above = small rounded rectangle/circle.
  HeNe (HNL): long tube (~6–9") with a power supply box + key switch; reads as a long capsule.
- **Post (TR…)**: Ø12.7 mm circle; bright steel or black-oxide; often hidden inside a holder.
- **Post holder (PH1…)**: ~0.6"×0.6" block with a Ø1/2" bore and a round knurled thumbscrew
  head on one side; post circle inside the bore.
- **Lens tube (SM1L…)**: Ø25.4 mm (1") black cylinder; from above = circle with a thin ring
  (retaining ring SM1RR) and the optic inside (lens = subtle glassy circle; mirror = bright
  disc). Lengths 0.3"/0.5"/1.0" barely change the top view.
- **Mirror mount (KM100)**: round/oval black base ~1.5–2" across with the mirror ring held by
  two adjuster screws on one side; mirror face = circle with a bright rim. KM200 = Ø2" version,
  bigger. Polaris = squarer, 3 adjusters.
- **Rotation stage (PR01)**: round body (~2") with a vernier ring around the rotating platform
  and a micrometer drum sticking out radially; payload platform on top.
- **Iris (SM1D12)**: Ø1" cylinder like a lens tube, with a small lever (or ring) on the side;
  tiny dark aperture circle in the center; graduated version has tick marks on the ring.
- **Pinhole (P…K)**: Ø1" (or Ø1/2") aluminum cylinder, tiny dark hole center; kit versions in
  a holder.
- **Slit (S…K / SD…K)**: Ø1" cylinder with a thin bright slit line across the center (fixed),
  or two parallel lines (double); VA100 = bigger body + micrometer drum.
- **Grating (GR/GH)**: 25 mm square (or 12.7 mm) plate, **ruled side shows a faint rainbow /
  subtle linear sheen**; mounted in KM100C (square kinematic) or via adapter in a round mount.
- **ND filter (NE…)**: Ø25 mm gray-tinted glass in a black SM1 ring; darker = higher OD.
  Variable ND (NDC-50C): Ø50 mm with a rotation ring + OD scale.
- **Colored glass filter (FGL…)**: Ø25 mm glass in the characteristic color (GG = green-ish
  longpass, OG = orange, RG = red) — the color IS the part number.
- **Film polarizer (LPVISE100-A)**: Ø1" in a black ring with an engraved **axis line** on the
  side; from above you see the line = transmission axis. Glan (GL10): longer crystal block in
  a mount with a side port (the rejected beam exits sideways — drawable as a faint secondary
  ray).
- **Waveplate (WPH10M-532)**: Ø1" in a black SM1 ring, engraved fast-axis line + "λ/2 @ 532"
  text; quartz shows a faint birefringent tint.
- **Equilateral prism (PS852…)**: triangle from above (60° apex), glassy; dispersion = a small
  fan of colored lines leaving the prism. Right-angle prism: right triangle.
- **Beam dump (LB1/BT600)**: black angled block (45° face) with a cavity; on a post (LB1 ships
  with TR3 post) or with M4 taps; from above = rectangle with a dark angled slot.
- **Viewing screen (EDU-VS)**: white square (75/150 mm) on a post via M4 hole; beam hit =
  glowing dot; fringes/spectrum visible as colored streaks.
- **Diffuser (DG10)**: Ø1" frosted-glass circle (matte white-ish); alignment disk version has
  a Ø1 mm clear hole in the center.
- **BS cube (BS013)**: 1" glass cube from above = square with a diagonal line (the internal
  coating); two output beams at 90°. PBS cube: same square, but only the S-pol component
  reflects — drawable as one beam splitting by polarization.
- **Lens (AC254/ACL-style)**: Ø1" or Ø2" glass circle in a black ring (mounted) or bare
  (unmounted); aspherics in 303-SS cells read as a knurled ring.
- **Beamsplitter plate**: thin rectangle at 45° in a mount; from above = thin line splitting
  the beam.

Image URLs for reference (all `https://media.thorlabs.com/globalassets/items/...`):
- Breadboard MB12: `.../m/mb/mb1/mb12/0020.webp`
- KM100: `.../k/km/km1/km100/6628.webp`
- PR01: `.../p/pr/pr0/pr01/6586.webp`
- SM1D12 iris: `.../s/sm/sm1/sm1d12/0077.webp`
- P50K pinhole: `.../p/p5/p50/p50k/ttn236915.webp`
- VA100 slit: `.../v/va/va1/va100/12127.webp`
- GR25-1205: `.../g/gr/gr2/gr25-1205/11755.webp`
- GH13-12V: `.../g/gh/gh1/gh13-12v/11777.webp`
- NE20A-A: `.../n/ne/ne2/ne20a-a/20651.webp`
- WPH10M-532: `.../w/wp/wph/wph10m-532/19479.webp`
- LPVISE100-A: `.../l/lp/lpv/lpvise100-a/19079.webp`
- GL10-A: `.../g/gl/gl1/gl10-a/0016.webp`
- PS852 prism: `.../p/ps/ps8/ps852/4232.webp`
- LB1 beam block: `.../l/lb/lb1/lb1/0179.webp`
- DG10-1500: `.../d/dg/dg1/dg10-1500/11941.webp`
- CPS532: `.../c/cp/cps/cps532/22442.webp`
- HNL020LB: `.../h/hn/hnl/hnl020lb/ttn129225.webp`
- TR75_M post: `.../t/tr/tr7/tr75_m/0332.webp`
- PH1 holder: `.../p/ph/ph1/ph1/0489.webp`
- SM1L05 tube: `.../s/sm/sm1/sm1l05/0370.webp`
- BS013 cube: `.../b/bs/bs0/bs013/3618.webp`
- PBS251: `.../p/pb/pbs/pbs251/19034.webp`
- AC254-050-A: `.../a/ac/ac2/ac254-050-a/20526.webp`
- PF1011-P01 mirror: `.../p/pf/pf1/pf1011-p01/ttn045203.webp`
- TPS5 safety screen: `.../t/tp/tps/tps5/21580.webp`
- NDC-50C-4M: `.../n/nd/ndc/ndc-50c-4m/10656.webp`
- FGL515: `.../f/fg/fgl/fgl515/13394.webp`
- (Full list for 77 parts in `/tmp/opencode/tlproducts.json` → `images[0].url`.)

---

## 6. Renames / discontinuations cheat-sheet (legacy → current)

| Brief's part | Status | Current equivalent |
|---|---|---|
| MB2525.4-C | **discontinued** (0 hits) | solid-aluminum family MB4…MB18xx / MB…_M (§1.1) |
| MB4722.6M | **discontinued** (0 hits) | same family; metric MB…_M |
| B24 series | renamed | "Nexus" / Optimized Damping 60 mm family; B2436F still sold (§1.4) |
| BB01-E01 | renamed | BB1-E01 (Ø1" broadband dielectric 350–400 nm) (§3.2) |
| PF05-01-M01 | legacy naming | PF05-03-P01 (Ø1/2" protected silver) / PF0511-P01 (Zerodur) (§3.2) |
| CCM1-BS018 | gone | CCM1-BS013/014/015/019…BS024 (§3.3) |
| ACL2516-U-50M / ACL1208-U | **discontinued** | molded-glass aspherics C230TMD/C240TMD/C330TMD/A375TM/A240TM; AL2520 for spatial filters (§3.4) |
| AC508-254-A / AC100-150-A | wrong prefix | AC254-050-A / AC254-100-A / AC254-200-A (Ø1") (§3.4) |
| LCP050-A / LCP082-A | wrong prefix | LC1054-A / LC1715-A (plano-concave) (§3.4) |
| LM10 filter mount | gone | CFS1 sliding filter mount, FFM1, SM1-compatible fixed mounts (§2.8/3.8) |
| GIS0520-B beam expander | gone | GBE02-A/GBE03-A/GBE05-A Galilean expanders (§3.13 note) |
| IO-300 isolator | legacy | IO-3D-780-VLP / IO-5-780-VLP / IOT-5-780-VLP (§3.13) |
| FV1-3035-A coupler | legacy | TD1315R5A1 / TW560R5A1 1×2 couplers (§3.13) |
| FS20C shutter | legacy | SH05R/SH1 optical beam shutters + SC30 controller (§3.13 note) |
| MPL laser series | **discontinued** (0 hits) | CPS / LDM / DPSS modules, HNL HeNe (§3.1) |
| HR gold-ruled gratings | **discontinued** | GR series ruled (bare Al; gold = custom overcoat) (§3.7) |
| TP Glan polarizers | wrong prefix | GL10-A / GLB10 Glan-Laser (§3.9) |
| FG(VIS10) | Schott name, not Thorlabs | FGL/GG/OG/RG colored-glass series (§3.8) |
| ceramic viewing cards | not sold | EDU-VS1/2 polystyrene viewing screens; DG ground glass (§3.12) |
| multi-slit | not sold | double slits SD…; custom mask as game-only part (§3.6) |

---

## 7. Suggested game-catalog cut (starter set, all real parts)

- Bench: MB12-style black anodized board, 1" grid (§1.1).
- Source: CPS635 (635 nm, 4.5 mW) + HNL050LB (HeNe 632.8, 5 mW) as the "classic" option (§3.1).
- Mounting: TR75 post + PH1 holder; SM1L05 tube; KM100 mirror mount (§2).
- Optics: PF10-03-P01 silver mirror, BB1-E01 dielectric mirror, BS013 50:50 cube, PBS251 cube,
  AC254-050-A achromat, C330TMD aspheric, LC1715-A plano-concave (§3.2–3.4).
- Apertures: SM1D12 iris, P50K pinhole, S50K slit, SD50K3 double slit, VA100 adjustable slit (§3.5–3.6).
- Dispersion: GR25-1205 (1200/mm, 500 nm blaze), GH25-12V (holographic 1200/mm), PS853 equilateral prism (§3.7, 3.10).
- Filtering: NE20A-A (OD 2), NDC-50C-4M (variable), FGL515 (OG515), FGL645 (RG645 red) (§3.8).
- Polarization: LPVISE100-A film polarizer, GL10-A Glan, WPH10M-532 λ/2, AQWP10M-580 QWP (§3.9).
- Ending: LB1 beam block, EDU-VS1 viewing screen, DG10-1500 diffuser (§3.11–3.12).

That's ~20 draw-able parts covering every experiment the door titles hint at (diffraction,
interference, polarization, imaging), each with a real Thorlabs part number, URL, and spec to
quote in an in-game tooltip.
