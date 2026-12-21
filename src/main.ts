import './style.css';
import type { Part, PartKind } from './types';
import {
  addPart,
  BENCH,
  defaultParams,
  GRID_OFF,
  HOLE_PITCH,
  HOLE_RADIUS,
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
import { trace, BOARD_SCALE, type TraceHit } from './optics/trace';
import { EXPERIMENTS } from './experiments';

// ---------------------------------------------------------------- state ----

const state: AppState = makeState();

const BIN: { kind: PartKind; label: string }[] = [
  { kind: 'mirror', label: 'Mirror' },
  { kind: 'rotmirror', label: 'Rot. mirror' },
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
  { kind: 'diffuser', label: 'Diffuser' },
  { kind: 'beamDump', label: 'Beam dump' },
  { kind: 'screen', label: 'Screen' },
  { kind: 'plate', label: 'Holo plate' },
];

const KIND_NAMES: Record<PartKind, string> = {
  laser: 'Laser (fixed)',
  mirror: 'Flat mirror',
  rotmirror: 'Rotating mirror',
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
  diffuser: 'Ground-glass diffuser',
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

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`missing #${id}`);
  return el as T;
};

const canvas = document.createElement('canvas');
canvas.id = 'bench';
app.appendChild(canvas);
const ctxMaybe = canvas.getContext('2d');
if (ctxMaybe === null) throw new Error('no 2d context');
const ctx: CanvasRenderingContext2D = ctxMaybe;

const topbar = document.createElement('div');
topbar.id = 'topbar';
topbar.innerHTML = `
  <div class="plate-brass brand">Temple of light</div>
  <div class="brand-sub">an optics table you can build · day 21</div>
  <span class="spacer"></span>
  <button id="snapBtn" class="btn-steel on" title="Snap parts to the 1/4-20 hole grid">⌗ Snap</button>
  <button id="beamBtn" class="btn-steel on" title="Show beams">Beams</button>
  <button id="finishBtn" class="btn-steel" title="Breadboard finish">☾ Black plate</button>
  <button id="expBtn" class="btn-steel" title="Load a classic experiment">Experiments</button>
  <button id="helpBtn" class="btn-steel" title="How to use">?</button>
`;
app.appendChild(topbar);

// wood laser bar
const woodbar = document.createElement('div');
woodbar.id = 'woodbar';
woodbar.innerHTML = `
  <button id="laserSw" class="switch" role="switch" aria-checked="true" title="Laser master"><span class="knob"></span></button>
  <span class="wb-label">Laser</span>
  <label class="ctl">Power <input id="power" type="range" min="0.5" max="50" step="0.5" value="5"><span class="lcd" id="powerVal">5.0 mW</span></label>
  <label class="ctl">λ <input id="lambda" class="spectrum" type="range" min="380" max="1100" step="0.1" value="632.8"><span class="lcd" id="lambdaVal">632.8 nm</span></label>
  <label class="ctl coh">Coh <input id="coh" type="range" min="0.02" max="2" step="0.02" value="0.25"><span class="lcd" id="cohVal">0.25 m</span></label>
  <span class="spacer"></span>
  <button id="zoomOut" class="btn-steel sq" title="Zoom out">−</button>
  <span class="lcd" id="zoomVal">100%</span>
  <button id="zoomIn" class="btn-steel sq" title="Zoom in">+</button>
`;
app.appendChild(woodbar);

const bin = document.createElement('div');
bin.id = 'bin';
for (const { kind, label } of BIN) {
  const b = document.createElement('button');
  b.className = 'tile';
  b.dataset.kind = kind;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const c2 = cv.getContext('2d');
  if (c2 !== null) {
    c2.translate(32, 32);
    const sc = kind === 'laser' ? 0.7 : kind === 'screen' || kind === 'plate' ? 0.4 : 1.3;
    c2.scale(sc, sc);
    drawPart(c2, { id: 0, kind, x: 0, y: 0, angle: 0, locked: false, params: defaultParams(kind) }, 0);
  }
  const lab = document.createElement('span');
  lab.textContent = label;
  b.append(cv, lab);
  b.addEventListener('click', () => {
    // tap-to-arm: the tile lights up, the ghost follows the pointer, the
    // next bench tap places the part there (snapped to the hole grid)
    state.armedKind = state.armedKind === kind ? null : kind;
    updateArmedUI();
  });
  bin.appendChild(b);
}
app.appendChild(bin);

