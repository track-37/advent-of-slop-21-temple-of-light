import './style.css';
import type { Part, PartKind } from './types';
import {
  addPart,
  BENCH,
  GRID_OFF,
  HOLE_PITCH,
  LASER_ANCHOR,
  makeState,
  partById,
  snapPoint,
  toScreen,
  toWorld,
  type AppState,
} from './state';
import { drawTable } from './render/table';
import { drawPart, drawSelection, partRadius } from './render/parts';
import { drawHitGlows, drawRays } from './render/beams';
import { drawScreenPattern, renderScreenView, screenProfile } from './optics/fields';
import { trace, type TraceHit } from './optics/trace';

// ---------------------------------------------------------------- state ----

const state: AppState = makeState();

const BIN: { kind: PartKind; label: string }[] = [
  { kind: 'mirror', label: 'Mirror' },
  { kind: 'beamsplitter', label: '50/50 BS' },
  { kind: 'lensPCX', label: 'Lens +f' },
  { kind: 'lensPCC', label: 'Lens −f' },
  { kind: 'doublet', label: 'Doublet' },
  { kind: 'aperture', label: 'Pinhole' },
  { kind: 'slit', label: 'Slit' },
  { kind: 'doubleSlit', label: 'Double slit' },
  { kind: 'grating', label: 'Grating' },
  { kind: 'nd', label: 'ND filter' },
  { kind: 'colorFilter', label: 'Colour filter' },
  { kind: 'polarizer', label: 'Polarizer' },
  { kind: 'waveplate', label: 'Waveplate' },
  { kind: 'prism', label: 'Prism' },
  { kind: 'beamDump', label: 'Beam dump' },
  { kind: 'screen', label: 'Screen' },
  { kind: 'plate', label: 'Holo plate' },
];

const KIND_NAMES: Record<PartKind, string> = {
  laser: 'Laser (fixed)',
  mirror: 'Flat mirror',
  beamsplitter: '50/50 cube',
  lensPCX: 'Plano-convex lens',
  lensPCC: 'Plano-concave lens',
  doublet: 'Achromatic doublet',
  aperture: 'Iris / pinhole',
  slit: 'Single slit',
  doubleSlit: 'Double slit',
  grating: 'Diffraction grating',
  nd: 'ND filter',
  colorFilter: 'Colour filter',
  polarizer: 'Polarizer',
  waveplate: 'Waveplate',
  prism: '60° prism',
  beamDump: 'Beam dump',
  screen: 'Screen',
  plate: 'Holographic plate',
};

function seed(): void {
  // the fixed laser, top-left, aiming across the bench
  const laser = addPart(state, 'laser', LASER_ANCHOR.x, LASER_ANCHOR.y, state.laser.angle);
  laser.locked = true;
  state.selectedId = null;
  // a mirror that folds the beam to the right, on a hole the beam crosses
  const mx = GRID_OFF.x + 12 * HOLE_PITCH;
  const my = GRID_OFF.y + 8 * HOLE_PITCH;
  addPart(state, 'mirror', mx, my, 1.835);
  // a screen down-beam
  addPart(state, 'screen', GRID_OFF.x + 24 * HOLE_PITCH, GRID_OFF.y + 8 * HOLE_PITCH, Math.PI);
  state.selectedId = null;
}

// ------------------------------------------------------------------- DOM ----

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app');

const canvas = document.createElement('canvas');
canvas.id = 'bench';
app.appendChild(canvas);
const ctxMaybe = canvas.getContext('2d');
if (ctxMaybe === null) throw new Error('no 2d context');
const ctx: CanvasRenderingContext2D = ctxMaybe;

const topbar = document.createElement('div');
topbar.id = 'topbar';
topbar.innerHTML = `
  <div class="brand">Temple of light<span>an optics table you can build</span></div>
  <label class="ctl">λ <input id="lambda" type="range" min="380" max="1100" step="0.1" value="632.8"><b id="lambdaVal">632.8 nm</b></label>
  <label class="ctl">Power <input id="power" type="range" min="0.5" max="50" step="0.5" value="5"><b id="powerVal">5 mW</b></label>
  <label class="ctl">Coh <input id="coh" type="range" min="0.02" max="2" step="0.02" value="0.25"><b id="cohVal">0.25 m</b></label>
  <button id="snapBtn" class="toggle on" title="Snap parts to the 1/4-20 hole grid">Snap</button>
  <button id="beamBtn" class="toggle on" title="Show beams">Beams</button>
  <button id="helpBtn" class="toggle" title="How to use">?</button>
`;
app.appendChild(topbar);

