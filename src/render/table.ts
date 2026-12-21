import { BENCH, GRID_OFF, HOLE_PITCH, HOLE_RADIUS } from '../state';

/**
 * The breadboard is drawn once into an offscreen canvas at a fixed world
 * resolution and blitted with the camera transform. 3 px/mm keeps the brushed
 * texture and the counterbored holes crisp at normal zoom.
 */
const PX_PER_MM = 3;

let cache: { finish: string; cv: HTMLCanvasElement } | null = null;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTableCache(finish: 'silver' | 'black'): HTMLCanvasElement {
  const w = Math.round(BENCH.w * PX_PER_MM);
  const h = Math.round(BENCH.h * PX_PER_MM);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (ctx === null) throw new Error('no 2d context');

  // --- base aluminium: soft vertical gradient, brighter at the top ---
  const dark = finish === 'black';
  const base = ctx.createLinearGradient(0, 0, 0, h);
  if (dark) {
    base.addColorStop(0, '#2e3136');
    base.addColorStop(0.45, '#232629');
    base.addColorStop(1, '#17191c');
  } else {
    base.addColorStop(0, '#c7ccd2');
    base.addColorStop(0.45, '#b4bac1');
    base.addColorStop(1, '#9aa1a9');
  }
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // --- brushed streaks: deterministic horizontal grain ---
  const rnd = mulberry(20261221);
  ctx.save();
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * h;
    const x0 = rnd() * w * 0.3;
    const len = w * (0.15 + rnd() * 0.85);
    const light = rnd() > 0.5;
    ctx.strokeStyle = light
      ? `rgba(255,255,255,${(dark ? 0.012 : 0.015) + rnd() * (dark ? 0.028 : 0.05)})`
      : `rgba(${dark ? '0,0,0' : '40,46,54'},${(dark ? 0.05 : 0.012) + rnd() * (dark ? 0.07 : 0.04)})`;
    ctx.lineWidth = 0.6 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + len, y + (rnd() - 0.5) * 2);
    ctx.stroke();
  }
  ctx.restore();

  // --- broad soft sheen bands (mill finish) ---
  for (let i = 0; i < 5; i++) {
    const y = (i + 0.5) * (h / 5) + (rnd() - 0.5) * 40;
    const g = ctx.createLinearGradient(0, y - 60, 0, y + 60);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${(dark ? 0.015 : 0.03) + rnd() * (dark ? 0.015 : 0.03)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 60, w, 120);
  }

  // --- 1/4-20 hole grid: chamfer ring + dark tapped hole ---
  const r = HOLE_RADIUS * PX_PER_MM;
  const chamfer = r * 1.5;
  const nx = Math.floor(BENCH.w / HOLE_PITCH);
  const ny = Math.floor(BENCH.h / HOLE_PITCH);
  for (let iy = 0; iy <= ny; iy++) {
    for (let ix = 0; ix <= nx; ix++) {
      const x = (GRID_OFF.x + ix * HOLE_PITCH) * PX_PER_MM;
      const y = (GRID_OFF.y + iy * HOLE_PITCH) * PX_PER_MM;
      if (x < 8 || y < 8 || x > w - 8 || y > h - 8) continue;
      // chamfer: slightly darker ring with a highlight on the lower lip
      const cg = ctx.createRadialGradient(x, y, r * 0.6, x, y, chamfer);
      if (dark) {
        cg.addColorStop(0, 'rgba(0,0,0,0.55)');
        cg.addColorStop(0.72, 'rgba(90,96,104,0.22)');
      } else {
        cg.addColorStop(0, 'rgba(70,76,84,0.55)');
        cg.addColorStop(0.72, 'rgba(90,96,104,0.28)');
      }
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, chamfer, 0, Math.PI * 2);
      ctx.fill();
      // the hole itself
      ctx.fillStyle = dark ? '#08090b' : '#14171b';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // thread glint: a faint crescent inside the hole
      ctx.strokeStyle = dark ? 'rgba(120,128,136,0.18)' : 'rgba(160,170,180,0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }

  // --- engraved maker's mark, bottom-right like a real breadboard ---
  ctx.save();
  ctx.font = `${11 * PX_PER_MM / 3}px 'Helvetica Neue', Arial, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillStyle = dark ? 'rgba(190,196,202,0.4)' : 'rgba(60,66,74,0.5)';
  ctx.fillText('TEMPLE OF LIGHT · 1/4-20 · 25.4 mm GRID', w - 14 * PX_PER_MM / 3, h - 10 * PX_PER_MM / 3);
  ctx.restore();

  // --- milled edge: bevel + inner shadow ---
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.strokeStyle = dark ? 'rgba(0,0,0,0.8)' : 'rgba(30,34,40,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(3.5, 3.5, w - 7, h - 7);

  return cv;
}

/** Blit the breadboard (with its drop shadow) in world coordinates. */
export function drawTable(ctx: CanvasRenderingContext2D, finish: 'silver' | 'black'): void {
  if (cache === null || cache.finish !== finish) cache = { finish, cv: buildTableCache(finish) };
  const s = PX_PER_MM;
  // drop shadow under the bench
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 30 / (s / 3);
  ctx.shadowOffsetY = 10 / (s / 3);
  ctx.fillStyle = '#23262b';
  ctx.fillRect(0, 0, BENCH.w, BENCH.h);
  ctx.restore();
  ctx.drawImage(cache.cv, 0, 0, BENCH.w, BENCH.h);
}