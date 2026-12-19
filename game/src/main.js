// Ashfall Front — main loop. Fixed-step simulation, render-rate camera and
// HUD, three sorties against one advancing ash wall. The wall is the clock:
// seed it to buy time, spend that time on the caldera gates, then land.

import { newAircraft, stepFlight, STEP } from './flight-model.js';
import { terrainHeight, onStrip } from './world-terrain.js';
import { newFront, stepFront, frontDistance, seedFront, liftAt, UPDRAFTS, resetUpdrafts } from './storm-front.js';
import { newSortie, say, currentTarget, GATES } from './missions.js';
import { createInput } from './input-actions.js';
import { newCamera, updateCamera, addShake } from './camera-rig.js';
import { createRenderer } from './render-gl.js';
import { drawHud } from './hud-instruments.js';
import { createAudio } from './audio-engine.js';
import { poseScene } from './screenshot-scenes.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');
const status = document.getElementById('status');
const renderer = createRenderer(glCanvas);
const input = createInput(glCanvas);
const audio = createAudio();

const state = {};
function reset(mode) {
  state.plane = newAircraft();
  state.front = newFront();
  state.sortie = newSortie();
  state.camera = newCamera();
  state.flares = [];
  state.mode = mode;
  state.time = 0;
  state.targetOverride = null;
  resetUpdrafts();
}
reset('title');

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  reset('flying');
  poseScene(shotName, state);
  updateCamera(state.camera, state.plane, 1, 2.4);
  state.time = 2.4;
}

function lose(verdict, detail) {
  state.mode = 'debrief';
  state.sortie.verdict = verdict;
  state.sortie.detail = detail;
  status.textContent = `${verdict}. ${detail}`;
  audio.thud();
}

function dropFlare() {
  const { plane, sortie } = state;
  if (sortie.flares <= 0) { say(sortie, 'FLARE PODS EMPTY'); audio.alarm(); return; }
  sortie.flares -= 1;
  state.flares.push({ x: plane.x, y: plane.y - 4, z: plane.z,
                      vx: Math.sin(plane.heading) * plane.speed * 0.7,
                      vz: Math.cos(plane.heading) * plane.speed * 0.7, vy: -6 });
  audio.flare();
}

function stepGame(dt) {
  const { plane, front, sortie } = state;
  sortie.clock += dt;
  if (sortie.messageTimer > 0) sortie.messageTimer -= dt;
  const dist = frontDistance(front, plane.x, plane.z);
  const inAsh = dist < 60;
  const gustStrength = Math.max(0, 1 - Math.abs(dist) / 700) * 9;
  const env = {
    inAsh,
    lift: liftAt(plane.x, plane.y, plane.z),
    gust: { x: Math.sin(state.time * 1.7) * gustStrength,
            z: Math.cos(state.time * 1.3) * gustStrength * 0.6 },
  };
  stepFlight(plane, state.controls, env);
  stepFront(front, dt);
  if (inAsh) { addShake(state.camera, dt * 0.9); if (Math.random() < dt * 0.5) audio.alarm(); }
  if (plane.burner) addShake(state.camera, dt * 0.25);

  // Falling seed flares bloom where they land in an updraft.
  for (const flare of state.flares) {
    flare.vy -= 9.8 * dt * 0.55;
    flare.x += flare.vx * dt; flare.y += flare.vy * dt; flare.z += flare.vz * dt;
  }
  state.flares = state.flares.filter((flare) => {
    if (flare.y > terrainHeight(flare.x, flare.z) + 6) return true;
    for (const u of UPDRAFTS) {
      if (!u.used && Math.hypot(flare.x - u.x, flare.z - u.z) < u.radius) {
        u.used = true;
        seedFront(front);
        sortie.score += 500;
        addShake(state.camera, 0.35);
        if (sortie.phase === 'seed') {
          sortie.seededHere += 1;
          if (sortie.seededHere >= 3) {
            sortie.phase = 'gates';
            say(sortie, 'WALL STALLED — CALDERA GATES OPEN');
          } else say(sortie, `RAIN BLOOM ${sortie.seededHere} OF 3 — WALL STALLING`);
        } else say(sortie, 'RAIN BLOOM — WALL STALLING');
        status.textContent = 'Seed flare bloomed. The ash front stalls.';
        return false;
      }
    }
    say(sortie, 'FLARE WASTED — NO UPDRAFT THERE');
    return false;
  });

  // Gate threading: pass through the ring disc, not just near it.
  if (sortie.phase === 'gates') {
    const gate = GATES[sortie.gatesFlown];
    if (gate && Math.hypot(plane.x - gate.x, plane.y - gate.y, plane.z - gate.z) < gate.radius) {
      sortie.gatesFlown += 1;
      sortie.score += 600;
      audio.gate();
      if (sortie.gatesFlown >= GATES.length) {
        sortie.phase = 'land';
        say(sortie, 'GATES DONE — BEAT THE ASH HOME');
      } else say(sortie, `GATE ${sortie.gatesFlown} OF ${GATES.length} — KEEP CLIMBING`);
    }
  }

  // Ground contact: a landing on the strip in the final sortie, a crash
  // anywhere else, judged by sink, speed and bank so it reads fairly.
  const ground = terrainHeight(plane.x, plane.z);
  if (plane.y <= ground + 4) {
    const gentle = plane.verticalSpeed > -7 && plane.speed < 58 && Math.abs(plane.bank) < 0.35;
    if (onStrip(plane.x, plane.z) && sortie.phase === 'land' && gentle) {
      sortie.score += 1000 + Math.round(plane.fuel) * 8 + sortie.flares * 120;
      state.mode = 'debrief';
      sortie.verdict = 'DOWN SAFE — ASH AT THE FENCE';
      sortie.detail = 'You seeded the wall, threaded the caldera and landed ahead of it.';
      status.textContent = sortie.verdict;
      audio.gate();
    } else if (onStrip(plane.x, plane.z) && gentle && sortie.phase !== 'land') {
      plane.y = ground + 4; plane.pitch = Math.max(plane.pitch, 0);
      say(sortie, 'TOUCHDOWN — BUT THE SORTIE IS NOT DONE: CLIMB AWAY');
      plane.speed = Math.max(plane.speed, 44);
    } else {
      lose('AIRCRAFT DOWN', onStrip(plane.x, plane.z)
        ? 'Too fast, too steep or banked at touchdown. The strip forgives none of the three.'
        : 'Terrain does not negotiate. Keep altitude in the bank.');
    }
  }
  if (dist < -260) lose('SWALLOWED BY THE FRONT', 'The ash closed over the aircraft. Seed earlier, or burn fuel sooner.');
  if (plane.engine <= 4 && plane.y < ground + 30) {
    lose('ENGINE CHOKED ON ASH', 'Intake full of ash. Shorter dips into the wall next sortie.');
  }
}

