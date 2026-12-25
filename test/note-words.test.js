import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTE_PHRASES, bothNames, noteIn } from '../src/note-words.js';

test('all 12 notes can be said, black keys either way', () => {
  assert.equal(new Set(NOTE_PHRASES.values()).size, 12);
  assert.deepEqual(['c', 'see sharp', 'd flat', 'a sharp', 'be flat', 'g', 'a flat'].map(noteIn), [0, 1, 1, 10, 10, 7, 8]);
  assert.equal(noteIn('[unk]'), null);
  assert.equal(noteIn(''), null);
  assert.equal(noteIn('[unk] f sharp'), 6);
  assert.equal(bothNames(6), 'F♯ / G♭');
  assert.equal(bothNames(11), 'B');
});
