import type { Ray } from '../types';
import { wavelengthToRGB } from './color';
import type { TraceHit } from '../optics/trace';

/**
 * Beams are drawn additively: a wide soft glow, a mid halo and a hot core,
 * all in the beam's wavelength colour (IR/UV get false colours). Intensity
 * follows the carried power relative to the laser's full power.
 */
export function drawRays(ctx: CanvasRenderingContext2D, rays: Ray[], refPower: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const r of rays) {
    const inten = Math.min(1, Math.sqrt(Math.max(0, r.power) / Math.max(0.001, refPower)));
    if (inten <= 0.004) continue;
    const { r: R, g: G, b: B } = wavelengthToRGB(r.lambda);
    const cr = Math.round(255 * Math.min(1, R));
    const cg = Math.round(255 * Math.min(1, G));
    const cb = Math.round(255 * Math.min(1, B));
    // hot core mixes toward white, but keeps the wavelength hue
    const wr = Math.round(255 * Math.min(1, R * 0.55 + 0.45));
    const wg = Math.round(255 * Math.min(1, G * 0.55 + 0.45));
    const wb = Math.round(255 * Math.min(1, B * 0.55 + 0.45));
    const w = Math.max(1.0, r.width);
    // soft halo stays additive; the body paints over the background so the
    // line keeps ONE colour across bright plate and dark holes (additive
    // bodies turned every hole into a saturated dot along the beam)
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.07 * inten})`;
    ctx.lineWidth = w * 5;
    ctx.beginPath();
    ctx.moveTo(r.x0, r.y0);
    ctx.lineTo(r.x1, r.y1);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    const passes: [number, string][] = [
      [w * 2.2, `rgba(${cr},${cg},${cb},${0.3 * inten})`],
      [w, `rgba(${cr},${cg},${cb},${0.75 * inten})`],
      [w * 0.45, `rgba(${wr},${wg},${wb},${0.9 * inten})`],
    ];
    for (const [lw, style] of passes) {
      ctx.strokeStyle = style;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(r.x0, r.y0);
      ctx.lineTo(r.x1, r.y1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Soft scatter glow where a beam is absorbed (screen, dump, edge…). */
export function drawHitGlows(ctx: CanvasRenderingContext2D, hits: TraceHit[], refPower: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const h of hits) {
    const inten = Math.min(1, Math.sqrt(Math.max(0, h.power) / Math.max(0.001, refPower)));
    if (inten <= 0.004) continue;
    const { r, g, b } = wavelengthToRGB(h.lambda);
    const rad = 2.2 + 2.5 * inten;
    const grad = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, rad);
    grad.addColorStop(0, `rgba(${Math.round(255 * Math.min(1, r))},${Math.round(255 * Math.min(1, g))},${Math.round(255 * Math.min(1, b))},${0.75 * inten})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(h.x, h.y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}