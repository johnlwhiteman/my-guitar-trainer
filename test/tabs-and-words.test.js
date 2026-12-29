import test from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS, groupTunings } from '../src/instruments.js';
import {
  ABOVE, BARS, COLUMNS, MARKS, barsIn, clearArea, clearBars, copyArea, deleteArea, deleteBars, fromText, insertBar as addBar, insertColumns, insertLine, isWritten, isEmpty, lines,
  newNote, newTab, paste, removeColumns, trimLine, stringFor, stringNames, toText,
  withAbove, withCell, withRoom,
} from '../src/tab.js';
import { nextSpeed } from '../src/tab-player.js';
import { notesAt, placeOf, score, stringAt } from '../src/score.js';
import { columnBeats, placeInBar } from '../src/tab-time.js';
import { TabLibrary } from '../src/tab-library.js';
import { tabSteps } from '../src/tab-steps.js';

const put = (tab, column, string, fret, marks = [], wrap = '') => withCell(tab, { column, string }, () => ({ fret, wrap, marks }));

const insertBar = (...how) => addBar(...how).tab;

test('a new tab is one empty line, with the strings of its tuning', () => {
  const tab = newTab('guitar', 'e-flat');
  assert.equal(tab.columns.length, COLUMNS);
  assert.ok(isEmpty(tab));
  assert.deepEqual(stringNames(tab), ['e♭', 'B♭', 'G♭', 'D♭', 'A♭', 'E♭']);
  assert.equal(newTab('bass').columns[0].cells.length, 4);
});

test('tabs of every instrument and tuning survive being saved and opened', () => {
  for (const { id, tunings, count, fretRange } of INSTRUMENTS) {
    for (const tuning of tunings) {
      let tab = { ...insertLine(newTab(id, tuning.id), 0), bpm: 87, capo: 3, signature: '6/8' };
      tab = put(tab, 0, 0, 0);
      tab = put(tab, 15, count - 1, fretRange[1]);
      tab = withAbove(insertBar(put(tab, 21, 1, 7), 16, '||'), 22, ['PM', '>']);
      assert.deepEqual(fromText(toText(tab)), tab, `${id} ${tuning.id}`);
      assert.deepEqual(fromText(toText(tab).replaceAll('\n', '\r\n')), tab);
    }
  }
});

test('every sign survives being saved and opened', () => {
  let tab = insertLine(newTab('guitar'), 0);
  MARKS.forEach((mark, i) => { tab = put(tab, i, i % 6, i, [mark]); });
  tab = put(tab, 12, 0, 'x');
  tab = put(tab, 13, 1, 12, [], '<');
  tab = put(tab, 14, 2, 22, ['b', 'r', 'tr', 'T', '~', '_'], '(');
  ABOVE.forEach((sign, i) => { tab = withAbove(tab, i, [sign]); });
  BARS.slice(0, 4).forEach((bar, i) => { tab = insertBar(tab, 16 + i * 2, bar); });
  assert.deepEqual(fromText(toText(tab)), tab);
});

test('the text looks like a tab, and other text is refused', () => {
  const lines = toText(put(put(newTab('guitar'), 0, 0, 12), 1, 1, 3)).split('\n');
  assert.equal(lines[0], 'Instrument: Guitar');
  assert.ok(lines[6].startsWith('e|-12---'));
  assert.ok(lines[7].startsWith('B|----3-'));
  for (const text of ['', 'hello', 'Instrument: Guitar\nTuning: Standard\n\nE|--0--|', undefined]) {
    assert.throws(() => fromText(text));
  }
});

test('tabs saved by older versions still open', () => {
  const empty = `|${'---'.repeat(16)}-|`;
  const text = `Instrument: Guitar\nTuning: Drop D\n\nE|-12----3-${'---'.repeat(13)}-|\n${['B', 'G', 'D', 'A', 'D'].map((n) => n + empty).join('\n')}\n`;
  const tab = fromText(text);
  assert.equal(tab.tuning, 'drop-d');
  assert.deepEqual([tab.columns.length, tab.columns[0].cells[0], tab.columns[2].cells[0]], [16, newNote(12), newNote(3)]);
});

