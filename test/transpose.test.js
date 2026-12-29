import test from 'node:test';
import assert from 'node:assert/strict';
import { movedName } from '../src/chords.js';
import { newNote, newTab, pitchOf, stringFor, withCell, withChord } from '../src/tab.js';
import { transposed } from '../src/transpose.js';

const put = (tab, column, string, fret) => withCell(tab, { column, string }, () => newNote(fret));
const pitches = (tab) => tab.columns.flatMap(({ cells }) => (cells ?? []).flatMap((cell, string) => (cell && cell.fret !== 'x' ? [pitchOf(tab, cell, string)] : []))).sort((a, b) => a - b);

test('a tab is moved with its key and its chords, and stays on its strings where it can', () => {
  let tab = { ...newTab('guitar'), key: 'C' };
  [0, 1, 0, 2, 3].forEach((fret, string) => { tab = put(tab, 0, string, fret); });
  tab = withChord(put(tab, 1, 5, 'x'), 0, 'C');
  const up = transposed(tab, 1);
  assert.deepEqual(up.columns[0].cells.map((cell) => cell?.fret), [1, 2, 1, 3, 4, undefined]);
  assert.equal(up.columns[0].chord, 'C♯');
  assert.equal(up.key, 'Db');
  assert.equal(up.columns[1].cells[5].fret, 'x');
  assert.deepEqual(transposed(up, -1), tab);
  // An open string goes to the one beside it
  const down = transposed(put(newTab('guitar'), 0, 0, 0), -1);
  assert.equal(down.columns[0].cells[1].fret, 4);
  assert.deepEqual(pitches(down), [63]);
  assert.equal(transposed(put(newTab('guitar'), 0, 5, 0), -1), null);
  assert.equal(transposed(put(newTab('guitar'), 0, 0, 22), 1), null);
});

test('only the names of chords are moved', () => {
  assert.deepEqual(['Am7', 'F#m7b5', 'C/E', 'D6/9', 'Verse', 'Bridge', 'E7#9', ''].map((name) => movedName(name, 2)), ['Bm7', 'A♭m7b5', 'D/F♯', 'E6/9', 'Verse', 'Bridge', 'F♯7#9', '']);
  assert.equal(movedName('C', -1), 'B');
});


test('a transposed chord can still be held', () => {
  const shapes = [[0, 1, 0, 2, 3, null], [2, 3, 2, 0, null, null], [0, 1, 2, 2, 0, null], [2, 0, 2, 1, 2, null], [0, 0, 1, 2, 2, 0]];
  for (const frets of [20, 22, 24]) for (const shape of shapes) for (let by = -12; by <= 12; by++) {
    let tab = { ...newTab('guitar'), frets };
    shape.forEach((fret, string) => { if (fret !== null) tab = put(tab, 0, string, fret); });
    const moved = transposed(tab, by);
    if (!moved) continue;
    assert.deepEqual(pitches(moved), pitches(tab).map((midi) => midi + by));
    const pressed = moved.columns[0].cells.flatMap((cell) => (cell?.fret > 0 ? [cell.fret] : []));
    assert.ok(Math.max(...pressed) - Math.min(...pressed) <= 4, `${shape} by ${by}: ${pressed}`);
  }
});

test('a note written beside others is within reach of them', () => {
  let tab = newTab('guitar');
  [2, 3, 4, 2, 2].forEach((fret, string) => { tab = put(tab, 0, string, fret); });
  assert.equal(stringFor(tab, 0, 60), -1); // Only the low E is free, at fret 20
  assert.equal(stringFor(tab, 0, 43), 5);
});
