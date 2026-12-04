// Astral Atlas — synthesised sound.
// One job: every sound the game makes, built from oscillators and noise in
// WebAudio. No audio files, no network, nothing recorded from anywhere else.

export function makeAudio() {
  return {
    ctx: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
    thrustFilter: null,
    enabled: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  // Thrust loop: a low sawtooth through a filter, gain follows the throttle.
  audio.thrustOsc = audio.ctx.createOscillator();
  audio.thrustOsc.type = 'sawtooth';
  audio.thrustOsc.frequency.value = 52;
  audio.thrustFilter = audio.ctx.createBiquadFilter();
  audio.thrustFilter.type = 'lowpass';
  audio.thrustFilter.frequency.value = 320;
  audio.thrustGain = audio.ctx.createGain();
  audio.thrustGain.gain.value = 0;
  audio.thrustOsc.connect(audio.thrustFilter);
  audio.thrustFilter.connect(audio.thrustGain);
  audio.thrustGain.connect(audio.ctx.destination);
  audio.thrustOsc.start();
  audio.enabled = true;
  return audio.ctx;
}

// First user gesture unlocks audio in the browser; call on start / click.
export function unlockAudio(audio) {
  const ctx = ensureContext(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setThrustSound(audio, on) {
  if (!audio.enabled || !audio.ctx) return;
  const target = audio.muted ? 0 : on ? 0.05 : 0;
  audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  if (audio.thrustOsc) {
    audio.thrustOsc.frequency.setTargetAtTime(on ? 68 : 52, audio.ctx.currentTime, 0.1);
  }
}

function blip(audio, freqStart, freqEnd, seconds, type, volume) {
  if (!audio.enabled || audio.muted || !audio.ctx) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), ctx.currentTime + seconds);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds + 0.02);
}

function noiseBurst(audio, seconds, volume, filterFreq) {
  if (!audio.enabled || audio.muted || !audio.ctx) return;
  const ctx = audio.ctx;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

export function playScanTick(audio) {
  blip(audio, 880, 1320, 0.09, 'sine', 0.06);
}

export function playDiscovery(audio) {
  // A small rising arpeggio: the sound of a find landing.
  blip(audio, 523, 523, 0.12, 'triangle', 0.09);
  setTimeout(() => blip(audio, 659, 659, 0.12, 'triangle', 0.09), 90);
  setTimeout(() => blip(audio, 784, 784, 0.2, 'triangle', 0.1), 180);
}

export function playDock(audio) {
  blip(audio, 220, 180, 0.15, 'square', 0.05);
  noiseBurst(audio, 0.12, 0.08, 900);
}

export function playSell(audio) {
  blip(audio, 660, 990, 0.1, 'sine', 0.07);
  setTimeout(() => blip(audio, 990, 1320, 0.12, 'sine', 0.07), 80);
}

export function playAlarm(audio) {
  blip(audio, 440, 330, 0.22, 'square', 0.05);
}

export function playMine(audio) {
  noiseBurst(audio, 0.08, 0.05, 2400);
}

export function playFlareWarning(audio) {
  blip(audio, 330, 220, 0.4, 'sawtooth', 0.06);
  setTimeout(() => blip(audio, 330, 220, 0.4, 'sawtooth', 0.06), 300);
}

export function playExplosion(audio) {
  noiseBurst(audio, 0.7, 0.22, 500);
  blip(audio, 160, 40, 0.6, 'sawtooth', 0.12);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.thrustGain) audio.thrustGain.gain.value = 0;
  return audio.muted;
}
