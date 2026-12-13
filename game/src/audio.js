// Tiny WebAudio synth: short bleeps for UI, hits, misses and fanfares.
// No audio assets, no network. Created lazily on first user gesture.
let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'square', vol = 0.05, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.04); },
  move() { tone(330, 0.09, 'sine', 0.035, 440); },
  hit() { tone(180, 0.14, 'sawtooth', 0.07, 70); tone(90, 0.18, 'square', 0.05, 50, 0.02); },
  crit() { tone(880, 0.1, 'square', 0.06, 1320); tone(220, 0.2, 'sawtooth', 0.08, 60, 0.05); },
  miss() { tone(520, 0.16, 'sine', 0.04, 240); },
  heal() { tone(523, 0.14, 'sine', 0.05); tone(659, 0.14, 'sine', 0.05, null, 0.1); tone(784, 0.2, 'sine', 0.05, null, 0.2); },
  fire() { tone(140, 0.35, 'sawtooth', 0.08, 40); tone(1200, 0.2, 'triangle', 0.03, 300); },
  death() { tone(300, 0.4, 'triangle', 0.06, 60); },
  turn() { tone(392, 0.12, 'triangle', 0.05); tone(587, 0.16, 'triangle', 0.05, null, 0.11); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.06, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.06, null, i * 0.18)); },
  error() { tone(160, 0.12, 'square', 0.04); },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }
