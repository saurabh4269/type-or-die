import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanPrompt as clean } from '../src/shared/prompt.ts';

// the same rule as maskProfanity, for the words used here
const mask = (t: string) => t.replace(/shit\w*/gi, (m) => m[0] + '•'.repeat(m.length - 1));
const cleanPrompt = (raw: unknown) => clean(raw, mask);

test('community prompts are tidied: whitespace, quotes, capital, end punctuation', () => {
  assert.deepEqual(cleanPrompt('  "apologise to   a houseplant you forgot"  '), { ok: true, text: 'Apologise to a houseplant you forgot.' });
  assert.deepEqual(cleanPrompt('Why is the moon following me?'), { ok: true, text: 'Why is the moon following me?' });
});

test('community prompts reject short, long, links, mentions and profanity', () => {
  assert.equal(cleanPrompt('hi').ok, false);
  assert.equal(cleanPrompt('x'.repeat(111)).ok, false);
  assert.equal(cleanPrompt('Visit example.com and write about it').ok, false);
  assert.equal(cleanPrompt('Write a poem for u/someone today').ok, false);
  assert.equal(cleanPrompt('Write about your shitty commute home').ok, false);
  assert.equal(cleanPrompt(42).ok, false);
});