test('lines only break where they are told to, and to no other place', () => {
  let tab = insertColumns(newTab('guitar'), 16, 10);
  assert.equal(lines(tab).length, 1);
  tab = insertBar(insertLine(tab, 3), 5, '|');
  assert.deepEqual(lines(tab), [{ from: 0, to: 26 }, { from: 27, to: 42 }]);
  // A line goes in below the one it is asked for
  assert.deepEqual(lines(insertLine(tab, 0)).map(({ from }) => from), [0, 27, 43]);
  // Columns between two lines go to either
  assert.deepEqual(insertColumns(tab, 27, 2, true).starts, [0, 29]);
  assert.deepEqual(insertColumns(tab, 27, 2).starts, [0, 27]);
  // Deleting across lines keeps them apart, and a line with nothing left goes
  assert.deepEqual(removeColumns(tab, 20, 30).starts, [0, 20]);
  assert.deepEqual(removeColumns(tab, 0, 26).starts, [0]);
  assert.deepEqual(removeColumns(tab, 27, 42).starts, [0]);
});

test('clearing leaves the space, and deleting closes it', () => {
  const tab = insertBar(put(put(put(newTab('guitar'), 2, 0, 5), 3, 4, 7), 6, 0, 9), 4, '|');
  const area = { from: 1, to: 5, top: 0, bottom: 5 };
  const cleared = clearArea(tab, area); // The barline goes, but it took no time
  assert.deepEqual([cleared.left, cleared.tab.columns.length], [4, 16]);
  assert.equal(cleared.tab.columns[6].cells[0].fret, 9);
  const deleted = deleteArea(tab, area);
  assert.deepEqual([deleted.left, deleted.tab.columns.length, deleted.tab.columns[2].cells[0].fret], [0, 12, 9]);
  // Notes on strings that were not chosen are never lost
  const partly = deleteArea(tab, { from: 1, to: 3, top: 0, bottom: 1 });
  assert.deepEqual([partly.left, partly.tab.columns[2].cells[0], partly.tab.columns[3].cells[4].fret], [3, null, 7]);
  // There is always something left
  assert.equal(deleteArea(newTab('bass'), { from: 0, to: 15, top: 0, bottom: 3 }).tab.columns.length, 16);
  // Signs above go with the last note
  const signed = withAbove(put(newTab('guitar'), 0, 0, 5), 0, ['PM']);
  assert.deepEqual(withCell(signed, { column: 0, string: 0 }, () => null).columns[0].above, []);
});

test('there is always room after the last note', () => {
  const tab = newTab('guitar');
  assert.equal(withRoom(put(tab, 14, 0, 1), 14).columns.length, 16);
  assert.equal(withRoom(put(tab, 15, 0, 1), 15).columns.length, 17);
  const two = insertLine(tab, 0);
  assert.deepEqual(withRoom(put(two, 15, 0, 1), 15).starts, [0, 17]);
  assert.equal(insertColumns(put(tab, 3, 0, 1), 2, 4).columns[7].cells[0].fret, 1);
});

