import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeSong, mineAt, mineRange, movedTab, versionsOf } from '../src/my-songs.js';
import { Own } from '../src/own.js';
import { fromText, newNote, newTab, pitchOf, toText, withCell } from '../src/tab.js';

const text = toText(withCell(newTab('guitar', 'standard'), { column: 0, string: 0 }, () => newNote(3)));
const song = { name: 'Mine', by: 'Me', genre: 'Blues', lyrics: 'One\nTwo\n\nThree\n', tabs: { hard: text } };

test('keeps songs that were added, and leaves out damaged ones', async () => {
  let kept;
  const own = new Own({ added: [{ name: 'No tabs' }, null ?? 4, { name: 'x', tabs: { simple: 5 } }] }, async (all) => { kept = all; });
  assert.deepEqual(own.added, []);
  await own.saveAdded(song);
  assert.deepEqual(new Own(kept, null).added, [song]);
  await own.saveAdded({ ...song, name: 'Other' }, 'Mine');
  assert.deepEqual(own.added.map(({ name }) => name), ['Other']);
  await own.removeAdded('Other');
  assert.deepEqual(own.added, []);
});

test('has only the versions that were given, and reads the words', () => {
  const made = makeSong(song);
  assert.deepEqual(versionsOf(made).map(({ name }) => name), ['Advanced']);
  assert.deepEqual(made.verses, [['One', 'Two'], ['Three']]);
  assert.equal(makeSong({ ...song, tabs: { simple: 'not a tab' } }), null);
});

test('transposes one as far as it can be played', () => {
  const made = makeSong(song);
  const { min, max } = mineRange(made, { version: 'hard' });
  assert.ok(min < 0 && max === 12);
  const up = mineAt(made, { version: 'hard', transpose: 2 });
  assert.equal(up.columns[0].cells[0].fret, 5);
  assert.equal(fromText(toText(up)).columns[0].cells[0].fret, 5);
});

test('spells its chords as in the key that it is moved to', () => {
  const tab = { ...fromText(text), key: 'Am' };
  const chords = ['Am', 'G7', 'Riff'];
  const columns = tab.columns.map((column, i) => (chords[i] ? { ...column, chord: chords[i] } : column));
  const moved = movedTab({ ...tab, columns }, 6);
  assert.deepEqual(moved.columns.slice(0, 3).map(({ chord }) => chord), moved.key === 'D#m' ? ['D♯m', 'C♯7', 'Riff'] : ['E♭m', 'D♭7', 'Riff']);
});

test('writes one for another tuning or capo, so that it sounds the same', () => {
  const written = withCell(withCell(newTab('guitar', 'standard'), { column: 0, string: 0 }, () => newNote(3)), { column: 0, string: 4 }, () => newNote(3));
  const made = makeSong({ ...song, tabs: { hard: toText({ ...written, columns: written.columns.map((column, i) => (i ? column : { ...column, chord: 'C' })) }) } });
  const midis = (tab) => tab.columns[0].cells.flatMap((cell, string) => (cell ? [pitchOf(tab, cell, string)] : []));
  for (const choice of [{ tuning: 'drop-d', capo: 0 }, { tuning: 'dadgad', capo: 0 }, { tuning: 'standard', capo: 3 }]) {
    const tab = mineAt(made, { version: 'hard', transpose: 0, ...choice });
    assert.deepEqual(midis(tab), midis(made.mine.hard));
    assert.deepEqual([tab.tuning, tab.capo], [choice.tuning, choice.capo]);
  }
  assert.equal(mineAt(made, { version: 'hard', transpose: 0, tuning: 'standard', capo: 3 }).columns[0].chord, 'C'); // It is called as it sounds
  assert.equal(mineAt(made, { version: 'hard', transpose: 0, tuning: 'standard', capo: 9 }), null); // It is too low for that
});
