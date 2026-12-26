import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORD_LISTS, chordToName, readType, wordsFor } from '../src/chord-types.js';
import { nameNotes } from '../src/chords.js';
import { TRACKS } from '../src/ear-tracks.js';
import { readWords } from '../src/speech.js';

const { basic, intermediate, hard } = CHORD_LISTS;

test('the chord played is of the kind that is the answer, and every kind comes up', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const { answer, notes } = chordToName(hard);
    seen.add(answer);
    assert.equal(nameNotes(notes).kind, answer);
    assert.ok(notes[0] >= 48 && notes[0] <= 59);
  }
  assert.deepEqual([...seen].sort(), [...hard].sort());
});

test('an answer can be typed as a name, a symbol or a word', () => {
  for (const [typed, kind] of [
    ['major', ''], ['Major', ''], ['minor chord', 'm'], ['m', 'm'], ['7', '7'], ['7th', '7'], ['dominant 7th', '7'], ['maj7', 'maj7'], ['M7', 'maj7'], ['m7', 'm7'],
    ['MAJOR 7TH', 'maj7'], ['minor seventh', 'm7'], ['sus4', 'sus4'], ['sus2', 'sus2'], ['dim', 'dim'], ['aug', 'aug'], ['6', '6'], ['dim7', 'dim7'], ['m7b5', 'm7♭5'], ['half diminished', 'm7♭5'],
  ]) assert.equal(readType(typed, hard), kind, typed);
  assert.equal(readType('sus', intermediate), 'sus4');
  for (const typed of ['', ' ', 'chord', 'xyz']) assert.equal(readType(typed, hard), null, typed);
  assert.equal(readType('dim', basic), null); // Not one of those asked about
});

test('words that go together are heard as one answer', () => {
  const words = wordsFor(hard);
  const hear = (text) => readWords(text.split(' '), words);
  assert.equal(hear('major'), '');
  assert.equal(hear('major seventh'), 'maj7');
  assert.equal(hear('[unk] minor seventh [unk]'), 'm7');
  assert.equal(hear('major minor'), 'm'); // What was said last
  assert.equal(hear('half diminished'), 'm7♭5');
  assert.equal(hear('suspended'), undefined); // It could be either
  assert.equal(wordsFor(intermediate).get('suspended'), 'sus4');
  assert.equal(hear('[unk]'), undefined);
});

test('every track asks for one of its answers', () => {
  for (const { answers, next, words, keys } of Object.values(TRACKS)) {
    const ids = answers.map(({ id }) => id);
    for (let i = 0; i < 50; i++) {
      const { answer, sounds, from } = next(1);
      assert.ok(ids.includes(answer));
      assert.ok(sounds[from].length);
    }
    for (const answer of [...words.values(), ...Object.values(keys)]) assert.ok(ids.includes(answer));
  }
});
