import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unpackDictionary, scoreText, findBanned, tokenAt, lastWords, isWord } from '../src/shared/words.ts';
import { dayFor, weekOf, WEEK_POOLS } from '../src/shared/day.ts';

const dict = unpackDictionary(fs.readFileSync('src/shared/words.txt', 'utf8'));

test('dictionary unpacks ENABLE + supplement', () => {
  assert.ok(dict.size > 170000);
  for (const w of ['the', 'aardvark', 'zyzzyva', 'a', 'i', 'email', 'dont']) assert.ok(dict.has(w), w);
  assert.ok(!dict.has('asdfgh'));
});

test('contractions and possessives', () => {
  assert.ok(isWord(dict, "don't"));
  assert.ok(isWord(dict, "cat's"));
  assert.ok(!isWord(dict, "qzx's"));
});

test('score = unique real words, gibberish scores nothing', () => {
  assert.equal(scoreText(dict, 'the cat sat on the mat').score, 5);
  assert.equal(scoreText(dict, 'asdf qwer zxcv').score, 0);
  assert.equal(scoreText(dict, 'The THE the').score, 1);
});

test('fatal word is excluded from the score', () => {
  const text = 'I am so sorry for being lov';
  const i = findBanned(text, 'v');
  assert.equal(i, 26);
  assert.equal(tokenAt(text, i)?.norm, 'lov');
  assert.equal(scoreText(dict, text, i).score, 6);
});

test('banned letter: either case and accents', () => {
  assert.equal(findBanned('hello', 'e'), 1);
  assert.equal(findBanned('HEllo', 'e'), 1);
  assert.equal(findBanned('café', 'e'), 3);
  assert.equal(findBanned('word', 'e'), -1);
});

test('last words ends with the fatal word', () => {
  const t = 'First sentence here. Then I typed a long second sentence and died on vowel';
  const lw = lastWords(t, t.indexOf('v'));
  assert.ok(lw.text.endsWith('vowel'));
});

test('days follow the weekday curve; Sunday is E', () => {
  for (const d of weekOf('2026-12-08')) assert.ok(WEEK_POOLS[d.weekday]!.includes(d.letter), d.dayKey);
  assert.equal(dayFor('2026-12-13').letter, 'e');
  assert.equal(dayFor('2026-12-08').number, 8);
  // never runs out of prompts
  assert.ok(dayFor('2028-06-01').prompt.length > 5);
});