const bin = document.createElement('div');
bin.id = 'bin';
for (const { kind, label } of BIN) {
  const b = document.createElement('button');
  b.textContent = label;
  b.dataset.kind = kind;
  b.addEventListener('click', () => {
    const w = toWorld(state.camera, cw, ch, cw / 2, ch / 2);
    const p = addPart(state, kind, w.x, w.y, 0);
    const s = snapPoint(state, p.x, p.y);
    p.x = s.x;
    p.y = s.y;
    updateInspector();
  });
  bin.appendChild(b);
}
app.appendChild(bin);

const inspector = document.createElement('div');
inspector.id = 'inspector';
app.appendChild(inspector);

const help = document.createElement('div');
help.id = 'help';
help.hidden = true;
help.innerHTML = `
  <div class="sheet">
    <h2>Temple of light</h2>
    <p>A 1/4-20 optical breadboard, seen from above. The laser is fixed at the top-left corner — aim it with the rotate handle. Pick parts from the tray, drag them onto the bench, and the light follows real ray optics: mirrors reflect, lenses focus, cubes split, gratings diffract into orders, prisms bend, slits clip, screens catch.</p>
    <ul>
      <li><b>Drag</b> a part to move it (Snap toggle locks it to holes)</li>
      <li><b>Rotate handle</b> (the dot on the ring) turns the part</li>
      <li><b>Drag empty bench</b> to pan, wheel/pinch to zoom</li>
      <li><b>L</b> locks a part in place, <b>Del</b> removes it</li>
      <li>λ and Power sliders tune the laser</li>
    </ul>
    <p class="fine">Round 1: geometric tracing. Diffraction, interference and the classic experiments land next.</p>
    <button id="helpClose">Got it</button>
  </div>
`;
app.appendChild(help);

// wire controls
const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`missing #${id}`);
  return el as T;
};
const lambdaInput = $<HTMLInputElement>('lambda');
const powerInput = $<HTMLInputElement>('power');
const lambdaVal = $<HTMLElement>('lambdaVal');
const powerVal = $<HTMLElement>('powerVal');
const cohInput = $<HTMLInputElement>('coh');
const cohVal = $<HTMLElement>('cohVal');
const snapBtn = $<HTMLButtonElement>('snapBtn');
const beamBtn = $<HTMLButtonElement>('beamBtn');
const helpBtn = $<HTMLButtonElement>('helpBtn');

lambdaInput.addEventListener('input', () => {
  state.laser.lambda = Number(lambdaInput.value);
  lambdaVal.textContent = `${state.laser.lambda.toFixed(1)} nm`;
});
powerInput.addEventListener('input', () => {
  state.laser.power = Number(powerInput.value);
  powerVal.textContent = `${state.laser.power.toFixed(1)} mW`;
});
cohInput.addEventListener('input', () => {
  state.laser.coherenceM = Number(cohInput.value);
  cohVal.textContent = `${state.laser.coherenceM.toFixed(2)} m`;
});
snapBtn.addEventListener('click', () => {
  state.snap = !state.snap;
  snapBtn.classList.toggle('on', state.snap);
});
beamBtn.addEventListener('click', () => {
  state.showBeams = !state.showBeams;
  beamBtn.classList.toggle('on', state.showBeams);
});
helpBtn.addEventListener('click', () => {
  help.hidden = false;
});
help.addEventListener('click', (e) => {
  if (e.target === help || (e.target as HTMLElement).id === 'helpClose') help.hidden = true;
});

