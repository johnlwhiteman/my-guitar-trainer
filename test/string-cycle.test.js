import test from 'node:test';
import assert from 'node:assert/strict';
import { StringCycle } from '../src/string-cycle.js';

test('the strings are gone through in time, and can be paused, looped and stopped', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const pass = (ms) => { now += ms; t.mock.timers.tick(ms); };
  const heard = [];
  const cycle = new StringCycle({ onString: (s) => heard.push(s), onEnd: () => heard.push('end'), onChange() {} });
  cycle.start(3);
  pass(4999);
  assert.deepEqual(heard, [2]);
  pass(1);
  assert.deepEqual(heard, [2, 1]);
  pass(3000);
  cycle.pause();
  pass(60000);
  cycle.resume();
  pass(1999);
  assert.deepEqual(heard, [2, 1]);
  pass(1);
  assert.deepEqual(heard, [2, 1, 0]);
  pass(5000);
  assert.deepEqual(heard, [2, 1, 0, 2]); // Starts over
  pass(1500);
  cycle.seconds = 2;
  pass(500);
  assert.equal(heard.at(-1), 1);
  cycle.loop = false;
  pass(2000);
  pass(2000);
  assert.deepEqual([heard.at(-1), cycle.state], ['end', 'stopped']);
  cycle.start(3);
  cycle.stop();
  pass(10000);
  assert.equal(heard.at(-1), 2);
});
