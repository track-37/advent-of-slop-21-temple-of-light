import type { Part, PartKind } from './types';

/** Bench size in mm — a compact lab table (~25" × 16.5"). */
export const BENCH = { w: 640, h: 420 };

/** 1/4-20 tapped holes on a 1 inch grid, the classic imperial breadboard. */
export const HOLE_PITCH = 25.4;
export const HOLE_RADIUS = 2.6; // mm, 1/4-20 tap drill ≈ 5.35 mm

/** The fixed laser lives at the top-left corner of the bench. */
export const LASER_ANCHOR = { x: 56, y: 56 };

export interface Camera {
  /** world point at the centre of the viewport, mm */
  x: number;
  y: number;
  /** pixels per mm */
  zoom: number;
}

export interface LaserSettings {
  /** nm */
  lambda: number;
  /** mW */
  power: number;
  /** aiming angle, rad */
  angle: number;
  /** coherence length, m (multimode HeNe ≈ 0.1–0.3) */
  coherenceM: number;
}

export interface AppState {
  parts: Part[];
  nextId: number;
  selectedId: number | null;
  snap: boolean;
  camera: Camera;
  laser: LaserSettings;
  /** show beam glow */
  showBeams: boolean;
  /** laser master switch */
  laserOn: boolean;
  /** breadboard finish */
  finish: 'silver' | 'black';
  /** kind armed for tap-to-place, null when idle */
  armedKind: PartKind | null;
}

export function makeState(): AppState {
  return {
    parts: [],
    nextId: 1,
    selectedId: null,
    snap: true,
    camera: { x: BENCH.w / 2, y: BENCH.h / 2, zoom: 1 },
    laser: { lambda: 632.8, power: 5, angle: Math.PI / 6, coherenceM: 0.25 },
    showBeams: true,
    laserOn: true,
    finish: 'silver',
    armedKind: null,
  };
}

/** Default parameters per part kind (focal lengths, OD, widths…). */
export function defaultParams(kind: PartKind): Record<string, number> {
  switch (kind) {
    case 'lensPCX':
      return { f: 50 };
    case 'lensPCC':
      return { f: -50 };
    case 'doublet':
      return { f: 75 };
    case 'aperture':
      return { diameter: 2, scatter: 0 };
    case 'slit':
      return { width: 50 };
    case 'doubleSlit':
      return { width: 50, separation: 250 };
    case 'grating':
      return { linesPerMM: 600, blaze: 1 };
    case 'nd':
      return { od: 1 };
    case 'colorFilter':
      return { pass: 1 };
    case 'waveplate':
      return { type: 2 }; // 1 = λ/2, 2 = λ/4
    case 'prism':
      return { apex: 60, glass: 0 }; // glass: 0 = N-BK7, 1 = fused silica
    case 'diffuser':
      return { spread: 60 };
    case 'screen':
      return { size: 120 };
    case 'plate':
      return { size: 100, ox: 0, oy: 60, rx: 0, developed: 0, front: 1 };
    case 'rotmirror':
      return { omega: 1, spin: 1 };
    default:
      return {};
  }
}

export function addPart(state: AppState, kind: PartKind, x: number, y: number, angle = 0): Part {
  const part: Part = {
    id: state.nextId++,
    kind,
    x,
    y,
    angle,
    locked: false,
    params: defaultParams(kind),
  };
  state.parts.push(part);
  state.selectedId = part.id;
  return part;
}

/** Hole-grid offset so the grid is symmetric about the bench centre. */
export const GRID_OFF = {
  x: (BENCH.w / 2) % HOLE_PITCH,
  y: (BENCH.h / 2) % HOLE_PITCH,
};

/** Snap a world point to the nearest hole centre when snapping is on. */
export function snapPoint(state: AppState, x: number, y: number): { x: number; y: number } {
  if (!state.snap) return { x, y };
  const hx = Math.round((x - GRID_OFF.x) / HOLE_PITCH) * HOLE_PITCH + GRID_OFF.x;
  const hy = Math.round((y - GRID_OFF.y) / HOLE_PITCH) * HOLE_PITCH + GRID_OFF.y;
  return {
    x: Math.min(BENCH.w - 16, Math.max(16, hx)),
    y: Math.min(BENCH.h - 16, Math.max(16, hy)),
  };
}

export function partById(state: AppState, id: number | null): Part | null {
  if (id === null) return null;
  return state.parts.find((p) => p.id === id) ?? null;
}

/** Aim the laser: beam direction AND the drawn body move together. */
export function aimLaser(state: AppState, angle: number): void {
  state.laser.angle = angle;
  const lp = state.parts.find((p) => p.kind === 'laser');
  if (lp !== undefined) lp.angle = angle;
}

/** World → screen pixels. */
export function toScreen(cam: Camera, cw: number, ch: number, x: number, y: number): { x: number; y: number } {
  return {
    x: (x - cam.x) * cam.zoom + cw / 2,
    y: (y - cam.y) * cam.zoom + ch / 2,
  };
}

/** Screen pixels → world. */
export function toWorld(cam: Camera, cw: number, ch: number, sx: number, sy: number): { x: number; y: number } {
  return {
    x: (sx - cw / 2) / cam.zoom + cam.x,
    y: (sy - ch / 2) / cam.zoom + cam.y,
  };
}