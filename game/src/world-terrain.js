// Analytic relief terrain: rolling teal lowland, ochre ridges, one ash-grey
// caldera cone, and a flattened valley floor where the strip sits. Height and
// colour come from the same function so collision and rendering always agree.

export const STRIP = { x: 0, z0: -260, z1: 420, halfWidth: 26, heading: 0 };
export const CALDERA = { x: -1150, z: 1750, radius: 780, peak: 430 };

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  let h = 34 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6)
        + 22 * Math.sin(x * 0.0042 - z * 0.0028)
        + 9 * Math.sin(x * 0.011 + z * 0.0075);
  // Two long ridge lines the pilot can read as navigation handrails.
  const ridgeA = Math.exp(-Math.pow((x - 620 - 0.22 * z) / 240, 2));
  const ridgeB = Math.exp(-Math.pow((x + 780 + 0.12 * z) / 300, 2));
  h += 150 * ridgeA + 118 * ridgeB;
  // Caldera cone with a dipped crater bowl.
  const dx = x - CALDERA.x, dz = z - CALDERA.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const cone = Math.max(0, 1 - d / CALDERA.radius);
  h += CALDERA.peak * Math.pow(cone, 1.6);
  h -= 95 * Math.exp(-Math.pow(d / 190, 2));
  // Flatten the strip valley so landings are about flying, not luck.
  const nearStrip = smoothstep(340, 90, Math.abs(x - STRIP.x))
                  * smoothstep(760, 420, Math.abs(z - 80));
  h = h * (1 - nearStrip) + 6 * nearStrip;
  return h;
}

const LOW = [0.20, 0.48, 0.40];    // wet teal lowland
const MID = [0.62, 0.55, 0.30];    // dry ochre shoulder
const HIGH = [0.68, 0.62, 0.58];   // ash-grey rock
const LAVA = [0.95, 0.36, 0.10];   // crater glow seams

export function terrainColour(x, z, h, slope) {
  let r, g, b;
  if (h < 70) { const t = smoothstep(-10, 70, h); r = LOW[0] + (MID[0] - LOW[0]) * t; g = LOW[1] + (MID[1] - LOW[1]) * t; b = LOW[2] + (MID[2] - LOW[2]) * t; }
  else { const t = smoothstep(70, 300, h); r = MID[0] + (HIGH[0] - MID[0]) * t; g = MID[1] + (HIGH[1] - MID[1]) * t; b = MID[2] + (HIGH[2] - MID[2]) * t; }
  const shade = 1 - Math.min(0.45, slope * 0.55);
  r *= shade; g *= shade; b *= shade;
  // Glowing seams only inside the crater bowl.
  const dx = x - CALDERA.x, dz = z - CALDERA.z;
  const crater = Math.exp(-Math.pow(Math.sqrt(dx * dx + dz * dz) / 230, 2));
  const seam = crater * Math.max(0, Math.sin(x * 0.05 + z * 0.043)) ** 6;
  r += (LAVA[0] - r) * seam; g += (LAVA[1] - g) * seam; b += (LAVA[2] - b) * seam;
  return [r, g, b];
}

export function onStrip(x, z) {
  return Math.abs(x - STRIP.x) < STRIP.halfWidth && z > STRIP.z0 && z < STRIP.z1;
}
