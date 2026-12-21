import type { Part } from '../types';

/**
 * Top-down schematic pieces, drawn in millimetres with the origin at the part
 * centre and the optical axis along local +x. Flat optics present their
 * surface perpendicular to +x (the surface normal is the part's angle).
 *
 * Style: realistic black-anodised mounts and steel hardware, but the optical
 * element itself is drawn as a crisp schematic glyph so it reads instantly
 * from above — the "optics blueprint" look.
 */

const ANODISED = '#1b1e23';
const ANODISED_EDGE = 'rgba(255,255,255,0.14)';
const STEEL_HI = '#787f88';
const STEEL_LO = '#3c4149';
const GLASS_FILL = 'rgba(170,215,255,0.16)';
const GLASS_EDGE = 'rgba(205,238,255,0.85)';
const SHADOW = 'rgba(0,0,0,0.35)';

/** Selection / hit radius per kind, mm. */
export function partRadius(kind: Part['kind']): number {
  switch (kind) {
    case 'laser':
      return 40;
    case 'screen':
      return 66;
    case 'plate':
      return 56;
    case 'prism':
      return 18;
    case 'diffuser':
      return 17;
    default:
      return 17;
  }
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Soft fake drop shadow (device-independent, scales with the world). */
function shadowRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.fillStyle = SHADOW;
  rr(ctx, x + 1.6, y + 2.2, w, h, r);
  ctx.fill();
}

function mountPlate(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  shadowRR(ctx, -w / 2, -h / 2, w, h, 2.5);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, STEEL_HI);
  g.addColorStop(0.5, '#565c64');
  g.addColorStop(1, STEEL_LO);
  ctx.fillStyle = g;
  rr(ctx, -w / 2, -h / 2, w, h, 2.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // two 1/4-20 screw heads
  ctx.fillStyle = '#22262b';
  for (const sx of [-w / 2 + 4, w / 2 - 4]) {
    ctx.beginPath();
    ctx.arc(sx, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(sx - 1.1, 0);
    ctx.lineTo(sx + 1.1, 0);
    ctx.stroke();
  }
}

/** The post itself, seen from above: a dark circle with a machined ring. */
function post(ctx: CanvasRenderingContext2D, r = 4): void {
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  g.addColorStop(0, '#8a919a');
  g.addColorStop(0.7, '#4a5058');
  g.addColorStop(1, '#23272c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
}

/** Vertical hatch marks behind a surface (the classic "this side is backed"). */
function hatch(ctx: CanvasRenderingContext2D, x: number, halfLen: number, dir: number): void {
  ctx.strokeStyle = 'rgba(230,240,250,0.55)';
  ctx.lineWidth = 0.7;
  for (let y = -halfLen; y <= halfLen; y += 3.2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - dir * 3.4, y + 3.4);
    ctx.stroke();
  }
}

/** A flat optic's glass element: rectangle `thick` deep along x, `len` tall. */
function glassEl(ctx: CanvasRenderingContext2D, thick: number, len: number, tint?: string): void {
  const g = ctx.createLinearGradient(-thick / 2, 0, thick / 2, 0);
  g.addColorStop(0, tint ?? GLASS_FILL);
  g.addColorStop(0.5, 'rgba(230,245,255,0.30)');
  g.addColorStop(1, tint ?? GLASS_FILL);
  ctx.fillStyle = g;
  ctx.fillRect(-thick / 2, -len / 2, thick, len);
  ctx.strokeStyle = GLASS_EDGE;
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-thick / 2, -len / 2, thick, len);
}

