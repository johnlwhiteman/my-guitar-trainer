import test from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS } from '../src/instruments.js';
import { insertBar, insertLine, newTab, withAbove, withCell } from '../src/tab.js';
import { isWriting, readTab, tabToText, tabToWriting } from '../src/tab-writing.js';

const put = (tab, column, string, fret, marks = [], wrap = '') => withCell(tab, { column, string }, () => ({ fret, wrap, marks }));
const show = ({ columns, starts }) => columns.map(({ bar, cells }, i) => (
  (starts.includes(i) && i ? ' / ' : '') + (bar ?? (cells.map((c, string) => (c ? `${string + 1}:${c.wrap}${c.fret}${c.marks.join('')}` : '')).filter(Boolean).join('+') || '-')))).join(' ');

test('a tab from the web is read, with its title, tuning, capo and signs', () => {
  const { tab, name, remarks } = readTab(`Some Song Tab
by Some Band
25,539 views, added to favorites 594 times
Difficulty: intermediate
Tuning: D A D G B E
Capo: 2nd fret
Tempo: 96 bpm

[Intro]
     PM-----|
e|-----------------|-------------------|
B|-----3-----3-----|---------12b14r12~-|  x2
G|---0---0-----0---|-5h7p5---(7)-------|
D|-0-------0-------|-----------------7\\|
A|-----------------|-x-----------------|
D|-----------------|-------------------|

[Verse]
|-0--------|
|-1-0------|
|-0---2/4--|
|-2--------|
|-3--------|
|----------|
`);
  assert.deepEqual([name, tab.tuning, tab.capo, tab.bpm, remarks], ['Some Song - Some Band', 'drop-d', 2, 96, []]);
  assert.equal(show(tab), '4:0 3:0 2:3 3:0 4:0 2:3 3:0 - | 3:5h+5:x 3:7p 3:5 - 2:12br~+3:(7 - - 4:7\\ | 1:0+2:1+3:0+4:2+5:3 2:0 3:2/ 3:4 | -');
  assert.deepEqual(tab.columns.slice(0, 5).map((c) => c.above.length), [0, 1, 1, 1, 1]);
});

test('bars, repeats and bass and ukulele tabs are read, and other files refused', () => {
  const bass = readTab('G|--------||*-----*||\nD|--------||-0-2--||\nA|-2-2-2--||*-----*||\nE|-0------||-------||'.replaceAll('-0-2--||', '-0-2---||'));
  assert.deepEqual([bass.tab.instrument, bass.tab.tuning], ['bass', 'standard']);
  assert.equal(show(bass.tab), '3:2+4:0 3:2 3:2 |: 2:0 2:2 :| -');
  assert.equal(readTab('A|-0-3-|\nE|-----|\nC|-----|\nG|-----|').tab.instrument, 'ukulele');
  assert.equal(readTab(`Tuning: F F F F F F\n${'e|-0-3-|\n'.repeat(6)}`).remarks.length, 1);
  assert.throws(() => readTab('Dear diary,\n- milk\n- eggs'), /No tab/);
  assert.throws(() => readTab('a|-0-3-|\n'.repeat(7)), /six strings/);
  assert.throws(() => readTab('e|-----|\n'.repeat(6)), /no notes/);
});

test('every kind of tab can be written out and read back', () => {
  for (const { id, tunings, count } of INSTRUMENTS) {
    for (const tuning of tunings) {
      let tab = { ...newTab(id, tuning.id), bpm: 87, capo: 3, signature: '3/4' };
      [[0, 0, 5, ['h']], [1, 0, 12, ['p']], [2, 0, 9, []], [4, 1, 3, ['b', 'r']], [5, 2, 7, ['tr', '~']], [6, 3, 'x', []], [7, 1, 2, ['T']],
        [8, 2, 2, ['/']], [9, 2, 4, ['_']], [10, 2, 4, []], [12, 3, 10, []], [13, 0, 0, [], '('], [15, 1, 12, [], '<']]
        .forEach((note) => { tab = put(tab, ...note); });
      tab = withAbove(withAbove(tab, 8, ['PM', '>']), 9, ['V']);
      ['|', '||', '|:', ':|'].forEach((bar, i) => { ({ tab } = insertBar(tab, 3 + i * 4, bar)); });
      ({ tab } = insertBar(tab, 19, '|'));
      tab = put(insertLine(tab, 0), 21, 1, 1);
      ({ tab } = insertBar(tab, 30, '|'));
      const writing = tabToWriting(tab, 'My Song');
      const { tab: back, name } = readTab(writing);
      const same = tunings.find((t) => t.notes.replace(/\d/g, '') === tuning.notes.replace(/\d/g, '')).id; // They do not say how high
      assert.deepEqual([name, back.instrument, back.tuning, back.capo, back.bpm, back.signature], ['My Song', id, count === 6 ? same : back.tuning, 3, 87, '3/4'], writing);
      assert.equal(show(back).replace(/ -$/, ''), show(tab).replace('  / ', ' |  / ').replace(/(?<=\|)( -)+( \|)?$/, ''), writing);
      assert.ok(Math.max(...writing.split('\n').map((line) => line.length)) <= 78);
    }
  }
});

test('text is told apart from tabs in it, and keeps what it does not say', () => {
  const text = 'E-----------\nB-----------\nG--5-7v-----\nD-----------\nA-----------\nE-----------';
  assert.deepEqual([isWriting(text), isWriting('5'), isWriting('Dear diary')], [true, false, false]);
  const { tab } = readTab(text, { ...newTab('guitar'), bpm: 140, signature: '6/8' });
  assert.deepEqual([tab.bpm, tab.signature], [140, '6/8']);
  assert.match(show(tab), /3:5 3:7~/);
  assert.equal(readTab(`Tuning: Drop D\n\n${text}`).tab.tuning, 'drop-d');
  // Shown at another width, it is still the same tab
  const wide = readTab(tabToText(put(tab, 6, 2, 9), 40)).tab;
  assert.equal(show(wide).replace(/[ |-]+$/, ''), show(put(tab, 6, 2, 9)).replace(/[ |-]+$/, ''));
});

test('headings begin a bar, but only parts begin a line', () => {
  const bar = (end) => ['e', 'B', 'G', 'D', 'A', 'E'].map((name) => `${name}|-0-2-${end}`).join('\n');
  const { tab } = readTab(`[Intro]\n${bar('-')}\n\nVerse:\n${bar('|')}\n\n[Part 2]\n${bar('|')}`);
  assert.equal(tab.starts.length, 2);
  assert.equal(tab.columns.slice(0, tab.starts[1]).filter((column) => column.bar).length, 2);
});
