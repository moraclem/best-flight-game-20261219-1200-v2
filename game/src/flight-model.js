// Fixed-step flight model. Throttle and turn discipline are the game: bank
// bleeds speed, pulling hard at low speed stalls the wing, the burner is fast
// and thirsty, and ash in the intake cooks the engine.

export const STEP = 1 / 120;

export function newAircraft() {
  return {
    x: 0, y: 210, z: -620,
    heading: 0, pitch: 0.02, bank: 0,
    speed: 62, throttle: 0.62, burner: false,
    fuel: 100, engine: 100, hull: 100,
    verticalSpeed: 0, stalled: false, grounded: false,
    propAngle: 0, ashExposure: 0,
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function stepFlight(plane, input, env) {
  const dt = STEP;
  // Throttle lever moves, it does not teleport.
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  plane.burner = input.burner && plane.fuel > 0 && plane.engine > 12;

  const authority = clamp(plane.speed / 55, 0.35, 1.15);
  const targetBank = input.roll * 1.05;
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 3.4 * authority);
  plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.75 * authority, -0.62, 0.58);
  if (!input.pitchHeld) plane.pitch += (0.01 - plane.pitch) * dt * 0.55;

  // Coordinated turn: bank is what turns the nose, yaw trim only tidies it.
  plane.heading += (Math.tan(plane.bank) * 9.81 / Math.max(24, plane.speed)
                    + input.yaw * 0.10 * authority) * dt;

  const thrust = plane.engine > 4
    ? plane.throttle * (plane.burner ? 26 : 15) * (plane.engine / 100) : 0;
  const drag = 0.0016 * plane.speed * plane.speed
             + Math.abs(plane.bank) * 2.6
             + Math.max(0, plane.pitch) * 7.5;
  const gravityAlongPath = -Math.sin(plane.pitch) * 9.81;
  plane.speed = clamp(plane.speed + (thrust - drag + gravityAlongPath) * dt, 0, 148);

  plane.stalled = plane.speed < 34 && !plane.grounded;
  const sink = plane.stalled ? (34 - plane.speed) * 0.55 : 0;
  plane.verticalSpeed = Math.sin(plane.pitch) * plane.speed - sink + env.lift;

  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const gust = env.gust;
  plane.x += (fx * Math.cos(plane.pitch) * plane.speed + gust.x) * dt;
  plane.z += (fz * Math.cos(plane.pitch) * plane.speed + gust.z) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.propAngle += dt * (6 + plane.throttle * 46);

  // Sortie economy: cruise is cheap, the burner is a decision.
  const burn = plane.throttle * (plane.burner ? 2.5 : 0.42);
  plane.fuel = clamp(plane.fuel - burn * dt, 0, 100);
  if (plane.fuel <= 0) plane.throttle = Math.min(plane.throttle, 0.12);
  if (env.inAsh) {
    plane.ashExposure += dt;
    plane.engine = clamp(plane.engine - dt * 3.4, 0, 100);
  } else {
    plane.ashExposure = Math.max(0, plane.ashExposure - dt * 0.5);
  }
  return plane;
}

export function headingDegrees(plane) {
  const deg = (plane.heading * 180 / Math.PI) % 360;
  return (deg + 360) % 360;
}