export function drawPart(ctx: CanvasRenderingContext2D, part: Part, t: number, lit = true): void {
  ctx.save();
  ctx.translate(part.x, part.y);
  ctx.rotate(part.angle);
  switch (part.kind) {
    case 'laser':
      drawLaser(ctx, t, lit);
      break;
    case 'mirror':
      drawMirror(ctx);
      break;
    case 'rotmirror':
      drawRotMirror(ctx, t);
      break;
    case 'beamsplitter':
      drawBSplit(ctx);
      break;
    case 'lensPCX':
      drawLens(ctx, 'pcx', part.params.f ?? 50);
      break;
    case 'lensPCC':
      drawLens(ctx, 'pcc', part.params.f ?? -50);
      break;
    case 'doublet':
      drawLens(ctx, 'dbl', part.params.f ?? 75);
      break;
    case 'aperture':
      drawAperture(ctx, part);
      break;
    case 'slit':
      drawSlit(ctx, part.params.width ?? 50);
      break;
    case 'doubleSlit':
      drawDoubleSlit(ctx, part.params.width ?? 50, part.params.separation ?? 250);
      break;
    case 'grating':
      drawGrating(ctx, part.params.linesPerMM ?? 600);
      break;
    case 'nd':
      drawND(ctx, part.params.od ?? 1);
      break;
    case 'colorFilter':
      drawColorFilter(ctx, part.params.pass ?? 1);
      break;
    case 'polarizer':
      drawPolarizer(ctx);
      break;
    case 'waveplate':
      drawWaveplate(ctx, part.params.type ?? 2);
      break;
    case 'prism':
      drawPrism(ctx, part.params.glass ?? 0);
      break;
    case 'diffuser':
      drawDiffuser(ctx);
      break;
    case 'beamDump':
      drawDump(ctx);
      break;
    case 'screen':
      drawScreen(ctx, part.params.size ?? 120);
      break;
    case 'plate':
      drawPlate(ctx, part.params.size ?? 100);
      break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- parts ----

function drawLaser(ctx: CanvasRenderingContext2D, t: number, lit: boolean): void {
  // base plate
  shadowRR(ctx, -34, -16, 48, 32, 3);
  const bg = ctx.createLinearGradient(0, -16, 0, 16);
  bg.addColorStop(0, STEEL_HI);
  bg.addColorStop(1, STEEL_LO);
  ctx.fillStyle = bg;
  rr(ctx, -34, -16, 48, 32, 3);
  ctx.fill();
  // body: black anodised tube with heat-sink fins
  shadowRR(ctx, -30, -11, 62, 22, 4);
  const body = ctx.createLinearGradient(0, -11, 0, 11);
  body.addColorStop(0, '#33383f');
  body.addColorStop(0.5, ANODISED);
  body.addColorStop(1, '#101216');
  ctx.fillStyle = body;
  rr(ctx, -30, -11, 62, 22, 4);
  ctx.fill();
  ctx.strokeStyle = ANODISED_EDGE;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1.1;
  for (let x = -26; x <= 14; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, -10);
    ctx.lineTo(x, 10);
    ctx.stroke();
  }
  // front collar + aperture
  ctx.fillStyle = '#2a2e34';
  rr(ctx, 30, -7, 8, 14, 2);
  ctx.fill();
  ctx.strokeStyle = ANODISED_EDGE;
  ctx.stroke();
  const pulse = lit ? 0.75 + 0.25 * Math.sin(t * 2.2) : 0.06;
  ctx.fillStyle = `rgba(255,60,40,${pulse})`;
  ctx.beginPath();
  ctx.arc(35, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lit ? 'rgba(255,190,160,0.9)' : 'rgba(120,90,80,0.5)';
  ctx.beginPath();
  ctx.arc(35, 0, 0.9, 0, Math.PI * 2);
  ctx.fill();
  // power LED
  ctx.fillStyle = lit ? 'rgba(120,255,140,0.8)' : 'rgba(60,80,60,0.5)';
  ctx.beginPath();
  ctx.arc(-24, -7, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawRotMirror(ctx: CanvasRenderingContext2D, t: number): void {
  mountPlate(ctx, 14, 20);
  post(ctx, 3.4);
  // spin blur: ghost faces sweeping around the normal
  const sweep = Math.sin(t * 6) * 0.22;
  for (const g of [-1, 0, 1]) {
    ctx.save();
    ctx.rotate(sweep * g * 0.5);
    ctx.strokeStyle = g === 0 ? 'rgba(232,242,250,0.95)' : 'rgba(160,180,200,0.25)';
    ctx.lineWidth = g === 0 ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -12.7);
    ctx.lineTo(0, 12.7);
    ctx.stroke();
    ctx.restore();
  }
  // rotation arc + hub
  ctx.strokeStyle = 'rgba(255,170,90,0.8)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, t * 4, t * 4 + 1.6);
  ctx.stroke();
  ctx.fillStyle = '#2a2e34';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
}

function drawMirror(ctx: CanvasRenderingContext2D): void {
  mountPlate(ctx, 14, 20);
  post(ctx, 3.4);
  // reflective surface: bright gradient line facing +x
  const g = ctx.createLinearGradient(-1.5, 0, 1.5, 0);
  g.addColorStop(0, '#5d6a78');
  g.addColorStop(0.5, '#e8f2fa');
  g.addColorStop(1, '#9fb2c4');
  ctx.fillStyle = g;
  ctx.fillRect(-1.2, -12.7, 2.4, 25.4);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(-1.2, -12.7, 2.4, 25.4);
  hatch(ctx, -1.6, 12.7, -1);
}

function drawBSplit(ctx: CanvasRenderingContext2D): void {
  mountPlate(ctx, 18, 18);
  // cube body
  shadowRR(ctx, -6.35, -6.35, 12.7, 12.7, 1);
  ctx.fillStyle = GLASS_FILL;
  ctx.fillRect(-6.35, -6.35, 12.7, 12.7);
  ctx.strokeStyle = GLASS_EDGE;
  ctx.lineWidth = 0.7;
  ctx.strokeRect(-6.35, -6.35, 12.7, 12.7);
  // diagonal beamsplitting coating (anti-diagonal in local frame)
  ctx.strokeStyle = 'rgba(140,190,255,0.9)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([2.2, 1.6]);
  ctx.beginPath();
  ctx.moveTo(-6.35, 6.35);
  ctx.lineTo(6.35, -6.35);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawLens(ctx: CanvasRenderingContext2D, shape: 'pcx' | 'pcc' | 'dbl', f: number): void {
  mountPlate(ctx, 12, 30);
  post(ctx, 3.2);
  const len = 25.4;
  ctx.beginPath();
  if (shape === 'pcx') {
    // flat plane at x=-2, convex bulge to +x
    ctx.moveTo(-2, -len / 2);
    ctx.lineTo(-2, len / 2);
    ctx.quadraticCurveTo(6.5, 0, -2, -len / 2);
  } else if (shape === 'pcc') {
    // flat at x=+2, concave scoop facing +x
    ctx.moveTo(2, -len / 2);
    ctx.lineTo(2, len / 2);
    ctx.quadraticCurveTo(-4.5, 0, 2, -len / 2);
  } else {
    // doublet: two crowned elements
    ctx.moveTo(-3, -len / 2);
    ctx.lineTo(-3, len / 2);
    ctx.quadraticCurveTo(3.5, len / 4, 3.5, 0);
    ctx.quadraticCurveTo(3.5, -len / 4, -3, -len / 2);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-4, 0, 6, 0);
  g.addColorStop(0, 'rgba(170,215,255,0.20)');
  g.addColorStop(0.6, 'rgba(235,248,255,0.34)');
  g.addColorStop(1, 'rgba(170,215,255,0.20)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = GLASS_EDGE;
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // focal-length tag etched on the mount
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '3.6px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText(`f=${f > 0 ? '+' : ''}${f}mm`, 0, -8.5);
  ctx.restore();
}

function drawAperture(ctx: CanvasRenderingContext2D, part: Part): void {
  const diameterMM = part.params.diameter ?? 2;
  mountPlate(ctx, 16, 22);
  // iris body
  ctx.fillStyle = ANODISED;
  rr(ctx, -5, -10.5, 10, 21, 2);
  ctx.fill();
  ctx.strokeStyle = ANODISED_EDGE;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // the hole
  const r = Math.max(0.7, Math.min(9, diameterMM / 2));
  ctx.fillStyle = '#05070a';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,235,250,0.7)';
  ctx.lineWidth = 0.6;
  ctx.stroke();
  if ((part.params.scatter ?? 0) > 0) {
    // holography rig: this aperture is the object point
    ctx.fillStyle = 'rgba(255,120,80,0.95)';
    ctx.beginPath();
    ctx.arc(0, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '3.2px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('object point', 0, 17.5);
  }
  // iris blade hints
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.9) * (r + 4), Math.sin(a + 0.9) * (r + 4));
    ctx.stroke();
  }
}

function drawSlit(ctx: CanvasRenderingContext2D, widthUM: number): void {
  mountPlate(ctx, 12, 26);
  // two jaws with a gap; the true slit is µm-scale, drawn ×40 to be visible
  const gap = Math.max(1.2, Math.min(12, (widthUM / 100) * 40));
  ctx.fillStyle = ANODISED;
  rr(ctx, -4, -12.5, 8, 12.5 - gap / 2, 1.5);
  ctx.fill();
  rr(ctx, -4, gap / 2, 8, 12.5 - gap / 2, 1.5);
  ctx.fill();
  ctx.strokeStyle = ANODISED_EDGE;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // bright knife edges
  ctx.strokeStyle = 'rgba(240,248,255,0.9)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, -gap / 2);
  ctx.lineTo(0, gap / 2);
  ctx.stroke();
}

function drawDoubleSlit(ctx: CanvasRenderingContext2D, widthUM: number, separationUM: number): void {
  mountPlate(ctx, 12, 30);
  const gap = Math.max(0.9, Math.min(6, (widthUM / 100) * 40));
  const sep = Math.max(3, Math.min(20, (separationUM / 100) * 40));
  ctx.fillStyle = ANODISED;
  // outer jaws
  rr(ctx, -4, -14.5, 8, 14.5 - sep / 2 - gap / 2, 1.5);
  ctx.fill();
  rr(ctx, -4, sep / 2 + gap / 2, 8, 14.5 - sep / 2 - gap / 2, 1.5);
  ctx.fill();
  // middle jaw
  rr(ctx, -4, -sep / 2 + gap / 2, 8, sep - gap, 1);
  ctx.fill();
  ctx.strokeStyle = ANODISED_EDGE;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,248,255,0.9)';
  ctx.lineWidth = 0.7;
  for (const sy of [-sep / 2, sep / 2]) {
    ctx.beginPath();
    ctx.moveTo(0, sy - gap / 2);
    ctx.lineTo(0, sy + gap / 2);
    ctx.stroke();
  }
}

function drawGrating(ctx: CanvasRenderingContext2D, linesPerMM: number): void {
  mountPlate(ctx, 12, 28);
  glassEl(ctx, 3, 25.4, 'rgba(255,225,160,0.14)');
  // rulings
  ctx.strokeStyle = 'rgba(255,215,130,0.65)';
  ctx.lineWidth = 0.35;
  const n = 17;
  for (let i = 0; i < n; i++) {
    const y = -12.7 + (i + 0.5) * (25.4 / n);
    ctx.beginPath();
    ctx.moveTo(-1.5, y);
    ctx.lineTo(1.5, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '3.2px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${linesPerMM}/mm`, 0, 17.5);
}

function drawND(ctx: CanvasRenderingContext2D, od: number): void {
  mountPlate(ctx, 12, 28);
  const t = Math.pow(10, -od); // transmission
  const shade = Math.round(20 + 120 * t);
  glassEl(ctx, 2.5, 25.4, `rgba(${shade},${shade},${shade + 6},0.55)`);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '3.4px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`OD ${od.toFixed(1)}`, 0, 17.5);
}

const FILTER_COLORS: Record<number, string> = {
  1: 'rgba(210,40,40,0.55)', // red longpass ~645
  2: 'rgba(40,190,80,0.5)', // green ~532
  3: 'rgba(50,90,220,0.5)', // blue ~450
  4: 'rgba(230,180,40,0.5)', // yellow ~590
};

function drawColorFilter(ctx: CanvasRenderingContext2D, pass: number): void {
  mountPlate(ctx, 12, 28);
  glassEl(ctx, 2.5, 25.4, FILTER_COLORS[pass] ?? FILTER_COLORS[1]);
}

function drawPolarizer(ctx: CanvasRenderingContext2D): void {
  mountPlate(ctx, 12, 28);
  glassEl(ctx, 2.5, 25.4, 'rgba(90,110,140,0.35)');
  // transmission axis along local y
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -6.5);
  ctx.lineTo(0, -9);
  ctx.lineTo(2, -6.5);
  ctx.stroke();
}

function drawWaveplate(ctx: CanvasRenderingContext2D, type: number): void {
  mountPlate(ctx, 12, 28);
  glassEl(ctx, 2.5, 25.4, 'rgba(255,170,220,0.18)');
  // fast-axis stripe at 45°
  ctx.strokeStyle = 'rgba(255,200,235,0.8)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(4, -4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '3.6px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(type === 1 ? 'λ/2' : 'λ/4', 0, 17.5);
}

function drawPrism(ctx: CanvasRenderingContext2D, glass: number): void {
  const s = 26; // side length mm
  const h = (s * Math.sqrt(3)) / 2;
  // apex up (local -y), base along +y
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.66);
  ctx.lineTo(s / 2, h * 0.34);
  ctx.lineTo(-s / 2, h * 0.34);
  ctx.closePath();
  shadowRR(ctx, -s / 2 + 2, -h * 0.66 + 2, s - 4, h, 2);
  const g = ctx.createLinearGradient(-s / 2, 0, s / 2, 0);
  g.addColorStop(0, 'rgba(170,215,255,0.22)');
  g.addColorStop(0.5, 'rgba(240,250,255,0.34)');
  g.addColorStop(1, 'rgba(170,215,255,0.22)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = GLASS_EDGE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // internal reflection hint
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-s / 4, h * 0.1);
  ctx.lineTo(s / 4, h * 0.1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '3.2px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(glass === 0 ? 'N-BK7' : 'UVFS', 0, h * 0.34 + 5);
}

function drawDiffuser(ctx: CanvasRenderingContext2D): void {
  mountPlate(ctx, 12, 28);
  glassEl(ctx, 2.5, 25.4, 'rgba(225,232,240,0.30)');
  // ground-glass speckle: deterministic frosted grain
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 48; i++) {
    const y = -12.7 + ((i * 7919) % 254) / 10;
    const x = -1 + ((i * 104729) % 20) / 10;
    ctx.fillRect(x, y, 0.55, 0.55);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.font = '3.2px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ground glass', 0, 17.5);
}

function drawDump(ctx: CanvasRenderingContext2D): void {
  mountPlate(ctx, 16, 20);
  shadowRR(ctx, -7, -9, 16, 18, 1.5);
  ctx.fillStyle = '#0c0d10';
  rr(ctx, -7, -9, 16, 18, 1.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // grooved absorbing face, facing +x
  ctx.strokeStyle = 'rgba(60,64,70,0.9)';
  ctx.lineWidth = 0.8;
  for (let y = -8; y <= 8; y += 2.4) {
    ctx.beginPath();
    ctx.moveTo(7.5, y);
    ctx.lineTo(9.5, y + 2);
    ctx.stroke();
  }
}

function drawScreen(ctx: CanvasRenderingContext2D, sizeMM: number): void {
  const w = sizeMM;
  const h = sizeMM * 0.72;
  mountPlate(ctx, 14, 20);
  // white card facing +x
  shadowRR(ctx, -1.5, -h / 2, 3, h, 1);
  const g = ctx.createLinearGradient(-1.5, 0, 1.5, 0);
  g.addColorStop(0, '#c9cdd2');
  g.addColorStop(0.5, '#f4f6f8');
  g.addColorStop(1, '#dfe3e7');
  ctx.fillStyle = g;
  ctx.fillRect(-1.5, -h / 2, 3, h);
  ctx.strokeStyle = 'rgba(120,126,134,0.8)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(-1.5, -h / 2, 3, h);
}

function drawPlate(ctx: CanvasRenderingContext2D, sizeMM: number): void {
  const w = sizeMM;
  const h = sizeMM * 0.72;
  mountPlate(ctx, 14, 20);
  shadowRR(ctx, -1.2, -h / 2, 2.4, h, 1);
  // glass with a faint iridescent sheen
  const g = ctx.createLinearGradient(-1.2, -h / 2, 1.2, h / 2);
  g.addColorStop(0, 'rgba(190,225,255,0.30)');
  g.addColorStop(0.5, 'rgba(255,235,250,0.22)');
  g.addColorStop(1, 'rgba(200,255,235,0.26)');
  ctx.fillStyle = g;
  ctx.fillRect(-1.2, -h / 2, 2.4, h);
  ctx.strokeStyle = 'rgba(220,240,255,0.8)';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-1.2, -h / 2, 2.4, h);
}

/** Selection ring + rotate handle + lock badge, drawn in world space. */
export function drawSelection(
  ctx: CanvasRenderingContext2D,
  part: Part,
  zoom: number,
): void {
  const r = partRadius(part.kind) + 6;
  ctx.save();
  ctx.translate(part.x, part.y);
  // dashed ring
  ctx.strokeStyle = 'rgba(120,200,255,0.9)';
  ctx.lineWidth = 1.2 / zoom;
  ctx.setLineDash([4 / zoom, 3 / zoom]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // rotate handle
  const hx = Math.cos(part.angle) * (r + 10 / zoom);
  const hy = Math.sin(part.angle) * (r + 10 / zoom);
  ctx.strokeStyle = 'rgba(120,200,255,0.6)';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  ctx.moveTo(Math.cos(part.angle) * r, Math.sin(part.angle) * r);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = part.locked ? 'rgba(255,120,90,0.9)' : 'rgba(120,200,255,0.9)';
  ctx.beginPath();
  ctx.arc(hx, hy, 5 / zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.stroke();
  if (part.locked) {
    // little padlock
    ctx.fillStyle = 'rgba(255,150,90,0.95)';
    const s = 7 / zoom;
    ctx.fillRect(-s / 2, r - s, s, s * 0.8);
    ctx.strokeStyle = 'rgba(255,150,90,0.95)';
    ctx.lineWidth = 1.4 / zoom;
    ctx.beginPath();
    ctx.arc(0, r - s, s * 0.32, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}