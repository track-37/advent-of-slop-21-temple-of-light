/**
 * Wavelength (nm) → CSS colour. Dan Bruton's approximation for the visible
 * band with intensity fall-off at the edges; UV and IR get false colours so
 * the user can always see the beam.
 */
export function wavelengthToRGB(lambdaNm: number): { r: number; g: number; b: number } {
  const wl = lambdaNm;
  let r = 0;
  let g = 0;
  let b = 0;
  if (wl >= 380 && wl < 440) {
    r = -(wl - 440) / 60;
    b = 1;
  } else if (wl >= 440 && wl < 490) {
    g = (wl - 440) / 50;
    b = 1;
  } else if (wl >= 490 && wl < 510) {
    g = 1;
    b = -(wl - 510) / 20;
  } else if (wl >= 510 && wl < 580) {
    r = (wl - 510) / 70;
    g = 1;
  } else if (wl >= 580 && wl < 645) {
    r = 1;
    g = -(wl - 645) / 65;
  } else if (wl >= 645 && wl <= 780) {
    r = 1;
  }
  // intensity fall-off near the vision limits
  let factor = 1;
  if (wl >= 380 && wl < 420) factor = 0.3 + (0.7 * (wl - 380)) / 40;
  else if (wl > 700 && wl <= 780) factor = 0.3 + (0.7 * (780 - wl)) / 80;
  else if (wl < 380 || wl > 780) factor = 0;

  // false colours outside the visible band
  if (wl < 380) {
    // UV: electric violet
    return { r: 0.55, g: 0.15, b: 1 };
  }
  if (wl > 780) {
    // IR: deep ember red, dimmer the further out we go
    const t = Math.min(1, (wl - 780) / 400);
    return { r: 0.45 * (1 - t * 0.5), g: 0.04, b: 0.03 };
  }
  return { r: r * factor, g: g * factor, b: b * factor };
}

export function wavelengthToCSS(lambdaNm: number, alpha = 1): string {
  const { r, g, b } = wavelengthToRGB(lambdaNm);
  // gamma-ish lift so mid-sensitivities do not look black
  const enc = (v: number) => Math.round(255 * Math.min(1, Math.pow(v, 0.8)));
  return `rgba(${enc(r)},${enc(g)},${enc(b)},${alpha})`;
}

/** Is this wavelength visible to the human eye? */
export function isVisible(lambdaNm: number): boolean {
  return lambdaNm >= 380 && lambdaNm <= 780;
}