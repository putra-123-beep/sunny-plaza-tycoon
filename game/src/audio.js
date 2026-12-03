// Tiny synth sounds, made with the Web Audio API. No audio files,
// no network, nothing to load: every effect is a few oscillators.
// The context is created lazily on the first user gesture, so the
// page never complains about autoplay, and everything is wrapped
// so a headless run without sound still plays fine.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function blip(freq, dur, type, vol, when = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  unlock() {
    ensureCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  },
  setMuted(m) {
    muted = m;
  },
  isMuted() {
    return muted;
  },
  // A coin landing in the till: two bright pings.
  coin() {
    blip(1320, 0.09, 'sine', 0.12);
    blip(1760, 0.14, 'sine', 0.1, 0.07);
  },
  // A shop's foundations going down.
  place() {
    blip(220, 0.12, 'triangle', 0.16);
    blip(330, 0.12, 'triangle', 0.14, 0.08);
  },
  // The shop opens its doors.
  open() {
    blip(523, 0.1, 'triangle', 0.12);
    blip(659, 0.1, 'triangle', 0.12, 0.09);
    blip(784, 0.16, 'triangle', 0.12, 0.18);
  },
  // A shopper storms off.
  angry() {
    blip(180, 0.2, 'sawtooth', 0.07);
    blip(140, 0.25, 'sawtooth', 0.07, 0.12);
  },
  // Dawn chime when the day report lands.
  dawn() {
    blip(523, 0.25, 'sine', 0.1);
    blip(784, 0.3, 'sine', 0.1, 0.15);
    blip(1046, 0.4, 'sine', 0.09, 0.3);
  },
  // The win fanfare / the lose sigh.
  win() {
    [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'triangle', 0.12, i * 0.14));
  },
  lose() {
    [392, 330, 262].forEach((f, i) => blip(f, 0.35, 'triangle', 0.1, i * 0.18));
  },
};
