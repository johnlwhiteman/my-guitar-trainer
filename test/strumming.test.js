import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Own } from '../src/own.js';
import { INSTRUMENTS } from '../src/instruments.js';
import { SCRATCHES } from '../src/samples/index.js';
import { VOICES } from '../src/voices/index.js';
import { STRUMS, STRUM_GENRES, barCount, countAt, groupStrums, inBar, ownStrum, readPattern, reshaped, saysBetween, slotLength, slotsText, strumSteps, withMark, withStroke, wordsFor } from '../src/strum-patterns.js';

const saved = { name: 'Mine', genre: 'Folk', signature: '4/4', parts: 2, bpm: 90, slots: 'D . D U . U D U' };
const chord = [67, 59, 55, 50, 47, 43]; // G, from string 1

test('every pattern in the library is whole, and has its own name in its genre', () => {
  assert.equal(new Set(STRUMS.map(({ id }) => id)).size, STRUMS.length);
  for (const pattern of STRUMS) {
    assert.ok(Array.isArray(pattern.slots), pattern.id);
    assert.ok(Number.isInteger(barCount(pattern)) && pattern.slots[0] !== undefined, pattern.id);
    assert.ok(strumSteps(pattern, null, chord).some(({ notes }) => notes.length), pattern.id);
  }
});

test('counts the beats and the slots between them', () => {
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => countAt({ signature: '2/4', parts: 4 }, i)), ['1', 'e', '&', 'a', '2', 'e', '&', 'a']);
  assert.equal(inBar({ signature: '6/8', parts: 1 }), 6);
  assert.equal(slotLength({ signature: '6/8', parts: 1 }), 0.5);
});

test('strums down from the thickest string, and lightly up from the thinnest', () => {
  const steps = strumSteps(readPattern(saved), null, chord);
  const [down, up] = [steps[0].notes, steps[3].notes];
  assert.deepEqual(down.map(({ midi }) => midi), chord.toReversed());
  assert.deepEqual(up.map(({ midi }) => midi), chord.filter((midi) => up.some((note) => note.midi === midi))); // One may be missed
  assert.ok(up.length < down.length);
  const loudness = (notes) => notes.reduce((sum, { level }) => sum + level, 0);
  assert.ok(loudness(up) < loudness(down) * 0.7);
  const times = (notes) => notes.map(({ hand }) => hand.wait);
  assert.ok(times(down).at(-1) - times(down)[0] > 0.02 && times(up).at(-1) > times(up)[0]);
});

test('what is strummed rings until it is muted, cut short or there is a rest', () => {
  const lengths = (slots) => strumSteps(readPattern({ ...saved, slots }), null, chord).map(({ notes }) => notes[0]?.length ?? null);
  assert.deepEqual(lengths('D . U . . . . .')[0], Infinity);
  assert.deepEqual(lengths('D . Ux . R . Ds .').map((length) => length && Math.round(length * 1000) / 1000), [1, null, 0.1, null, null, null, 0.225, null]);
  assert.equal(lengths('R . D . . . . .')[2], 3); // Over the end, as it is played again
});

test('plays a muted strum as a pick going over the strings', () => {
  const [down, , up] = strumSteps(readPattern({ ...saved, slots: 'Dx . Ux . Dx> . D .' }), null, chord);
  assert.deepEqual(down.notes.map(({ scratch }) => scratch.way), ['down']);
  assert.deepEqual(up.notes.map(({ scratch }) => scratch.way), ['up']);
  for (const { materials } of INSTRUMENTS) for (const { sound } of materials) assert.equal(SCRATCHES[sound.scratch.from].down.length, 5);
});

test('goes to another string for every second bass note, and says what to do', () => {
  const pattern = readPattern({ ...saved, slots: 'B . Dx U B . R .' });
  const steps = strumSteps(pattern, null, chord);
  assert.deepEqual([steps[0].notes[0].midi, steps[4].notes[0].midi], [43, 50]);
  assert.deepEqual(wordsFor(pattern, steps), ['bass', null, 'mute', 'up', 'bass', null, 'rest', null]);
  for (const { strums, id } of VOICES) for (const word of ['down', 'up', 'bass', 'mute', 'rest', 'and']) assert.ok(strums.clips[word] && strums.clips[`quick ${word}`], id);
});

test('says “and” where there is no stroke, if that is wanted', () => {
  const said = (slots, parts) => {
    const pattern = readPattern({ ...saved, slots, parts });
    return wordsFor(pattern, strumSteps(pattern, null, [64, 59, 55]), true).map((word) => word ?? '-').join(' ');
  };
  assert.equal(said('D . D U . U D U', 2), 'down and down up and up down up');
  assert.equal(said('D . . . D . D U . . . . D . . U', 4), 'down - and - down - down up and - and - down - and up');
  assert.ok(saysBetween({ signature: '4/4', parts: 1 }));
  assert.ok(!saysBetween({ signature: '6/8', parts: 1 }));
});

test('puts strokes and marks in, and takes them out', () => {
  const pattern = readPattern(saved);
  assert.equal(slotsText(withStroke(pattern, [1], 'U')), 'D U D U . U D U');
  const marked = withMark(pattern, [0, 1, 2], 'x'); // Only on what is there
  assert.equal(slotsText(marked), 'Dx . Dx U . U D U');
  assert.equal(slotsText(withMark(marked, [0, 1, 2], 'x')), saved.slots);
  assert.equal(slotsText(withMark(pattern, [1], '>')), 'D U> D U . U D U');
  assert.equal(slotsText(withStroke(marked, [0], 'R')), 'R . Dx U . U D U');
});

test('keeps strokes at their time in another signature', () => {
  const pattern = readPattern(saved);
  assert.equal(slotsText(reshaped(pattern, { parts: 4 })), 'D . . . D . U . . . U . D . U .');
  assert.equal(slotsText(reshaped(pattern, { signature: '3/4' })), 'D . D U . U');
  assert.equal(slotsText(reshaped(reshaped(pattern, { bars: 2 }), { bars: 1 })), saved.slots);
});

test('lists those of the user first, and finds them by name, genre and time', () => {
  const own = [ownStrum(saved)];
  assert.equal(groupStrums(own)[0][1][0].name, 'Mine');
  assert.ok(groupStrums(own, { signature: '6/8' }).every(([, all]) => all.every(({ signature }) => signature === '6/8')));
  assert.deepEqual(groupStrums([], { typed: 'reggae' }).map(([name]) => name), ['Reggae and Ska']);
  for (const genre of STRUM_GENRES) assert.ok(groupStrums([], { genre }).length, genre);
});

test('keeps those of the user, and leaves out damaged ones', async () => {
  let kept;
  const own = new Own({ strums: [{ name: 'x' }, { ...saved, slots: 'D Q' }, { ...saved, slots: 'D D D' }] }, async (all) => { kept = all; });
  assert.deepEqual(own.strums, []);
  await own.saveStrum(saved);
  assert.deepEqual(new Own(kept, null).strums, [saved]);
  await own.saveStrum({ ...saved, name: 'Other' }, 'Mine');
  assert.deepEqual(own.strums.map(({ name }) => name), ['Other']);
  await own.removeStrum('Other');
  assert.deepEqual(own.strums, []);
});
