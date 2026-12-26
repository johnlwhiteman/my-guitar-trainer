import test from 'node:test';
import assert from 'node:assert/strict';
import { TabPlayer, beatsBefore, stepAt } from '../src/tab-player.js';

const song = (up, each = 1) => Array.from({ length: 4 / each }, (_, i) => ({
  column: i, beats: each, notes: [{ string: 0, midi: 60 + up + Math.floor(i * each), length: each }],
}));

/** A player with a clock that is moved by hand, and all that is struck on it. */
function studio(t) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const context = { currentTime: 0, outputLatency: 0 };
  const struck = [];
  const player = {
    context, prepare: async () => {}, stop: () => { for (const note of struck) note.end = Math.min(note.end, context.currentTime); },
    strike: ({ midi }, seconds, sound, at) => struck.push({ midi, at, end: at + seconds }),
  };
  const shown = [];
  const tape = new TabPlayer(player, { click() {}, stop() {} }, { onStep: (column) => shown.push(column), onPass() {}, onBeat() {}, onWait() {}, onEnd: () => shown.push('end') });
  const run = (seconds) => { for (let i = 0; i < seconds * 40; i++) { context.currentTime += 0.025; t.mock.timers.tick(25); } };
  return { tape, struck, shown, run };
}

test('steps are found by the beat', () => {
  assert.equal(beatsBefore(song(0, 0.5), 3), 1.5);
  assert.deepEqual([0, 0.5, 1, 3.9, 9].map((beats) => stepAt(song(0), beats)), [0, 0, 1, 3, 3]);
});

test('it plays on in time when the steps are changed', async (t) => {
  for (const each of [1, 0.5]) { // As many steps as before, or more
    const { tape, struck, shown, run } = studio(t);
    let steps = song(0);
    await tape.start(() => ({ steps, sound: {}, bpm: 60, loop: false, rise: null, metronome: null }));
    run(1.6); // Into the second beat
    steps = song(12, each);
    tape.refresh();
    run(4);
    const heard = struck.filter(({ at, end }) => end - at > 0.01).map(({ midi, at }) => [midi, Math.round((at - 0.1) * 10) / 10]);
    assert.deepEqual(heard.slice(0, 2), [[60, 0], [61, 1]]);
    const after = heard.slice(2);
    assert.ok(after.every(([midi]) => midi >= 72)); // All of it is higher at once
    for (const [midi, at] of after.slice(1)) assert.equal(midi, 72 + Math.floor(at + 1e-6)); // And in its place
    assert.equal(shown.at(-1), 'end');
    assert.equal(shown.filter((column) => column === 'end').length, 1);
    t.mock.timers.reset();
  }
});