test('areas can be copied and pasted', () => {
  let tab = insertBar(withAbove(put(put(newTab('guitar'), 1, 0, 5), 2, 4, 7), 2, ['PM']), 2, '|');
  // Every string: goes in between
  const whole = paste(tab, copyArea(tab, { from: 1, to: 3, top: 0, bottom: 5 }), { column: 0, string: 2 });
  assert.deepEqual([whole.last, whole.tab.columns.length], [2, 19]);
  assert.deepEqual(whole.tab.columns.slice(0, 3), tab.columns.slice(1, 4));
  assert.deepEqual(whole.tab.columns.slice(3), tab.columns.slice(1));
  // Some strings: goes over, wherever there is room for it, and past barlines
  const some = paste(tab, copyArea(tab, { from: 1, to: 3, top: 0, bottom: 1 }), { column: 1, string: 4 });
  assert.deepEqual([some.last, some.tab.columns.length], [3, 17]);
  assert.deepEqual([some.tab.columns[1].cells[4].fret, some.tab.columns[1].cells[0].fret, some.tab.columns[3].cells[4]], [5, 5, null]);
  assert.equal(paste(tab, copyArea(tab, { from: 1, to: 3, top: 0, bottom: 1 }), { column: 16, string: 5 }).tab.columns.length, 18);
  // Lines in it stay lines
  const long = put(insertLine(newTab('guitar'), 0), 16, 0, 9);
  const lined = paste(long, copyArea(long, { from: 12, to: 19, top: 0, bottom: 5 }), { column: 3, string: 0 });
  assert.deepEqual([lined.last, lined.tab.starts, lined.tab.columns[7].cells[0].fret], [10, [0, 7, 16], 9]);
  // Onto an instrument with fewer strings and frets
  tab = put(newTab('guitar'), 0, 0, 22);
  const small = paste(newTab('ukulele'), copyArea(tab, { from: 0, to: 0, top: 0, bottom: 5 }), { column: 0, string: 0 });
  assert.deepEqual([small.tab.columns[0].cells.length, small.tab.columns[0].cells[0].fret], [4, 15]);
});

test('the speed goes up by an amount or a share, and no further than its limit', () => {
  const rise = { from: 60, by: 10, percent: false, to: 75 };
  assert.deepEqual([0, 60, 70, 75, 90].map((now) => nextSpeed(now, rise)), [60, 70, 75, 75, 90]);
  const share = { from: 60, by: 1, percent: true, to: 200 };
  assert.deepEqual([nextSpeed(30, share), nextSpeed(150, share)], [31, 152]);
});

const heard = (steps) => steps.map(({ notes }) => notes.map((n) => n.midi).join('+')).join(' ');

test('a tab plays in time, on the notes of its tuning', () => {
  const tab = put(put(put(newTab('guitar', 'drop-d'), 0, 5, 0), 2, 0, 3), 2, 1, 1);
  assert.equal(heard(tabSteps(tab, null)), `38  67+60${' '.repeat(13)}`); // To the end of the tab, not the last note
  assert.equal(heard(tabSteps(tab, null, true)), `${' '.repeat(13)}67+60  38`);
  assert.equal(heard(tabSteps(tab, { from: 1, to: 2 })), ' 67+60');
  assert.deepEqual(tabSteps(tab, { from: 0, to: 4 }).map((s) => s.column), [0, 1, 2, 3, 4]);
});

test('barlines take no time, and repeats are played twice', () => {
  let tab = newTab('guitar');
  for (let i = 0; i < 4; i++) tab = put(tab, i, 0, i);
  tab = insertBar(insertBar(tab, 4, ':|'), 2, '|:');
  assert.equal(heard(tabSteps(tab, null)), `64 65 66 67 66 67${' '.repeat(12)}`);
});

test('signs change how notes are played', () => {
  let tab = newTab('guitar');
  tab = put(tab, 0, 0, 5, ['h']);
  tab = put(tab, 1, 0, 7, ['_']);
  tab = put(tab, 2, 0, 7, ['/']);
  tab = put(tab, 4, 0, 9);
  tab = put(tab, 5, 0, 12, [], '<');
  tab = put(tab, 6, 0, 'x');
  tab = withAbove(tab, 4, ['PM', 'n']);
  const notes = tabSteps(tab, null).flatMap((s) => s.notes);
  assert.deepEqual(notes.map((n) => [n.midi, n.length, n.legato]), [
    [69, 0.5, false], [71, 1.5, true], [73, 0.5, true], [76, 0.5, false], [64, 5, false],
  ]);
  assert.deepEqual([notes[1].glide, notes[2].palm, notes[2].delay, notes[4].mute], [2, true, 5, true]);
  // Backwards, the hammer-on is a pull-off, and the slide goes the other way
  const back = tabSteps(tab, null, true).flatMap((s) => s.notes);
  assert.deepEqual(back.map((n) => [n.midi, n.legato]), [[64, false], [76, false], [73, false], [71, true], [69, true]]);
  assert.equal(back[2].glide, -2);
});

