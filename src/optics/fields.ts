import type { Part } from '../types';
import type { TraceHit } from './trace';
import { wavelengthToRGB } from '../render/color';

/**
 * Scalar field engine for screens and plates.
 *
 * Rays carry complex amplitude (amplitude + accumulated phase). A screen sums
 * the contributions of every ray that lands on it as complex fields, so two
 * coherent arms interfere (Michelson), and apertures along the path expand the
 * contribution into their analytic Fraunhofer pattern (Young's double slit,
 * Airy disk, single-slit sinc²). Cross terms are damped by the source's
 * coherence envelope |γ(Δφ)| = exp(−|Δφ|·λ / 2L_c).
 *
 * Intensity is accumulated in linear light, tone-mapped with 1−exp(−I/Iref)
 * and gamma-encoded (2.2) before it touches the canvas.
 */

const K_MM = 2 * Math.PI; // per mm at λ=1mm; use k = 2π/λ_mm per call

export function sinc(u: number): number {
  if (Math.abs(u) < 1e-9) return 1;
  return Math.sin(u) / u;
}

/** Bessel J1: power series below x=8, asymptotic above. */
export function j1(x: number): number {
  const ax = Math.abs(x);
  const sign = x < 0 ? -1 : 1;
  if (ax < 8) {
    let t = ax / 2;
    let sum = t;
    for (let k = 1; k < 40; k++) {
      t *= -(ax * ax) / 4 / (k * (k + 1));
      sum += t;
      if (Math.abs(t) < 1e-13 * Math.abs(sum)) break;
    }
    return sign * sum;
  }
  // DLMF asymptotic, ν=1: χ = x − 3π/4
  const chi = ax - (3 * Math.PI) / 4;
  const p = 1 + 15 / (128 * ax * ax);
  const q = 3 / (8 * ax);
  return sign * Math.sqrt(2 / (Math.PI * ax)) * (Math.cos(chi) * p - Math.sin(chi) * q);
}

/** Sellmeier glass index; glass 0 = N-BK7, 1 = fused silica. λ in nm. */
export function glassIndex(lambdaNm: number, glass: number): number {
  const l = lambdaNm / 1000; // µm
  const l2 = l * l;
  let n2: number;
  if (glass === 1) {
    n2 =
      1 +
      (0.6961663 * l2) / (l2 - 0.004679148) +
      (0.4079426 * l2) / (l2 - 0.01351206) +
      (0.8974794 * l2) / (l2 - 97.934);
  } else {
    n2 =
      1 +
      (1.03961212 * l2) / (l2 - 0.00600069867) +
      (0.231792344 * l2) / (l2 - 0.0200179144) +
      (1.01046945 * l2) / (l2 - 103.560653);
  }
  return Math.sqrt(n2);
}

/** Coherence envelope |γ| for a phase difference Δφ (rad). */
export function coherenceEnvelope(deltaPhase: number, lambdaNm: number, coherenceM: number): number {
  if (coherenceM <= 0) return 1;
  const lam = lambdaNm * 1e-9;
  return Math.exp((-Math.abs(deltaPhase) * lam) / (2 * coherenceM));
}

interface Contribution {
  /** real amplitude at this screen position (incl. aperture pattern) */
  amp: number;
  /** total phase (rad) */
  phase: number;
}

/**
 * Complex field contributions of one ray hit at screen-tangent coordinate x
 * (mm from the hit point, along the screen's length).
 */
