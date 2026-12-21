# Day 21 — "Temple of Light": implementation physics reference

Research notes for the hybrid optical-breadboard engine (geometric ray tracing + scalar
diffraction + coherent field superposition, HTML canvas). Every formula below is written
so it can be coded literally; symbols are defined at first use. Verified against the
sources listed per section and in §13.

---

## 0. Conventions and constants (read first)

**Time/phase convention.** Fields are `E ∝ exp(i(k·r − ωt))` (physics convention).
With this convention a Gaussian beam has `1/q = 1/R − iλ/(πw²)`. If you switch to the
engineering `exp(+iωt)` convention, flip every `i → −i`; nothing else changes. The game
only needs internal consistency — pick one and never mix.

**Units.** Work in **metres and seconds internally**; render in pixels. Keep λ in metres
(`632.8e-9`), not nm, inside physics functions. Angles in radians; convert to degrees
only for UI.

**Constants.**

| Symbol | Value | Note |
|---|---|---|
| `c` | 299 792 458 m/s | exact (SI definition) |
| `h` | 6.62607015×10⁻³⁴ J·s | exact |
| λ (HeNe red) | 632.8 nm (in air ≈ 632.99 nm in vacuum; use 632.8) | |
| λ (diode red) | 650 nm | |
| λ (green) | 532 nm | |
| λ (violet/blue) | 405 nm | |
| n (N-BK7, 589 nm) | 1.5168 | Sellmeier below |
| n (fused silica, 589 nm) | 1.4585 | Sellmeier below |
| n (air) | 1.00028 ≈ 1.0 | treat as 1.0 |
| 1 eV | 1.602176634×10⁻¹⁹ J | |
| visible range | 380–780 nm | Bruton ramp limits |

**Sign/geometry conventions for the breadboard.**
- Angles from a surface normal: positive counter-clockwise (or "toward +x side"); state
  the convention once in code comments.
- ABCD matrices act on ray vectors `(y, θ)` (height, angle) or on the complex `q`
  parameter; matrices multiply **right-to-left in propagation order**:
  `M_total = M_N · … · M_2 · M_1` for light that meets `M_1` first.
- Distances `d > 0` in the direction of propagation.

---

## 1. Propagation & lenses (ABCD matrices, Gaussian beams)

### Governing physics
Paraxial optics: every element is a 2×2 matrix acting on the ray vector `(y, θ)`
(`y` = height above axis, `θ` = ray angle). A **Gaussian beam** is fully described by one
complex number `q(z)` (the complex radius of curvature); it obeys the same ABCD law as a
ray, which is why the engine can trace beams and rays with one matrix pipeline.

### Matrices (propagation order left-to-right = multiply on the left)

| Element | Matrix | Notes |
|---|---|---|
| Free space, distance `d` | `[[1, d], [0, 1]]` | `d > 0` along propagation |
| Thin lens, focal length `f` | `[[1, 0], [−1/f, 1]]` | `f > 0` converging |
| Curved mirror, radius `R` | `[[1, 0], [−2/R, 1]]` | `R > 0` concave toward incoming light |
| Flat mirror | `[[1, 0], [0, 1]]` | (or fold the axis instead) |
| Spherical refracting surface | `[[1, 0], [(n₁−n₂)/(R·n₂), n₁/n₂]]` | `R > 0` if center on outgoing side |

`R` = radius of curvature of the mirror/surface; `n₁, n₂` = refractive indices before/after.

### Gaussian beam: the q-parameter

Definitions (waist radius `w₀`, wavelength `λ`, Rayleigh range `z_R = π w₀²/λ`):

```
w(z)   = w₀ · sqrt(1 + (z/z_R)²)          beam 1/e² (field) radius at z
R(z)   = z · (1 + (z_R/z)²)              radius of curvature of wavefronts
1/q(z) = 1/R(z) − i·λ/(π·w(z)²)          complex beam parameter
q(z)   = z + i·z_R                       (waist at z = 0)
θ      = λ/(π·w₀)                        far-field half-divergence (radians)
```

**ABCD law for q:** for a system with matrix `[[A,B],[C,D]]`,

```
q₂ = (A·q₁ + B) / (C·q₁ + D)
```

Immediately after a thin lens `f`: `1/q₂ = 1/q₁ − 1/f`.

**Why beams diverge:** a beam confined to a finite transverse extent necessarily spreads
by diffraction; the Gaussian is the minimum-spread mode, with the invariant product
`w₀·θ = λ/π` (the beam-parameter product — same form as an uncertainty relation). A
1 mm-waist HeNe at 632.8 nm has θ ≈ 0.2 mrad; a 10 µm waist has θ ≈ 20 mrad.

### Implementation notes (2D canvas)

- Store each beam as `{ q: complex, λ, I₀, Jones: (Ex, Ey) }`. Propagate by multiplying
  the element matrix into the beam's accumulated matrix, or apply the q-law element by
  element. Track `q` as a JS object `{re, im}` or two floats.
- **Find waists downstream:** a waist sits where `Re(1/q) = 0` (R = ∞). Scan along the
  axis or solve analytically between elements. There: `w = sqrt(−λ/(π·Im(1/q)))`.
- **Draw the beam envelope** (the "hyperbolic waist"): sample `z` from the waist outward,
  plot the two curves `±w(z)` about the axis — it is a hyperbola with throat `w₀`,
  asymptotes `±θ·z` (draw the asymptotes as faint dashed lines; they are the "ray cone").
  Also draw `z_R` as a tick (the beam is `√2·w₀` there; power density halves on axis).
- Phase fronts `R(z)` can be drawn as circular arcs centered at the center of curvature
  (distance `R(z)` from the beam) — optional, pretty, cheap.
- Multi-element systems: compose matrices once per beam path; recompute only when the
  player moves an element (dirty flag), not per frame.
- Edge case: `q₁ = ∞` (plane wave) → `q₂ = B/D`... handle by working with `1/q`
  (always finite except at a focus of a geometric system; clamp `|1/q|` to avoid div-by-0).

### Citations
- H. Kogelnik & T. Li, "Laser Beams and Resonators," *Applied Optics* **5**, 1550 (1966)
  — the original q-parameter/ABCD paper. doi:10.1364/AO.5.001550.
- A. E. Siegman, *Lasers*, University Science Books (1986) — ch. 15–16 (Gaussian modes,
  ABCD law).
- Saleh & Teich, *Fundamentals of Photonics*, 2nd ed., Wiley (2007) — ch. 8 (Gaussian beams).
- Born & Wolf, *Principles of Optics*, 7th ed., CUP (1999) — §5.3 (ABCD), ch. V.

---

## 2. Apertures & diffraction (Fraunhofer, Fresnel, Fresnel number)

### Governing physics
Scalar (Kirchhoff) diffraction. In the **Fraunhofer (far-field)** regime the complex
amplitude on a screen is the **2D Fourier transform of the aperture field**:

```
E(x, y) ∝ FT{ E₀(x′, y′) }( f_x = x/(λL), f_y = y/(λL) )     (far field, distance L)
```

where `L` is aperture→screen distance and `x/(λL) = sinθ_x/λ` is the spatial frequency
 conjugate to the observation angle.

### Standard patterns (1D/2D, per wavelength)

**Single slit**, width `a`, illumination amplitude `E₀` (uniform):

```
I(θ) = I₀ · sinc²( (π a / λ) · sinθ ),    sinc(u) ≡ sin(u)/u
```