test('a capo raises what is played, and older tabs drop the barline that is now drawn', () => {
  const tab = { ...put(put(newTab('guitar'), 0, 5, 0), 1, 0, 3), capo: 2 };
  assert.equal(heard(tabSteps(tab, null)), `42 69${' '.repeat(14)}`);
  assert.equal(paste(tab, copyArea(put(tab, 0, 0, 22), { from: 0, to: 0, top: 0, bottom: 5 }), { column: 0, string: 0 }).tab.columns[0].cells[0].fret, 20);
  const old = insertBar(newTab('guitar'), 15, '|]');
  const text = toText({ ...old, columns: old.columns.slice(0, 16) });
  assert.equal(fromText(text).columns.length, 15);
});

const bar = (tab, ...places) => places.reduce((t, place) => insertBar(t, place, '|'), tab);

test('with a signature, the columns between barlines share the bar', () => {
  const tab = bar({ ...insertColumns(newTab('guitar'), 0, 30), signature: '4/4' }, 4, 13, 30, 43);
  const at = (t, i) => columnBeats(t)[i];
  assert.deepEqual([0, 5, 14].map((i) => at(tab, i)), [1, 0.5, 0.25]);
  assert.ok(Math.abs(at(tab, 31) - 1 / 3) < 1e-9);
  assert.equal(at({ ...tab, signature: '' }, 14), 0.5);
  const steps = tabSteps(put(put(tab, 0, 0, 1), 5, 0, 2), { from: 0, to: 12 });
  assert.deepEqual([steps[0].beats, steps[0].notes[0].length, steps[4].beats], [1, 4, 0.5]);
  // Fewer columns first are a pick-up
  assert.equal(at(bar({ ...newTab('guitar'), signature: '4/4' }, 2, 11), 0), 0.5);
});

const written = (tab) => score(tab).events.map(({ value, dotted, notes, whole }) => (
  `${notes.length ? '' : whole ? 'R' : 'r'}${value}${dotted ? '.' : ''}`)).join(' ');

test('a tab is written as a score', () => {
  let tab = { ...newTab('guitar'), signature: '6/4' };
  [2, 1, 0, 2, 1, 0].forEach((string, i) => { tab = put(tab, i, string, 0); });
  tab = bar(tab, 6, 13);
  const { events } = score(tab);
  assert.equal(written(tab), '1 1 1 1 1 1 R4');
  assert.deepEqual(events.slice(0, 3).map(({ notes }) => notes[0].place), [32, 34, 37]); // G4, B4 and E5
  assert.equal(events[0].notes[0].accidental, null);

  // Longer notes, rests, ties and beams
  tab = { ...newTab('guitar'), signature: '4/4' };
  tab = bar(put(put(put(tab, 1, 0, 2), 2, 0, 2), 7, 0, 1), 8);
  assert.equal(written(tab), 'r0.5 0.5 2 0.5 0.5');
  const second = score(tab);
  assert.deepEqual(second.events.map(({ notes }) => notes[0]?.accidental), [undefined, 'sharp', null, null, 'natural']);
  assert.deepEqual(second.arcs, [{ from: 2, to: 3, string: 0 }]);
  assert.equal(second.events[3].beam, second.events[4].beam);
  assert.notEqual(second.events[3].beam, null);
});

test('places on the staff become frets', () => {
  const tab = newTab('guitar');
  const G4 = 32; // As written. It sounds an octave lower
  assert.deepEqual([placeOf(tab, 55), notesAt(tab, G4), notesAt(tab, 34)], [{ place: G4, sign: 'natural' }, [55, 56], [59]]);
  assert.deepEqual(notesAt({ ...tab, tuning: 'e-flat' }, 34), [59, 58]); // B, and B flat
  for (let midi = 40; midi < 87; midi++) assert.ok(notesAt(tab, placeOf(tab, midi).place).includes(midi));
  assert.equal(stringAt(put(tab, 0, 2, 1), 0, G4), 2); // A G sharp is on the same line
  assert.equal(stringAt(tab, 0, G4), -1);
});

