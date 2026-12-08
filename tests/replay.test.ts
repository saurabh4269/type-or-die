import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyOp, diffOp, validReplay, type ReplayOp } from '../src/shared/replay.ts';

test('diffOp + applyOp round-trip typing, backspace, mid-text edits and word swaps', () => {
  const states = ['', 'P', 'Pi', 'Pig', 'Pi', 'Pie', 'Pie ', 'Pie please', 'Pie pleases', 'Pigeon please', 'Pigeon, please'];
  const ops: ReplayOp[] = [];
  for (let i = 1; i < states.length; i++) ops.push(diffOp(i * 100, states[i - 1]!, states[i]!));
  let cur = '';
  for (const op of ops) cur = applyOp(cur, op);
  assert.equal(cur, 'Pigeon, please');
  assert.deepEqual(validReplay(ops, 'Pigeon, please', 60), ops);
});

test('validReplay rejects replays that do not play back to the text, run too long, or are malformed', () => {
  const ops: ReplayOp[] = [diffOp(0, '', 'h'), diffOp(120, 'h', 'hi')];
  assert.equal(validReplay(ops, 'ho', 60), null);
  assert.equal(validReplay([[0, 0, 0, 'h'], [70_000, 1, 0, 'i']], 'hi', 60), null);
  assert.equal(validReplay([[0, 5, 0, 'h']], 'h', 60), null);
  assert.equal(validReplay('nope', 'h', 60), null);
  assert.equal(validReplay([], '', 60), null);
});