const inspector = document.createElement('div');
inspector.id = 'inspector';
app.appendChild(inspector);

// tap-to-place chip
const armchip = document.createElement('div');
armchip.id = 'armchip';
armchip.hidden = true;
armchip.innerHTML = `
  <span class="arm-hint">Placing</span>
  <span id="armName" class="arm-name"></span>
  <button id="armCancel" class="btn-steel sq" title="Cancel placing">✕</button>
`;
app.appendChild(armchip);
const armName = $<HTMLElement>('armName');
$<HTMLButtonElement>('armCancel').addEventListener('click', () => {
  state.armedKind = null;
  updateArmedUI();
});

function updateArmedUI(): void {
  for (const el of bin.children) {
    const t = el as HTMLElement;
    t.setAttribute('aria-pressed', String(t.dataset.kind === state.armedKind));
  }
  if (state.armedKind === null) {
    armchip.hidden = true;
    canvas.classList.remove('arming');
    return;
  }
  armName.textContent = KIND_NAMES[state.armedKind];
  armchip.hidden = false;
  canvas.classList.add('arming');
}

const help = document.createElement('div');
help.id = 'help';
help.hidden = true;
help.innerHTML = `
  <div class="sheet">
    <h2>Temple of light</h2>
    <p>A 1/4-20 optical breadboard, seen from above. The laser is fixed at the top-left corner — aim it with the rotate handle. Pick parts from the tray, drag them onto the bench, and the light follows real ray optics: mirrors reflect, lenses focus, cubes split, gratings diffract into orders, prisms bend, slits clip, screens catch.</p>
    <ul>
      <li><b>Tap a tile</b> to arm it (it lights up blue), then <b>tap the bench</b> to place it there, snapped to the nearest hole; Esc or ✕ cancels, keys 1–9 arm quickly</li>
      <li><b>Drag</b> a placed part to move it (Snap locks it to holes)</li>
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

// experiment folio
const folio = document.createElement('div');
folio.id = 'folio';
folio.hidden = true;
folio.innerHTML = `<div class="folio-head">Classic experiments</div>`;
for (const exp of EXPERIMENTS) {
  const b = document.createElement('button');
  b.className = 'folio-item';
  b.innerHTML = `<span class="folio-title">${exp.title}</span><span class="folio-sub">${exp.see.slice(0, 74)}…</span>`;
  b.addEventListener('click', () => {
    exp.setup(state);
    folio.hidden = true;
    updateInspector();
    showInfoCard(exp);
  });
  folio.appendChild(b);
}
app.appendChild(folio);

// info card
const infoCard = document.createElement('div');
infoCard.id = 'infocard';
infoCard.hidden = true;
app.appendChild(infoCard);

function showInfoCard(exp: { title: string; see: string; physics: string }): void {
  infoCard.innerHTML = `
    <div class="ic-head">${exp.title}<button id="icClose" title="close">×</button></div>
    <p class="ic-see">${exp.see}</p>
    <p class="ic-phys">${exp.physics}</p>
  `;
  infoCard.hidden = false;
  const close = infoCard.querySelector('#icClose');
  if (close !== null) close.addEventListener('click', () => { infoCard.hidden = true; });
}

// Foucault eyepiece panel
const eyepiece = document.createElement('div');
eyepiece.id = 'eyepiece';
eyepiece.hidden = true;
eyepiece.innerHTML = `
  <div class="ep-head">Foucault eyepiece</div>
  <canvas id="reticle" width="252" height="96"></canvas>
  <label class="ctl">Spin <input id="omega" type="range" min="300" max="900" step="1" value="594"><b id="omegaVal">594 r/s</b></label>
  <div class="ep-lcds"><span class="lcd" id="lcdY">y = --.- mm</span><span class="lcd" id="lcdC">c = ---,--- km/s</span></div>