function contribution(hit: TraceHit, x: number, lambdaNm: number): Contribution {
  const lamMm = lambdaNm * 1e-6;
  const k = K_MM / lamMm;
  // positions on the screen are relative to WHERE THE RAY LANDED
  const xr = x - hit.u;
  // plane-wave phase across the screen from the incidence angle
  let phase = hit.phase + k * xr * hit.sinInc;
  let amp = hit.amplitude;
  // beam footprint along the screen length (only when no aperture reshapes it)
  if (hit.events.length === 0) {
    const w = Math.max(0.4, hit.width);
    amp *= Math.exp(-(xr * xr) / (2 * (w / 2) * (w / 2)));
  }

  for (const ev of hit.events) {
    const d = Math.max(1, ev.dist);
    if (ev.kind === 'slit' || ev.kind === 'doubleSlit') {
      const a = Math.max(0.004, ev.a); // mm
      const r = Math.sqrt(d * d + xr * xr);
      const sinT = xr / r;
      const env = sinc((Math.PI * a * sinT) / lamMm);
      if (ev.kind === 'slit') {
        amp *= Math.abs(env);
        phase += k * r - k * d;
      } else {
        const sep = Math.max(0.02, ev.sep);
        const r1 = Math.sqrt(d * d + (xr - sep / 2) * (xr - sep / 2));
        const r2 = Math.sqrt(d * d + (xr + sep / 2) * (xr + sep / 2));
        // two coherent slit waves under the shared single-slit envelope
        const re = env * (Math.cos(k * (r1 - d)) + Math.cos(k * (r2 - d)));
        const im = env * (Math.sin(k * (r1 - d)) + Math.sin(k * (r2 - d)));
        amp *= Math.hypot(re, im);
        phase += Math.atan2(im, re);
      }
    } else if (ev.kind === 'aperture') {
      const D = Math.max(0.004, ev.a);
      const r = Math.sqrt(d * d + xr * xr);
      const u = ((Math.PI * D) / lamMm) * (xr / r);
      const airy = Math.abs(u) < 1e-6 ? 1 : (2 * j1(u)) / u;
      amp *= Math.abs(airy);
    }
  }
  return { amp, phase };
}

/** Total intensity profile along the screen length, per tangent sample. */
export function screenProfile(
  hits: TraceHit[],
  lambdaNm: number,
  coherenceM: number,
  samples: number,
  halfLenMM: number,
): Float32Array {
  const I = new Float32Array(samples);
  if (hits.length === 0) return I;
  const lamMm = lambdaNm * 1e-6;
  for (let s = 0; s < samples; s++) {
    const x = -halfLenMM + (2 * halfLenMM * s) / (samples - 1);
    const contribs: Contribution[] = hits.map((h) => contribution(h, x, lambdaNm));
    let sum = 0;
    for (let i = 0; i < contribs.length; i++) {
      const ci = contribs[i];
      if (ci === undefined) continue;
      sum += ci.amp * ci.amp;
      for (let j = i + 1; j < contribs.length; j++) {
        const cj = contribs[j];
        if (cj === undefined) continue;
        const dphi = ci.phase - cj.phase;
        sum +=
          2 * ci.amp * cj.amp *
          coherenceEnvelope(dphi, lambdaNm, coherenceM) *
          Math.cos(dphi);
      }
    }
    I[s] = sum;
  }
  return I;
}

