import type { Part, Ray, FieldEvent } from '../types';
import { BENCH, LASER_ANCHOR } from '../state';
import { glassIndex } from './fields';

/**
 * Round-1 engine: coherent geometric ray tracing.
 *
 * The laser emits a principal ray (plus a Gaussian envelope drawn for looks).
 * Each segment is traced against every part's optical element:
 *   mirror        specular reflection
 *   beamsplitter  50/50 split (recursion, pruned by generation and power)
 *   lens          paraxial thin-lens deflection + quadratic phase (so
 *                 interference downstream of a lens stays correct)
 *   grating       transverse-k orders  dt' = dt + m·λ/d  with efficiency
 *   prism         exact vector Snell refraction in/out, TIR handled
 *   slit/aperture transverse clipping
 *   filters       Beer–Lambert / passband attenuation, Malus for polarizers
 *   screen/plate/dump/laser  absorb (recorded for the field renderer)
 *
 * Phase accumulates as 2π·(geometric path)/λ plus lens/grating terms, so two
 * rays arriving at the same screen point superpose with the right relative
 * phase — the seed of the interference engine that comes next.
 */

const EPS = 0.02; // mm, avoid re-hitting the surface we just left
const MAX_SEGMENTS = 96;
const MAX_RAYS = 640;
const MAX_GEN = 4;

/**
 * Board-to-reality scale for the speed-of-light rig: 1 board mm stands for
 * 13.4 m of folded real path, so the 640 mm bench reproduces Fizeau's 8.6 km.
 */
export const BOARD_SCALE = 13.4;
const C_MS = 299792458;

export interface TraceHit {
  x: number;
  y: number;
  lambda: number;
  amplitude: number;
  phase: number;
  power: number;
  partId: number | null;
  /** beam 1/e² radius at the hit, mm */
  width: number;
  /** sine of the incidence angle against the screen's length axis */
  sinInc: number;
  /** where along the screen's length the ray landed, mm from centre */
  u: number;
  /** apertures passed along the way, nearest first */
  events: FieldEvent[];
}

export interface TraceResult {
  rays: Ray[];
  hits: TraceHit[];
}

/** Half-length of a part's optical element along its surface, mm. */
function elementHalfLen(part: Part): number {
  switch (part.kind) {
    case 'mirror':
    case 'rotmirror':
      return 12.7;
    case 'beamsplitter':
      return 9;
    case 'lensPCX':
    case 'lensPCC':
    case 'doublet':
    case 'grating':
    case 'nd':
    case 'colorFilter':
    case 'polarizer':
    case 'waveplate':
    case 'diffuser':
      return 12.7;
    case 'aperture':
      return 10.5;
    case 'slit':
      return 12.5;
    case 'doubleSlit':
      return 14.5;
    case 'beamDump':
      return 9;
    case 'screen':
      return (part.params.size ?? 120) * 0.36;
    case 'plate':
      return (part.params.size ?? 100) * 0.36;
    case 'laser':
      return 11;
    default:
      return 0;
  }
}

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  part: Part;
}

/** All optical elements as world-space segments (prisms become 3 segments). */
function buildSegments(parts: Part[]): Seg[] {
  const segs: Seg[] = [];
  for (const p of parts) {
    if (p.kind === 'prism') {
      const s = 26;
      const h = (s * Math.sqrt(3)) / 2;
      const ca = Math.cos(p.angle);
      const sa = Math.sin(p.angle);
      const local: [number, number][] = [
        [0, -h * 0.66],
        [s / 2, h * 0.34],
        [-s / 2, h * 0.34],
      ];
      const w = local.map(([lx, ly]) => ({
        x: p.x + lx * ca - ly * sa,
        y: p.y + lx * sa + ly * ca,
      }));
      for (let i = 0; i < 3; i++) {
        const a = w[i];
        const b = w[(i + 1) % 3];
        if (a === undefined || b === undefined) continue;
        segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, part: p });
      }
      continue;
    }
    const hl = elementHalfLen(p);
    if (hl <= 0) continue;
    // surface runs perpendicular to the part's angle (normal = angle);
    // the cube BS instead intersects on its internal coating diagonal
    const surfA = p.kind === 'beamsplitter' ? p.angle + Math.PI / 4 : p.angle;
    const tx = -Math.sin(surfA);
    const ty = Math.cos(surfA);
    segs.push({
      ax: p.x - tx * hl,
      ay: p.y - ty * hl,
      bx: p.x + tx * hl,
      by: p.y + ty * hl,
      part: p,
    });
  }
  return segs;
}