let last = performance.now(), accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const controls = input.read();
  state.controls = controls;
  if (controls.mute) audio.toggleMute();
  if (controls.camera) state.camera.mode = (state.camera.mode + 1) % 2;
  if (state.mode === 'title' && controls.start) { audio.start(); reset('flying'); say(state.sortie, 'SEED THE WALL — UPDRAFTS AHEAD'); }
  else if (state.mode === 'debrief' && controls.restart) { audio.start(); reset('flying'); }
  else if (state.mode === 'flying' && controls.pause) state.mode = 'paused';
  else if (state.mode === 'paused' && controls.pause) state.mode = 'flying';

  if (state.mode === 'flying' && !shotName) {
    if (controls.flare) dropFlare();
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard++ < 40) {
      state.time += STEP;
      stepGame(STEP);
      accumulator -= STEP;
      if (state.mode !== 'flying') break;
    }
    audio.update(state.plane, frontDistance(state.front, state.plane.x, state.plane.z));
  } else if (state.mode === 'title') {
    // Slow orbit on the title screen so the wall is already moving.
    state.time += dt;
    state.plane.heading += dt * 0.05;
    state.plane.x = Math.sin(state.time * 0.05) * 260;
    state.plane.z = Math.cos(state.time * 0.05) * 260 + 200;
    state.plane.y = 300 + Math.sin(state.time * 0.3) * 26;
    state.plane.bank = 0.34; state.plane.propAngle += dt * 30;
    stepFront(state.front, dt * 0.4);
  }

  updateCamera(state.camera, state.plane, shotName ? 1 : dt, state.time);
  const target = state.targetOverride ?? currentTarget(state.sortie)
    ?? (state.sortie.phase === 'seed'
        ? UPDRAFTS.find((u) => !u.used) && { ...UPDRAFTS.find((u) => !u.used), y: 300 }
        : null);
  state.target = target;
  state.frontDist = frontDistance(state.front, state.plane.x, state.plane.z);
  renderer.draw(state);

  const dpr = Math.min(2, devicePixelRatio || 1);
  if (hudCanvas.width !== Math.floor(innerWidth * dpr)) {
    hudCanvas.width = Math.floor(innerWidth * dpr);
    hudCanvas.height = Math.floor(innerHeight * dpr);
  }
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let targetScreen = null;
  if (target) {
    const p = renderer.project(target.x, target.y, target.z, innerWidth, innerHeight);
    if (p) targetScreen = { ...p, dist: Math.hypot(state.plane.x - target.x, state.plane.z - target.z) };
  }
  drawHud(hudCtx, { ...state, targetScreen }, innerWidth, innerHeight);
}
requestAnimationFrame(frame);
