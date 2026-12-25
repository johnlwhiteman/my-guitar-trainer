import test from 'node:test';
import assert from 'node:assert/strict';
import { clearArea, fromText, isBlank, newTab, toText, withAbove, withCell, withChord } from '../src/tab.js';
import { readTab, tabToWriting, writeTab } from '../src/tab-writing.js';

const note = { fret: 3, wrap: '', marks: [] };
const names = (tab) => tab.columns.flatMap(({ chord }, i) => (chord ? [[i, chord]] : []));
const written = () => {
  let tab = newTab('guitar');
  for (const column of [0, 4, 6]) tab = withCell(tab, { column, string: 1 }, () => note);
  tab = withAbove(tab, 4, ['PM']);
  return [[0, 'C'], [4, 'Gmaj7/B'], [6, 'F#m7b5'], [8, 'Am']].reduce((old, [at, name]) => withChord(old, at, name), tab);
};

test('a chord is kept over its column, and goes with an empty name', () => {
  const tab = written();
  assert.equal(isBlank(tab.columns[8]), false);
  assert.deepEqual(names(withChord(tab, 4, ' ')), [[0, 'C'], [6, 'F#m7b5'], [8, 'Am']]);
  assert.deepEqual(withChord(tab, 8, '').columns[8], newTab('guitar').columns[8]);
});

test('clearing one string leaves a chord, and clearing them all does not', () => {
  const tab = written();
  assert.equal(clearArea(tab, { from: 0, to: 0, top: 1, bottom: 1 }).tab.columns[0].chord, 'C');
  assert.equal(clearArea(tab, { from: 0, to: 0, top: 0, bottom: 5 }).tab.columns[0].chord, undefined);
});

test('chords survive being saved', () => {
  const tab = written();
  assert.deepEqual(fromText(toText(tab)).columns, tab.columns);
  const plain = withChord(newTab('guitar'), 2, 'my chord');
  assert.deepEqual(fromText(toText(plain)).columns, plain.columns);
});

test('chords survive text format, over any signs', () => {
  const { tab } = readTab(tabToWriting(written(), 'Song'));
  assert.deepEqual(names(tab), [[0, 'C'], [4, 'Gmaj7/B'], [6, 'F#m7b5'], [8, 'Am']]);
  assert.deepEqual(tab.columns[4].above, ['PM']);
});

test('chords are read over a tab from elsewhere, and other words are not', () => {
  const strings = 'e|-----0---|-------|\nB|---1---1-|-3-----|\nG|-0-------|---0---|\nD|---------|-------|\nA|-3-------|-------|\nE|---------|-3-----|';
  const { tab } = readTab(`  C          G\n${strings}`);
  assert.deepEqual(names(tab).map(([, name]) => name), ['C', 'G']);
  assert.equal(names(tab)[0][0], 0);
  assert.equal(tab.columns[names(tab)[1][0]].cells[5].fret, 3);
  assert.deepEqual(names(readTab(`Verse Again\n${strings}`).tab), []);
});

test('text says where its columns are', () => {
  const { systems, places } = writeTab(written(), '', 40, 3);
  places.forEach((place, i) => {
    const strings = systems[i].slice(-6);
    assert.equal(strings[0].length, place.width);
    place.at.forEach((at, k) => {
      if (written().columns[place.from + k].cells[1]) assert.equal(strings[1][Math.floor(at)], '3');
    });
  });
});
