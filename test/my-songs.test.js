import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeSong, mineAt, mineRange, movedTab, takeOf, versionsOf, withBar, withSettings, withTake } from '../src/my-songs.js';
import { Own } from '../src/own.js';
import { fromText, newNote, newTab, pitchOf, toText, withCell } from '../src/tab.js';

const text = toText(withCell(newTab('guitar', 'standard'), { column: 0, string: 0 }, () => newNote(3)));
const song = { name: 'Mine', by: 'Me', genre: 'Blues', lyrics: 'One\nTwo\n\nThree\n', version: 'simple', key: '', signature: '4/4', tuning: 'standard', tabs: [{ version: 'hard', name: '', text }] };

test('keeps songs that were added, and leaves out damaged ones', async () => {
  let kept;
  const own = new Own({ added: [{ tabs: [] }, null ?? 4, { name: 'x', tabs: { simple: 5, hard: text } }] }, async (all) => { kept = all; });
  assert.deepEqual(own.added.map(({ name, tabs }) => [name, tabs]), [['x', [{ version: 'hard', name: '', text }]]]); // As they used to be kept
  await own.removeAdded('x');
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
  assert.deepEqual(versionsOf(makeSong({ ...song, tabs: [{ version: 'simple', name: '', text: 'not a tab' }] })), []);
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
  const made = makeSong({ ...song, tabs: [{ version: 'hard', name: '', text: toText({ ...written, columns: written.columns.map((column, i) => (i ? column : { ...column, chord: 'C' })) }) }] });
  const midis = (tab) => tab.columns[0].cells.flatMap((cell, string) => (cell ? [pitchOf(tab, cell, string)] : []));
  for (const choice of [{ tuning: 'drop-d', capo: 0 }, { tuning: 'dadgad', capo: 0 }, { tuning: 'standard', capo: 3 }]) {
    const tab = mineAt(made, { version: 'hard', transpose: 0, ...choice });
    assert.deepEqual(midis(tab), midis(made.mine.hard[0].tab));
    assert.deepEqual([tab.tuning, tab.capo], [choice.tuning, choice.capo]);
  }
  assert.equal(mineAt(made, { version: 'hard', transpose: 0, tuning: 'standard', capo: 3 }).columns[0].chord, 'C'); // It is called as it sounds
  assert.equal(mineAt(made, { version: 'hard', transpose: 0, tuning: 'standard', capo: 9 }), null); // It is too low for that
});

test('a song can be begun without a tab, and have several in a version', () => {
  const begun = { ...song, key: 'G', signature: '3/4', tuning: 'drop-d', tabs: [] };
  const empty = takeOf(makeSong(begun), { version: 'simple' }).tab;
  assert.deepEqual([empty.key, empty.signature, empty.tuning], ['G', '3/4', 'drop-d']);
  assert.equal(empty.columns.findIndex(({ bar }) => bar), 6);
  assert.equal(withBar(empty).columns.length, empty.columns.length + 7);
  const written = withCell(empty, { column: 0, string: 0 }, () => newNote(3));
  const one = withTake(makeSong(begun), { version: 'simple' }, written);
  assert.deepEqual(one.tabs.map(({ version }) => version), ['simple']);
  const two = { ...one, tabs: [...one.tabs, { version: 'simple', name: 'Solo', text }] };
  const again = withTake(makeSong(two), { version: 'simple', take: 1 }, written);
  assert.deepEqual(again.tabs.map(({ name }) => name), ['', 'Solo']);
  assert.equal(again.tabs[1].text, one.tabs[0].text);
});

test('its key, signature and tuning can be changed later', () => {
  const { added, failed } = withSettings(song, { key: 'D', tuning: 'dadgad' });
  const { tab } = takeOf(makeSong(added), { version: 'hard' });
  assert.equal(failed, 0);
  assert.deepEqual([tab.key, tab.tuning, pitchOf(tab, tab.columns[0].cells.find(Boolean), tab.columns[0].cells.findIndex(Boolean))], ['D', 'dadgad', 67]);
});