function updateInspector(): void {
  const p = partById(state, state.selectedId);
  screenViewCanvas = null;
  if (p === null) {
    inspector.innerHTML = '';
    inspector.classList.remove('show');
    return;
  }
  const params = Object.entries(p.params)
    .map(([k, v]) => `${k} ${v}`)
    .join(' · ');
  inspector.innerHTML = `
    <div class="ins-name">${KIND_NAMES[p.kind]} <em>${((p.angle * 180) / Math.PI).toFixed(0)}°</em></div>
    <div class="ins-params">${params || '—'}</div>
    <div class="ins-btns">
      <button id="lockBtn">${p.locked ? 'Unlock' : 'Lock'}</button>
      <button id="delBtn">Remove</button>
    </div>
  `;
  inspector.classList.add('show');
  if (p.kind === 'screen' || p.kind === 'plate') {
    const wrap = document.createElement('div');
    wrap.className = 'ins-view';
    const cap = document.createElement('div');
    cap.className = 'ins-cap';
    cap.textContent = p.kind === 'plate' ? 'plate exposure (live)' : 'live screen view, magnified';
    const cv = document.createElement('canvas');
    cv.width = 264;
    cv.height = 176;
    wrap.append(cap, cv);
    inspector.appendChild(wrap);
    screenViewCanvas = cv;
  }
  const lockBtn = inspector.querySelector('#lockBtn');
  const delBtn = inspector.querySelector('#delBtn');
  if (lockBtn !== null) {
    lockBtn.addEventListener('click', () => {
      p.locked = !p.locked;
      updateInspector();
    });
  }
  if (delBtn !== null) {
    delBtn.addEventListener('click', () => {
      state.parts = state.parts.filter((q) => q.id !== p.id);
      state.selectedId = null;
      updateInspector();
    });
  }
}

// ---------------------------------------------------------------- canvas ----

let cw = 1;
let ch = 1;
let dpr = 1;
let fitZoom = 1;
let camTouched = false;

function resize(): void {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  fitZoom = Math.min(cw / (BENCH.w + 90), ch / (BENCH.h + 130));
  if (!camTouched) {
    state.camera.zoom = fitZoom;
    state.camera.x = BENCH.w / 2;
    state.camera.y = BENCH.h / 2;
  }
}
window.addEventListener('resize', resize);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', resize);
}

function clampZoom(z: number): number {
  return Math.min(8, Math.max(fitZoom * 0.55, z));
}

// ------------------------------------------------------------- pointer ----

interface Drag {
  mode: 'none' | 'pan' | 'drag' | 'rotate';
  part: Part | null;
  offX: number;
  offY: number;
  lastX: number;
  lastY: number;
}
const drag: Drag = { mode: 'none', part: null, offX: 0, offY: 0, lastX: 0, lastY: 0 };
const pointers = new Map<number, { x: number; y: number }>();
let pinchDist = 0;
let pinchZoom = 1;

function partAt(w: { x: number; y: number }): Part | null {
  for (let i = state.parts.length - 1; i >= 0; i--) {
    const p = state.parts[i];
    if (p === undefined) continue;
    const r = partRadius(p.kind) + 4;
    if (Math.hypot(w.x - p.x, w.y - p.y) < r) return p;
  }
  return null;
}

function rotateHandlePos(p: Part): { x: number; y: number } {
  const r = partRadius(p.kind) + 6 + 10 / state.camera.zoom;
  return { x: p.x + Math.cos(p.angle) * r, y: p.y + Math.sin(p.angle) * r };
}

