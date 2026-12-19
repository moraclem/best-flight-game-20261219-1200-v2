// Chase rig that leads the turn instead of fighting it: frame-rate
// independent smoothing, look-ahead into the bank, and a small trauma shake
// that only fires on real events (flare bloom, ash buffet, touchdown).

export function newCamera() {
  return { x: 0, y: 240, z: -700, lookX: 0, lookY: 200, lookZ: 0, shake: 0, mode: 0 };
}

export function addShake(camera, amount) {
  camera.shake = Math.min(1, camera.shake + amount);
}

export function updateCamera(camera, plane, dt, time) {
  const back = camera.mode === 1 ? 24 : 36;
  const up = camera.mode === 1 ? 6 : 12;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const lead = plane.bank * 26;
  const wantX = plane.x - fx * back + fz * lead * 0.4;
  const wantZ = plane.z - fz * back - fx * lead * 0.4;
  const wantY = plane.y + up - plane.pitch * 18;
  const k = 1 - Math.exp(-4.2 * dt);
  camera.x += (wantX - camera.x) * k;
  camera.y += (wantY - camera.y) * k;
  camera.z += (wantZ - camera.z) * k;
  camera.lookX = plane.x + fx * 130 + fz * lead;
  camera.lookY = plane.y + plane.pitch * 60 - 4;
  camera.lookZ = plane.z + fz * 130 - fx * lead;
  camera.shake = Math.max(0, camera.shake - dt * 1.7);
  const s = camera.shake * camera.shake * 2.4;
  camera.renderX = camera.x + Math.sin(time * 47) * s;
  camera.renderY = camera.y + Math.cos(time * 53) * s;
  camera.renderZ = camera.z + Math.sin(time * 41 + 2) * s;
  return camera;
}
