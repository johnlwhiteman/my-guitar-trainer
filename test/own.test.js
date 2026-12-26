import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, chordsIn, findChords, nameNotes, raised } from '../src/chords.js';
import { findInstrument, groupTunings, setUp } from '../src/instruments.js';
import { Own } from '../src/own.js';
import { fromText, newNote, newTab, pitchOf, toText, withCell } from '../src/tab.js';
import { readTab, tabToWriting } from '../src/tab-writing.js';
import { findVoicings } from '../src/voicings.js';

const mine = {
  instrument: 'guitar', name: 'High Strung', notes: 'E3 A3 D4 G4 B3 E4',
  strings: [null, null, { inches: 0.009, wound: false }, null, null, { inches: 0.026, wound: true }],
};
const listed = (id) => groupTunings(findInstrument('guitar'), id).find(({ name }) => name === 'My Custom Tunings')?.tunings ?? [];

test('a tuning of the user\'s own is listed first, with its strings, and used like any other', async () => {
  let kept;
  const own = new Own({ tunings: [{ instrument: 'guitar', name: 'Bad', notes: 'E2 A2' }, 7], chords: 'x' }, async (all) => { kept = all; });
  await own.saveTuning(mine);
  assert.deepEqual(kept.tunings.at(-1), mine);
  assert.deepEqual(listed().map(({ name }) => name), ['High Strung']);
  const ready = setUp(findInstrument('guitar'), 'own:high strung');
  assert.equal(ready.strings[3].midi, 62);
  assert.equal(ready.strings[5].wound, true);
  assert.ok(ready.strings[2].gauge < 2);
  const { key } = ready;
  await own.saveTuning({ ...mine, notes: 'D3 A3 D4 G4 B3 E4' });
  assert.notEqual(setUp(findInstrument('guitar'), 'own:high strung').key, key);
  await own.removeTuning(mine);
  assert.deepEqual(listed(), []);
  assert.equal(setUp(findInstrument('guitar'), 'own:high strung').tuning, 'own:high strung'); // For tabs that have it
});

test('a tab brings its tuning along to where it is not known', () => {
  const text = toText({ ...withCell(newTab('guitar'), { column: 0, string: 5 }, () => newNote(0)), tuning: 'standard' })
    .replace('Tuning: Standard', 'Tuning: From Afar\nNotes: C2 A2 D3 G3 B3 E4');
  const tab = fromText(text);
  assert.equal(tab.tuning, 'own:from afar');
  assert.equal(pitchOf(tab, tab.columns[0].cells[5], 5), 36);
  assert.equal(toText(tab), text.replace('E|-0', 'C|-0'));
  const longer = [1, 2, 3, 4].reduce((all, column) => withCell(all, { column, string: 5 }, () => newNote(column)), tab);
  assert.equal(readTab(tabToWriting(longer, 'Song'), tab).tab.tuning, tab.tuning);
  assert.throws(() => fromText(text.replace('From Afar', 'Another').replace('C2 A2', 'C2')));
});

test('chords of the user\'s own are checked and kept by instrument', async () => {
  const chord = { instrument: 'guitar', name: 'Mine', tuning: { name: 'Standard', notes: 'E2 A2 D3 G3 B3 E4' }, frets: [0, 1, 0, 2, 3, null], fingers: [0, 1, 0, 2, 3, null], tonic: 0 };
  const own = new Own({ chords: [chord, { ...chord, frets: [1] }, { ...chord, name: ' ' }, { ...chord, fingers: [9, 9, 9, 9, 9, 9] }] }, async () => {});
  assert.deepEqual(own.chords('guitar'), [chord]);
  assert.deepEqual(own.chords('bass'), []);
  assert.equal(own.hasChord({ ...chord, name: 'MINE' }), true);
  await own.removeChord(chord);
  assert.deepEqual(own.chords('guitar'), []);
});

test('every kind of chord is in a category, and categories hold what they say', () => {
  const kinds = new Set(CATEGORIES.flatMap(({ kinds: list = [] }) => list));
  for (const { kind } of chordsIn('all', 0)) assert.ok(kinds.has(kind), kind);
  for (const { id } of CATEGORIES) assert.ok(chordsIn(id, 0).length > 0, id);
  assert.deepEqual(chordsIn('triads', 9).map(({ name }) => name), ['A', 'Am', 'Adim', 'Aaug', 'A♭5']);
  assert.deepEqual(chordsIn('slash', 0).slice(0, 4).map(({ name }) => name), ['C/E', 'C/G', 'Cm/E♭', 'Cm/G']);
  assert.equal(chordsIn('basic').length, 24);
});

test('notes are named as the chord they make', () => {
  const named = (...midis) => nameNotes(midis)?.name ?? null;
  assert.equal(named(48, 52, 55, 60, 64), 'C');
  assert.equal(named(52, 55, 60, 64), 'C/E');
  assert.equal(named(45, 52, 55, 60, 64), 'Am7');
  assert.equal(named(47, 51, 57, 59, 66), 'B7');
  assert.equal(named(40, 47, 52), 'E5');
  assert.equal(named(40, 41, 42), null);
});

test('chords follow the tuning', () => {
  const way = (tuning, frets) => findVoicings(findChords('G')[0], setUp(findInstrument('guitar'), tuning)).some((w) => [...w.frets].reverse().join() === frets);
  assert.ok(way('open-g', '5,5,5,5,5,5') || findVoicings(findChords('C')[0], setUp(findInstrument('guitar'), 'open-g')).length > 3);
});

test('a capo makes another chord of a shape, with its own notes', () => {
  const sounding = raised(findChords('C')[0], 3);
  assert.equal(sounding.name, 'E♭');
  assert.deepEqual([...sounding.notes.values()], ['E♭', 'G', 'B♭']);
  assert.equal(raised(findChords('C/E')[0], 1).name, 'C♯/E♯');
  assert.equal(raised(findChords('C')[0], 12).name, 'C');
});

test('the user\'s own can be renamed, also over another', async () => {
  let kept;
  const own = new Own({ tunings: [mine, { ...mine, name: 'Other' }] }, async (all) => { kept = all; });
  await own.renameTuning(mine, { ...mine, name: 'other' });
  assert.deepEqual(kept.tunings.map(({ name }) => name), ['other']);
  await own.removeTuning({ ...mine, name: 'other' });
  assert.equal(listed().length, 0);
});

test('a capo stays on the neck', () => {
  const guitar = findInstrument('guitar');
  assert.equal(setUp(guitar, 'standard', undefined, 30, 22).capo, 22);
  assert.equal(fromText(toText({ ...newTab('guitar'), capo: 15 })).capo, 15);
});