Minima at `a·sinθ = mλ` (m = ±1, ±2, …). First minimum: `sinθ₁ = λ/a`.

**Rectangular aperture** `a × b` (separable):

```
I(θ_x, θ_y) = I₀ · sinc²(π a sinθ_x/λ) · sinc²(π b sinθ_y/λ)
```

**Circular aperture** (diameter `D`) — Airy pattern:

```
I(θ) = I₀ · [ 2·J₁(x)/x ]²,    x = (π D / λ)·sinθ
```

`J₁` = Bessel function of the first kind, order 1. First dark ring at `x = 3.8317`,
i.e. **`sinθ = 1.22·λ/D`** (Rayleigh criterion). On a screen at distance `L`, the first
dark-ring radius is `r₁ = 1.22·λ·L/D`. FWHM of the Airy disk ≈ `1.028·λ/D` (angle);
83.8 % of the power lies inside the first dark ring.

**N-slit array** (slit width `a`, center spacing `d`, N slits):

```
I(θ) = I₀ · sinc²(π a sinθ/λ) · [ sin(Nψ/2) / (N·sin(ψ/2)) ]²,
ψ = (2π d / λ)·sinθ
```

Principal maxima at `d·sinθ = mλ`; each principal maximum has angular width
`≈ λ/(N·d·cosθ)` (narrower as N grows); secondary maxima between.

**Gaussian beam through a slit (closed form, no FFT needed).** Incident field
`E₀·exp(−x²/w₀²)` through slit `a`: far-field amplitude

```
E(f_x) ∝ w₀·√π·exp(−π²·w₀²·f_x²) · a·sinc(π·a·f_x),   f_x = sinθ/λ
```

(the product of the beam's Gaussian spectrum and the slit's sinc transform). This is the
right model when a *diverging laser beam* hits a slit — much better than assuming
collimated illumination.

### Fraunhofer vs Fresnel: the Fresnel number

```
N_F = a² / (λ·L)        a = aperture half-width (or radius), L = propagation distance
```

- `N_F ≫ 1` (say ≥ 4): Fraunhofer/far-field formulas above are accurate.
- `N_F ≲ 0.1`: near field — geometric shadow with Fresnel edge fringes; use Fresnel
  propagation (below).
- `0.1 < N_F < 4`: transition — use Fresnel propagation; the Fraunhofer formulas will be
  visibly wrong (pattern too narrow/wrong fringe spacing).

**Fresnel propagation, single-FFT method** (works at any distance):

```
E_L(x) = (e^{ikL} / (iλL)) · e^{ikx²/(2L)} · FT{ E₀(x′)·e^{ikx′²/(2L)} }( f_x = x/(λL) )
k = 2π/λ
```

### Implementation notes (rendering a screen)

- **Per-wavelength screen scan (1D slit):** for each screen pixel `x` on a screen at
  distance `L`: `θ = atan2(x, L)` (exact) or `sinθ ≈ x/L` (paraxial, faster); evaluate
  `I(x)`; convert to RGB via §12; accumulate in **linear** light space; tone-map + gamma
  at the end (§11). Do one pass per wavelength (laser = 1 wavelength; white light = 5–9
  samples weighted by the source spectrum).
- **2D apertures:** build the aperture field on a grid (supersample ≥ 2× the pixel pitch
  at edges, or use analytic sub-pixel coverage for crisp slit edges), then take a 2D FFT
  with **zero-padding to 2–4×** the grid (otherwise the pattern aliases and the DC/low-f
  region is wrong). Map FFT bin `(fx, fy)` → screen `(x, y) = (λL·fx, λL·fy)`. This
  literally implements Fraunhofer diffraction and handles *any* aperture shape (slits,
  dots, gratings-as-2D, text cutouts) with one code path.
- **Ray-bundle → screen:** when a traced ray bundle hits an aperture element, hand the
  bundle's footprint (position, width, incident field) to the diffraction renderer
  instead of continuing geometric rays; the screen element then owns its pixels.
- **Coherence:** diffraction patterns assume the illumination is coherent across the
  aperture. If the source has finite transverse coherence (e.g. a real laser with
  wavefront aberrations, or an extended source), convolve the pattern with the source's
  angular spectrum — usually skippable in a game, but mention it if players stack
  apertures.
- **Performance:** precompute patterns for static apertures; only recompute when the
  aperture or illumination changes. FFT of 256²–512² grids is sub-millisecond.

### Citations
- J. W. Goodman, *Introduction to Fourier Optics*, 3rd ed., Roberts & Co. (2005) — ch. 4–6
  (Fresnel/Fraunhofer, single-FFT method, spatial filtering).
- Hecht, *Optics*, 5th ed., Pearson (2017) — ch. 10 (diffraction), incl. Airy pattern and
  resolution.
- Born & Wolf, *Principles of Optics*, 7th ed. (1999) — ch. VIII (diffraction theory),
  ch. XI? (Fresnel number discussion).
- G. B. Airy, 1835, "On the intensity of light in the neighbourhood of the focus…"
  (first Airy pattern; see Hecht ch. 10 for history).
- Fresnel number: any graduate optics text (e.g. Saleh & Teich §7.2); definition
  `N_F = a²/(λL)`.

---

## 3. Diffraction gratings

### Governing physics
A periodic surface relief (groove spacing `d`, groove density `G = 1/d` in lines/mm)
imparts a periodic transverse phase/amplitude modulation; outgoing beams ("orders")
obey the grating equation.

### Grating equation

```
d·(sin θ_m − sin θ_i) = m·λ
```

- `d` = groove spacing (m); `θ_i` = incidence angle from grating normal; `θ_m` =
  direction of order `m`; `m` = 0, ±1, ±2, … (signed, same convention as §0).
- **Number of orders:** `|sin θ_m| ≤ 1` ⟹ `m_max = floor( d·(1 + |sin θ_i|)/λ )` at
  normal incidence `m_max = floor(d/λ) = floor(G·λ)`. Example: 600 lines/mm at 633 nm:
  `d = 1.667 µm`, `d/λ = 2.63` → orders `0, ±1, ±2` (5 beams). 1200 lines/mm → orders
  up to ±5 at 633 nm.
- **Littrow mounting** (order `m` returns along the incident beam, `θ_m = −θ_i`… with the
  signed convention above `θ_m = θ_i` means retro): `2·d·sinθ = m·λ`. Used for laser
  tuning (grating as cavity mirror).

### Blaze and scalar efficiency
A **blazed** grating has sawtooth grooves; the facet is tilted so that specular reflection
off the facet lands in the desired order at the **blaze wavelength** `λ_B`.

**Blaze angle convention (important — two conventions exist):**
- Modern catalogs (Thorlabs, Richardson tables, RP Photonics): `θ_B` measured from the
  **grating normal**. Families (Richardson Gratings Handbook): very low `< 5°`, low
  `5–10°`, medium `10–18°`, high `22–38°`, very high `> 38°`; echelles `> 45°`
  (R2 echelle = 63.4°, R5 = 78.7°, R = tan θ_B).
- Some older sources measure from the **grating plane** (complement). Always check.

**Littrow blaze condition:** `m·λ_B = 2·d·sin θ_B` (θ_B from normal). Example: 1200
lines/mm (`d = 833.3 nm`) blazed at 500 nm in order 1: `sin θ_B = 500/(2·833.3) = 0.30`
→ `θ_B ≈ 17.5°`.

**Scalar blaze envelope (what to code):** the efficiency of order `m` is the single-groove
diffraction envelope times the order's interference factor. Scalar approximation:

