// Tiny WebAudio synth: no audio files. Off by default; the player opts in.
import { storage } from './lib';

let ctx: AudioContext | null = null;
let enabled = storage.get('tt:sound') === '1';

export const soundOn = () => enabled;
export const setSound = (on: boolean) => {
  enabled = on;
  storage.set('tt:sound', on ? '1' : '0');
  if (on) audio();
};

const audio = (): AudioContext | null => {
  if (!enabled) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

const noise = (a: AudioContext, dur: number): AudioBufferSourceNode => {
  const buf = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * dur)), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  return src;
};

export const clack = () => {
  const a = audio();
  if (!a) return;
  const src = noise(a, 0.03);
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1800 + Math.random() * 1600;
  f.Q.value = 1.4;
  const g = a.createGain();
  g.gain.value = 0.35;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
};

const tone = (freq: number, dur: number, type: OscillatorType, vol: number, when = 0) => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
};

export const thock = () => tone(180 + Math.random() * 30, 0.09, 'triangle', 0.12);

export const bell = () => {
  tone(2093, 1.6, 'sine', 0.18);
  tone(2637, 1.2, 'sine', 0.08, 0.01);
  tone(4186, 0.6, 'sine', 0.04, 0.01);
};

export const thump = () => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.4);
  const n = noise(a, 0.06);
  const ng = a.createGain();
  ng.gain.value = 0.4;
  n.connect(ng).connect(a.destination);
  n.start(t);
};

export const crackle = () => {
  const a = audio();
  if (!a) return;
  const src = noise(a, 0.012);
  const f = a.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 3000;
  const g = a.createGain();
  g.gain.value = 0.12 + Math.random() * 0.1;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
};
