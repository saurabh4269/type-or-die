import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyRun } from '../src/shared/integrity.ts';
import { applyOp, type ReplayOp } from '../src/shared/replay.ts';

const SENTENCE =
  'the candle is low and the page keeps moving so i keep writing about pigeons and rain ';

// a seeded PRNG so the "human" streams are irregular but reproducible
const rng = (seed: number) => () =>
  (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;

/** split the text into insert ops at the given chunking, with gap(i) ms before each */
const stream = (
  chunks: string[],
  gap: (i: number) => number
): { ops: ReplayOp[]; text: string } => {
  let text = '';
  const ops: ReplayOp[] = chunks.map((c, i) => {
    const op: ReplayOp = [i === 0 ? 0 : gap(i), text.length, 0, c];
    text = applyOp(text, op);
    return op;
  });
  return { ops, text };
};
const chars = (s: string) => s.split('');
const words = (s: string) => s.match(/\S+\s*/g)!;
const phrases = (s: string, n: number) => {
  const w = words(s);
  const out: string[] = [];
  for (let i = 0; i < w.length; i += n) out.push(w.slice(i, i + n).join(''));
  return out;
};

test('hand typing with irregular gaps and a few backspaces passes', () => {
  const r = rng(7);
  const { ops, text } = stream(
    chars(SENTENCE + SENTENCE),
    () => 60 + Math.floor(r() * 400)
  );
  // a typo fixed with backspace
  const withFix: ReplayOp[] = [
    ...ops,
    [210, text.length, 0, 'x'],
    [180, text.length, 1, ''],
  ];
  assert.equal(classifyRun(withFix, text).flagged, false);
});

test('swipe typing and predictive text (one word + space per event) pass', () => {
  const r = rng(3);
  const { ops, text } = stream(
    words(SENTENCE + SENTENCE),
    () => 400 + Math.floor(r() * 900)
  );
  assert.equal(classifyRun(ops, text).flagged, false);
});

test('a mix of typing and a few long single-word suggestions passes', () => {
  const r = rng(11);
  const chunks = [
    ...chars(SENTENCE),
    'extraordinarily ',
    ...chars(SENTENCE),
    'unquestionably ',
  ];
  const { ops, text } = stream(chunks, () => 80 + Math.floor(r() * 300));
  assert.equal(classifyRun(ops, text).flagged, false);
});

test('dictation (phrases of 3 words per event) is flagged', () => {
  const r = rng(5);
  const { ops, text } = stream(
    phrases(SENTENCE + SENTENCE, 3),
    () => 700 + Math.floor(r() * 1200)
  );
  const v = classifyRun(ops, text);
  assert.equal(v.flagged, true);
  assert.match(v.reason!, /chunks/);
});

test('dictation in short 2-word bursts is flagged', () => {
  const r = rng(9);
  const { ops, text } = stream(
    phrases(SENTENCE + SENTENCE, 2),
    () => 500 + Math.floor(r() * 900)
  );
  assert.equal(classifyRun(ops, text).flagged, true);
});

test('paste sliced to slip under the client limit (20-char chunks) is flagged', () => {
  const t = SENTENCE + SENTENCE;
  const chunks: string[] = [];
  for (let i = 0; i < t.length; i += 20) chunks.push(t.slice(i, i + 20));
  const { ops, text } = stream(chunks, () => 900);
  assert.equal(classifyRun(ops, text).flagged, true);
});

test('a script typing one key every 100 ms exactly is flagged', () => {
  const { ops, text } = stream(chars(SENTENCE), () => 100);
  const v = classifyRun(ops, text);
  assert.equal(v.flagged, true);
  assert.match(v.reason!, /machine-regular/);
});

test('a script with jitter of +-5 ms is still flagged', () => {
  const r = rng(13);
  const { ops, text } = stream(
    chars(SENTENCE),
    () => 100 + Math.floor(r() * 10) - 5
  );
  assert.equal(classifyRun(ops, text).flagged, true);
});

test('keys with zero gap between them are flagged', () => {
  const { ops, text } = stream(chars(SENTENCE), () => 0);
  assert.equal(classifyRun(ops, text).flagged, true);
});

test('no keystroke record is flagged, unless the page is tiny', () => {
  assert.equal(classifyRun(null, SENTENCE).flagged, true);
  assert.equal(classifyRun([], SENTENCE).flagged, true);
  assert.equal(classifyRun(null, 'quick death').flagged, false);
});

test('real recorded ops: the No. 6 run, typed by our scripted Safari pass (~140 ms per key), is flagged', async () => {
  const { readFileSync } = await import('node:fs');
  const ops = JSON.parse(
    readFileSync(
      new URL('./fixtures/no6-scripted-keystrokes.json', import.meta.url),
      'utf8'
    )
  ) as ReplayOp[];
  const text = ops.reduce((t, op) => applyOp(t, op), '');
  const v = classifyRun(ops, text);
  assert.equal(v.flagged, true);
  assert.match(v.reason!, /machine-regular/);
});
