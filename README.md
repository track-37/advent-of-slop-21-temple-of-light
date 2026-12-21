# Temple of light

Day 21 of [Advent of AI Slop](https://advent-of-slop.quesma.com) (21 December 2026, the winter
solstice — the shortest day of the year): a top-down 2D optical breadboard you can build on.
A fixed laser sits in the top-left corner with a tunable wavelength (380–1100 nm) and power; you
place lenses, mirrors, beamsplitters, slits, gratings, prisms, filters, screens and a holographic
plate anywhere on a 1/4-20 bench, rotate them, lock them, and watch real ray optics, scalar
diffraction and coherent interference play out.

Play: <https://track-37.github.io/advent-of-slop-21-temple-of-light/>

## What is here

- `index.html`, `src/main.ts`: the page.
- `src/state.ts`: bench geometry (640 × 420 mm, 1/4-20 holes on a 25.4 mm grid), camera, laser.
- `src/optics/trace.ts`: the coherent ray tracer — mirrors, thin lenses with quadratic phase,
  cube beamsplitters (split on the internal coating diagonal), gratings into transverse-k orders,
  prisms with Sellmeier dispersion and TIR, slits/pinholes/apertures, ND/colour filters, Malus
  polarizers, a Foucault rotating mirror, and a holographic plate that records and reconstructs.
- `src/optics/fields.ts`: the scalar field engine — screens sum ray contributions as complex
  fields (interference), apertures expand into analytic Fraunhofer patterns (sinc², double-slit
  array factor, Airy via a J1 series), the coherence envelope |γ| washes fringes out as the path
  difference grows, linear → tone-map → gamma-2.2 pipeline.
- `src/render/*`: the brushed-aluminium (or black-anodised) plate, schematic top-down part
  drawings, additive beam glow, wavelength→RGB (Bruton, with IR/UV false colours).
- `src/experiments.ts`: five loadable presets with physics info cards.
- `research/`: the three research documents this build was grounded in (see Sources).

## Controls

- Drag a part to move it (Snap locks it to holes); drag the ring handle to rotate; `L` locks,
  `Del` removes, `Esc` deselects.
- Drag empty bench to pan; wheel / pinch to zoom; the wood bar holds the laser switch, power,
  wavelength, coherence and zoom.
- **Experiments** loads a preset rig; the inspector shows a magnified live screen view, and the
  rotating mirror opens a Foucault eyepiece with a reticle and c readout.

## The five presets

1. **Young's double slit** — 250 µm separation, fringes at d·sinθ = mλ inside the sinc² envelope.
2. **Michelson interferometer** — two arms recombined on one screen point; tilt fringes spaced
   λ/(2α); the coherence slider shows |γ| decay.
3. **Gabor holography** — reference + object wave recorded as |R+O|² fringes on the plate;
   Develop reconstructs virtual and conjugate images (local grating vector f = (sinθR−sinθO)/λ).
4. **Speed of light (Foucault)** — rotating mirror, 4Dω/c deflection, board scaled 1 mm = 13.4 m
   so the bench reproduces Fizeau's 8.6 km; eyepiece reticle reads y and computes c.
5. **4f spatial filter** — lens, pinhole at the shared focal plane, lens; the Fourier-plane
   filter and its blocking.

## Sources

The page makes no network calls; everything is procedural. The build was grounded in three
research documents (committed under `research/`), which cite their own sources:

- `research/day21-physics.md` — implementation physics: ABCD/Gaussian q (Kogelnik & Li 1966),
  Fraunhofer/Fresnel and the Fresnel number (Goodman), grating equation and scalar blaze
  (Richardson Handbook, RP Photonics), Fresnel coefficients and Stokes relations (Hecht), Jones
  calculus and Malus (Saleh & Teich), Sellmeier coefficients for N-BK7 and fused silica (Schott;
  Malitson 1965), coherence lengths (Sam's Laser FAQ; Mandel & Wolf), Gabor 1948 and
  Leith–Upatnieks 1962, Fizeau/Foucault derivations (UW Phys 331A handout, PASCO OS-9262),
  tone-mapping and Dan Bruton wavelength→RGB.
- `research/day21-thorlabs-hardware.md` — the parts catalog and bench facts from Thorlabs
  (breadboard hole grid and 1/4-20 thread, S-series slits 5–500 µm and SD40K3 double slits as
  real parts, grating families, cube BS coatings, current product numbering).
- `research/day21-ui.md` — the iPhone-era skeuomorphic design system (steel/brass/leather/wood
  tokens, glass buttons, LCDs, switches), breadboard visual language, and sandbox-UX patterns.

Individual pages worth knowing: Thorlabs breadboards and optics
(https://www.thorlabs.com), RP Photonics encyclopedia (https://www.rp-photonics.com),
Dan Bruton's wavelength→RGB (https://www.physics.sfasu.edu/astro/color/spectra.html).

## How it was made

Built with OpenCode (agent harness) on Claude Qwen 4-class models, in five pushed rounds:
skeleton + geometric tracer → scalar field engine → experiments/holography/Foucault →
skeuomorphic chrome → preview and docs. Three research subagents ran in parallel for the
Thorlabs catalog, the physics reference and the UI design system.

Tokens, main session `ses_d6942515cffeXWbFYQc1LXFDZV`, as of the round-5 push:
1,679,056 in / 99,266 out / 119,235 reasoning / 24,798,695 cache-read.
Research subagents: Thorlabs `ses_d693d13e0ffeq5rQdrDQpENbAe`
(135,705 / 62,489 / 32,006 / 13,582,925), physics `ses_d693d13dfffeKROhFZEEh4VEMT`
(105,960 / 20,680 / 49,502 / 960,059), UI `ses_d693d13dbffesOwp6JhdvtNXbS`
(110,802 / 15,769 / 25,171 / 1,056,110).

## Known simplifications (prototype honesty)

- One principal ray per beam with a Gaussian envelope; diffraction patterns come from analytic
  Fraunhofer expansions at apertures rather than a full field FFT, so very dense fringe stacks
  alias in the magnified view.
- Polarization is Malus-only (no Jones waveplate retardance yet); the waveplate part is
  transparent.
- Single wavelength per laser; no white-light spectra (the prism dispersion is per-λ correct but
  there is no broadband source to disperse).
- The hologram uses the local-grating (paraxial) reconstruction model, not an FFT of the
  recorded plate.

## Building it

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```