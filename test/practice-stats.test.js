import test from 'node:test';
import assert from 'node:assert/strict';
import { byNote, halves, measure, progress, streaks } from '../src/practice-stats.js';
import { VOICES } from '../src/voices/index.js';

const answer = (note, seconds) => ({ note, seconds });
const right = (note, seconds = 1) => ({ note, answers: [answer(note, seconds)] });
const second = { note: 4, answers: [answer(5, 9), answer(4, 3)] };
const lost = { note: 11, answers: [null, answer(0, 1), answer(0, 1)] };

test('tries, accuracy and response times are measured', () => {
  assert.deepEqual(measure([right(0), second, lost, right(2, 2)]), {
    first: 0.5, right: 0.75, seconds: 2, tries: 7 / 4, missed: 1,
  });
  assert.deepEqual(measure([]), { first: null, right: null, seconds: null, tries: null, missed: null });
});

test('the halves of a session show improvement', () => {
  const [before, after, all] = halves([lost, second, right(1), right(2), right(3)]);
  assert.deepEqual([before.first, after.first, all.first], [0, 1, 0.6]);
});

test('streaks count notes that were right at the first try', () => {
  assert.deepEqual(streaks([right(1), right(2), second, right(3)]), { now: 1, best: 2 });
  assert.deepEqual(streaks([]), { now: 0, best: 0 });
});

test('graphs follow the last ten notes', () => {
  const rounds = [...Array(10).fill(lost), ...Array(10).fill(right(1))];
  const points = progress(rounds);
  assert.deepEqual([points[0].count, points.at(-1).count], [5, 20]);
  assert.deepEqual([points[0].first, points.at(-6).first, points.at(-1).first], [0, 0.5, 1]);
  assert.equal(points[0].seconds, null);
  assert.deepEqual(progress([lost]), []);
});

test('each note has its own results, and its usual wrong answer', () => {
  const notes = byNote([lost, second, right(4)]);
  assert.deepEqual(notes[11], { asked: 1, first: 0, seconds: null, mistaken: 0 });
  assert.deepEqual(notes[4], { asked: 2, first: 0.5, seconds: 2, mistaken: 5 });
  assert.deepEqual(notes[0], { asked: 0, first: null, seconds: null, mistaken: null });
});

test('every voice can say everything', () => {
  const notes = Array.from({ length: 12 }, (_, note) => [String(note), `reference ${note}`]).flat();
  for (const { clips } of VOICES) {
    for (const phrase of [...notes, 'correct', 'incorrect', 'begin', 'next']) assert.ok(clips[phrase]?.[1] > 0.2, phrase);
  }
});