```
η_m(λ, θ) ≈ η_peak · sinc²[ (π·w_g/λ)·(sin θ_m − sin θ_blaze) ]
```

- `w_g` = effective groove width (a free parameter; typical `0.3–0.7·d`, or
  `w_g = d·cos θ_B` for a sawtooth).
- `θ_blaze` = direction satisfying the blaze condition for order `m` (the envelope peaks
  there).
- `η_peak` = peak efficiency: ruled aluminium-coated gratings 60–85 % near Littrow;
  holographic (ion-etched) 50–70 % (up to ~90 % for premium dielectric/coated types);
  unblazed sinusoidal amplitude gratings only ~6 % per ±1 order (12.5 % total into ±1);
  0/π binary phase gratings ~10 % per ±1 order (20 % total), zero order extinct.

### Resolving power

```
R = λ/Δλ = m·N,    N = (illuminated grating width) × (grooves/mm)
```

Example: 50 mm wide, 1200 lines/mm → `N = 60 000`; first order → `R = 60 000`, so at
600 nm `Δλ ≈ 0.01 nm`.

### Typical specs (for the game's item catalogue)

| Type | Groove density | Blaze/golden λ | Notes |
|---|---|---|---|
| Ruled, spectrometer | 600–3600 lines/mm | 300–1000 nm (e.g. "blazed at 500 nm") | θ_B ≈ 10–25°, η_peak 60–85 % |
| Holographic | 600–3600 lines/mm | 250–1100 nm | lower stray light, η 50–70 % |
| Echelle | 31.6–1200 lines/mm | — | θ_B 63.4° (R2) etc., used at high incidence, orders 10–100 |
| Transmission (volume) | 600–1200 lines/mm | — | dielectric, η up to >95 %, polarization-sensitive |

### Implementation notes
- For each order `m` with `|sin θ_i + mλ/d| ≤ 1`: draw a ray at `θ_m`, intensity
  `I_in·η_m(λ)` from the blaze envelope. Orders that would require `|sinθ| > 1` simply
  don't exist — this is how you show "why not more orders at longer λ".
- White light through a grating: loop wavelengths (§11/§12), each order fans out into a
  spectrum; order `m` at `θ_m(λ)` — note orders overlap at high `m` (free spectral range
  `Δλ_FSR = λ/m`).
