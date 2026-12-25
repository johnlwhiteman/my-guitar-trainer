import test from 'node:test';
import assert from 'node:assert/strict';
import { insertBars, lines, newNote, newTab, withCell } from '../src/tab.js';
import { withSignature } from '../src/rebar.js';
import { beatMarks } from '../src/tab-time.js';

const shape = (tab) => tab.columns.map((c) => c.bar ?? c.cells.find(Boolean)?.fret ?? '-').join('');
const beats = (tab) => beatMarks(tab).flat().map(({ beat }) => beat).join('');
const make = (signature, bars, size) => ({ ...insertBars(newTab('guitar'), 0, bars, size).tab, signature });
const put = (tab, notes) => Object.entries(notes).reduce((t, [column, fret]) => withCell(t, { column: Number(column), string: 0 }, () => newNote(fret)), tab);

test('empty bars change size with the signature, and stay as many', () => {
  const tab = make('4/4', 3, 8);
  const three = withSignature(tab, '3/4');
  assert.equal(shape(three), '------|------|------|');
  assert.equal(beats(three), '123123123');
  assert.equal(shape(withSignature(three, '4/4')), shape(tab));
  assert.equal(shape(withSignature(tab, '6/8')), '------|------|------|');
  assert.equal(beats(withSignature(tab, '6/8')), '123456'.repeat(3));
});

test('notes move over the barlines, and none are lost', () => {
  const tab = put(make('4/4', 2, 4), { 0: 1, 1: 2, 2: 3, 3: 4, 5: 5, 6: 6, 7: 7, 8: 8 });
  assert.equal(shape(tab), '1234|5678|');
  assert.equal(shape(withSignature(tab, '3/4')), '123|456|78-|');
  assert.equal(shape(withSignature(withSignature(tab, '3/4'), '4/4')), '1234|5678|');
});

test('a pick-up stays one, and an unfinished bar too', () => {
  assert.equal(shape(withSignature(put({ ...newTab('guitar'), signature: '4/4', columns: [
    ...'9|1234|56'].map((c) => (c === '|' ? { bar: '|' } : { cells: [newNote(Number(c)), null, null, null, null, null], above: [] })) }, {}), '3/4')), '9|123|456|-');
});

test('repeats stay, and so do lines', () => {
  const tab = make('4/4', 2, 4);
  tab.columns[4] = { bar: ':|' };
  assert.equal(shape(withSignature(put(tab, { 0: 1, 3: 4 }), '3/4')), '1--|4--:|---|');
  const two = { ...tab, columns: [...tab.columns, ...tab.columns], starts: [0, 10] };
  assert.deepEqual(lines(withSignature(two, '3/4')).map(({ from, to }) => to - from), [7, 7]);
});

test('bars that do not fit are left alone, and so is a tab without any', () => {
  const odd = { ...make('4/4', 1, 4), columns: [...make('4/4', 1, 4).columns, ...make('4/4', 1, 3).columns, ...make('4/4', 1, 4).columns] };
  assert.equal(shape(withSignature(odd, '3/4')), shape(odd));
  assert.equal(shape(withSignature({ ...newTab('guitar'), signature: '4/4' }, '3/4')), '-'.repeat(16));
  assert.equal(shape(withSignature({ ...make('', 2, 8) }, '3/4')), '--------|--------|');
});