test('notes from the score go where the hand is', () => {
  const tab = newTab('guitar');
  assert.equal(stringFor(tab, 0, 55), 2); // The open G string
  assert.equal(stringFor(put(tab, 0, 2, 0), 0, 55), 3); // Taken, so D at 5
  assert.equal(stringFor(put(tab, 0, 1, 12), 1, 72), 1); // At 13, and not the first string at 8
  assert.equal(stringFor(put(tab, 0, 3, 5), 0, 56, 3), 3); // One that is there stays on its string
  assert.equal(stringFor(tab, 0, 39), -1);
  assert.equal(stringFor({ ...tab, capo: 2 }, 0, 57), 2);
});

test('tunings are listed by name under their headings, after the most common', () => {
  const groups = groupTunings(INSTRUMENTS[0], 'standard');
  assert.deepEqual(groups[0].tunings.slice(0, 3).map(({ name }) => name), ['Standard', 'Drop D', 'Half Step Down']);
  for (const instrument of INSTRUMENTS) {
    const ids = groupTunings(instrument, 'standard').flatMap(({ tunings }) => tunings.map(({ id }) => id));
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids.length, instrument.tunings.filter(({ group }) => group).length);
  }
  assert.deepEqual(groups.map(({ name }) => name), ['Most Common', 'Standard and Drop', 'Open Tunings', 'Alternate']);
  assert.deepEqual(groups[3].tunings.map(({ name }) => name), ['All Fifths', 'All Fourths', 'Nashville', 'New Standard']);
  assert.equal(groupTunings(INSTRUMENTS[0], 'drop-a').at(-1).tunings[0].name, 'Drop A');
  // Names used by older versions
  const old = (name) => fromText(toText(newTab('guitar')).replace('Tuning: Standard', `Tuning: ${name}`)).tuning;
  assert.deepEqual(['Whole step down', 'Half step down', 'Drop A'].map(old), ['d-standard', 'e-flat', 'drop-a']);
});

test('pasting uses the empty space there is before making more', () => {
  const tab = insertBar(put(put(put(newTab('guitar'), 0, 0, 5), 1, 0, 7), 8, 0, 9), 1, '|');
  const copy = copyArea(tab, { from: 0, to: 2, top: 0, bottom: 5 }); // Two notes, and a barline that takes no space
  const frets = (t) => t.columns.map((c) => c.bar ?? c.cells[0]?.fret ?? '-').join('');
  assert.equal(frets(tab), '5|7------9-------');
  const fits = paste(tab, copy, { column: 4, string: 0 });
  assert.deepEqual([frets(fits.tab), fits.last], ['5|7-5|7---9-------', 6]);
  assert.equal(frets(paste(tab, copy, { column: 8, string: 0 }).tab), '5|7-----5|79-------'); // Needs one more
  assert.equal(frets(paste(tab, copy, { column: 16, string: 0 }).tab), '5|7------9------5|7');
  assert.equal(frets(paste(tab, copy, { column: 0, string: 0 }).tab), '5|75|7------9-------'); // No room
  const two = insertLine(tab, 0);
  assert.deepEqual(paste(two, copy, { column: 16, string: 0 }).tab.starts, [0, 19]);
});

test('saved tabs have names of their own', async () => {
  let written = null;
  const library = new TabLibrary([], async (tabs) => { written = tabs; });
  await library.save('Song 10', 'a');
  await library.save('Song 2', 'b');
  assert.deepEqual(library.tabs.map((t) => t.name), ['Song 2', 'Song 10']);
  await library.save('song 2', 'c'); // The same name
  assert.deepEqual([library.tabs.length, library.find('SONG 2').text, written], [2, 'c', library.tabs.toReversed()]);
  await library.rename('Song 10', 'Blues');
  assert.deepEqual([library.find('Song 10'), library.find('Blues').text], [null, 'a']);
  await library.remove('blues');
  assert.deepEqual(library.tabs, [{ name: 'song 2', text: 'c' }]);
  const full = new TabLibrary(library.tabs, async () => { throw new Error('Disk full'); });
  await assert.rejects(full.save('New', 'd'));
  assert.equal(full.find('New'), null); // Nor does it look saved
});

