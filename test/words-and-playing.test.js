import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tabToText, readTab } from '../src/tab-writing.js';
import { fromText, insertBar, newNote, newTab, toText, withCell, withChord, withPlayed, withWord } from '../src/tab.js';

test('what is sung is kept with a tab, and in text format', () => {
  let tab = { ...newTab('guitar', 'standard'), columns: newTab('guitar', 'standard').columns.slice(0, 9) };
  [[0, 'A-'], [2, 'ma-'], [4, 'zing'], [6, 'grace!']].forEach(([column, word], i) => { tab = withWord(withCell(tab, { column, string: 2 }, () => newNote(i)), column, word); });
  assert.deepEqual(fromText(toText(withChord(tab, 2, 'G'))), withChord(tab, 2, 'G'));
  const text = tabToText(tab);
  assert.match(text, /\n +A- +ma- +zing +grace!/);
  assert.deepEqual(readTab(text, tab).tab.columns.map(({ word }) => word ?? ''), ['A-', '', 'ma-', '', 'zing', '', 'grace!', '', ''].slice(0, readTab(text, tab).tab.columns.length));
  assert.equal(withWord(tab, 0, '').columns[0].word, undefined);
});

test('what is played goes in from the cursor on, past barlines and before notes', () => {
  const start = insertBar(newTab('guitar', 'standard'), 2, '|').tab;
  const frets = (fret) => [fret, null, null, null, null, null];
  let [tab, next] = [start, 0];
  for (const fret of [1, 2, 3]) ({ tab, next } = withPlayed(tab, next, frets(fret)));
  assert.deepEqual(tab.columns.slice(0, 5).map(({ bar, cells }) => bar ?? cells[0]?.fret ?? null), [1, 2, '|', 3, null]);
  assert.equal(tab.columns.length, start.columns.length);
  ({ tab } = withPlayed(tab, 1, frets(9)));
  assert.deepEqual(tab.columns.slice(0, 4).map(({ bar, cells }) => bar ?? cells[0]?.fret), [1, 9, 2, '|']);
  const { tab: longer, next: end } = withPlayed(tab, tab.columns.length, frets(5));
  assert.equal(longer.columns.at(-2).cells[0].fret, 5);
  assert.equal(end, longer.columns.length - 1);
});
