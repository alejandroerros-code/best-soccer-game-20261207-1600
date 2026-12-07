// All sound is synthesised with WebAudio: no audio files, no network.
// The context is created on the first user gesture (or the first sound
// call), so the screenshot scenes stay silent.
let ctx = null;
let muted = false;

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain, filterFreq, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sound = {
  get muted() { return muted; },
  toggleMute() { muted = !muted; return muted; },
  unlock() { audio(); },
  click() { tone(660, 0.07, 'triangle', 0.12); },
  kick(power = 0.5) { noise(0.08, 0.25 + power * 0.3, 300); tone(90, 0.09, 'sine', 0.25); },
  bounce() { tone(140, 0.05, 'sine', 0.08); },
  whistle(times = 1) {
    for (let i = 0; i < times; i += 1) {
      tone(2350, 0.22, 'square', 0.05, i * 0.3);
      tone(2450, 0.22, 'square', 0.04, i * 0.3);
    }
  },
  cheer() {
    noise(1.4, 0.5, 900);
    noise(1.1, 0.35, 1600, 0.1);
    tone(523, 0.35, 'triangle', 0.1, 0.05);
    tone(659, 0.35, 'triangle', 0.1, 0.15);
    tone(784, 0.5, 'triangle', 0.12, 0.25);
  },
  groan() { noise(0.8, 0.25, 500); tone(220, 0.5, 'sawtooth', 0.05); },
};
