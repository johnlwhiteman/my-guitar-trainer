import test from 'node:test';
import assert from 'node:assert/strict';
import { StringCycle } from '../src/string-cycle.js';

test('each string is plucked three times in seven seconds, and can be paused, looped and stopped', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const pass = (ms) => { for (let i = 0; i < ms; i++) { now++; t.mock.timers.tick(1); } };
  const heard = [];
  const cycle = new StringCycle({ onString: (s, first) => heard.push(first ? s : `${s} again`), onEnd: () => heard.push('end'), onChange() {} });
  cycle.start(3);
  pass(2333);
  assert.deepEqual(heard, [2]);
  pass(1);
  pass(2333);
  assert.deepEqual(heard, [2, '2 again', '2 again']);
  pass(2332);
  assert.equal(heard.length, 3);
  pass(2);
  assert.equal(heard.at(-1), 1);
  pass(1000);
  cycle.pause();
  heard.length = 0;
  pass(7001); // It is still plucked, but does not go on
  assert.deepEqual(heard, ['1 again', '1 again', '1 again']);
  cycle.resume();
  heard.length = 0;
  for (let i = 0; i < 6; i++) pass(1000);
  assert.deepEqual(heard, ['1 again', '1 again', 0]);
  for (let i = 0; i < 7; i++) pass(1000);
  assert.equal(heard.at(-1), 2); // Starts over
  cycle.seconds = 2;
  for (let i = 0; i < 20; i++) pass(100);
  assert.equal(heard.at(-1), 1);
  cycle.loop = false;
  for (let i = 0; i < 60; i++) pass(100);
  assert.deepEqual([heard.at(-1), cycle.state], ['end', 'stopped']);
  cycle.start(3);
  cycle.stop();
  pass(10000);
  assert.equal(heard.at(-1), 2);
});
