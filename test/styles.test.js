import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, keyAt } from '../src/arrange.js';
import { findInstrument, setUp } from '../src/instruments.js';
import { SONGS, findSong } from '../src/songs.js';
import { STYLES } from '../src/styles.js';

const guitarAt = (capo = 0) => setUp(findInstrument('guitar'), 'standard', undefined, capo);
/** The melody of a tab, as it sounds. */
const melodyOf = ({ columns, capo }) => columns.flatMap(({ cells }) => (cells ?? []).flatMap((cell, string) => (cell?.level === 1 ? [guitarAt().strings[string].midi + capo + cell.fret] : [])));
const written = ({ frets }) => [...frets].reverse().map((fret) => fret ?? 'x').join('');
const shapesOf = ({ columns }) => Object.fromEntries(columns.flatMap(({ chord, way }) => (chord ? [[chord, written(way)]] : [])));
const grace = (style, capo) => arrange(findSong('amazing-grace'), { version: 'simple', position: 0, transpose: 0, style }, guitarAt(capo));

test('the melody and the key stay as they are with any shapes and any capo', () => {
  for (const song of SONGS.filter((_, i) => i % 9 === 0)) {
    for (const version of ['simple', 'hard']) {
      const before = melodyOf(arrange(song, { version, position: 0, transpose: 0 }, guitarAt()));
      const key = keyAt(song, { version, transpose: 0 });
      for (const { id: style } of STYLES) {
        for (const capo of [0, 2, 3, 5]) {
          const tab = arrange(song, { version, position: 0, transpose: 0, style }, guitarAt(capo));
          assert.ok(tab.columns.every(({ chord, way }) => !chord || way));
          // What is lower than the capo is played an octave higher
          assert.deepEqual(melodyOf(tab).map((midi) => midi % 12), before.map((midi) => midi % 12), `${song.name} ${key} ${style} ${capo}`);
        }
      }
    }
  }
});

test('open chords become the open chords that sound the same with a capo', () => {
  assert.deepEqual(shapesOf(grace('usual', 0)), { G: '320003', C: 'x32010', D: 'xx0232', D7: 'xx0212', Em: '022000' });
  // The shapes of D, G, A, A7 and Bm, and then of C, F, G, G7 and Am. Their names stay
  assert.deepEqual(shapesOf(grace('usual', 5)), { G: 'xx0232', C: '320003', D: 'x02220', D7: 'x02020', Em: 'x24432' });
  assert.deepEqual(shapesOf(grace('usual', 7)), { G: 'x32010', C: '133211', D: '320003', D7: '320001', Em: 'x02210' });
});

test('other shapes stay as they are chosen when the capo moves', () => {
  const sounds = Object.keys(shapesOf(grace('barre', 0)));
  for (const capo of [0, 1, 2, 3, 4, 5, 6, 7]) {
    for (const [style, fits] of [['barre', (shape) => /^x?[1-9]+$/.test(shape)], ['small', (shape) => /^xx[1-9]+$/.test(shape)]]) {
      const shapes = shapesOf(grace(style, capo));
      assert.ok(Object.values(shapes).every(fits), `${style} ${capo} ${Object.values(shapes)}`);
      assert.deepEqual(Object.keys(shapes), sounds);
    }
  }
});
