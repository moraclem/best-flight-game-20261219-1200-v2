// Generated audio only: engine note follows throttle, wind follows speed,
// the ash front rumbles louder as it closes. No files, no network.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function blip(freq, dur, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }

  return {
    start: ensure,
    toggleMute() { muted = !muted; return muted; },
    update(plane, frontDist) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 88 + (plane.burner ? 38 : 0), t, 0.08);
      engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + plane.throttle * 0.05, t, 0.1);
      const wind = Math.min(0.14, plane.speed / 900) + (frontDist < 500 ? 0.05 : 0);
      windGain.gain.setTargetAtTime(muted ? 0 : wind, t, 0.15);
    },
    flare() { blip(660, 0.35, 'triangle'); setTimeout(() => blip(990, 0.4, 'triangle'), 90); },
    gate() { blip(784, 0.3); setTimeout(() => blip(1175, 0.45), 110); },
    alarm() { blip(196, 0.5, 'square', 0.08); },
    thud() { blip(64, 0.6, 'sine', 0.3); },
  };
}
