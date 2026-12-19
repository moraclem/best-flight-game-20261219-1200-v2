// Lit cockpit instruments on a 2D overlay: compass tape across the top,
// speed tape left, altitude tape right, round gauges bottom-left, mission
// card bottom-right, ash-front range bar under the compass. Every readout
// owns its corner so nothing overlaps at any window size.

import { headingDegrees } from './flight-model.js';
import { missionCard } from './missions.js';

const AMBER = '#ffb347', PALE = '#f4ead2', TEAL = '#7fe3d0', RED = '#ff5a47';
const PANEL = 'rgba(10,18,24,0.62)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 13, colour = PALE, align = 'left', weight = 600) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function compassTape(ctx, plane, w) {
  const cx = w / 2, y = 34, half = Math.min(300, w * 0.3);
  panel(ctx, cx - half, 12, half * 2, 46);
  const heading = headingDegrees(plane);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - half + 4, 14, half * 2 - 8, 42); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(heading / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (deg - heading + (deg - heading > 180 ? -360 : deg - heading < -180 ? 360 : 0)) * (half / 55);
    ctx.strokeStyle = deg % 30 === 0 ? AMBER : 'rgba(244,234,210,0.5)';
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, deg % 30 === 0 ? 34 : 39); ctx.stroke();
    if (deg % 30 === 0) {
      const name = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] ?? String(deg / 10).padStart(2, '0');
      label(ctx, name, x, 25, 14, deg % 90 === 0 ? AMBER : PALE, 'center', 700);
    }
  }
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(cx - 7, 58); ctx.lineTo(cx + 7, 58); ctx.lineTo(cx, 48); ctx.fill();
  ctx.fillStyle = 'rgba(10,18,24,0.92)'; ctx.fillRect(cx + half - 64, 17, 58, 36);
  label(ctx, `${String(Math.round(heading)).padStart(3, '0')}°`, cx + half - 35, 35, 17, AMBER, 'center', 800);
}

function tape(ctx, x, y, h, value, step, title, unit, warn) {
  panel(ctx, x, y, 86, h);
  label(ctx, title, x + 43, y + 16, 12, TEAL, 'center', 700);
  const cy = y + h / 2 + 8;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 26, 80, h - 52); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let d = -3; d <= 3; d++) {
    const v = base + d * step;
    const yy = cy - (v - value) * (h / (step * 7));
    label(ctx, String(Math.round(v)), x + 43, yy, 15, d === 0 ? AMBER : 'rgba(244,234,210,0.65)', 'center', 700);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(10,18,24,0.92)'; ctx.fillRect(x + 8, cy - 15, 70, 30);
  ctx.strokeStyle = warn ? RED : AMBER; ctx.lineWidth = 2;
  ctx.strokeRect(x + 8, cy - 15, 70, 30);
  label(ctx, String(Math.round(value)), x + 43, cy, 17, AMBER, 'center', 800);
  label(ctx, unit, x + 43, y + h - 13, 11, PALE, 'center');
}

function gauge(ctx, cx, cy, r, frac, title, text, danger) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = danger ? RED : 'rgba(255,179,71,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = a0 + Math.PI * 1.5 * Math.max(0, Math.min(1, frac));
  ctx.strokeStyle = danger ? RED : TEAL; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 7, a0, a1); ctx.stroke();
  label(ctx, text, cx, cy - 3, 17, PALE, 'center', 800);
  label(ctx, title, cx, cy + 15, 10, AMBER, 'center', 700);
}

export function drawHud(ctx, state, w, h) {
  const { plane, sortie, frontDist, targetScreen, mode } = state;
  ctx.clearRect(0, 0, w, h);
  compassTape(ctx, plane, w);
  // Ash-front range bar: the sortie clock, readable in one glance.
  const barW = Math.min(420, w * 0.42), bx = w / 2 - barW / 2;
  panel(ctx, bx, 66, barW, 34);
  const frac = Math.max(0, Math.min(1, frontDist / 2200));
  ctx.fillStyle = frontDist < 420 ? RED : '#8a5a34';
  ctx.fillRect(bx + 6, 88, (barW - 12) * (1 - frac), 6);
  ctx.fillStyle = TEAL;
  ctx.fillRect(bx + 6 + (barW - 12) * (1 - frac) - 2, 84, 4, 14);
  label(ctx, `ASH FRONT ${frontDist > 0 ? (frontDist / 1000).toFixed(2) + ' km behind' : 'ENGULFING YOU'}`,
        w / 2, 78, 14, frontDist < 420 ? RED : AMBER, 'center', 800);

  tape(ctx, 18, h / 2 - 130, 260, plane.speed * 1.94, 20, 'SPEED', 'knots', plane.stalled);
  tape(ctx, w - 104, h / 2 - 130, 260, plane.y * 3.28, 200, 'ALTITUDE', 'feet', plane.y < 60);
  label(ctx, `VS ${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * 3.28 * 60 / 100)}00 fpm`,
        w - 61, h / 2 + 152, 13, PALE, 'center', 700);

  const gy = h - 72;
  gauge(ctx, 66, gy, 46, plane.throttle, 'THROTTLE', `${Math.round(plane.throttle * 100)}%`, false);
  gauge(ctx, 168, gy, 46, plane.fuel / 100, 'FUEL', `${Math.round(plane.fuel)}`, plane.fuel < 22);
  gauge(ctx, 270, gy, 46, plane.engine / 100, 'ENGINE', `${Math.round(plane.engine)}%`, plane.engine < 45);
  label(ctx, `FLARES ${'●'.repeat(sortie.flares)}${'○'.repeat(Math.max(0, 6 - sortie.flares))}`,
        66, h - 132, 15, AMBER, 'left', 800);
  if (plane.burner) label(ctx, 'BURNER LIT', 270, h - 132, 15, RED, 'center', 900);

  // Mission card, bottom-right, clear of the altitude tape.
  const card = missionCard(sortie);
  const cw = Math.min(430, w * 0.44), cx0 = w - cw - 18, cy0 = h - 128;
  panel(ctx, cx0, cy0, cw, 110);
  label(ctx, card.title, cx0 + 16, cy0 + 24, 16, AMBER, 'left', 900);
  label(ctx, card.goal, cx0 + 16, cy0 + 52, card.goal.length > 46 ? 13.5 : 15, PALE, 'left', 700);
  label(ctx, card.note, cx0 + 16, cy0 + 78, 13, TEAL, 'left');
  label(ctx, `SCORE ${sortie.score}   TIME ${Math.floor(sortie.clock / 60)}:${String(Math.floor(sortie.clock % 60)).padStart(2, '0')}`,
        cx0 + 16, cy0 + 98, 12, PALE, 'left', 700);

  // Centre reticle and target diamond.
  ctx.strokeStyle = 'rgba(127,227,208,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 26, h / 2); ctx.lineTo(w / 2 - 9, h / 2);
  ctx.moveTo(w / 2 + 9, h / 2); ctx.lineTo(w / 2 + 26, h / 2);
  ctx.moveTo(w / 2, h / 2 - 20); ctx.lineTo(w / 2, h / 2 - 8);
  ctx.stroke();
  if (targetScreen) {
    const { x, y, dist } = targetScreen;
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 18); ctx.lineTo(x + 18, y); ctx.lineTo(x, y + 18); ctx.lineTo(x - 18, y);
    ctx.closePath(); ctx.stroke();
    label(ctx, `${(dist / 1000).toFixed(1)} km`, x, y + 32, 13, AMBER, 'center', 800);
  }
  if (plane.stalled) label(ctx, 'STALL — NOSE DOWN, ADD POWER', w / 2, h * 0.30, 22, RED, 'center', 900);
  if (sortie.messageTimer > 0) label(ctx, sortie.message, w / 2, h * 0.20, 24, PALE, 'center', 900);

  if (mode === 'title') {
    ctx.fillStyle = 'rgba(8,14,20,0.45)'; ctx.fillRect(0, 0, w, h);
    label(ctx, 'ASHFALL FRONT', w / 2, h * 0.30, 64, AMBER, 'center', 900);
    label(ctx, 'Outrun the ash wall. Seed it, thread the caldera, land before it closes.',
          w / 2, h * 0.30 + 52, 19, PALE, 'center', 600);
    const lines = [
      'Mouse or A/D + W/S — steer      X / Z — throttle      SHIFT — burner (thirsty)',
      'SPACE / click — drop seed flare      Q/E — rudder      C — camera      P — pause',
      'Ash in the intake cooks the engine. Fuel is a decision, not a meter.',
    ];
    lines.forEach((line, i) => label(ctx, line, w / 2, h * 0.52 + i * 34, 17, TEAL, 'center', 600));
    label(ctx, 'PRESS ENTER TO FLY', w / 2, h * 0.72, 24, PALE, 'center', 900);
  }
  if (mode === 'paused') label(ctx, 'PAUSED — P to resume', w / 2, h / 2, 34, AMBER, 'center', 900);
  if (mode === 'debrief') {
    ctx.fillStyle = 'rgba(8,14,20,0.55)'; ctx.fillRect(0, 0, w, h);
    label(ctx, sortie.verdict, w / 2, h * 0.34, 46, AMBER, 'center', 900);
    label(ctx, sortie.detail, w / 2, h * 0.34 + 56, 19, PALE, 'center', 600);
    label(ctx, `Score ${sortie.score} · Flares left ${sortie.flares} · Fuel ${Math.round(plane.fuel)} · Engine ${Math.round(plane.engine)}%`,
          w / 2, h * 0.34 + 104, 17, TEAL, 'center', 700);
    label(ctx, 'PRESS R TO FLY AGAIN', w / 2, h * 0.62, 22, PALE, 'center', 900);
  }
}
