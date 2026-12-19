// The ash front: a wall of volcanic weather that advances across the map and
// eats everything behind it. Seeding an updraft column with a flare stalls it;
// flying inside it fills the intake with ash. Distance to the wall is the
// sortie's real clock.

export function newFront() {
  return {
    // The wall is the line dot(p, dir) = pos; it marches toward +z, tilted so
    // the west flank arrives first and the strip is threatened last.
    dirX: 0.28, dirZ: 0.96,
    pos: -1050, speed: 17, baseSpeed: 17,
    stallTimer: 0, seeded: 0,
  };
}

export function frontDistance(front, x, z) {
  return x * front.dirX + z * front.dirZ - front.pos;
}

export function stepFront(front, dt) {
  if (front.stallTimer > 0) {
    front.stallTimer -= dt;
    front.speed += (2.5 - front.speed) * Math.min(1, dt * 0.8);
  } else {
    front.speed += (front.baseSpeed - front.speed) * Math.min(1, dt * 0.25);
  }
  front.pos += front.speed * dt;
  return front;
}

export function seedFront(front) {
  front.seeded += 1;
  front.stallTimer = Math.max(front.stallTimer, 16);
  front.baseSpeed = Math.max(11, front.baseSpeed - 0.8);
}

// Updraft columns: visible spirals of rising ember where a dropped flare
// blooms into rain and knocks the wall back. Few, placed to force detours.
export const UPDRAFTS = [
  { x: 430, z: 260, radius: 120, top: 420, used: false },
  { x: -520, z: 760, radius: 125, top: 460, used: false },
  { x: 360, z: 1290, radius: 130, top: 500, used: false },
  { x: -240, z: 1760, radius: 135, top: 540, used: false },
];

export function resetUpdrafts() {
  for (const u of UPDRAFTS) u.used = false;
}

export function liftAt(x, y, z) {
  let lift = 0;
  for (const u of UPDRAFTS) {
    if (u.used) continue;
    const dx = x - u.x, dz = z - u.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < u.radius * u.radius && y < u.top) {
      lift += 7.5 * (1 - Math.sqrt(d2) / u.radius);
    }
  }
  return lift;
}
