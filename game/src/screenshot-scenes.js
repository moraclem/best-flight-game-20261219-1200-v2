// Deterministic screenshot scenes (?shot=cover|seed|gates|landing). Each one
// poses the real game state — same flight values, same renderer, same HUD —
// so every shot is a render of play, never a staged picture. The cover flies
// east along the ash wall: the wall towers on the right of frame, the gate
// ring and lit strip sit ahead, and the HUD clock shows it closing.

export function poseScene(name, state) {
  const { plane, front, sortie, camera } = state;
  if (name === 'cover') {
    Object.assign(plane, { x: -520, y: 305, z: 660, heading: 1.72, pitch: 0.07,
      bank: 0.34, speed: 79, throttle: 0.84, fuel: 84, engine: 96,
      verticalSpeed: 6.5 });
    front.pos = 184; front.speed = 16; // wall ~0.30 km off the right flank, in frame
    sortie.phase = 'gates'; sortie.gatesFlown = 0; sortie.seededHere = 3;
    sortie.flares = 4; sortie.score = 1450; sortie.clock = 142;
    sortie.message = 'WALL ON YOUR FLANK — GATES OPEN'; sortie.messageTimer = 3;
    state.targetOverride = { x: 440, y: 345, z: 508, radius: 66, yaw: 1.72 };
  } else if (name === 'seed') {
    Object.assign(plane, { x: 210, y: 320, z: 40, heading: 0.62, pitch: 0.03,
      bank: 0.40, speed: 65, throttle: 0.66, fuel: 91, engine: 100,
      verticalSpeed: 3.2 });
    front.pos = -560;
    sortie.phase = 'seed'; sortie.seededHere = 1; sortie.flares = 5;
    sortie.score = 500; sortie.clock = 58;
    sortie.message = 'FLARE AWAY — RAIN BLOOMING'; sortie.messageTimer = 3;
    state.flares = [{ x: 330, y: 252, z: 168 }, { x: 382, y: 210, z: 220 }];
    state.targetOverride = null;
  } else if (name === 'gates') {
    Object.assign(plane, { x: -700, y: 468, z: 1430, heading: -0.62, pitch: 0.05,
      bank: 0.28, speed: 86, throttle: 0.92, fuel: 59, engine: 87,
      burner: true, verticalSpeed: 8.4 });
    front.pos = 360;
    sortie.phase = 'gates'; sortie.gatesFlown = 2; sortie.flares = 3;
    sortie.score = 2300; sortie.clock = 264;
    sortie.message = 'GATE 3 — CRATER RIM'; sortie.messageTimer = 3;
    state.targetOverride = { x: -1010, y: 520, z: 1830, radius: 56, yaw: -0.62 };
  } else if (name === 'landing') {
    Object.assign(plane, { x: 16, y: 128, z: -430, heading: 0.02, pitch: -0.05,
      bank: 0.05, speed: 48, throttle: 0.33, fuel: 17, engine: 73,
      verticalSpeed: -3.8 });
    front.pos = -790;
    sortie.phase = 'land'; sortie.flares = 2; sortie.score = 3100; sortie.clock = 402;
    sortie.message = 'STRIP IN SIGHT — ASH AT YOUR TAIL'; sortie.messageTimer = 3;
    state.targetOverride = { x: 0, y: 72, z: 150, radius: 56 };
  }
  camera.x = plane.x - Math.sin(plane.heading) * 38;
  camera.z = plane.z - Math.cos(plane.heading) * 38;
  camera.y = plane.y + 13;
  return state;
}
