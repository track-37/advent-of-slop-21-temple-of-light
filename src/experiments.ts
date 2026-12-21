import { addPart, aimLaser, type AppState } from './state';

/**
 * Loadable preset rigs. Each setup() clears the bench (keeping the fixed
 * laser), aims it, and places the parts at verified coordinates. The info
 * card quotes the physics each rig demonstrates, with its classic source.
 */
export interface Experiment {
  id: string;
  title: string;
  see: string;
  physics: string;
  setup: (st: AppState) => void;
}

function clear(st: AppState): void {
  st.parts = st.parts.filter((p) => p.kind === 'laser');
  st.selectedId = null;
}

/** Preset parts start locked: bodies cannot be dragged off the rig by a
 * stray touch (rotation stays available on the ring handle). */
function lockAll(st: AppState): void {
  for (const p of st.parts) {
    if (p.kind !== 'laser') p.locked = true;
  }
}

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'doubleslit',
    title: "Young's double slit",
    see:
      'One laser, two slits 250 µm apart, a screen 200 mm away. The inspector\'s screen view shows the interference fringes inside the single-slit envelope; drag the slit separation and watch the fringe spacing change.',
    physics:
      'Fringe maxima at d·sinθ = mλ, modulated by the single-slit envelope I ∝ sinc²(πa·sinθ/λ): at 632.8 nm, 250 µm separation and a 200 mm throw the fringes sit 0.51 mm apart. Young 1804; Hecht, Optics ch. 10.',
    setup: (st) => {
      clear(st);
      aimLaser(st, 0);
      st.laser.lambda = 632.8;
      const s = addPart(st, 'doubleSlit', 300, 56, 0);
      s.params.width = 50;
      s.params.separation = 250;
      const sc = addPart(st, 'screen', 500, 56, Math.PI);
      sc.params.size = 120;
      lockAll(st);
      st.selectedId = sc.id;
    },
  },
  {
    id: 'michelson',
    title: 'Michelson interferometer',
    see:
      'A 50/50 cube splits the beam into two arms; two mirrors return them to the same point on the screen. The arms are tilted a fraction of a milliradian apart, so the screen view shows straight tilt fringes. Nudge a mirror and count fringes; raise the coherence slider and watch them wash out as the path difference grows.',
    physics:
      'I = I₁ + I₂ + 2√(I₁I₂)·|γ(OPD/c)|·cos(2π·OPD/λ + φ₀), OPD = 2ΔL; tilt fringes are spaced λ/(2α). A multimode HeNe keeps |γ| ≈ 1 over 10–30 cm (Sam\'s Laser FAQ); beyond that the fringes vanish. Michelson 1887; Mandel & Wolf, Optical Coherence.',
    setup: (st) => {
      clear(st);
      aimLaser(st, Math.PI / 4);
      st.laser.lambda = 632.8;
      addPart(st, 'beamsplitter', 250, 250, Math.PI / 4);
      addPart(st, 'mirror', 391, 391, Math.PI / 4 + 0.0004);
      addPart(st, 'mirror', 391, 109, -Math.PI / 4 - 0.0002);
      const sc = addPart(st, 'screen', 130, 370, -Math.PI / 4);
      lockAll(st);
      st.selectedId = sc.id;
    },
  },
  {
    id: 'hologram',
    title: 'Gabor holography',
    see:
      'The cube sends the reference beam straight to the plate while a pinhole scatterer throws the object wave onto it too — the plate exposure shows the fringe shimmer. Press Develop, and the reference beam reconstructing through the plate fans out from where the object point was: a virtual image, plus a conjugate spot on the second screen.',
    physics:
      'Recording: I = |R+O|² = |R|² + |O|² + R*O + RO*; the cross terms carry the object phase. Fringe frequency f = (sinθR − sinθO)/λ. Reconstruction with R diffracts into the object wavefront (virtual image) and its conjugate (real image). Gabor, Nature 161, 777 (1948); Leith–Upatnieks, JOSA 52, 1123 (1962).',
    setup: (st) => {
      clear(st);
      aimLaser(st, 0);
      st.laser.lambda = 632.8;
      addPart(st, 'beamsplitter', 140, 56, 0);
      const ap = addPart(st, 'aperture', 250, 56, 0);
      ap.params.diameter = 1;
      ap.params.scatter = 1;
      const pl = addPart(st, 'plate', 400, 56, Math.PI);
      pl.params.size = 100;
      pl.params.ox = 0;
      pl.params.oy = 200;
      pl.params.rx = 0;
      pl.params.developed = 0;
      addPart(st, 'screen', 600, 56, Math.PI).params.size = 60;
      lockAll(st);
      st.selectedId = pl.id;
    },
  },
  {
    id: 'speedoflight',
    title: 'Speed of light (Foucault)',
    see:
      'A rotating mirror sends the beam 4 km down-bench to a fixed mirror; on the way back the mirror has turned, and the returning beam misses by 4Dω/c. Select the rotating mirror for the eyepiece: spin it until the spot lands on the reticle, read the displacement, and the bench computes c.',
    physics:
      'Deflection 2ΔΘ = 4Dω/c; screen displacement y = L·4Dω/c, so c = 4DωL/y. This bench scales 1 mm = 13.4 m of folded path, reproducing Fizeau\'s 8.6 km on 640 mm. Foucault 1862 (c = 298,000 km/s); Michelson–Pease–Pearson 1935 (299,774 km/s).',
    setup: (st) => {
      clear(st);
      aimLaser(st, 0);
      st.laser.lambda = 632.8;
      const rm = addPart(st, 'rotmirror', 350, 56, -Math.PI / 4);
      rm.params.omega = 594;
      rm.params.spin = -1;
      addPart(st, 'mirror', 350, 356, -Math.PI / 2);
      const sc = addPart(st, 'screen', 250, 76, Math.PI / 2);
      sc.params.size = 60;
      lockAll(st);
      st.selectedId = rm.id;
    },
  },
  {
    id: 'fourf',
    title: '4f spatial filter',
    see:
      'Lens → pinhole at the shared focal plane → lens. The pinhole is the Fourier plane: it passes the centre of the beam and clips everything else. Tilt the laser and watch the spot die when it walks off the pinhole; the second lens re-forms what survives.',
    physics:
      'A lens performs an optical Fourier transform: at its back focal plane the field is FT of the aperture field; a pinhole there is a low-pass spatial filter; the second lens inverse-transforms the filtered spectrum. Goodman, Introduction to Fourier Optics ch. 6–8.',
    setup: (st) => {
      clear(st);
      aimLaser(st, 0);
      st.laser.lambda = 632.8;
      const l1 = addPart(st, 'lensPCX', 156, 56, 0);
      l1.params.f = 50;
      const ap = addPart(st, 'aperture', 206, 56, 0);
      ap.params.diameter = 0.8;
      const l2 = addPart(st, 'lensPCX', 256, 56, 0);
      l2.params.f = 50;
      addPart(st, 'screen', 356, 56, Math.PI).params.size = 80;
      lockAll(st);
      st.selectedId = ap.id;
    },
  },
];