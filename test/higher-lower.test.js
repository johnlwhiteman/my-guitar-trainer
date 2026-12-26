import test from 'node:test';
import assert from 'node:assert/strict';
import { ANSWERS, LEVELS, WORDS, after, pair } from '../src/higher-lower.js';

test('notes are as far apart as the level says, and sometimes the same', () => {
  LEVELS.forEach(([least, most], i) => {
    const seen = new Set();
    for (let n = 0; n < 400; n++) {
      const { first, second, answer } = pair(i + 1);
      seen.add(answer);
      assert.ok([first, second].every((midi) => midi >= 40 && midi <= 88));
      assert.equal(answer, first === second ? 'same' : second > first ? 'higher' : 'lower');
      if (first !== second) assert.ok(Math.abs(second - first) >= least && Math.abs(second - first) <= most);
    }
    assert.deepEqual([...seen].sort(), [...ANSWERS].sort());
  });
  // They get closer and closer
  LEVELS.slice(1).forEach(([least, most], i) => assert.ok(least <= LEVELS[i][0] && most <= LEVELS[i][1]));
});

test('it gets harder with right answers, and easier with wrong ones', () => {
  const run = (from, ...answers) => answers.reduce(after, from);
  const start = { level: 1, right: 0, wrong: 0 };
  assert.equal(run(start, true, true, true).level, 1);
  assert.equal(run(start, true, true, true, true).level, 2);
  assert.equal(run(start, true, true, false, true, true, true).level, 1);
  assert.equal(run({ ...start, level: 5 }, false, false).level, 4);
  assert.equal(run({ ...start, level: 5 }, false, true, false).level, 5);
  assert.equal(run(start, false, false, false).level, 1);
  assert.equal(run({ ...start, level: LEVELS.length }, true, true, true, true, true).level, LEVELS.length);
});

test('everything that can be said is an answer', () => {
  for (const answer of WORDS.values()) assert.ok(ANSWERS.includes(answer));
});
