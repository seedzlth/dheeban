// Small synthesized sound set (WebAudio, no files). Browsers only start audio after a gesture,
// so `unlock()` is called from click handlers; everything is a silent no-op before that or when muted.
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('dh-muted') === '1'; } catch { /* storage may be blocked */ }

export const isMuted = () => muted;

export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem('dh-muted', muted ? '1' : '0'); } catch { /* ignore */ }
}

export function unlock() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* audio unavailable */ }
}

function tone(freq, at, dur, { type = 'sine', gain = 0.12, slide = 0 } = {}) {
  if (muted || !ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

function burst(at, dur, gain) {
  if (muted || !ctx) return;
  const t = ctx.currentTime + at;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sounds = {
  correct() { tone(523, 0, 0.12, { type: 'triangle' }); tone(784, 0.1, 0.22, { type: 'triangle' }); },
  rare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, i === 3 ? 0.3 : 0.1, { type: 'triangle' })); },
  wrong() { tone(190, 0, 0.24, { type: 'sawtooth', gain: 0.08, slide: -70 }); },
  pass() { tone(330, 0, 0.08, { type: 'square', gain: 0.045 }); },
  turn() { tone(660, 0, 0.09, { type: 'triangle', gain: 0.09 }); tone(880, 0.09, 0.12, { type: 'triangle', gain: 0.09 }); },
  tick() { tone(1250, 0, 0.05, { type: 'square', gain: 0.05 }); },
  // Rising growl for each warning stage (1 = first warning, 5 = about to howl).
  warn(level) {
    const f = 220 + level * 90;
    tone(f, 0, 0.18, { type: 'sawtooth', gain: 0.05 + level * 0.012, slide: 40 });
    if (level >= 3) tone(f * 1.5, 0.12, 0.16, { type: 'square', gain: 0.04 });
    if (level >= 5) tone(f * 2, 0.24, 0.22, { type: 'sawtooth', gain: 0.06, slide: 120 });
  },
  beat(level) { tone(140 + level * 30, 0, 0.07, { type: 'triangle', gain: 0.05 + level * 0.01 }); },
  pop() { burst(0, 0.4, 0.3); tone(120, 0, 0.45, { type: 'sawtooth', gain: 0.14, slide: -80 });
    // the howl: up, then a long fall
    tone(290, 0.12, 0.4, { gain: 0.13, slide: 330 }); tone(620, 0.5, 0.8, { gain: 0.12, slide: -300 }); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.26, { type: 'triangle' })); },
  join() { tone(740, 0, 0.07, { gain: 0.07 }); },
};