/** Ray–segment intersection: returns t ≥ tMin or null. */
function raySeg(
  ox: number, oy: number, dx: number, dy: number,
  s: Seg, tMin: number,
): number | null {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const D = dx * ey - dy * ex;
  if (Math.abs(D) < 1e-12) return null;
  const rx = s.ax - ox;
  const ry = s.ay - oy;
  const t = (rx * ey - ry * ex) / D;
  if (t < tMin) return null;
  const u = (rx * dy - ry * dx) / D;
  if (u < -0.001 || u > 1.001) return null;
  return t;
}

/** Vector Snell refraction. n must point against the incoming ray (n·d < 0). */
function refract(
  dx: number, dy: number, nx: number, ny: number, n1: number, n2: number,
): { dx: number; dy: number } | null {
  const cosI = -(dx * nx + dy * ny);
  const eta = n1 / n2;
  const sin2T = eta * eta * (1 - cosI * cosI);
  if (sin2T > 1) return null; // total internal reflection
  const cosT = Math.sqrt(1 - sin2T);
  const k = eta * cosI - cosT;
  return { dx: eta * dx + k * nx, dy: eta * dy + k * ny };
}

function norm(x: number, y: number): { dx: number; dy: number } {
  const l = Math.hypot(x, y) || 1;
  return { dx: x / l, dy: y / l };
}

/** Nearest hit along a ray; returns the segment, t, and hit point. */
function nearestHit(
  ox: number, oy: number, dx: number, dy: number, segs: Seg[], tMin: number,
): { seg: Seg; t: number; x: number; y: number } | null {
  let best: { seg: Seg; t: number; x: number; y: number } | null = null;
  for (const s of segs) {
    const t = raySeg(ox, oy, dx, dy, s, tMin);
    if (t !== null && (best === null || t < best.t)) {
      best = { seg: s, t, x: ox + dx * t, y: oy + dy * t };
    }
  }
  return best;
}

function addRay(
  out: Ray[],
  x0: number, y0: number, dx: number, dy: number, len: number,
  base: Omit<Ray, 'x0' | 'y0' | 'x1' | 'y1' | 'dx' | 'dy'>,
): void {
  out.push({
    ...base,
    x0, y0,
    x1: x0 + dx * len,
    y1: y0 + dy * len,
    dx, dy,
  });
}

/** Clip a segment end to the bench rectangle; returns the length inside. */
function benchClip(x0: number, y0: number, dx: number, dy: number): number {
  let t = Infinity;
  if (dx > 1e-12) t = Math.min(t, (BENCH.w - x0) / dx);
  if (dx < -1e-12) t = Math.min(t, -x0 / dx);
  if (dy > 1e-12) t = Math.min(t, (BENCH.h - y0) / dy);
  if (dy < -1e-12) t = Math.min(t, -y0 / dy);
  return Number.isFinite(t) ? Math.max(0, t) : 0;
}

export function trace(state: {
  parts: Part[];
  laser: { lambda: number; power: number; angle: number };
}): TraceResult {
  const rays: Ray[] = [];
  const hits: TraceHit[] = [];
  const segs = buildSegments(state.parts);
  const lambdaMm = state.laser.lambda * 1e-6;
  const k = (2 * Math.PI) / lambdaMm; // rad per mm

  const ca = Math.cos(state.laser.angle);
  const sa = Math.sin(state.laser.angle);
  // aperture sits at the front of the laser body
  let ox = LASER_ANCHOR.x + ca * 36;
  let oy = LASER_ANCHOR.y + sa * 36;
  let dx = ca;
  let dy = sa;

  interface Pending {
    x: number; y: number; dx: number; dy: number;
    amp: number; phase: number; power: number; width: number;
    polar: number; gen: number;
    events: FieldEvent[];
    /** Foucault rig: rotating mirror this beam is parked on, + distance since */
    rot: { id: number; dist: number } | null;
  }
  const queue: Pending[] = [
    { x: ox, y: oy, dx, dy, amp: 1, phase: 0, power: state.laser.power, width: 2.2, polar: 0, gen: 0, events: [], rot: null },
  ];

  let guard = 0;
  while (queue.length > 0 && rays.length < MAX_RAYS && guard++ < 4000) {
    const p = queue.shift() as Pending;
    let { x, y, amp, phase, power, width, polar, gen } = p;
    dx = p.dx;
    dy = p.dy;
    let segsDone = 0;

    while (segsDone++ < MAX_SEGMENTS && rays.length < MAX_RAYS) {
      const hit = nearestHit(x, y, dx, dy, segs, EPS);
      const clipT = benchClip(x, y, dx, dy);
      const endT = hit !== null && hit.t <= clipT ? hit.t : clipT;
      // apertures on this path age as the ray travels
      for (const ev of p.events) ev.dist += endT;
      if (p.rot !== null) p.rot.dist += endT;

      if (hit === null || hit.t > clipT) {
        // runs off the bench
        addRay(rays, x, y, dx, dy, endT, {
          lambda: state.laser.lambda, amplitude: amp, phase, power, width, polarAngle: polar, gen,
        });
        break;
      }

      // draw the segment up to the hit
      addRay(rays, x, y, dx, dy, endT, {
        lambda: state.laser.lambda, amplitude: amp, phase: phase + k * endT, power, width, polarAngle: polar, gen,
      });
      phase += k * endT;
      const part = hit.seg.part;
      const hx = hit.x;
      const hy = hit.y;

      // transverse offset from the part centre, along the surface
      const tx = -Math.sin(part.angle);
      const ty = Math.cos(part.angle);
      const u = (hx - part.x) * tx + (hy - part.y) * ty;
      // axial component (along the part's normal/axis)
      const ax = Math.cos(part.angle);
      const ay = Math.sin(part.angle);
      const dz = dx * ax + dy * ay;

      let absorbed = false;
      let continueSame = false;

      switch (part.kind) {
        case 'mirror': {
          // reflect about the surface normal
          const dn = dx * ax + dy * ay;
          dx = dx - 2 * dn * ax;
          dy = dy - 2 * dn * ay;
          amp *= 0.98;
          power *= 0.98;
          break;
        }
        case 'rotmirror': {
          // Foucault: first hit parks the beam, the return hit deflects it by
          // 2·ΔΘ = 4·D·ω/c while the mirror turned during the round trip
          const dn = dx * ax + dy * ay;
          dx = dx - 2 * dn * ax;
          dy = dy - 2 * dn * ay;
          if (p.rot === null) {
            p.rot = { id: part.id, dist: 0 };
          } else if (p.rot.id === part.id) {
            // p.rot.dist is the round trip; the mirror turned for half of it
            const D = (p.rot.dist / 2) * BOARD_SCALE; // real metres, one way
            const omega = 2 * Math.PI * (part.params.omega ?? 1); // rad/s
            const delta = (4 * D * omega * (part.params.spin ?? 1)) / C_MS;
            const cs = Math.cos(delta);
            const sn = Math.sin(delta);
            const nx = dx * cs - dy * sn;
            const ny = dx * sn + dy * cs;
            dx = nx;
            dy = ny;
            p.rot = null;
          } else {
            p.rot = null;
          }
          amp *= 0.98;
          power *= 0.98;
          break;
        }
        case 'beamsplitter': {
          if (gen >= MAX_GEN || power * 0.5 < 0.005) {
            absorbed = true;
            break;
          }
          const glassOPD = 6.35; // ~12.7 mm of N-BK7, both ports
          const childPhase = phase + k * glassOPD;
          const childEvents = p.events.map((e) => ({ ...e }));
          queue.push({
            x: hx + dx * EPS, y: hy + dy * EPS, dx, dy,
            amp: amp * Math.SQRT1_2, phase: childPhase,
            power: power * 0.5, width, polar, gen: gen + 1,
            events: childEvents,
            rot: p.rot === null ? null : { ...p.rot },
          });
          // reflected port: mirror about the diagonal coating normal
          // (coating runs along the cube diagonal; approximate with the
          // part's surface normal rotated 45°)
          const cnx = Math.cos(part.angle + Math.PI / 4);
          const cny = Math.sin(part.angle + Math.PI / 4);
          const dn = dx * cnx + dy * cny;
          const rdx = dx - 2 * dn * cnx;
          const rdy = dy - 2 * dn * cny;
          queue.push({
            x: hx + rdx * EPS, y: hy + rdy * EPS, dx: rdx, dy: rdy,
            amp: amp * Math.SQRT1_2, phase: childPhase,
            power: power * 0.5, width, polar, gen: gen + 1,
            events: p.events.map((e) => ({ ...e })),
            rot: p.rot === null ? null : { ...p.rot },
          });
          absorbed = true;
          break;
        }
        case 'lensPCX':
        case 'lensPCC':
        case 'doublet': {
          const f = part.params.f ?? 50;
          if (Math.abs(f) > 0.5) {
            const dt = dx * tx + dy * ty;
            const dt2 = dt - u / f;
            const nd = norm(ax * dz + tx * dt2, ay * dz + ty * dt2);
            dx = nd.dx;
            dy = nd.dy;
            // quadratic phase of a thin lens: t(x) = exp(−i k u² / 2f)
            phase += (-k * u * u) / (2 * f);
          }
          amp *= 0.96;
          power *= 0.92;
          break;
        }
        case 'aperture': {
          const r = (part.params.diameter ?? 2) / 2;
          if (Math.abs(u) > r + width / 2) absorbed = true;
          else {
            if (p.events.length < 2) p.events.push({ kind: 'aperture', a: r * 2, sep: 0, dist: 0 });
            // scatter fan: the hologram rig's "object" point scatterer
            const sc = part.params.scatter ?? 0;
            if (sc > 0 && gen < MAX_GEN) {
              for (let k = -3; k <= 3; k++) {
                const a = k * 0.14;
                const cs = Math.cos(a);
                const sn = Math.sin(a);
                queue.push({
                  x: hx + dx * EPS, y: hy + dy * EPS,
                  dx: dx * cs - dy * sn, dy: dx * sn + dy * cs,
                  amp: amp * 0.3 * sc, phase, power: power * 0.09 * sc,
                  width: width * 1.4, polar, gen: gen + 1,
                  events: p.events.map((e) => ({ ...e })),
                  rot: p.rot === null ? null : { ...p.rot },
                });
              }
            }
          }
          break;
        }
        case 'slit': {
          const aMM = (part.params.width ?? 50) / 1000; // µm → mm, true value
          const tol = aMM / 2 + width / 2;
          if (Math.abs(u) > tol) absorbed = true;
          else if (p.events.length < 2) p.events.push({ kind: 'slit', a: aMM, sep: 0, dist: 0 });
          break;
        }
        case 'doubleSlit': {
          const aMM = (part.params.width ?? 50) / 1000;
          const sepMM = (part.params.separation ?? 250) / 1000;
          const tol = aMM / 2 + width / 2;
          const near = Math.min(Math.abs(u - sepMM / 2), Math.abs(u + sepMM / 2));
          if (near > tol) absorbed = true;
          else if (p.events.length < 2) p.events.push({ kind: 'doubleSlit', a: aMM, sep: sepMM, dist: 0 });
          break;
        }
        case 'grating': {
          const d = 1 / (part.params.linesPerMM ?? 600); // mm per line
          const dt = dx * tx + dy * ty;
          const orders: { dtm: number; eta: number }[] = [];
          for (let m = -3; m <= 3; m++) {
            const dtm = dt + (m * lambdaMm) / d;
            if (Math.abs(dtm) < 0.999) {
              // scalar blaze-ish envelope: strongest near the specular order
              const off = dtm - dt;
              const eta = 0.72 * Math.max(0, 1 - Math.abs(off) * 1.6);
              if (eta > 0.01) orders.push({ dtm, eta });
            }
          }
          orders.sort((a, b) => b.eta - a.eta);
          const top = orders[0];
          if (top === undefined) {
            absorbed = true;
            break;
          }
          // keep the strongest order on the main path, queue the rest
          for (let i = 1; i < orders.length; i++) {
            const o = orders[i];
            if (o === undefined) continue;
            if (power * o.eta < 0.004 || gen >= MAX_GEN) continue;
            const nd = norm(ax * Math.sqrt(1 - o.dtm * o.dtm) + tx * o.dtm, ay * Math.sqrt(1 - o.dtm * o.dtm) + ty * o.dtm);
            queue.push({
              x: hx + nd.dx * EPS, y: hy + nd.dy * EPS, dx: nd.dx, dy: nd.dy,
              amp: amp * Math.sqrt(o.eta), phase, power: power * o.eta,
              width: width * 1.15, polar, gen: gen + 1,
              events: p.events.map((e) => ({ ...e })),
              rot: p.rot === null ? null : { ...p.rot },
            });
          }
          const nd = norm(ax * Math.sqrt(1 - top.dtm * top.dtm) + tx * top.dtm, ay * Math.sqrt(1 - top.dtm * top.dtm) + ty * top.dtm);
          dx = nd.dx;
          dy = nd.dy;
          amp *= Math.sqrt(top.eta);
          power *= top.eta;
          break;
        }
        case 'prism': {
          // exact refraction through the triangle, Sellmeier dispersion
          const nGlass = glassIndex(state.laser.lambda, part.params.glass ?? 0);
          const res = tracePrism(hx, hy, dx, dy, part, nGlass, segs);
          if (res === null) {
            absorbed = true;
          } else {
            dx = res.dx;
            dy = res.dy;
            x = res.x;
            y = res.y;
            amp *= 0.96;
            power *= 0.92;
            continueSame = true;
          }
          break;
        }
        case 'nd': {
          const T = Math.pow(10, -(part.params.od ?? 1)) * 0.95;
          amp *= Math.sqrt(T);
          power *= T;
          break;
        }
        case 'colorFilter': {
          const centres = [645, 532, 450, 590];
          const c = centres[(part.params.pass ?? 1) - 1] ?? 645;
          const t = 0.92 * Math.exp(-Math.pow((state.laser.lambda - c) / 45, 2)) + 0.015;
          amp *= Math.sqrt(t);
          power *= t;
          break;
        }
        case 'polarizer': {
          const axis = part.angle + Math.PI / 2; // transmission axis along surface
          const c = Math.cos(polar - axis);
          amp *= c;
          power *= c * c;
          polar = axis;
          if (amp < 0) {
            amp = -amp;
            phase += Math.PI;
          }
          break;
        }
        case 'waveplate': {
          // round 1: transparent; Jones engine handles retardance later
          amp *= 0.99;
          power *= 0.98;
          break;
        }
        case 'plate': {
          absorbed = true;
          // developed plate: reconstruct with the incoming reference beam.
          // Local grating vector from the recorded fringes, f = (sinθR − sinθO)/λ;
          // order +λf rebuilds the object wavefront (virtual image at the
          // object point), order −λf the conjugate real image. Gabor 1948,
          // Leith–Upatnieks 1962.
          const dev = part.params.developed ?? 0;
          if (dev > 0 && gen < MAX_GEN) {
            const tX = -Math.sin(part.angle);
            const tY = Math.cos(part.angle);
            let nX = -tY;
            let nY = tX;
            if (nX * dx + nY * dy > 0) {
              nX = -nX;
              nY = -nY;
            }
            const y = u;
            const ox = part.params.ox ?? 0;
            const oy = part.params.oy ?? 60;
            const dxv = ox - y;
            const rl = Math.hypot(dxv, oy) || 1;
            const sinO = dxv / rl;
            const sinR = dx * tX + dy * tY;
            const lamMm = state.laser.lambda * 1e-6;
            const f = (sinR - sinO) / lamMm;
            const sinV = sinR + lamMm * f;
            const sinC = sinR - lamMm * f;
            const oX = -nX;
            const oY = -nY;
            const kids: [number, number][] = [
              [0.55, sinR],
              [0.25, sinV],
              [0.2, sinC],
            ];
            for (const [aa, ss] of kids) {
              if (Math.abs(ss) > 0.999) continue;
              const cc = Math.sqrt(1 - ss * ss);
              queue.push({
                x: hx + oX * EPS,
                y: hy + oY * EPS,
                dx: oX * cc + tX * ss,
                dy: oY * cc + tY * ss,
                amp: amp * aa,
                phase,
                power: power * aa * aa,
                width,
                polar,
                gen: gen + 1,
                events: p.events.map((e) => ({ ...e })),
                rot: null,
              });
            }
          }
          break;
        }
        case 'diffuser': {
          // ground glass: scatter the beam into an in-plane fan so lenses
          // downstream have a real bundle of rays to focus, not one ray
          const spread = ((part.params.spread ?? 60) * Math.PI) / 180;
          const N = 13;
          if (gen < MAX_GEN - 1) {
            for (let k = 0; k < N; k++) {
              const a = -spread / 2 + (spread * k) / (N - 1);
              const cs = Math.cos(a);
              const sn = Math.sin(a);
              queue.push({
                x: hx + dx * EPS,
                y: hy + dy * EPS,
                dx: dx * cs - dy * sn,
                dy: dx * sn + dy * cs,
                amp: (amp * 0.9) / Math.sqrt(N),
                phase,
                power: (power * 0.81) / N,
                width,
                polar,
                gen: gen + 1,
                events: [],
                rot: null,
              });
            }
          }
          absorbed = true;
          break;
        }
        case 'screen':
        case 'beamDump':
        case 'laser': {
          absorbed = true;
          break;
        }
        default:
          break;
      }

      if (absorbed) {
        if (part.kind === 'screen' || part.kind === 'plate') {
          const tx = -Math.sin(part.angle);
          const ty = Math.cos(part.angle);
          hits.push({
            x: hx, y: hy,
            lambda: state.laser.lambda,
            amplitude: amp, phase, power,
            partId: part.id,
            width,
            sinInc: dx * tx + dy * ty,
            u,
            events: p.events.map((e) => ({ ...e })),
          });
        }
        break;
      }
      if (!continueSame) {
        // nudge past the surface we just interacted with
        x = hx + dx * EPS;
        y = hy + dy * EPS;
      }
    }
  }

  return { rays, hits };
}