/** Tone map + gamma, write RGBA into a 1-row ImageData-like buffer. */
export function toneMap(I: Float32Array, iref: number, lambdaNm: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(I.length * 4);
  const { r, g, b } = wavelengthToRGB(lambdaNm);
  for (let i = 0; i < I.length; i++) {
    const t = 1 - Math.exp(-(I[i] ?? 0) / Math.max(1e-9, iref));
    const e = Math.pow(Math.min(1, t), 1 / 2.2);
    out[i * 4] = Math.round(255 * e * r);
    out[i * 4 + 1] = Math.round(255 * e * g);
    out[i * 4 + 2] = Math.round(255 * e * b);
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * Draw the live intensity profile onto the screen card (edge-on in top-down
 * view): a strip of tone-mapped colour along the card's length. Fine fringes
 * are spatially averaged here — the inspector's screen view shows them at
 * magnification.
 */
export function drawScreenPattern(
  ctx: CanvasRenderingContext2D,
  part: Part,
  hits: TraceHit[],
  lambdaNm: number,
  coherenceM: number,
): void {
  const sizeMM = part.params.size ?? 120;
  const h = sizeMM * 0.72;
  const N = 160;
  let I: Float32Array;
  if (part.kind === 'plate') {
    // recorded fringes are micron-scale (300-3000 lines/mm): at bench scale
    // they alias into a uniform sheen, so the card shows the sheen and the
    // inspector view shows the fringes magnified
    I = new Float32Array(N);
    for (let s = 0; s < N; s++) I[s] = 1;
  } else {
    I = screenProfile(hits, lambdaNm, coherenceM, N, h / 2);
  }
  // average over fine structure so the edge-on card shows the envelope
  const smooth = new Float32Array(N);
  const win = 5;
  for (let s = 0; s < N; s++) {
    let acc = 0;
    let n = 0;
    for (let t = Math.max(0, s - win); t <= Math.min(N - 1, s + win); t++) {
      acc += I[t] ?? 0;
      n++;
    }
    smooth[s] = acc / n;
  }
  const maxI = Math.max(...smooth, 1e-9);
  const iref = maxI * 0.35;
  const cell = h / N;
  for (let s = 0; s < N; s++) {
    const t = 1 - Math.exp(-(smooth[s] ?? 0) / iref);
    if (t < 0.004) continue;
    const e = Math.pow(Math.min(1, t), 1 / 2.2);
    const { r, g, b } = wavelengthToRGB(lambdaNm);
    ctx.fillStyle = `rgba(${Math.round(255 * e * r)},${Math.round(255 * e * g)},${Math.round(255 * e * b)},${0.55 + 0.45 * e})`;
    const y = -h / 2 + s * cell;
    ctx.fillRect(-1.6, y, 3.2, cell + 0.15);
  }
}

/**
 * Magnified 2D screen view for the inspector: renders I(x, z) where x is
 * along the screen length and z is out of the bench plane. Circular apertures
 * get their true 2D Airy pattern; slits are uniform along z.
 */
export function renderScreenView(
  canvas: HTMLCanvasElement,
  hits: TraceHit[],
  lambdaNm: number,
  coherenceM: number,
  part: Part,
): void {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  const W = canvas.width;
  const H = canvas.height;
  const img = ctx.createImageData(W, H);
  const data = img.data;
  if (part.kind === 'plate') {
    // micron-scale fringes, magnified: |R + O|² cross term between the plane
    // reference wave and the spherical object wave. Near the plate axis the
    // fringes are wide; they tighten toward the edges, so the window sits
    // off-axis where the recording is dense.
    const extent = 0.06; // mm half-width
    const xc = 20; // mm off-axis, where fringes run a few µm
    const lamMm = lambdaNm * 1e-6;
    const k = (2 * Math.PI) / lamMm;
    const ox = part.params.ox ?? 0;
    const oy = part.params.oy ?? 60;
    const rx = part.params.rx ?? 0;
    const { r: cr, g: cg, b: cb } = wavelengthToRGB(lambdaNm);
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const x = xc + ((px - W / 2) / W) * 2 * extent;
        const r = Math.hypot(ox - x, oy);
        const I = 1 + 0.85 * Math.cos(k * (x * rx - r));
        const t = 1 - Math.exp(-I / 0.6);
        const e = Math.pow(Math.min(1, t), 1 / 2.2);
        const o = (py * W + px) * 4;
        data[o] = Math.round(255 * e * cr);
        data[o + 1] = Math.round(255 * e * cg);
        data[o + 2] = Math.round(255 * e * cb);
        data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(8, H - 12, 40, 3);
    ctx.font = '10px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(`${(((80 * extent) / W) * 1000).toFixed(1)} µm`, 52, H - 8);
    return;
  }
  if (hits.length === 0) {
    ctx.putImageData(img, 0, 0);
    return;
  }
  // The window must cover what actually lands on the pane: the footprint of
  // every hit along the screen's length (bench view is edge-on, so this is
  // where the beam lines visibly touch), capped by the pane's physical half
  // length. Aperture patterns can widen it again.
  const hMM = (part.params.size ?? 120) * 0.36;
  const tX = -Math.sin(part.angle);
  const tY = Math.cos(part.angle);
  let hitExt = 0;
  for (const h of hits) {
    const u = (h.x - part.x) * tX + (h.y - part.y) * tY;
    hitExt = Math.max(hitExt, Math.abs(u));
  }
  let patExt = 0;
  const hit = hits[0];
  if (hit !== undefined) {
    for (const ev of hit.events) {
      const d = Math.max(1, ev.dist);
      if (ev.kind === 'doubleSlit') {
        const fringe = (lambdaNm * 1e-6 * d) / Math.max(0.02, ev.sep);
        patExt = Math.max(patExt, Math.min(60, fringe * 14));
      } else if (ev.kind === 'slit') {
        const env = (lambdaNm * 1e-6 * d) / Math.max(0.004, ev.a);
        patExt = Math.max(patExt, Math.min(80, env * 3));
      } else if (ev.kind === 'aperture') {
        const airy = (1.22 * lambdaNm * 1e-6 * d) / Math.max(0.004, ev.a);
        patExt = Math.max(patExt, Math.min(80, airy * 6));
      }
    }
  }
  const extent = Math.min(hMM + 1, Math.max(10, hitExt * 1.15 + 3, patExt));
  const lamMm = lambdaNm * 1e-6;
  const k = K_MM / lamMm;
  for (let py = 0; py < H; py++) {
    const z = ((py - H / 2) / H) * 2 * extent;
    for (let px = 0; px < W; px++) {
      const x = ((px - W / 2) / W) * 2 * extent;
      let sum = 0;
      const contribs: Contribution[] = hits.map((h) => {
        // 2D variant: radial distance for apertures, x-only for slits;
        // everything is relative to where this ray landed (h.u)
        const xr = x - h.u;
        const lamMmL = lambdaNm * 1e-6;
        const kL = K_MM / lamMmL;
        let phase = h.phase + kL * xr * h.sinInc;
        let amp = h.amplitude;
        if (h.events.length === 0) {
          const w = Math.max(0.4, h.width);
          // a point-like beam spot is round on the screen surface: the
          // footprint Gaussian applies across BOTH visible axes
          amp *= Math.exp(-(xr * xr) / (2 * (w / 2) * (w / 2)));
          amp *= Math.exp(-(z * z) / (2 * (w / 2) * (w / 2)));
        }
        for (const ev of h.events) {
          const d = Math.max(1, ev.dist);
          if (ev.kind === 'slit') {
            const a = Math.max(0.004, ev.a);
            const r = Math.sqrt(d * d + xr * xr);
            amp *= Math.abs(sinc((Math.PI * a * (xr / r)) / lamMmL));
            phase += kL * r - kL * d;
          } else if (ev.kind === 'doubleSlit') {
            const a = Math.max(0.004, ev.a);
            const sep = Math.max(0.02, ev.sep);
            const r1 = Math.sqrt(d * d + (xr - sep / 2) * (xr - sep / 2));
            const r2 = Math.sqrt(d * d + (xr + sep / 2) * (xr + sep / 2));
            const env = sinc((Math.PI * a * (xr / Math.sqrt(d * d + xr * xr))) / lamMmL);
            const re = env * (Math.cos(kL * (r1 - d)) + Math.cos(kL * (r2 - d)));
            const im = env * (Math.sin(kL * (r1 - d)) + Math.sin(kL * (r2 - d)));
            amp *= Math.hypot(re, im);
            phase += Math.atan2(im, re);
          } else if (ev.kind === 'aperture') {
            const D = Math.max(0.004, ev.a);
            const rho = Math.sqrt(xr * xr + z * z);
            const r = Math.sqrt(d * d + rho * rho);
            const u = ((Math.PI * D) / lamMmL) * (rho / r);
            amp *= Math.abs(u < 1e-6 ? 1 : (2 * j1(u)) / u);
          }
        }
        return { amp, phase };
      });
      for (let i = 0; i < contribs.length; i++) {
        const ci = contribs[i];
        if (ci === undefined) continue;
        sum += ci.amp * ci.amp;
        for (let j = i + 1; j < contribs.length; j++) {
          const cj = contribs[j];
          if (cj === undefined) continue;
          const dphi = ci.phase - cj.phase;
          sum += 2 * ci.amp * cj.amp * coherenceEnvelope(dphi, lambdaNm, coherenceM) * Math.cos(dphi);
        }
      }
      const t = 1 - Math.exp(-sum / 0.35);
      const e = Math.pow(Math.min(1, t), 1 / 2.2);
      const { r, g, b } = wavelengthToRGB(lambdaNm);
      const o = (py * W + px) * 4;
      data[o] = Math.round(255 * e * r);
      data[o + 1] = Math.round(255 * e * g);
      data[o + 2] = Math.round(255 * e * b);
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // scale bar
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(8, H - 12, 40, 3);
  ctx.font = '10px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const mmPer40px = (80 * extent) / W;
  ctx.fillText(`${mmPer40px.toFixed(1)} mm`, 52, H - 8);
}