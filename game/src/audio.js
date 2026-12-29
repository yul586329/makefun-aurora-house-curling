// Every sound is synthesised with WebAudio — no files, no network.
// Granite rumble while a stone runs, the clack of a take-out, brush swishes
// while sweeping, and a small chime when an end is scored.

let ctx = null;
let master = null;
let rumble = null;
export let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function burst({ dur = 0.15, freq = 1200, q = 1, gain = 0.3, type = 'bandpass', slideTo = null }) {
  if (!ctx || muted) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(); src.stop(ctx.currentTime + dur + 0.05);
}

function tone(freq, dur = 0.25, gain = 0.18, type = 'sine', when = 0) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + when;
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

// The low pebble-rumble under a running stone; loudness follows its speed.
export function setRumble(speed, sweeping) {
  if (!ctx) return;
  if (speed > 12 && !muted) {
    if (!rumble) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2); src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(filter).connect(g).connect(master);
      src.start();
      rumble = { src, g, filter };
    }
    const level = Math.min(0.20, speed / 2600) * (sweeping ? 1.35 : 1);
    rumble.g.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
    rumble.filter.frequency.setTargetAtTime(300 + speed * 0.9, ctx.currentTime, 0.1);
  } else if (rumble) {
    rumble.g.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  }
}

export const sndRelease = () => burst({ dur: 0.25, freq: 700, slideTo: 240, gain: 0.16 });
export const sndClack = (impact) =>
  burst({ dur: 0.09, freq: 2100 + Math.min(1400, impact * 4), q: 6, gain: Math.min(0.5, 0.12 + impact / 500) });
export const sndSweep = () => burst({ dur: 0.13, freq: 2600, slideTo: 1500, gain: 0.07 });
export const sndClick = () => tone(880, 0.07, 0.10, 'triangle');
export const sndScore = (good) => {
  const notes = good ? [523, 659, 784, 1047] : [392, 330, 262];
  notes.forEach((n, i) => tone(n, 0.34, 0.16, 'triangle', i * 0.11));
};
export const sndHorn = () => { tone(196, 0.7, 0.14, 'sawtooth'); tone(294, 0.7, 0.10, 'sawtooth'); };