canvas.addEventListener('pointerdown', (e) => {
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // inactive pointer — ignore capture
  }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const pts = [...pointers.values()];
    const a = pts[0];
    const b = pts[1];
    if (a === undefined || b === undefined) return;
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    pinchZoom = state.camera.zoom;
    drag.mode = 'none';
    drag.part = null;
    return;
  }
  const w = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
  const sel = partById(state, state.selectedId);
  drag.lastX = e.clientX;
  drag.lastY = e.clientY;
  // rotate handle of the current selection?
  if (sel !== null) {
    const hp = rotateHandlePos(sel);
    const hs = toScreen(state.camera, cw, ch, hp.x, hp.y);
    if (Math.hypot(e.clientX - hs.x, e.clientY - hs.y) < 16) {
      drag.mode = 'rotate';
      drag.part = sel;
      return;
    }
  }
  const hit = partAt(w);
  if (hit !== null) {
    state.selectedId = hit.id;
    updateInspector();
    if (hit.kind === 'laser' || !hit.locked) {
      if (hit.kind === 'laser') {
        drag.mode = 'rotate';
      } else {
        drag.mode = 'drag';
        drag.offX = hit.x - w.x;
        drag.offY = hit.y - w.y;
      }
      drag.part = hit;
    }
    return;
  }
  state.selectedId = null;
  updateInspector();
  drag.mode = 'pan';
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const pts = [...pointers.values()];
    const a = pts[0];
    const b = pts[1];
    if (a === undefined || b === undefined) return;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0) {
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const before = toWorld(state.camera, cw, ch, midX, midY);
      state.camera.zoom = clampZoom(pinchZoom * (d / pinchDist));
      const after = toWorld(state.camera, cw, ch, midX, midY);
      state.camera.x += before.x - after.x;
      state.camera.y += before.y - after.y;
      camTouched = true;
    }
    return;
  }
  const dxPix = e.clientX - drag.lastX;
  const dyPix = e.clientY - drag.lastY;
  drag.lastX = e.clientX;
  drag.lastY = e.clientY;
  const w = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
  switch (drag.mode) {
    case 'pan':
      state.camera.x -= dxPix / state.camera.zoom;
      state.camera.y -= dyPix / state.camera.zoom;
      camTouched = true;
      break;
    case 'drag': {
      const p = drag.part;
      if (p === null) break;
      const s = snapPoint(state, w.x + drag.offX, w.y + drag.offY);
      p.x = s.x;
      p.y = s.y;
      break;
    }
    case 'rotate': {
      const p = drag.part;
      if (p === null) break;
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      if (p.kind === 'laser') {
        state.laser.angle = a;
        p.angle = a;
      } else {
        p.angle = a;
      }
      updateInspector();
      break;
    }
    default:
      break;
  }
});

function endPointer(e: PointerEvent): void {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchDist = 0;
  if (pointers.size === 0) {
    drag.mode = 'none';
    drag.part = null;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * 0.0012);
    const before = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
    state.camera.zoom = clampZoom(state.camera.zoom * f);
    const after = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
    state.camera.x += before.x - after.x;
    state.camera.y += before.y - after.y;
    camTouched = true;
  },
  { passive: false },
);

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const sel = partById(state, state.selectedId);
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (sel !== null && sel.kind !== 'laser') {
      state.parts = state.parts.filter((q) => q.id !== sel.id);
      state.selectedId = null;
      updateInspector();
    }
  } else if (e.key === 'l' || e.key === 'L') {
    if (sel !== null) {
      sel.locked = !sel.locked;
      updateInspector();
    }
  } else if (e.key === 'Escape') {
    state.selectedId = null;
    help.hidden = true;
    updateInspector();
  }
});

// ---------------------------------------------------------------- frame ----

let lastHits: TraceHit[] = [];
let screenViewCanvas: HTMLCanvasElement | null = null;
let frameNo = 0;

function frame(ms: number): void {
  const t = ms / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // room background
  const bg = ctx.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
  bg.addColorStop(0, '#191c21');
  bg.addColorStop(1, '#0b0d10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);

  const cam = state.camera;
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawTable(ctx);

  const res = trace(state);
  lastHits = res.hits;
  if (state.showBeams) {
    drawRays(ctx, res.rays, state.laser.power);
    drawHitGlows(ctx, res.hits, state.laser.power);
  }

  for (const p of state.parts) drawPart(ctx, p, t);
  // live pattern strips on screens and plates (edge-on card view)
  for (const p of state.parts) {
    if (p.kind !== 'screen' && p.kind !== 'plate') continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    drawScreenPattern(
      ctx, p,
      lastHits.filter((h) => h.partId === p.id),
      state.laser.lambda,
      state.laser.coherenceM,
    );
    ctx.restore();
  }
  const sel = partById(state, state.selectedId);
  if (sel !== null) drawSelection(ctx, sel, cam.zoom);

  // magnified inspector view, a few times per second
  frameNo++;
  if (screenViewCanvas !== null && sel !== null && frameNo % 4 === 0 &&
      (sel.kind === 'screen' || sel.kind === 'plate')) {
    renderScreenView(
      screenViewCanvas,
      lastHits.filter((h) => h.partId === sel.id),
      state.laser.lambda,
      state.laser.coherenceM,
    );
  }

  ctx.restore();
  requestAnimationFrame(frame);
}

seed();
resize();
updateInspector();
requestAnimationFrame(frame);

// debug handle for headless probes
(globalThis as Record<string, unknown>).day21 = { state, trace, addPart, toWorld, screenProfile, updateInspector };