test('barlines go before or after a column, and change the one that is there', () => {
  const tab = put(newTab('guitar'), 3, 0, 5);
  assert.deepEqual([isWritten(tab, 3), isWritten(tab, 4)], [true, false]);
  const show = ({ tab: { columns }, at }) => [columns.slice(0, 7).map((c) => c.bar ?? c.cells[0]?.fret ?? '-').join(' '), at];
  assert.deepEqual(show(addBar(tab, 3, '|')), ['- - - | 5 - -', 3]);
  const after = addBar(tab, 3, '|', true);
  assert.deepEqual(show(after), ['- - - 5 | - -', 4]);
  assert.deepEqual(show(addBar(after.tab, 3, '||', true)), ['- - - 5 || - -', 4]);
  assert.deepEqual(show(addBar(after.tab, 5, '||')), ['- - - 5 || - -', 4]);
  // After the end of a line is still in that line
  const two = insertLine(tab, 0);
  assert.deepEqual(addBar(two, 15, '|', true).tab.starts, [0, 17]);
  assert.deepEqual(addBar(two, 16, '|').tab.starts, [0, 16]);
});

test('empty space at either end of a line can be trimmed', () => {
  const tab = insertLine(put(put(newTab('guitar'), 3, 0, 5), 6, 0, 7), 0);
  const left = trimLine(tab, 8, 'left');
  assert.deepEqual([left.columns.length, left.starts, left.columns[0].cells[0].fret], [29, [0, 13], 5]);
  const both = trimLine(left, 0, 'right');
  assert.deepEqual([both.columns.length, both.starts], [20, [0, 4]]);
  assert.equal(trimLine(both, 0, 'right'), both);
  assert.equal(trimLine(tab, 20, 'left'), tab); // Nothing there to trim to
});

test('the metronome begins where the music is in its bar', () => {
  let tab = { ...newTab('guitar'), signature: '4/4' };
  tab = insertBar(insertBar(tab, 2, '|'), 11, '|'); // Two columns lead into a bar of eight
  assert.deepEqual([0, 1, 3, 7].map((column) => placeInBar(tab, column)), [3, 3.5, 0, 2]);
  assert.equal(placeInBar({ ...tab, signature: '' }, 7), 0);
});

test('bars are cleared and deleted', () => {
  let tab = newTab('guitar', 'standard');
  [[0, 5], [1, 7], [3, 9], [4, 3], [6, 8]].forEach(([column, fret]) => { tab = withCell(tab, { column, string: 0 }, () => newNote(fret)); });
  ({ tab } = addBar(tab, 2, '|', true));
  ({ tab } = addBar(tab, 5, '|', true)); // 57-|93|-8
  const frets = (t) => t.columns.map((c) => c.bar ?? c.cells[0]?.fret ?? '-').join('').replace(/-+$/, '');
  assert.equal(frets(tab), '57-|93|-8');
  assert.deepEqual(barsIn(tab, { from: 4, to: 4 }), { from: 4, to: 6, number: 1 });
  assert.deepEqual(barsIn(tab, { from: 3, to: 3 }), { from: 0, to: 3, number: 1 }); // The bar that it ends
  assert.deepEqual(barsIn(tab, { from: 1, to: 5 }), { from: 0, to: 6, number: 2 });
  assert.equal(frets(clearBars(tab, { from: 4, to: 4 })), '57-|--|-8');
  assert.equal(frets(deleteBars(tab, { from: 4, to: 4 })), '57-|-8');
  assert.equal(frets(deleteBars(tab, { from: 1, to: 5 })), '-8');
  assert.equal(clearBars(tab, { from: 1, to: 1 }).columns.length, tab.columns.length);
});
