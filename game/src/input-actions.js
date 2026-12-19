// Named actions, not raw keys: the flight model reads intent (roll, pitch,
// throttle) and this file owns which physical input means what. Mouse steers
// by offset from screen centre; keys always work alongside it.

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, active: false };

  addEventListener('keydown', (e) => {
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => pressed.add('MouseFlare'));
  addEventListener('blur', () => held.clear());

  const axis = (neg, pos) => (held.has(pos) ? 1 : 0) - (held.has(neg) ? 1 : 0);
  const dead = (v) => Math.abs(v) < 0.08 ? 0 : Math.sign(v) * (Math.abs(v) - 0.08) / 0.92;

  return {
    read() {
      let roll = axis('KeyA', 'KeyD') + axis('ArrowLeft', 'ArrowRight');
      let pitch = axis('KeyS', 'KeyW') + axis('ArrowDown', 'ArrowUp');
      if (mouse.active && roll === 0) roll = dead(mouse.x) * 1.15;
      if (mouse.active && pitch === 0) pitch = dead(-mouse.y) * 0.9;
      const out = {
        roll: Math.max(-1, Math.min(1, roll)),
        pitch: Math.max(-1, Math.min(1, pitch)),
        pitchHeld: pitch !== 0,
        yaw: axis('KeyQ', 'KeyE'),
        throttleDelta: axis('KeyZ', 'KeyX') + axis('ShiftRight', 'KeyF'),
        burner: held.has('ShiftLeft'),
        flare: pressed.has('Space') || pressed.has('MouseFlare'),
        pause: pressed.has('KeyP') || pressed.has('Escape'),
        restart: pressed.has('KeyR'),
        start: pressed.has('Enter') || pressed.has('Space'),
        camera: pressed.has('KeyC'),
        mute: pressed.has('KeyM'),
      };
      pressed.clear();
      return out;
    },
  };
}