- Rotating the grating rotates all orders (except m=0 stays at the specular... with the
  signed convention, m=0 is `θ_0 = θ_i` only if you define it that way — in the
  reflection geometry m=0 is the mirror direction `−θ_i`; pick one convention and stick
  to it; the formula `d(sinθ_m − sinθ_i) = mλ` with θ measured from the normal and
  *both angles on the same side* is what most textbooks use for transmission gratings —
  for reflection gratings use `d(sinθ_m + sinθ_i) = mλ` with θ_i, θ_m on opposite sides
  of the normal. **Recommendation for the game:** use the signed single-convention form
  `sinθ_m = sinθ_i + mλ/d` for everything (transmission-like); it's self-consistent and
  matches RP Photonics' figure.)
- Show `R = mN` as a HUD number when the player widens the beam on the grating.

### Citations
- Richardson Gratings Handbook (Milton Roy), chapters 2 & 9 — grating equation, blaze
  angle families, efficiency curves. PDF: diverdi.colostate.edu/C431/experiments/time%20domain%20fluorescence/diffraction%20gratings/Richardson%20Gratings%20Handbook.pdf
- RP Photonics Encyclopedia, "Diffraction gratings" (Paschotta), doi:10.61835/5ch —
  grating equation, Littrow, resolving power `Δλ/λ ~ 1/(mN)`, echelles.
  https://www.rp-photonics.com/diffraction_gratings.html
- E. G. Loewen & E. Popov, *Diffraction Gratings and Applications*, Marcel Dekker (1997).
- M. C. Hutley, *Diffraction Gratings*, Academic Press (1982).
- A. A. Michelson, "The ruling and performance of a ten-inch diffraction grating,"
  *PNAS* 1 (1915) — classic ruled-grating reference.

---

## 4. Beamsplitters

### Governing physics
A beamsplitter divides an incoming beam into two arms using partial reflection/refraction
at a dielectric interface (cube: a coating on the 45° diagonal; plate: a partially
reflecting sheet).

### Fresnel coefficients (dielectric interface, n₁ → n₂)

```
sin θ_t = (n₁/n₂)·sin θ_i                      (Snell)
r_s = (n₁·cos θ_i − n₂·cos θ_t)/(n₁·cos θ_i + n₂·cos θ_t)     R_s = |r_s|²
r_p = (n₂·cos θ_i − n₁·cos θ_t)/(n₂·cos θ_i + n₁·cos θ_t)     R_p = |r_p|²
T   = 1 − R   (lossless; for power entering medium 2 include the n·cosθ factor)
```

`θ_i, θ_t` = incidence/refraction angles from the normal; s = polarization ⊥ plane of
incidence, p = ∥.

**Key numbers:**
- Normal incidence, air→N-BK7 (n = 1.5168): `R = ((n₁−n₂)/(n₁+n₂))² = 4.2 %` per surface.
- Bare glass–air interface at 45°: `R_s ≈ 9.6 %`, `R_p ≈ 0.9 %` (strong polarization
  splitting — this is why real cube BS coatings are engineered, not bare glass).
- Brewster angle air→BK7: `θ_B = arctan(n₂/n₁) = 56.6°`, where `R_p = 0`.
- A **50/50 cube** has a coating on the diagonal designed for `R ≈ T ≈ 0.5` for both
  polarizations at 45° (real units: R = 47–53 %, with some s/p residual splitting).

### Extra optical path through a cube (why it matters)
Light in a cube BS traverses glass: each arm passes through roughly half the cube
diagonal. Consequences:
1. **Optical path length** added: `OPL = n·(geometric glass path)` ≈ `1.5·(a/√2·…)` —
   for interferometry this is a *real* OPD that must be included in the phase budget
   (§8). For a source with coherence length shorter than the glass path (white light,
   `L_c ~ µm`), fringes vanish unless the glass is compensated.
2. **Cube vs plate:** in a Michelson with a *cube* BS both arms pass through equal glass
   thickness → no compensator needed. With a *plate* BS the transmitted arm passes the
   substrate twice while the reflected arm passes it once → a **compensating plate** of
   equal thickness must be inserted in the other arm.
3. At 45° the beam also walks off-axis laterally and acquires slight astigmatism —
   ignore in a 2D game, mention in tooltips.

### Implementation notes
- Model a BS as: input beam → two output beams with amplitudes `√R·E` and `√T·E`, and
  **track the relative phase**: for a symmetric lossless BS the reflected and transmitted
  outputs are π out of phase (Stokes relations). In a Michelson this is the difference
  between getting dark fringes dark or bright — get it right or fringes invert.
  Simplest correct rule: `E_refl = i·√R·E_in`, `E_trans = √T·E_in` (one π/2-ish factor;
  what matters is that the *combination* is consistent and energy conserving).
- Render: two rays at 90° (cube) with widths/intensities `√R·w`, `√T·w`; brightness ∝
  intensity. Show R/T in the inspector; let the player swap 50/50 ↔ 70/30 ↔ 90/10.
- Fresnel at arbitrary incidence (for "why does the split ratio change when I tilt the
  plate BS"): use the r_s/r_p formulas above with the actual θ_i.

### Citations
- Hecht, *Optics*, 5th ed. (2017) — ch. 4 (Fresnel equations), beamsplitter discussion.
- Born & Wolf, *Principles of Optics*, 7th ed. (1999) — ch. II? (Fresnel), ch. IX?
  (interferometry/compensation).
- A. Stokes, 1849 (Stokes relations / beam-splitter phase rules) — see Hecht history notes.
- Thorlabs "Cube Beamsplitter" tutorial pages (practical R/T, coating specs).

---

## 5. Polarization

### Governing physics
Light is a transverse EM wave; in the paraxial/top-down view the E-field lives in the
plane perpendicular to propagation. Represent each beam's polarization as a **Jones
vector** `(E_x, E_y)` (complex amplitudes of two orthogonal transverse components).

### Laws and matrices

**Malus' law** (ideal polarizer at angle θ to the input polarization):

```
I_out = I_in · cos²θ
```

(θ = angle between input polarization azimuth and polarizer transmission axis; for
*unpolarized* input, I_out = I_in/2 regardless of θ.)

**Linear polarizer** at angle θ (transmission axis):

```
P(θ) = [ [cos²θ,  sinθ·cosθ],
         [sinθ·cosθ,  sin²θ] ]
```

**Waveplate** (birefringent crystal, fast axis at θ, retardance Γ):

```
Γ = 2π·Δn·d/λ        Δn = n_slow − n_fast,  d = crystal thickness
W(θ, Γ) = R(θ) · [ [1, 0], [0, e^{−iΓ}] ] · R(−θ)
R(θ) = [ [cosθ, −sinθ], [sinθ, cosθ] ]
```

- λ/4 plate (QWP): `Γ = π/2` → converts linear-at-45° ↔ circular.
- λ/2 plate (HWP): `Γ = π` → rotates linear polarization by `2θ` (θ = plate angle).
- Example: quartz at 589 nm, `Δn ≈ 0.0091` → true zero-order QWP thickness
  `d = λ/(4Δn) ≈ 16 µm` (fragile; real QWPs are multi-plate or on substrates).

**Jones vectors:** linear at ψ: `(cosψ, sinψ)`; right circular: `(1, −i)/√2`; left:
`(1, +i)/√2`; elliptical: general `(a·e^{iφa}, b·e^{iφb})`.

### Representing polarization in a top-down 2D view
The beam travels *in* the screen plane, so its polarization plane contains the screen
normal (out-of-screen axis). Practical glyphs:

1. **Intensity cue:** beam brightness ∝ `|E_x|² + |E_y|²` after every element (this is
   Malus' law made visible — the player *sees* cos²θ as dimming).
2. **Glyph on the beam:** at a point along the beam, draw the polarization state in the
   plane perpendicular to the beam. That plane has one in-screen axis (drawn horizontally
   across the beam) and one out-of-screen axis (drawn as a short vertical/depth axis with
   a pseudo-3D projection, or marked with ⊙/⊗):
   - Linear: a line segment across the beam, tilted by the in-plane projection of the
     polarization azimuth; purely out-of-plane polarization → ⊙/⊗ symbol.
   - Elliptical/circular: an ellipse with semi-axes `|E_x|, |E_y|` in that plane; animate
     a dot orbiting it (direction = handedness). Circular → circle with a rotating dot.
3. **Analyzer-pair demo:** two polarizers; show `I = I₀·cos²θ₁·cos²(θ₂−θ₁)` as the
   transmitted brightness, with the glyph rotating to θ₁ after the first plate.
4. Optional "polarization rose" HUD: small 2D plot of the E-field tip locus (the
   polarization ellipse) in the transverse plane — unambiguous and easy to read.

### Implementation notes
- Jones calculus is 2×2 complex matrix × 2-vector; trivial to code. Compose element
  matrices along the path; intensity = `|E|²`.
- For *partially* polarized or depolarized light you'd need Mueller/Stokes matrices —
  out of scope; keep everything fully polarized (lasers are).
- Waveplate retardance is wavelength-dependent (`Γ ∝ 1/λ`): a QWP for 633 nm is *not* a
  QWP for 532 nm — nice teaching moment, free with this formulation.

### Citations
- Hecht, *Optics*, 5th ed. (2017) — ch. 11? (polarization), Jones calculus appendix.
- Saleh & Teich, *Fundamentals of Photonics*, 2nd ed. (2007) — ch. 3 (polarization,
  Jones matrices, waveplates).
- E. L. Malus, 1809 (law of cos² — see Hecht history section).
- R. M. A. Azzam & N. M. Bashara, *Ellipsometry and Polarized Light*, North-Holland
  (1977) — the Jones/Mueller bible.

---

## 6. Prisms

### Governing physics
Refraction at each face (Snell), total internal reflection (TIR), and dispersion
(n depends on λ).

### Formulas

**Snell's law** at each interface:

```
n₁·sin θ₁ = n₂·sin θ₂
```

**Deviation through a prism** of apex angle `A` (ray in air, monochromatic):

```
δ = θ_i + θ_e − A        (θ_i incidence, θ_e exit angle)
At minimum deviation (symmetric pass, θ_i = θ_e):
    n = sin((A + δ_min)/2) / sin(A/2)
    δ_min = 2·arcsin( n·sin(A/2) ) − A
```

**Total internal reflection** (n₁ > n₂):

```
θ_c = arcsin(n₂/n₁)      TIR for θ_i > θ_c
```

N-BK7→air: `θ_c = arcsin(1/1.5168) = 41.3°`. Fused silica→air: `θ_c = 43.2°`.
(45-45-90 prism: 45° > 41.3° → TIR works. 60° prism with normal entry: second face at
60° > 41.3° → TIR.)

**Sellmeier equation** (dispersion), λ in **µm**:

```
n²(λ) = 1 + B₁·λ²/(λ² − C₁) + B₂·λ²/(λ² − C₂) + B₃·λ²/(λ² − C₃)
```

**N-BK7** (Schott; 0.4–2.32 µm; verified: n(589 nm) = 1.5167 ✓):

| B₁ | B₂ | B₃ | C₁ (µm²) | C₂ (µm²) | C₃ (µm²) |
|---|---|---|---|---|---|
| 1.03961212 | 0.231792344 | 1.01046945 | 0.00600069867 | 0.0200179144 | 103.560653 |

**Fused silica** (Malitson 1965; 0.21–3.71 µm, 20 °C; verified: n(589 nm) = 1.4584 ✓):

| B₁ | B₂ | B₃ | C₁ (µm²) | C₂ (µm²) | C₃ (µm²) |
|---|---|---|---|---|---|
| 0.6961663 | 0.4079426 | 0.8974794 | 0.0684043² = 0.004679 | 0.1162414² = 0.013512 | 9.896161² = 97.934 |

i.e. `n² − 1 = 0.6961663·λ²/(λ² − 0.0684043²) + 0.4079426·λ²/(λ² − 0.1162414²) +
0.8974794·λ²/(λ² − 9.896161²)`.

**Abbe numbers:** N-BK7 `V_d = 64.2`; fused silica `V ≈ 67.8` (silica disperses slightly
less).

### Dispersion of white light (60° prism, minimum deviation)
- N-BK7: `n_F(486 nm) = 1.5224`, `n_d(587.6) = 1.5168`, `n_C(656.3) = 1.5143`.
- `δ_min(486) ≈ 39.1°`, `δ_min(656) ≈ 38.4°` → angular spread **≈ 0.7°** across the
  visible at minimum deviation. Modest! For a dramatic spectrum fan, trace rays *away*
  from the symmetric configuration (deviation is more λ-sensitive off-minimum) or use
  larger apex angles / multi-prism (Pockels) trains.
- Monochromatic laser through a 60° N-BK7 prism at minimum deviation: δ ≈ 38.6°
  (fused silica: ≈ 33.6°).

### Implementation notes
- Trace per-wavelength: for white light, loop λ samples (or 3 RGB bands), each with its
  own `n(λ)` from Sellmeier, refract at each face with Snell, reflect (TIR check), and
  render each wavelength's ray in its §12 color. The fan emerges automatically.
- TIR check per face: `θ_i > θ_c` → reflect instead of refract; mark the face (glow) so
  players learn why 45-45-90 prisms redirect without mirrors.
- Minimum-deviation tool: let the player rotate the prism and watch δ(θ_i) dip to its
  minimum — the symmetric-pass condition `θ_i = θ_e` is visible and measurable.
- Sellmeier is cheap (3 flops); call it per ray per wavelength, no caching needed.

### Citations
- W. Sellmeier, 1871, *Ann. Phys. (Lpz.)* — original Sellmeier (see Wikipedia
  "Sellmeier equation": https://en.wikipedia.org/wiki/Sellmeier_equation).
- I. H. Malitson, "Interspecimen Comparison of the Refractive Index of Fused Silica,"
  *J. Opt. Soc. Am.* **55**, 1205 (1965). doi:10.1364/JOSA.55.001205.
  Data page: https://refractiveindex.info/?shelf=glass&book=fused_silica&page=Malitson
- Schott N-BK7 data (coefficients above): Advanced Optics N-BK7 technical data sheet,
  https://www.advancedoptics.com/N-BK7TechnicalDataSheet.pdf ; also
  https://refractiveindex.info/ (Polyanskiy, *Sci. Data* **11**, 94 (2024)).
- Hecht, *Optics*, 5th ed. (2017) — ch. 4 (Snell, TIR), prism deviation.

---

## 7. Filters

### Governing physics
Absorption (Beer–Lambert) and wavelength-selective colored glass.

### Formulas

**Beer–Lambert:**

```
I(d) = I₀·e^{−α·d}        α = absorption coefficient, d = thickness
T = I/I₀ = 10^{−OD}       OD = −log₁₀(T)   (optical density)
```

**Typical ND filter values:**

| OD | T |
|---|---|
| 0.1 | 79.4 % |
| 0.2 | 63.1 % |
| 0.3 | 50.1 % |
| 0.5 | 31.6 % |
| 1.0 | 10 % |
| 2.0 | 1 % |
| 3.0 | 0.1 % |
| 4.0 | 0.01 % |

**Colored glass (longpass/shortpass/bandpass):** model transmission as a smooth step
(logistic edge):

```
T(λ) = T_max / (1 + exp( (λ₅₀ − λ)/w ) )      longpass (T rises with λ)
```

`λ₅₀` = 50 % transmission point; `w` = edge width (~10–30 nm for good glass; steepness
is a spec). For shortpass, flip the sign. Bandpass = product of a longpass × shortpass.

**Reference passbands:**
- **Schott OG515** (yellow-orange longpass): `λ₅₀ ≈ 515–525 nm` at the 2 mm reference
  thickness (thicker glass shifts the edge red); blocks λ < 500 nm (OD ≳ 3 below ~480
  nm); T > 90 % above ~560 nm. Schott's color-glass numbering (OG/RG/BG families) is
  approximately the 50 % point at standard thickness — verify per datasheet.
- **RG series** (red longpass): RG630, RG665, RG715, RG780, RG830, RG850, RG900 —
  `λ₅₀` ≈ nominal number (nm).
- **"FG(VIS10)"**: not found in any public catalog (searched Schott/manufacturer
  databases and the web) — treat as a game-specific designation. If the design intends a
  red longpass, use `λ₅₀ ≈ 600–650 nm` and confirm with the designer.

### Implementation notes
- Store each filter as `{ type, λ50, width, Tmax, OD_block }` and evaluate `T(λ)` per
  wavelength sample; multiply into the beam's intensity (and, for coherence work, note
  that filters don't change polarization — unless you want thin-film s/p splitting,
  out of scope).
- ND filters: flat `T = 10^{−OD}` across all λ (metal/coated neutral NDs are flat to
  within a few % — fine for a game).
- Stacking: multiply transmissions (incoherent) — `T_total = Π T_i`.
- Show the filter's transmission curve in the inspector (a small 400–700 nm plot) —
  players learn OD and cut-on visually.

### Citations
- A. Beer, 1852, *Ann. Phys. (Lpz.)* — Beer's law; J. H. Lambert, *Photometria* (1760).
- Schott color-glass filter catalogs (OG/RG/BG/NG series passbands); Schott website
  product pages for exact curves.
- Measured OG-series transmission charts: ultravioletphotography.com forum thread
  "Filter Series :: 15 Yellow and Orange Longpass Filters" (2020),
  https://www.ultravioletphotography.com/content/index.php?/topic/3676-filter-series-15-yellow-and-orange-longpass-filters-transmission-charts/
- Hecht, *Optics* — absorption/Beer–Lambert discussion.

---

## 8. Interference & coherence (Michelson)

### Governing physics
Two coherent beams recombine; the field sum interferes. Path-length difference sets the
phase; source spectral width sets how long that phase stays meaningful (coherence).

### Michelson interferometer

```
OPD = 2·ΔL                      ΔL = mirror path difference (light passes twice)
phase φ = 2π·OPD/λ + φ₀
I = I₁ + I₂ + 2·√(I₁I₂)·|γ(τ)|·cos(2π·OPD/λ + φ₀)
visibility V = (I_max − I_min)/(I_max + I_min) = 2√(I₁I₂)·|γ|/(I₁+I₂)
```

`τ = OPD/c` = arrival-time difference; `γ(τ)` = complex degree of coherence (envelope).

- **Fringe count** for mirror displacement `d`: `N = 2d/λ` fringes pass.
- **Tilt fringes** (mirrors not parallel, relative tilt α rad): OPD varies linearly
  across the beam, `OPD(x) = 2ΔL + 2α·x` → straight fringes with spacing

```
Δx = λ/(2α)        fringes per mm = 2α/λ
```

  Example: α = 1 mrad, λ = 633 nm → Δx = 316 µm ≈ 3.2 fringes/mm.
- **Circular (Haidinger) fringes** when the two mirrors are exactly perpendicular but the
  source is extended / wavefronts curved: `OPD(r) ≈ 2ΔL + r²·κ/2` (κ = curvature
  mismatch) → concentric rings, radii `r_m² ∝ mλ`.
- **Coherence length:**

```
L_c ≈ c/Δν          (convention note: some texts use c/(πΔν) or the 1/e point of |γ|;
                     state your convention — the game can just use c/Δν)
```

  Lorentzian line (natural/laser): `|γ(τ)| = exp(−π·Δν·|τ|)`.
  Gaussian line: `|γ(τ)| = exp(−(π·Δν·τ)²/(4·ln2))` (Δν = FWHM).

**Typical coherence lengths:**

| Source | Δν / Δλ | L_c |
|---|---|---|
| White light | Δλ ≈ 300 nm @ 550 nm | ~1 µm (λ²/Δλ) |
| LED | Δλ ≈ 20–50 nm | ~10–50 µm |
| Multimode HeNe | Δν ≈ 1–3 GHz | **10–30 cm** |
| Single-frequency HeNe | Δν ~ 1 MHz–10 kHz | ~300 m – tens of km |
| FP laser diode (multimode) | mode spacing ~GHz | mm–cm; collapses at mode hops |
| ECDL / stabilized diode | < 1 MHz | km-scale |

(Multimode HeNe 10–30 cm: Sam's Laser FAQ & worldoflasers.com; mode-hop behavior:
diode-laser Michelson literature, e.g. *Am. J. Phys.* **90**, 373 (2022).)

### Implementation notes (rendering fringes)
- Screen pixels: `I(x,y) = I₁ + I₂ + 2√(I₁I₂)·|γ(OPD/c)|·cos(2π·OPD(x,y)/λ + φ₀)`.
  Compute OPD per pixel from geometry (tilt term linear in x, curvature term quadratic
  in r). Colorize with §12, tone-map with §11.
- **Coherence envelope is the teaching tool:** as the player increases ΔL, `|γ|` decays
  and fringes wash out — exactly the Michelson coherence demo. With white light
  (broadband), only |OPD| ≲ a few µm shows fringes, and the central fringe is white
  (all λ in phase at OPD = 0) with colored fringes either side — render by summing RGB
  bands, each with its own λ and its own γ.
- Two independent lasers: fringes only if their frequencies match to within ~1/L_c·…;
  otherwise the pattern beats at Δν (too fast to see → render as uniform). Model
  `φ₀(t) = 2π·Δν·t` if you want the beat.
- Performance: fringes are a per-pixel cos — fine at 256²–512²; for larger screens,
  render at half res and upscale (fringes are smooth).

### Citations
- A. A. Michelson, *Studies in Optics*, University of Chicago Press (1927) — collected
  interferometer papers.
- Hecht, *Optics*, 5th ed. (2017) — ch. 9 (interference, Michelson, coherence).
- Born & Wolf, *Principles of Optics*, 7th ed. (1999) — ch. X (interference), ch. X?
  (coherence theory).
- L. Mandel & E. Wolf, *Optical Coherence and Quantum Optics*, CUP (1995) — the
  coherence bible (γ(τ), visibility).
- Michelson lab manuals: Univ. of Sydney "Experiment 24: The Michelson Interferometer"
  (Zenodo); Jena ASP Michelson manual (asp.uni-jena.de) — tilt-fringe formula.
- Sam's Laser FAQ, "Helium-Neon Lasers" (coherence lengths),
  https://www.repairfaq.org/sam/laserhen.htm

---

## 9. Holography

### Governing physics
Gabor's principle (1948): record the *interference* of an object wave `O` and a
reference wave `R` on a plate; the recorded fringe pattern encodes both amplitude and
phase. Illuminating the plate with `R` again diffracts light into the original object
wavefront → a 3D image.

### Recording

```
I_record(x) = |R(x) + O(x)|² = |R|² + |O|² + R*·O + R·O*
```

The cross terms `R*O + RO*` carry the object's phase — that's the hologram.

**Fringe spatial frequency** (two plane waves at angles θ_R, θ_O from the plate normal,
in the plane of incidence):

```
f = (sin θ_R − sin θ_O)/λ        (lines per metre)
Symmetric beams (angle θ between them): f = 2·sin(θ/2)/λ
```

Example: θ_R = 30°, θ_O = 0°, λ = 633 nm → `f = 0.5/633 nm ≈ 790 lines/mm`. Real
silver-halide holographic plates resolve 600–3000 lines/mm; photopolymer (Bayfol HX)
several thousand. **Fringes are finer than game pixels** — see implementation.

### Reconstruction
Model the developed plate as amplitude transmittance `t(x) = t₀ + β·I_record(x)`
(linear recording). Illuminate with the reference `R`:

```
E_out = t·R = t₀·R  +  β·|R|²·O  +  β·R²·O*
        (direct)     (virtual image: original wavefront O)
                     (conjugate/real image: O*)
```

- **Virtual image:** appears *behind* the plate at the object's original position, seen
  by looking through the plate (wavefront `O` diverges from the object point).
- **Real (conjugate) image:** wavefront `O*` converges — it can be projected on a screen
  at the mirror-conjugate position.
- Off-axis geometry (Leith–Upatnieks 1962) separates the two images angularly from the
  direct beam; Gabor's in-line geometry suffers the twin-image overlap.

### Simulating a 2D "hologram" experiment (two methods)

**Method A — field/FFT (physically exact, matches the engine's diffraction core):**
1. Object = point scatterer(s) or a simple shape. Compute `O(x)` on the plate grid:
   spherical wave from each point, `O(x) = Σ_j a_j·exp(−i·k·r_j(x))/r_j`.
2. Reference `R(x) = A_R·exp(−i·k·x·sinθ_R)`.
3. Record: `I(x) = |R+O|²`; plate transmittance `t = t₀ + β·I`.
4. Reconstruct: `E = t·R`; propagate `E` to the screen with the §2 Fresnel/Fraunhofer
   FFT. The virtual image appears as a diverging wavefront from the object position;
   the conjugate as a converging one.
5. **Resolution caveat:** fringes at ~800 lines/mm can't be drawn on a canvas pixel
   grid. Compute `t(x)` on a fine internal grid (4–8× display res) and FFT there; or
   render the plate as an *analytic* fringe function (the interference term is a cos at
   frequency f — draw it as a shimmer/texture, not pixels), and only FFT the product.

**Method B — local-grating ray model (cheap, game-friendly, still physical):**
Each object point `j` imprints a *local grating* of frequency
`f_j = (sinθ_R − sinθ_Oj)/λ` at its plate position. Reconstruction = the reference beam
diffracted by these local gratings: order `m = +1` goes at `sinθ = sinθ_R + λ·f_j =
sinθ_Oj` → the ray appears to come from the object point (**virtual image**); order
`m = −1` goes at the conjugate angle (**real image**). So: for each object point, draw
the reconstructed ray fan at `θ_Oj` (diverging from the object position, seen through
the plate) and optionally the conjugate fan. This is exactly Method A's paraxial limit
and is trivial to render as rays/wavefront arcs.

### Implementation notes
- The plate element: show the recorded fringe pattern as a fine-line texture (or a
  "shimmer" whose spatial frequency encodes the beam-angle difference — players learn
  "bigger angle difference → finer fringes").
- Coherence matters: recording requires `L_c > |OPD|` between R and O paths — with a
  multimode HeNe (10–30 cm) the object must be close to the plate. Nice constraint to
  expose.
- Reconstruction wavelength: `λ_recon ≠ λ_record` scales the fringe frequencies →
  images shift/blur (chromatic holography). Free teaching moment.

### Citations
- D. Gabor, "A New Microscopic Principle," *Nature* **161**, 777 (1948).
  doi:10.1038/161777a0
- E. N. Leith & J. Upatnieks, "Reconstructed Wavefronts and Communication Theory,"
  *J. Opt. Soc. Am.* **52**(10), 1123–1130 (1962). doi:10.1364/JOSA.52.001123
- Wikipedia, "Physics of optical holography":
  https://en.wikipedia.org/wiki/Physics_of_optical_holography
- MIT OCW MAS.450 "Holographic Imaging" chapters (off-axis Leith–Upatnieks holograms,
  Platonic holograms): https://ocw.mit.edu/courses/mas-450-holographic-imaging-spring-2003/
- J. D. Briers & G. Leverenz (eds.) / Goodman ch. 7 (holography, Fourier optics).

---

## 10. Speed of light experiments ("time of light" preset)

### Fizeau toothed wheel (1849)

**Setup:** wheel with `N` teeth (and `N` gaps, alternating), rotating at `f` rev/s;
light passes through a gap, travels distance `D` to a mirror, returns.

**Derivation of the eclipse condition:** round-trip time `t = 2D/c`. During `t` the wheel
turns by `Δφ = 2π·f·t = 4πDf/c`. The first eclipse occurs when a tooth rotates into the
gap the light left through — i.e. after **half a pitch** `= π/N` (pitch = 2π/(2N)):

```
4πDf/c = π/N      ⟹      c = 4·N·D·f        (first eclipse)
```

Re-eclipses occur at odd multiples of `π/N`; full transmission returns at `2π/N`
(next gap). So eclipse frequencies: `f_k = (2k+1)·c/(4ND)`.

**Fizeau's numbers:** `D = 8632 m` (Suresnes ↔ Montmartre), `N = 720` teeth, first
eclipse at `f ≈ 12.6–12.7 rev/s` → `c = 4·720·8632·12.67 ≈ 3.15×10⁸ m/s` (his
published value: 3.15×10⁸ m/s, 1849).

**Game model:**
- Wheel: `N` teeth, angular position `φ(t) = 2πft`. Light pulse exits through gap `k`;
  on return at time `t = 2D/c`, check whether `φ(t)` lands on a tooth (blocked) or a gap
  (passes). Binary check is enough; add a smooth `T(φ)` (square wave, period `π/N`) if
  you want partial transmission.
- **Scaling problem:** at real Fizeau numbers the wheel spins at ~12.6 rev/s — visible!
  But that requires `D = 8.6 km`. On a breadboard, choose the board scale so that
  `f_eclipse = c/(4ND)` lands in 1–30 rev/s: e.g. `N = 720`, board distance unit such
  that `D_board = 8.6 km` equivalent (1 board-metre ≈ 8.6 km real) reproduces Fizeau's
  exact numbers. Or use fewer teeth and a "time-lens" slow-motion factor — the eclipse
  condition `c = 4NDf` is scale-invariant if `D` and `f` scale together (`f ∝ 1/D`).
- Readout: player varies `f` (or `D`) until the eclipse; game computes `c = 4NDf` and
  compares to 299 792 458 m/s.

### Foucault rotating mirror (1850/1862)

**Setup:** light hits a rotating mirror (angular velocity `ω` rad/s), travels distance
`D` to a fixed mirror, returns. During the round trip `t = 2D/c` the mirror turns by
`ΔΘ = ω·t`; the reflected beam is deflected by **twice** the mirror angle:

```
deflection  2ΔΘ = 2ω·(2D/c) = 4Dω/c
```

(A mirror rotating by angle α deflects its reflected beam by 2α — both the incident and
reflected angles change by α.)

**Screen displacement:** at a screen/eyepiece distance `L` (small angles):

```
y = L·tan(2ΔΘ) ≈ L·4Dω/c      ⟹      c = 4·D·ω·L / y
```

**Foucault's actual apparatus** imaged the returning spot through a lens; the full
formula (UW Phys 331A handout / PASCO OS-9262 manual) is

```
c = 4·A·D²·ω / ((D + B)·Δs′)
```

with `A`, `B` the lens-geometry distances and `Δs′` the measured image displacement
(PASCO: `A` = L1–L2 distance minus L1's 48 mm focal length; ω in rad/s; the manual uses
`c = 8πAD²(Rev/s_cw + Rev/s_ccw)/((D+B)(s′_cw − s′_ccw))` for both rotation directions).

**Historical numbers:** Foucault 1862: folded path ~20 m, mirror ~several hundred rev/s
(~800 rev/s per secondary sources), `c = 298 000 km/s` (*Compt. Rend.* **55**, 792
(1862)). Michelson–Pease–Pearson 1935 (rotating mirror, Mount Wilson):
`c = 299 774 ± 11 km/s` (*Astrophys. J.* **82**, 26 (1935)).

**Game model:**
- Rotating mirror drawn as a spinning segment; fixed mirror at distance `D`; returning
  beam deflected by `4Dω/c` — at realistic values this is tiny (D = 20 m, ω = 2π·800 →
  1.3×10⁻³ rad ≈ 0.08°), so render an **amplified eyepiece view**: a magnified
  micrometer/reticle where the spot displacement `y` is readable (PASCO-style), or a
  "path length" parameter larger than the visual layout (folded path).
- Player adjusts `ω` (slider) or `D` until the returning spot hits a reference mark /
  is centered; game reads `c = 4DωL/y`.
- Eclipse variant (optional): align the mirror so the returning beam enters the viewing
  slit — same math, binary readout.

### Citations
- H. Fizeau, 1849, *Comptes Rendus Acad. Sci. Paris* (first terrestrial c measurement;
  reported c ≈ 3.15×10⁸ m/s).
- L. Foucault, 1862, *Compt. Rend.* **55**, 792 (c = 298 000 km/s).
- A. A. Michelson, G. A. Pease & F. Pearson, *Astrophys. J.* **82**, 26 (1935)
  (c = 299 774 km/s).
- UW Phys 331A lab handout, "Measurement of Velocity of Light by the Method of Foucault"
  (full derivation, eqs. 1–8): https://courses.washington.edu/phys331/SoL/speed_of_light.pdf
- PASCO OS-9262 Speed of Light Apparatus manual (lens-geometry formula):
  https://cdn.pasco.com/product_document/Basic-Speed-of-Light-Apparatus-Manual-OS-9262.pdf

---

## 11. Screens & intensity rendering

### Mapping optical intensity → pixels
Physics is **linear** in intensity; displays are **gamma-encoded** (sRGB ≈ γ 2.2).
Never write linear values straight to the canvas.

Pipeline per screen element:

1. **Accumulate** contributions in a linear float buffer `I[p]` (one per pixel, or
   per-channel for color):
   - Ray/beam splat: `I[p] += I_ray·kernel(p − p_ray)` — kernel = nearest pixel (fast),
     or a small Gaussian (σ ≈ 0.5–1 px) for anti-aliased beams.
   - Beam footprints: rasterize the beam polygon with additive blending
     (`globalCompositeOperation = 'lighter'` on an offscreen canvas works, but float
     accumulation is more controllable — do the math in JS/typed arrays, blit once).
   - Interference/diffraction: sum **fields** (complex) within one coherent beam, then
     `I = |E|²`; sum **intensities** across independent beams (different lasers,
     different longitudinal modes).
2. **Tone-map** (compress dynamic range, avoid hard clipping):
   - Exponential/filmic: `T(I) = 1 − exp(−I/I_ref)` (smooth, never clips).
   - Reinhard: `T(I) = I/(I + I_ref)`.
   - Log (great for showing faint + bright together):
     `T(I) = log(1 + I/I₀) / log(1 + I_max/I₀)`.
   - Hard clip (only if you want "blown out" highlights): `T(I) = min(I/I_ref, 1)`.
   `I_ref` ≈ the intensity you want mapped to white (tune per scene; e.g. a single
   1 mW beam).
3. **Gamma-encode:** `byte = 255·clamp(T(I))^(1/2.2)`.
4. **Color:** per-wavelength contributions converted via §12 *before* tone-mapping
   (accumulate linear RGB, tone-map per channel or on luminance — per channel is fine).

### Practical notes
- Use `Float32Array` buffers per screen; clear + recompute only when inputs change
  (mirror moved, filter swapped) — not per frame.
- Saturation/clipping: with tone-mapping, "clipping" becomes a soft roll-off; show a
  "blown out" indicator if `I > 10·I_ref`.
- For interference patterns, render at the pattern's native scale (fringe spacing
  λ/(2α) can be sub-pixel at large tilt — clamp tilt or upscale the render).
- Screen elements own their pixels: the engine's ray tracer deposits "power into pixel
  (x,y)" via the splat; diffraction/interference elements overwrite with their computed
  pattern. Composite screens additively.

### Citations
- Reinhard tone-mapping: E. Reinhard et al., *ACM TOG* **20** (2001) (filmic curve
  origins: J. Turquin? — the "1−exp(−x)" curve is standard in computer graphics, e.g.
  Patanè "Direct Visualization of N-dimensional Data" / ground-glass method).
- sRGB/gamma: W3C/IEC sRGB standard; "gamma 2.2" is the display convention.
- (Game-internal synthesis; no single paper — this section is engineering guidance.)

---

## 12. Wavelength → RGB

### Dan Bruton's algorithm (the classic heuristic)
Piecewise-linear ramp over 380–780 nm (from Dan Bruton, "Approximate RGB values for
Visible Wavelengths", physics.sfasu.edu/astro/color/spectra.html, updated 1996 —
verified source code below):

```
For λ in nm:
  380–440:  R = −(λ−440)/60,  G = 0,          B = 1
  440–490:  R = 0,            G = (λ−440)/50, B = 1
  490–510:  R = 0,            G = 1,          B = −(λ−510)/20
  510–580:  R = (λ−510)/70,   G = 1,          B = 0
  580–645:  R = 1,            G = −(λ−645)/65,B = 0
  645–780:  R = 1,            G = 0,          B = 0

Intensity falloff near the vision limits:
  λ > 700:  S = 0.3 + 0.7·(780−λ)/80
  λ < 420:  S = 0.3 + 0.7·(λ−380)/40
  else:     S = 1

Output (Bruton used GAMMA = 0.80 in his demo; for a game, apply your own display gamma):
  R' = (S·R)^γ,  G' = (S·G)^γ,  B' = (S·B)^γ,  then ×255.
```

Notes:
- This is a *heuristic* ramp, not colorimetrically accurate (it ignores the real CIE
  color-matching functions). It's cheap, smooth, and "looks right" — perfect for a game.
- For better accuracy, integrate the CIE 1931 2° observer CMFs (CIE 15:2004) over the
  source spectrum; data files are published by colour-science.org. Use only if you need
  exact color mixing of broadband sources.

### Handling IR (> 750 nm) and UV (< 380 nm)
- **IR option 1 (false "deep red"):** extend the red ramp with a slow falloff to
  ~1100 nm, darkening: `R = 1·(1 − (λ−780)/320)`, G = B = 0 (λ ≤ 1100). Reads as
  "invisible heat glow".
- **IR option 2 (false color):** map 750–1400 nm to a perceptual ramp (e.g. black →
  dark red → orange → white, or a magma/inferno palette) so IR beams are visible but
  obviously "not real color". Toggle in settings.
- **UV (< 380 nm):** mirror the violet end with a false-color ramp (e.g. violet →
  electric blue → white), or show as faint violet with a "UV" label.
- Always keep a "physically correct" mode where λ outside 380–780 renders as black
  (invisible), so players learn the visible band is narrow.

### Citations
- Dan Bruton, "Approximate RGB values for Visible Wavelengths" (FORTRAN source, 1996):
  https://www.physics.sfasu.edu/astro/color/spectra.html
- CIE 15:2004, *Colorimetry*, 4th ed., International Commission on Illumination.
- colour-science.org — published CIE 1931 CMF data (for accurate conversions).
- "Wavelength to RGB" implementations: github.com/rsmith-nl/wavelength_to_rgb (Python,
  Bruton-based); Eureca "Bruton color mapping" (2025).

---

## 13. Master reference list

**Books**
- M. Born & E. Wolf, *Principles of Optics*, 7th ed., Cambridge Univ. Press (1999).
- E. Hecht, *Optics*, 5th ed., Pearson (2017).
- J. W. Goodman, *Introduction to Fourier Optics*, 3rd ed., Roberts & Co. (2005).
- B. E. A. Saleh & M. C. Teich, *Fundamentals of Photonics*, 2nd ed., Wiley (2007).
- A. E. Siegman, *Lasers*, University Science Books (1986).
- L. Mandel & E. Wolf, *Optical Coherence and Quantum Optics*, CUP (1995).
- R. M. A. Azzam & N. M. Bashara, *Ellipsometry and Polarized Light*, North-Holland (1977).
- E. G. Loewen & E. Popov, *Diffraction Gratings and Applications*, Marcel Dekker (1997).
- M. C. Hutley, *Diffraction Gratings*, Academic Press (1982).

**Papers / data (verified this session)**
- H. Kogelnik & T. Li, *Appl. Opt.* **5**, 1550 (1966). doi:10.1364/AO.5.001550
- I. H. Malitson, *JOSA* **55**, 1205 (1965). doi:10.1364/JOSA.55.001205
  (fused-silica Sellmeier: https://refractiveindex.info/?shelf=glass&book=fused_silica&page=Malitson)
- Schott N-BK7 Sellmeier coefficients: Advanced Optics data sheet,
  https://www.advancedoptics.com/N-BK7TechnicalDataSheet.pdf
- D. Gabor, *Nature* **161**, 777 (1948). doi:10.1038/161777a0
- E. N. Leith & J. Upatnieks, *JOSA* **52**(10), 1123 (1962). doi:10.1364/JOSA.52.001123
- Richardson Gratings Handbook (blaze-angle families, efficiency curves):
  https://diverdi.colostate.edu/C431/experiments/time%20domain%20fluorescence/diffraction%20gratings/Richardson%20Gratings%20Handbook.pdf
- RP Photonics, "Diffraction gratings". doi:10.61835/5ch
  https://www.rp-photonics.com/diffraction_gratings.html
- UW Phys 331A Foucault handout (derivation + history):
  https://courses.washington.edu/phys331/SoL/speed_of_light.pdf
- PASCO OS-9262 manual (Foucault lens formula):
  https://cdn.pasco.com/product_document/Basic-Speed-of-Light-Apparatus-Manual-OS-9262.pdf
- Dan Bruton wavelength→RGB: https://www.physics.sfasu.edu/astro/color/spectra.html
- HeNe coherence lengths (10–30 cm multimode): Sam's Laser FAQ
  https://www.repairfaq.org/sam/laserhen.htm ; *Am. J. Phys.* **90**, 373 (2022)
- OG-series filter measurements: ultravioletphotography.com forum (2020),
  https://www.ultravioletphotography.com/content/index.php?/topic/3676-filter-series-15-yellow-and-orange-longpass-filters-transmission-charts/
- Physics of optical holography: https://en.wikipedia.org/wiki/Physics_of_optical_holography
- MIT OCW MAS.450 Holographic Imaging: https://ocw.mit.edu/courses/mas-450-holographic-imaging-spring-2003/

**Open questions / caveats for the designer**
- "FG(VIS10)" is not a standard catalog designation — confirm intended passband with the
  designer (suggested: red longpass, λ₅₀ ≈ 600–650 nm).
- Schott color-glass numbering ≈ 50 % point at 2 mm reference thickness; exact λ₅₀ per
  part should come from the Schott datasheet if precision matters.
- Fizeau/Foucault presets need a board-scale/time-scale decision (§10) — the physics is
  scale-invariant, the *visibility* is not.
