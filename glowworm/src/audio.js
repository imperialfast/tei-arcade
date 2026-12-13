// Sound: tiny WebAudio blips, no files. The context is created on the first
// user gesture (browsers allow it), and every call is guarded, so a headless
// or muted environment never breaks the game.

let ctx = null;
let muted = false;

function ac() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch (err) {
    return null;
  }
}

function blip(freq, dur, type, gain) {
  const a = ac();
  if (!a) return;
  try {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start();
    o.stop(a.currentTime + dur);
  } catch (err) {
    // Sound is decorative; never let it throw.
  }
}

export const sfx = {
  move() { blip(196, 0.05, 'triangle', 0.05); },
  bump() { blip(82, 0.09, 'sine', 0.08); },
  pickup() { blip(523, 0.12, 'triangle', 0.09); setTimeout(() => blip(784, 0.16, 'triangle', 0.09), 90); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.18, 'triangle', 0.1), i * 110)); },
  toggle() { muted = !muted; return muted; },
  isMuted() { return muted; },
};
