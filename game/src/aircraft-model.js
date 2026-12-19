// The aircraft as built geometry, not a sprite: tapered fuselage, high wing
// with dihedral, tail feathers, glass canopy, spinning prop disc, gear legs,
// flare pods under the wings and lit wingtips. Local axes: +z nose, +y up.

import { Geometry } from './render-gl.js';

const HULL = [0.92, 0.55, 0.16];    // rescue orange, readable against teal
const HULL_DARK = [0.55, 0.30, 0.10];
const CREAM = [0.96, 0.90, 0.78];
const GLASS = [0.16, 0.42, 0.52];
const STEEL = [0.32, 0.34, 0.38];
const TYRE = [0.08, 0.08, 0.09];

function taperedBody(g, z0, z1, w0, w1, h0, h1, y0, colour) {
  const a = [-w0, y0 - h0, z0], b = [w0, y0 - h0, z0], c = [w0, y0 + h0, z0], d = [-w0, y0 + h0, z0];
  const e = [-w1, y0 - h1, z1], f = [w1, y0 - h1, z1], h = [w1, y0 + h1, z1], i = [-w1, y0 + h1, z1];
  g.quad(a, b, f, e, colour); g.quad(c, d, i, h, colour);
  g.quad(b, c, h, f, colour); g.quad(d, a, e, i, colour);
  g.quad(e, f, h, i, colour);
}

export function buildAircraft(plane) {
  const g = new Geometry();
  taperedBody(g, -7.5, 2.5, 0.55, 1.55, 0.7, 1.5, 0, HULL);          // tail cone to cabin
  taperedBody(g, 2.5, 7.6, 1.55, 0.85, 1.5, 0.95, -0.1, HULL);       // nose
  taperedBody(g, 0.4, 4.6, 1.25, 1.05, 0.75, 0.6, 1.55, GLASS);      // canopy
  g.box(-1.62, -0.25, -1.2, 1.62, 0.35, 1.9, CREAM);                  // belly stripe band
  // High wing with dihedral, cream tips so bank reads at a glance.
  g.quad([-1.4, 1.7, 2.6], [-11.5, 2.9, 1.4], [-11.5, 2.9, -1.1], [-1.4, 1.7, -1.6], HULL);
  g.quad([-1.4, 1.45, 2.6], [-1.4, 1.45, -1.6], [-11.5, 2.65, -1.1], [-11.5, 2.65, 1.4], HULL_DARK);
  g.quad([1.4, 1.7, -1.6], [11.5, 2.9, -1.1], [11.5, 2.9, 1.4], [1.4, 1.7, 2.6], HULL);
  g.quad([1.4, 1.45, -1.6], [11.5, 2.65, -1.1], [11.5, 2.65, 1.4], [1.4, 1.45, 2.6], HULL_DARK);
  g.box(-11.7, 2.55, -1.2, -10.4, 3.05, 1.5, CREAM);
  g.box(10.4, 2.55, -1.2, 11.7, 3.05, 1.5, CREAM);
  // Tail feathers.
  g.quad([-4.6, 0.9, -7.6], [4.6, 0.9, -7.6], [4.6, 0.9, -5.9], [-4.6, 0.9, -5.9], HULL);
  g.quad([0, 0.6, -7.8], [0, 4.4, -7.4], [0, 4.4, -5.6], [0, 0.8, -5.4], CREAM);
  g.quad([0, 0.8, -5.4], [0, 4.4, -5.6], [0, 4.4, -7.4], [0, 0.6, -7.8], HULL_DARK);
  // Flare pods, gear, wheels.
  for (const sx of [-1, 1]) {
    g.box(sx * 4.6 - 0.5, 0.7, -0.6, sx * 4.6 + 0.5, 1.5, 2.2, STEEL);
    g.box(sx * 1.7 - 0.22, -3.1, 1.6, sx * 1.7 + 0.22, -1.2, 2.0, STEEL);
    g.box(sx * 1.7 - 0.55, -3.9, 1.25, sx * 1.7 + 0.55, -3.0, 2.35, TYRE);
  }
  g.box(-0.22, -3.0, 6.2, 0.22, -1.1, 6.6, STEEL);
  g.box(-0.45, -3.7, 5.95, 0.45, -2.95, 6.85, TYRE);
  // Propeller: two blades plus a translucent-feel pale disc ring.
  const a = plane.propAngle, ca = Math.cos(a), sa = Math.sin(a);
  for (const s of [1, -1]) {
    g.quad([ca * 0.4 * s, sa * 0.4 * s - 0.28, 7.9], [ca * 3.6 * s, sa * 3.6 * s - 0.42, 7.9],
           [ca * 3.6 * s, sa * 3.6 * s + 0.42, 7.9], [ca * 0.4 * s, sa * 0.4 * s + 0.28, 7.9], TYRE);
  }
  g.box(-0.5, -0.5, 7.55, 0.5, 0.5, 8.15, STEEL);
  // Wingtip lights: red port, green starboard, white tail.
  g.box(-12.0, 2.7, 0.0, -11.55, 3.05, 0.45, [1, 0.15, 0.1]);
  g.box(11.55, 2.7, 0.0, 12.0, 3.05, 0.45, [0.15, 1, 0.35]);
  g.box(-0.25, 0.75, -7.95, 0.25, 1.15, -7.6, [1, 1, 0.92]);
  if (plane.burner) {
    g.quad([-0.8, -0.7, -7.6], [0.8, -0.7, -7.6], [0, 0, -13.5], [0, 0, -13.5], [1, 0.62, 0.15]);
  }
  return g;
}