`;
app.appendChild(eyepiece);
const reticleCanvas = $<HTMLCanvasElement>('reticle');
const omegaInput = $<HTMLInputElement>('omega');
const omegaVal = $<HTMLElement>('omegaVal');
const lcdY = $<HTMLElement>('lcdY');
const lcdC = $<HTMLElement>('lcdC');
omegaInput.addEventListener('input', () => {
  const p = partById(state, state.selectedId);
  if (p !== null && p.kind === 'rotmirror') {
    p.params.omega = Number(omegaInput.value);
  }
  omegaVal.textContent = `${omegaInput.value} r/s`;
});

// wire controls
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
const laserSw = $<HTMLButtonElement>('laserSw');
laserSw.addEventListener('click', () => {
  state.laserOn = !state.laserOn;
  laserSw.setAttribute('aria-checked', String(state.laserOn));
});
const finishBtn = $<HTMLButtonElement>('finishBtn');
finishBtn.addEventListener('click', () => {
  state.finish = state.finish === 'silver' ? 'black' : 'silver';
  finishBtn.textContent = state.finish === 'silver' ? '☾ Black plate' : '☀ Silver plate';
  finishBtn.classList.toggle('on', state.finish === 'black');
});
const zoomVal = $<HTMLElement>('zoomVal');
function setZoom(z: number): void {
  state.camera.zoom = clampZoom(z);
  camTouched = true;
  zoomVal.textContent = `${Math.round((state.camera.zoom / fitZoom) * 100)}%`;
}
$<HTMLButtonElement>('zoomIn').addEventListener('click', () => setZoom(state.camera.zoom * 1.3));
$<HTMLButtonElement>('zoomOut').addEventListener('click', () => setZoom(state.camera.zoom / 1.3));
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
const expBtn = $<HTMLButtonElement>('expBtn');
expBtn.addEventListener('click', () => {
  folio.hidden = !folio.hidden;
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
    <div class="ins-head">Inspector</div>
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
    cap.textContent = p.kind === 'plate' ? 'recorded fringes, magnified' : 'live screen view, magnified';
    const cv = document.createElement('canvas');
    cv.width = 264;
    cv.height = 176;
    wrap.append(cap, cv);
    inspector.appendChild(wrap);
    screenViewCanvas = cv;
  }
  if (p.kind === 'plate') {
    const dev = document.createElement('button');
    dev.id = 'devBtn';
    dev.textContent = (p.params.developed ?? 0) > 0 ? 'Clear plate' : 'Develop plate';
    dev.addEventListener('click', () => {
      p.params.developed = (p.params.developed ?? 0) > 0 ? 0 : 1;
      updateInspector();
    });
    inspector.appendChild(dev);
  }
  // Foucault eyepiece follows the selection
  if (p.kind === 'rotmirror') {
    eyepiece.hidden = false;
    omegaInput.value = String(p.params.omega ?? 594);
    omegaVal.textContent = `${omegaInput.value} r/s`;
  } else {
    eyepiece.hidden = true;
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
  fitZoom = Math.min(cw / (BENCH.w + 90), ch / (BENCH.h + 170));
  if (!camTouched) {
    state.camera.zoom = fitZoom;
    state.camera.x = BENCH.w / 2;
    state.camera.y = BENCH.h / 2;
  }
  zoomVal.textContent = `${Math.round((state.camera.zoom / fitZoom) * 100)}%`;
  // mobile: stack the floating panels above the wood bar, whose height
  // changes with wrapping — measure it instead of guessing offsets
  if (cw <= 760) {
    const bottom = Math.max(8, ch - woodbar.getBoundingClientRect().top + 8);
    inspector.style.bottom = `${bottom}px`;
    eyepiece.style.bottom = `${bottom}px`;
  } else {
    inspector.style.bottom = '';
    eyepiece.style.bottom = '';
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
  mode: 'none' | 'pan' | 'drag' | 'rotate' | 'arm-press';
  part: Part | null;
  offX: number;
  offY: number;
  lastX: number;
  lastY: number;
  downX: number;
  downY: number;
}
const drag: Drag = { mode: 'none', part: null, offX: 0, offY: 0, lastX: 0, lastY: 0, downX: 0, downY: 0 };
const pointers = new Map<number, { x: number; y: number }>();
let pinchDist = 0;
let pinchZoom = 1;
let hoverWorld: { x: number; y: number } | null = null;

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
  // armed for tap-to-place: this press becomes a placement unless it turns
  // into a pan (move > 6 px) or a second finger (pinch)
  if (state.armedKind !== null) {
    drag.mode = 'arm-press';
    drag.part = null;
    drag.downX = e.clientX;
    drag.downY = e.clientY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    hoverWorld = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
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
    if (hit.kind === 'laser') {
      drag.mode = 'rotate';
      drag.part = hit;
    } else if (!hit.locked) {
      drag.mode = 'drag';
      drag.offX = hit.x - w.x;
      drag.offY = hit.y - w.y;
      drag.part = hit;
    }
    // locked parts (presets, fixed mounts): select only — the ring handle
    // still rotates them, but a stray drag can never move the body
    return;
  }
  state.selectedId = null;
  updateInspector();
  drag.mode = 'pan';
});

canvas.addEventListener('pointermove', (e) => {
  hoverWorld = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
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
    case 'arm-press': {
      // a drag while armed pans instead of placing
      if (Math.hypot(e.clientX - drag.downX, e.clientY - drag.downY) > 6) {
        drag.mode = 'pan';
        state.camera.x -= dxPix / state.camera.zoom;
        state.camera.y -= dyPix / state.camera.zoom;
        camTouched = true;
      }
      break;
    }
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
  const wasPress = drag.mode === 'arm-press';
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchDist = 0;
  if (pointers.size === 0) {
    if (wasPress && state.armedKind !== null) {
      const w = toWorld(state.camera, cw, ch, e.clientX, e.clientY);
      const s = snapPoint(state, w.x, w.y);
      addPart(state, state.armedKind, s.x, s.y, 0);
      state.armedKind = null;
      updateArmedUI();
      updateInspector();
    }
    drag.mode = 'none';
    drag.part = null;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => {
  hoverWorld = null;
});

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
    if (state.armedKind !== null) {
      state.armedKind = null;
      updateArmedUI();
    }
    state.selectedId = null;
    help.hidden = true;
    updateInspector();
  } else if (e.key >= '1' && e.key <= '9') {
    const entry = BIN[Number(e.key) - 1];
    if (entry !== undefined) {
      state.armedKind = entry.kind;
      updateArmedUI();
    }
  }
});

// ---------------------------------------------------------------- frame ----

/** Reticle readout for the Foucault rig: spot displacement → c. */
function updateEyepiece(): void {
  if (eyepiece.hidden) return;
  const rm = state.parts.find((p) => p.kind === 'rotmirror');
  const fm = state.parts.find((p) => p.kind === 'mirror');
  const sc = state.parts.find((p) => p.kind === 'screen');
  if (rm === undefined || fm === undefined || sc === undefined) return;
  const D = Math.hypot(fm.x - rm.x, fm.y - rm.y) * BOARD_SCALE; // real m
  const Lb = Math.hypot(sc.x - rm.x, sc.y - rm.y); // board mm
  const omega = 2 * Math.PI * (rm.params.omega ?? 594);
  const spin = rm.params.spin ?? 1;
  const delta = (4 * D * omega * spin) / 299792458;
  const yRaw = Lb * Math.tan(delta);
  const yQ = Math.round(yRaw / 0.05) * 0.05; // reticle resolution 50 µm
  const c = yQ === 0 ? 0 : (4 * BOARD_SCALE * D * omega * Lb) / yQ;
  lcdY.textContent = `y = ${yQ.toFixed(2)} mm`;
  lcdC.textContent = c === 0 ? 'c = ---' : `c = ${Math.round(c / 1000).toLocaleString('en-US')} km/s`;
  const ctxR = reticleCanvas.getContext('2d');
  if (ctxR === null) return;
  const W = reticleCanvas.width;
  const H = reticleCanvas.height;
  ctxR.fillStyle = '#101408';
  ctxR.fillRect(0, 0, W, H);
  // scale: 0..40 mm across
  const xOf = (mm: number) => 10 + (mm / 40) * (W - 20);
  ctxR.strokeStyle = 'rgba(159,232,112,0.35)';
  ctxR.lineWidth = 1;
  ctxR.font = '9px Menlo, monospace';
  ctxR.fillStyle = 'rgba(159,232,112,0.6)';
  for (let mm = 0; mm <= 40; mm += 5) {
    const x = xOf(mm);
    ctxR.beginPath();
    ctxR.moveTo(x, H - 18);
    ctxR.lineTo(x, H - 10);
    ctxR.stroke();
    ctxR.fillText(String(mm), x - 3, H - 2);
  }
  // undeflected reference needle
  ctxR.strokeStyle = 'rgba(255,255,255,0.5)';
  ctxR.beginPath();
  ctxR.moveTo(xOf(0), 6);
  ctxR.lineTo(xOf(0), H - 18);
  ctxR.stroke();
  // spot
  const xs = xOf(Math.max(0, Math.min(40, yQ)));
  ctxR.strokeStyle = '#ff4a2a';
  ctxR.lineWidth = 2;
  ctxR.beginPath();
  ctxR.moveTo(xs, 6);
  ctxR.lineTo(xs, H - 18);
  ctxR.stroke();
  ctxR.fillStyle = 'rgba(255,74,42,0.25)';
  ctxR.fillRect(xs - 3, 6, 6, H - 24);
}

let lastHits: TraceHit[] = [];
let screenViewCanvas: HTMLCanvasElement | null = null;
let frameNo = 0;

function frame(ms: number): void {
  const t = ms / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // transparent: the wooden desk (body background) shows around the plate
  ctx.clearRect(0, 0, cw, ch);

  const cam = state.camera;
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawTable(ctx, state.finish);

  const res = state.laserOn ? trace(state) : { rays: [], hits: [] };
  lastHits = res.hits;
  if (state.showBeams && state.laserOn) {
    drawRays(ctx, res.rays, state.laser.power);
    drawHitGlows(ctx, res.hits, state.laser.power);
  }

  for (const p of state.parts) drawPart(ctx, p, t, state.laserOn);
  // tap-to-place ghost + target hole
  if (state.armedKind !== null && hoverWorld !== null) {
    const gs = snapPoint(state, hoverWorld.x, hoverWorld.y);
    ctx.save();
    ctx.globalAlpha = 0.5;
    drawPart(
      ctx,
      { id: -1, kind: state.armedKind, x: gs.x, y: gs.y, angle: 0, locked: false, params: defaultParams(state.armedKind) },
      t,
    );
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(120,200,255,0.9)';
    ctx.lineWidth = 1.5 / cam.zoom;
    ctx.beginPath();
    ctx.arc(gs.x, gs.y, HOLE_RADIUS * 2.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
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
  // developed plate: show where the reconstructed images live
  for (const p of state.parts) {
    if (p.kind !== 'plate' || (p.params.developed ?? 0) === 0) continue;
    const ax = Math.cos(p.angle);
    const ay = Math.sin(p.angle);
    const tx = -Math.sin(p.angle);
    const ty = Math.cos(p.angle);
    const ox = p.params.ox ?? 0;
    const oy = p.params.oy ?? 60;
    const front = p.params.front ?? 1;
    const vx = p.x + tx * ox + ax * front * oy;
    const vy = p.y + ty * ox + ay * front * oy;
    const cx = p.x + tx * ox - ax * front * oy;
    const cy = p.y + ty * ox - ay * front * oy;
    ctx.save();
    ctx.setLineDash([4 / cam.zoom, 3 / cam.zoom]);
    ctx.lineWidth = 1.2 / cam.zoom;
    ctx.strokeStyle = 'rgba(120,200,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(vx, vy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,90,0.55)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1.4 / cam.zoom;
    ctx.strokeStyle = 'rgba(120,200,255,0.95)';
    ctx.beginPath();
    ctx.arc(vx, vy, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,90,0.95)';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `${11 / cam.zoom}px 'Helvetica Neue', Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(120,200,255,0.95)';
    ctx.fillText('virtual image', vx + 7 / cam.zoom, vy - 7 / cam.zoom);
    ctx.fillStyle = 'rgba(255,190,90,0.95)';
    ctx.fillText('conjugate (real)', cx + 7 / cam.zoom, cy - 7 / cam.zoom);
    ctx.restore();
  }
  const sel = partById(state, state.selectedId);
  if (sel !== null) drawSelection(ctx, sel, cam.zoom);

  // magnified inspector view, a few times per second
  frameNo++;
  if (frameNo % 4 === 0) updateEyepiece();
  if (screenViewCanvas !== null && sel !== null && frameNo % 4 === 0 &&
      (sel.kind === 'screen' || sel.kind === 'plate')) {
    renderScreenView(
      screenViewCanvas,
      lastHits.filter((h) => h.partId === sel.id),
      state.laser.lambda,
      state.laser.coherenceM,
      sel,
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
(globalThis as Record<string, unknown>).day21 = { state, trace, addPart, toWorld, screenProfile, updateInspector, EXPERIMENTS };