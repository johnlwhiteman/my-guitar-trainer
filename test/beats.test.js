import test from 'node:test';
import assert from 'node:assert/strict';
import { HIDDEN, fromText, insertBar, insertBars, insertLine, lines, newNote, newTab, toText, withAbove, withCell, withChord } from '../src/tab.js';
import { beatMarks } from '../src/tab-time.js';
import { readTab, writeTab } from '../src/tab-writing.js';

const count = (tab) => beatMarks(tab).map((marks) => marks.map(({ beat, at }) => (at ? `${beat}@${at}` : beat)).join(' ')).join(',');
const shape = (tab) => tab.columns.map((c) => c.bar ?? (c.cells.some(Boolean) ? 'n' : '-')).join('');
const with44 = (signature, bars, size) => ({ ...insertBars(newTab('guitar'), 0, bars, size).tab, signature });

test('every bar counts the beats of its signature', () => {
  assert.equal(count(with44('3/4', 2, 6)), '1,,2,,3,,,1,,2,,3,,');
  assert.equal(count(with44('6/8', 1, 6)), '1,2,3,4,5,6,');
  assert.equal(count(with44('4/4', 1, 12)), '1,,,2,,,3,,,4,,,');
  assert.equal(count(with44('', 1, 4)), ',,,,');
});

test('beats within a longer note are still there, and long bars start again', () => {
  assert.equal(count(with44('4/4', 1, 2)), '1 2@0.5,3 4@0.5,');
  assert.equal(count({ ...newTab('guitar'), signature: '4/4' }), '1,,2,,3,,4,,1,,2,,3,,4,');
});

test('bars take the place of an empty tab', () => {
  const { tab, at } = insertBars(newTab('guitar'), 5, 2, 3);
  assert.equal(shape(tab), '---|---|');
  assert.equal(at, 0);
});

test('bars go after the one the cursor is in, and stay on its line', () => {
  let tab = withCell(insertBars(newTab('guitar'), 0, 2, 2).tab, { column: 0, string: 0 }, () => newNote(1));
  assert.equal(shape(insertBars(tab, 0, 1, 1).tab), 'n-|-|--|');
  assert.equal(shape(insertBars(tab, 5, 1, 1).tab), 'n-|--|-|');
  tab = insertLine(tab, 0);
  const after = insertBars(tab, 4, 1, 1).tab;
  assert.deepEqual(lines(after).map(({ from, to }) => to - from + 1), [8, 16]);
  assert.deepEqual(lines(insertBars(tab, 8, 1, 1).tab).map(({ from, to }) => to - from + 1), [6, 2]);
});

test('notes without a barline get one before the bars', () => {
  const tab = withCell({ ...newTab('guitar'), columns: newTab('guitar').columns.slice(0, 2) }, { column: 0, string: 0 }, () => newNote(1));
  const { tab: after, at } = insertBars(tab, 1, 1, 2);
  assert.equal(shape(after), 'n-|--|');
  assert.equal(at, 3);
});

test('text can have the beats over it, and is read the same', () => {
  let tab = withCell(with44('3/4', 2, 6), { column: 0, string: 1 }, () => newNote(3));
  tab = withChord(withCell(tab, { column: 9, string: 0 }, () => newNote(5)), 0, 'Am');
  const { systems } = writeTab(tab, '', 78, 2, true);
  assert.match(systems[0][1], /^ +'( +'){5}$/);
  const { tab: read } = readTab(`Time signature: 3/4\n${systems[0].join('\n')}`);
  assert.equal(shape(read), `${shape(tab)}-`); // With room to go on
  assert.equal(read.columns[0].chord, 'Am');
});

test('bars can be without lines between them, and still keep time', () => {
  const { tab } = insertBars(newTab('guitar'), 0, 3, 8, false);
  assert.deepEqual(tab.columns.flatMap((c) => c.bar ?? []), [HIDDEN, HIDDEN, '|']);
  assert.equal(count({ ...tab, signature: '4/4' }), '1,,2,,3,,4,,,1,,2,,3,,4,,,1,,2,,3,,4,,');
  assert.equal(insertBar(tab, 8, '|').tab.columns[8].bar, '|');
  assert.deepEqual(fromText(toText(tab)).columns, tab.columns);
});

test('fingers and strokes survive being saved, and text format', () => {
  let tab = with44('4/4', 1, 4);
  const over = [['p'], ['V', 'i'], ['PM', 'n', 'p', 'm'], ['a']];
  over.forEach((signs, column) => { tab = withAbove(withCell(tab, { column, string: 2 }, () => newNote(2)), column, signs); });
  tab = withChord(tab, 0, 'C');
  assert.deepEqual(fromText(toText(tab)).columns, tab.columns);
  const { about, systems } = writeTab(tab, '', 78, 2, true);
  const text = [...about, '', ...systems[0]].join('\n');
  const { tab: read } = readTab(text);
  assert.deepEqual(read.columns.slice(0, 4).map((c) => c.above), over);
  assert.equal(read.columns[0].chord, 'C');
});
