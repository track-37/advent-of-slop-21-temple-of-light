// Shared contracts for the Temple of light optics table.
// World coordinates are millimetres, +x right and +y down (screen-like).
// Angles are radians. The bench lies in the xy plane; we view it from above.

export interface Vec {
  x: number;
  y: number;
}

/** Every placeable thing on the bench. */
export type PartKind =
  | 'laser' // fixed source at the top-left corner (rotatable only)
  | 'mirror' // flat mirror on a post
  | 'rotmirror' // Foucault rotating mirror
  | 'beamsplitter' // 50/50 cube beamsplitter
  | 'lensPCX' // plano-convex lens
  | 'lensPCC' // plano-concave lens
  | 'doublet' // achromatic doublet
  | 'aperture' // iris diaphragm / pinhole
  | 'slit' // single adjustable slit
  | 'doubleSlit' // Young's double slit
  | 'grating' // transmission diffraction grating
  | 'nd' // neutral-density filter
  | 'colorFilter' // coloured glass filter
  | 'polarizer' // linear polarizer
  | 'waveplate' // zero-order λ/2 or λ/4
  | 'prism' // 60° equilateral prism
  | 'diffuser' // ground-glass diffuser, scatters the beam into a fan
  | 'beamDump' // beam dump
  | 'screen' // projection screen
  | 'plate'; // holographic recording plate

export interface Part {
  id: number;
  kind: PartKind;
  /** centre of the optic, mm */
  x: number;
  y: number;
  /** orientation of the optic's normal / optical axis, rad */
  angle: number;
  locked: boolean;
  /** kind-specific numbers: focal length mm, OD, slit width µm, lines/mm… */
  params: Record<string, number>;
}

/**
 * One traced ray segment. Amplitude is a real non-negative number (√intensity
 * scale) and `phase` is the accumulated optical phase 2π·OPL/λ, so two rays
 * meeting on a screen can be superposed as amplitude·e^{i·phase} to produce
 * interference fringes.
 */
export interface Ray {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** unit direction */
  dx: number;
  dy: number;
  /** wavelength, nm */
  lambda: number;
  /** √intensity scale, 1 at the laser aperture */
  amplitude: number;
  /** accumulated phase, rad */
  phase: number;
  /** optical power carried, mW (bookkeeping + display) */
  power: number;
  /** Gaussian 1/e² beam radius, mm */
  width: number;
  /** linear polarisation angle, rad (for Malus' law) */
  polarAngle: number;
  /** splitting generation, used to prune runaway splits */
  gen: number;
}

/** A screen accumulates the complex field of every ray that lands on it. */
export interface ScreenField {
  partId: number;
  /** grid resolution along the screen's long edge */
  res: number;
  /** real/imag parts of the accumulated field, res×res */
  re: Float32Array;
  im: Float32Array;
  /** physical extent of the grid, mm */
  sizeMM: number;
}

/** An aperture a ray passed through before reaching a screen/plate. */
export interface FieldEvent {
  kind: 'slit' | 'doubleSlit' | 'aperture';
  /** slit width or aperture diameter, mm (true physical value) */
  a: number;
  /** double-slit centre separation, mm */
  sep: number;
  /** distance travelled from this event to the screen, mm */
  dist: number;
}