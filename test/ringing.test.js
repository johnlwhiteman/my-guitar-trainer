import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ringing } from '../src/ringing.js';

const steps = [
  { beats: 1, notes: [{ string: 0, midi: 64, length: 2 }, { string: 3, midi: 50, length: 1 }] },
  { beats: 1, notes: [{ string: 'strum 0', midi: 67, length: 1 }] },
  { beats: 1, notes: [{ string: 1, midi: 60, length: 1, mute: true }] },
];

test('keeps notes until they are over, and a strum apart from the melody', () => {
  const first = ringing([], steps, 0);
  assert.deepEqual(first.map(({ midi }) => midi), [64, 50]);
  const second = ringing(first, steps, 1);
  assert.deepEqual(second.map(({ string, midi, part }) => [string, midi, part]), [[0, 64, 'melody'], [0, 67, 'strum']]);
  assert.deepEqual(ringing(second, steps, 2), []);
});

test('begins afresh when the song does', () => {
  assert.deepEqual(ringing(ringing([], steps, 0), steps, 0).map(({ midi }) => midi), [64, 50]);
});
