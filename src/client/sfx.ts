import { cancelHaptics, clamp, haptic, interacted, noiseBurst, onHidden, sustained, tone, type Voice } from './senses';

const jitter = () => 0.92 + Math.random() * 0.16;
const rows = ['1234567890-=', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./'];
export function spaceThunk() {
  tone(164 * jitter(), 'triangle', { endFreq: 68, duration: 0.115, level: 0.36 * jitter() });
  noiseBurst({ cutoff: 1150 * jitter(), endCutoff: 310, duration: 0.056, level: 0.32 * jitter() });
}
export function bell() {
  tone(1318, 'sine', { duration: 1.12, level: 0.23 });
  tone(3502, 'sine', { duration: 0.54, level: 0.06 });
  tone(1322, 'sine', { duration: 0.73, level: 0.065 });
}
export function carriageReturn() {
  bell();
  noiseBurst({ filter: 'bandpass', cutoff: 2150, endCutoff: 480, duration: 0.25, level: 0.48, attack: 0.033 });
  for (let i = 0; i < 5; i++) {
    noiseBurst({ cutoff: 2700 - 280 * i, duration: 0.026, level: 0.24, delay: i * 0.028 });
  }
  tone(145, 'triangle', { endFreq: 63, level: 0.35, duration: 0.14, delay: 0.16 });
}
// opts.haptic=false for ghost replays: a replayed run should not buzz the watcher's phone on every key.
export function keyClack(key = '', opts: { haptic?: boolean } = {}) {
  pressure.release();
  if (opts.haptic !== false) haptic(6);
  if (key === ' ' || key === 'Spacebar' || key === 'Space') return spaceThunk();
  if (key === 'Enter' || key === '\n') return carriageReturn();
  const row = key.length === 1 ? rows.findIndex(s => s.includes(key.toLowerCase())) : -1;
  const index = row < 0 ? 2 : row;
  const pitch = (2960 - 410 * index) * jitter();
  const gain = jitter();
  noiseBurst({ cutoff: pitch, filter: 'bandpass', q: 1.15, level: 0.5 * gain, duration: 0.043 });
  tone((440 - 54 * index) * jitter(), 'triangle', { endFreq: 103, cutoff: 1300, duration: 0.052, level: 0.19 * gain });
  noiseBurst({ cutoff: pitch * 0.51, delay: 0.021, duration: 0.032, level: 0.21 * gain });
}

let timer: ReturnType<typeof setInterval> | undefined;
let idle = 0;
let drone: Voice | undefined;
let reed: Voice | undefined;
let pulses: Voice[] = [];
let lastBeat = 0;
let lastTick = 0;
function remember(voice: Voice | undefined) {
  if (voice) pulses.push(voice);
}
function pulse() {
  if (!interacted()) { pressure.stop(); return; }
  const now = performance.now();
  const p = idle / 5;
  pulses = pulses.filter(v => v.active);
  if (!drone?.active) drone = sustained('sine', 55, { level: 0.06 + 0.15 * p, cutoff: 82 + 520 * p });
  if (!reed?.active) reed = sustained('triangle', 55.24, { level: 0.018 + 0.11 * p, cutoff: 80 + 610 * p });
  if (now - lastBeat >= 60000 / (60 + 80 * p)) {
    lastBeat = now;
    // A pair of soft chest sounds; the interval remains distinct even at 140 bpm.
    remember(tone(100 + 14 * p, 'sine', { endFreq: 49, duration: 0.20, level: 0.27 + 0.19 * p, attack: 0.013 }));
    remember(tone(82, 'triangle', { endFreq: 51, cutoff: 190, duration: 0.13, delay: 0.14, level: 0.13 + 0.09 * p }));
    haptic([10 + Math.round(12 * p), 115, 7]);
  }
  if (now - lastTick >= 860 - 630 * p) {
    lastTick = now;
    remember(noiseBurst({ filter: 'bandpass', cutoff: 1950 + 650 * p, q: 2, level: 0.16 + 0.13 * p, duration: 0.038 }));
  }
}
function pressureLevel() {
  const p = idle / 5;
  drone?.update(0.06 + 0.15 * p, 82 + 520 * p);
  reed?.update(0.018 + 0.11 * p, 80 + 610 * p);
}
export const pressure = {
  start() {
    if (!interacted() || timer !== undefined) return;
    idle = 0;
    lastBeat = lastTick = -Infinity;
    pulse();
    pressureLevel();
    timer = setInterval(pulse, 32);
  },
  update(idleSeconds: number) {
    if (timer === undefined) return;
    idle = clamp(idleSeconds, 0, 5);
    pressureLevel();
  },
  // The keystroke that breaks the silence: cut everything (<30 ms) and let the room exhale.
  release() {
    const wasOn = timer !== undefined;
    const p = idle / 5;
    pressure.stop();
    if (wasOn && p > 0.15) {
      noiseBurst({ cutoff: 1100, endCutoff: 210, duration: 0.42, attack: 0.03, level: 0.05 + 0.13 * p, delay: 0.02 });
      tone(110, 'sine', { endFreq: 82, duration: 0.5, attack: 0.04, level: 0.04 + 0.08 * p, delay: 0.02 });
    }
  },
  stop() {
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
      cancelHaptics();
    }
    for (const voice of pulses) voice.stop();
    pulses = [];
    drone?.stop();
    reed?.stop();
    drone = reed = undefined;
  },
};
onHidden(pressure.stop);

export function matchStrike() {
  noiseBurst({ filter: 'bandpass', cutoff: 3400, endCutoff: 1100, q: 1.3, duration: 0.11, level: 0.62 });
  noiseBurst({ filter: 'highpass', cutoff: 1700, endCutoff: 4200, delay: 0.032, duration: 0.33, attack: 0.028, level: 0.21 });
}
export function burnDeath() {
  pressure.stop();
  haptic([90, 40, 420]);
  noiseBurst({ cutoff: 900, endCutoff: 230, duration: 1.2, attack: 0.24, level: 0.87 });
  noiseBurst({ filter: 'bandpass', cutoff: 2400, endCutoff: 620, duration: 1.05, attack: 0.12, level: 0.61 });
  tone(106, 'triangle', { endFreq: 42, cutoff: 180, duration: 0.85, level: 0.28, attack: 0.09 });
  for (let i = 0; i < 12; i++) {
    noiseBurst({ filter: 'bandpass', cutoff: (1650 + Math.random() * 2400), q: 1.6, duration: 0.025 + Math.random() * 0.041,
      delay: 0.04 + i * 0.091 + Math.random() * 0.05, level: 0.30 + 0.2 * Math.random() });
  }
}
// One letter charring away (call per letter, ~40-90 ms apart, outward from the fatal letter).
export function charLetter() {
  noiseBurst({ filter: 'bandpass', cutoff: 2600 + Math.random() * 2200, q: 1.8, duration: 0.03 + Math.random() * 0.03, level: 0.16 + 0.1 * Math.random() });
  noiseBurst({ filter: 'highpass', cutoff: 3800, duration: 0.12, attack: 0.02, delay: 0.015, level: 0.05 });
}
export function survive() {
  pressure.stop();
  matchStrike();
  haptic([20, 50, 24, 55, 38]);
  [196, 246.94, 293.66, 392].forEach((f, i) => tone(f, 'triangle', {
    cutoff: 1600, endCutoff: 450, delay: 0.10 + i * 0.043, duration: 1.15, attack: 0.07, level: 0.19 - i * 0.018,
  }));
  tone(98, 'sine', { delay: 0.23, duration: 1.45, attack: 0.13, level: 0.20 });
}
