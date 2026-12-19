// Tiny synthesized sound effects (no audio files): everything is built from noise and oscillators.
let ac = null, master = null, noiseBuf = null, muted = false;
let rotor = null;

export function init() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : 0.85;
  const comp = ac.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ac.destination);
  const len = ac.sampleRate * 2;
  noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.85;
}
export function isMuted() { return muted; }

function noise(dur, type, f0, f1, vol, when) {
  if (!ac) return;
  const t = ac.currentTime + (when || 0);
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.setValueAtTime(f0, t);
  fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(fl); fl.connect(g); g.connect(master);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}
function tone(type, f0, f1, dur, vol, when) {
  if (!ac) return;
  const t = ac.currentTime + (when || 0);
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  click() { tone('square', 880, 880, 0.05, 0.12); },
  start() { tone('square', 440, 440, 0.08, 0.14); tone('square', 660, 660, 0.08, 0.14, 0.08); tone('square', 880, 880, 0.16, 0.14, 0.16); },
  shot() {
    noise(0.5, 'lowpass', 6000, 300, 0.9);
    noise(0.09, 'highpass', 3000, 3000, 0.6);
    tone('sine', 140, 38, 0.35, 0.9);
  },
  whoosh() { noise(0.5, 'bandpass', 3500, 500, 0.3); },
  graze() { tone('sine', 1700, 900, 0.5, 0.18); noise(0.15, 'highpass', 4500, 4500, 0.4); },
  direct() { tone('sawtooth', 200, 50, 0.5, 0.3); noise(0.3, 'lowpass', 1500, 200, 0.6); },
  miss() { noise(0.35, 'highpass', 2500, 1200, 0.3); tone('sine', 2200, 1100, 0.3, 0.1); },
  buzz() { tone('sawtooth', 120, 90, 0.45, 0.28); tone('sawtooth', 126, 90, 0.45, 0.2); },
  clank() { tone('triangle', 1800, 700, 0.18, 0.22); tone('triangle', 2900, 1100, 0.1, 0.12, 0.02); noise(0.06, 'highpass', 5000, 5000, 0.25); },
  thud() { tone('sine', 110, 40, 0.25, 0.6); noise(0.12, 'lowpass', 600, 120, 0.5); },
  step() { noise(0.07, 'lowpass', 900, 200, 0.22); },
  cuff() { noise(0.04, 'highpass', 6000, 6000, 0.4); tone('square', 2400, 2400, 0.03, 0.15, 0.06); noise(0.04, 'highpass', 6000, 6000, 0.4, 0.12); },
  beep() { tone('square', 1200, 1200, 0.07, 0.1); },
  alarm() { tone('square', 900, 900, 0.09, 0.1); tone('square', 700, 700, 0.09, 0.1, 0.12); },
  win() { [523, 659, 784, 1047].forEach(function (f, i) { tone('triangle', f, f, 0.22, 0.2, i * 0.11); }); tone('triangle', 1047, 1047, 0.6, 0.2, 0.46); },
  lose() { [392, 330, 262, 196].forEach(function (f, i) { tone('sawtooth', f, f * 0.97, 0.28, 0.16, i * 0.16); }); },
  crash() { noise(0.9, 'lowpass', 3500, 80, 1.0); tone('sine', 90, 30, 0.7, 0.9); noise(0.3, 'highpass', 2000, 2000, 0.4, 0.05); },
  touch() { tone('sine', 90, 50, 0.18, 0.5); noise(0.18, 'lowpass', 500, 150, 0.4); }
};

// helicopter rotor: noise chopped at blade-pass rate
export const rotorSnd = {
  start() {
    if (!ac || rotor) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 700;
    const am = ac.createGain(); am.gain.value = 0.5;
    const lfo = ac.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 13;
    const lg = ac.createGain(); lg.gain.value = 0.45;
    lfo.connect(lg); lg.connect(am.gain);
    const out = ac.createGain(); out.gain.value = 0;
    const low = ac.createOscillator(); low.type = 'sine'; low.frequency.value = 55;
    const lowG = ac.createGain(); lowG.gain.value = 0.25;
    low.connect(lowG); lowG.connect(out);
    src.connect(fl); fl.connect(am); am.connect(out); out.connect(master);
    src.start(); lfo.start(); low.start();
    rotor = { src, lfo, low, out, fl };
  },
  set(speed, vol) {
    if (!rotor) return;
    const t = ac.currentTime;
    rotor.lfo.frequency.setTargetAtTime(8 + 8 * speed, t, 0.1);
    rotor.low.frequency.setTargetAtTime(40 + 25 * speed, t, 0.1);
    rotor.fl.frequency.setTargetAtTime(450 + 600 * speed, t, 0.1);
    rotor.out.gain.setTargetAtTime(vol, t, 0.15);
  },
  stop() {
    if (!rotor) return;
    const r = rotor; rotor = null;
    r.out.gain.setTargetAtTime(0, ac.currentTime, 0.1);
    setTimeout(function () { try { r.src.stop(); r.lfo.stop(); r.low.stop(); } catch (e) {} }, 600);
  }
};
