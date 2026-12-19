# Ashfall Front — outrun the ash wall

![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/moraclem/best-flight-game-20261219-1200-v2/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/moraclem/best-flight-game-20261219-1200-v2/reward.svg)

A flight game for the make.fun bounty [Best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

A wall of volcanic ash is marching across the valley and eating the map
behind it. You fly a flare-seeding aircraft ahead of the front through three
sorties: drop seed flares into updraft columns to stall the wall with rain,
thread the gates over the caldera rim while the time you bought lasts, then
land on the strip before the ash closes it. The burner gets you home and
empties the tank; ash in the intake cooks the engine. Fuel and damage are
decisions, not meters.

## Play

Serve `game/` with any static server, or from this repository:

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests: every
file the game loads is under `game/`.

- Mouse or A/D + W/S — steer; Q/E rudder
- X / Z — throttle; SHIFT — burner
- SPACE or click — drop a seed flare
- C — camera, P — pause, M — mute, R — fly again

## Layout

- `game/src/flight-model.js` — fixed-step flight, stall, fuel and ash damage
- `game/src/storm-front.js` — the advancing ash wall and its updraft columns
- `game/src/world-terrain.js` — analytic relief terrain and the strip
- `game/src/missions.js` — the three sorties and their goals
- `game/src/render-gl.js` — raw WebGL renderer (terrain, wall, rings)
- `game/src/aircraft-model.js` — the built aircraft geometry
- `game/src/hud-instruments.js` — compass, tapes, gauges, mission card
- `game/src/input-actions.js`, `camera-rig.js`, `audio-engine.js` — input,
  chase camera, generated audio
- `main.ts` — hands `game/` and `screenshots/` in with a dossier

MIT licensed; see `LICENSE`.
