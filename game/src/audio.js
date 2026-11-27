// Sound, synthesised live with WebAudio: an engine hum that follows the
// throttle, wind that rises with speed, a chime for a ring and a thud for
// a crash. No audio files, no network — the browser builds every sound.

/** Fresh audio state; nothing sounds until the pilot's first gesture. */
export function createAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    windGain: null,
    started: false,
    muted: false,
  };
}

/** Start the audio graph. Call from a user gesture; browsers demand it. */
export function startAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    // Two detuned saws through a low-pass: a small prop engine.
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 62;
    const oscB = ctx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.value = 93;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    oscA.start();
    oscB.start();
    // Looped noise through a band-pass: the wind over the canopy.
    const noiseLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start();
    audio.engineOsc = oscA;
    audio.engineOscB = oscB;
    audio.engineGain = gain;
    audio.windGain = windGain;
    audio.started = true;
  } catch (err) {
    audio.started = false;
  }
}

/** Follow the plane: engine pitch and loudness track throttle, wind speed. */
export function updateAudio(audio, plane) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const throttle = plane.throttle;
  audio.engineOsc.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
  audio.engineOscB.frequency.setTargetAtTime(78 + throttle * 102, t, 0.1);
  audio.engineGain.gain.setTargetAtTime(audio.muted ? 0 : 0.02 + throttle * 0.05, t, 0.1);
  audio.windGain.gain.setTargetAtTime(audio.muted ? 0 : Math.min(0.09, plane.speed / 2400), t, 0.2);
}

/** Two bright blips: a ring flown clean through. */
export function ringChime(audio) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  [880, 1318].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const when = ctx.currentTime + i * 0.09;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.16, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.55);
  });
}

/** A low thud: the valley, met too fast. */
export function crashThud(audio) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.4);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.55);
}