/** Refract a ray through the 60° prism; returns the exit point/direction. */
function tracePrism(
  hx: number, hy: number, dx: number, dy: number,
  part: Part, nGlass: number, segs: Seg[],
): { x: number; y: number; dx: number; dy: number } | null {
  const prismSegs = segs.filter((s) => s.part === part);
  if (prismSegs.length !== 3) return null;
  // entry: refract at the hit face
  const entry = prismSegs.find((s) => {
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const l = Math.hypot(ex, ey);
    const nx = -ey / l;
    const ny = ex / l;
    return Math.abs((hx - s.ax) * nx + (hy - s.ay) * ny) < 0.05;
  });
  if (entry === undefined) return null;
  let ex = entry.bx - entry.ax;
  let ey = entry.by - entry.ay;
  const el = Math.hypot(ex, ey);
  ex /= el;
  ey /= el;
  let nx = -ey;
  let ny = ex;
  if (nx * dx + ny * dy > 0) {
    nx = -nx;
    ny = -ny;
  }
  let out = refract(dx, dy, nx, ny, 1, nGlass);
  if (out === null) return null; // TIR at entry (shouldn't happen from air)
  let cx = hx;
  let cy = hy;
  dx = out.dx;
  dy = out.dy;
  // internal walk: find the next face, refract out or TIR
  for (let bounce = 0; bounce < 4; bounce++) {
    let best: { t: number; seg: Seg; nx: number; ny: number } | null = null;
    for (const s of prismSegs) {
      if (s === entry && bounce === 0) {
        // allow re-entry check against other faces only after first hop
      }
      const t = raySeg(cx, cy, dx, dy, s, EPS);
      if (t === null) continue;
      const sx = s.bx - s.ax;
      const sy = s.by - s.ay;
      const l = Math.hypot(sx, sy);
      let snx = -sy / l;
      let sny = sx / l;
      if (snx * dx + sny * dy > 0) {
        snx = -snx;
        sny = -sny;
      }
      if (best === null || t < best.t) best = { t, seg: s, nx: snx, ny: sny };
    }
    if (best === null) return null;
    cx += dx * best.t;
    cy += dy * best.t;
    const r = refract(dx, dy, best.nx, best.ny, nGlass, 1);
    if (r !== null) {
      return { x: cx + r.dx * EPS, y: cy + r.dy * EPS, dx: r.dx, dy: r.dy };
    }
    // TIR: reflect and keep walking inside
    const dn = dx * best.nx + dy * best.ny;
    dx = dx - 2 * dn * best.nx;
    dy = dy - 2 * dn * best.ny;
    cx += dx * EPS;
    cy += dy * EPS;
  }
  return null; // stuck inside; absorb
}