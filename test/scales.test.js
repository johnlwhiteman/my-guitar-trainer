import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RHYTHMS, orderOf, writeExercise } from '../src/exercise.js';
import { INSTRUMENTS, findInstrument, setUp } from '../src/instruments.js';
import { Own } from '../src/own.js';
import { PROGRESSIONS, chordsIn, readProgression } from '../src/progressions.js';
import { SCALES, degreeNames, findScale, fullName, groupScales, namesOf, noteOver, placesFor, positionsOf } from '../src/scales.js';
import { columnBeats } from '../src/tab-time.js';
import { fromText, pitchOf, toText } from '../src/tab.js';

const guitar = setUp(findInstrument('guitar'), 'standard');
const called = (name) => SCALES.find((scale) => scale.name === name);
const frets = ({ places }) => [5, 4, 3, 2, 1, 0].map((string) => places.filter((place) => place.string === string).map(({ fret }) => fret).join(' ')).join(', ');

test('every scale begins on its root, goes up, and has an id of its own', () => {
  assert.equal(new Set(SCALES.map(({ id }) => id)).size, SCALES.length);
  for (const { steps, name } of SCALES) {
    assert.equal(steps[0], 0, name);
    assert.ok(steps.every((step, i) => step < 12 && (!i || step > steps[i - 1])), name);
  }
});

test('names notes with a letter for each degree', () => {
  assert.equal([...namesOf(called('Major').steps, 3).values()].join(' '), 'E♭ F G A♭ B♭ C D');
  assert.equal([...namesOf(called('Harmonic Minor').steps, 9).values()].join(' '), 'A B C D E F G♯');
  assert.equal(degreeNames(called('Lydian').steps).join(' '), '1 2 3 ♯4 5 6 7');
  assert.equal(degreeNames(called('Minor Blues').steps).join(' '), '1 ♭3 4 ♭5 5 ♭7');
  assert.equal(fullName(called('Dorian'), 10), 'B♭ Dorian');
  assert.equal(noteOver('G', 3), 'B♭');
});

test('has the five positions that players know', () => {
  const five = (name, root) => positionsOf(guitar, called(name).steps, root).filter(({ threes }) => !threes).map(frets);
  assert.deepEqual(five('Minor Pentatonic', 9), [
    '5 8, 5 7, 5 7, 5 7, 5 8, 5 8', '8 10, 7 10, 7 10, 7 9, 8 10, 8 10', '10 12, 10 12, 10 12, 9 12, 10 13, 10 12',
    '0 3, 0 3, 0 2, 0 2, 1 3, 0 3', '3 5, 3 5, 2 5, 2 5, 3 5, 3 5',
  ]);
  assert.equal(five('Major', 0)[0], '7 8 10, 7 8 10, 7 9 10, 7 9 10, 8 10, 7 8 10');
  assert.equal(five('Minor Blues', 9)[0], '5 8, 5 6 7, 5 7, 5 7 8, 5 8, 5 8');
  assert.equal(positionsOf(guitar, called('Major').steps, 0).filter(({ threes }) => threes).length, 7);
});

test('places are on the neck and in the scale, on every instrument in every tuning', () => {
  for (const instrument of INSTRUMENTS) {
    for (const { id } of instrument.tunings) {
      const ready = setUp(instrument, id);
      for (const name of ['Major', 'Minor Pentatonic', 'Hirajoshi', 'Chromatic', 'Tritone']) {
        const { steps } = called(name);
        const positions = positionsOf(ready, steps, 4);
        assert.ok(positions.length > 2, `${id} ${name}`);
        for (const { places } of positions) {
          for (const { string, fret, midi, step } of places) {
            assert.ok(fret >= 0 && fret <= ready.frets && ready.strings[string].midi + fret === midi && steps.includes(step) && (midi - 4 + 120) % 12 === step);
          }
        }
      }
    }
  }
});

test('finds scales by name, kind of music and place', () => {
  const names = (options) => groupScales([], options).flatMap(([, scales]) => scales.map(({ name }) => name));
  assert.ok(names({ genre: 'Bluegrass' }).includes('Mixolydian'));
  assert.ok(names({ typed: 'bali' }).includes('Pelog Selisir'));
  assert.ok(names({ typed: 'klezmer' }).includes('Ahava Rabbah'));
  assert.deepEqual(names({ typed: 'nothing like it' }), []);
  for (const genre of ['Japanese', 'Balinese', 'Hebrew', 'Arabic', 'Hindu', 'Country', 'Blues']) assert.ok(names({ genre }).length >= 4, genre);
});

test('writes progressions in any key, and reads them back', () => {
  const blues = PROGRESSIONS.find(({ name }) => name === '12-Bar Blues');
  assert.equal(chordsIn(blues.chords, 'E♭').flat().join(' '), 'E♭7 E♭7 E♭7 E♭7 A♭7 A♭7 E♭7 E♭7 B♭7 A♭7 E♭7 B♭7');
  assert.deepEqual(readProgression('C | Am, F - G7', 0), { chords: 'I vi IV-V7' });
  assert.deepEqual(readProgression('C Xyz', 0), { wrong: 'Xyz' });
  for (const { id, chords } of PROGRESSIONS) {
    const bars = chordsIn(chords, 'A');
    assert.ok(bars.every((bar) => bar.length), id);
    assert.deepEqual(chordsIn(readProgression(bars.map((bar) => bar.join('-')).join(' '), 9).chords, 'A'), bars, id);
  }
});

test('writes exercises that fill their bars', () => {
  const { steps } = called('Minor Blues');
  const { run } = placesFor(guitar, steps, 9, '1');
  assert.deepEqual(orderOf(5, 1), [1, 2, 3, 4, 3, 2, 1, 0]);
  assert.deepEqual(orderOf(4), [0, 1, 2, 3, 2, 1]);
  for (const { id: rhythm } of RHYTHMS) {
    for (const bars of [[], chordsIn('I7 IV7-V7 I7', 'A')]) {
      const tab = writeExercise(guitar, { run, steps, root: 9, rhythm, bars, bpm: 90 });
      const beats = columnBeats(tab);
      assert.ok(tab.columns.every(({ bar }, i) => bar || Math.abs(beats[i] - 1 / rhythm) < 1e-9));
      assert.equal(tab.columns.filter(({ bar }) => bar).length, bars.length || tab.columns.filter(({ bar }) => bar).length);
      assert.equal(fromText(toText(tab)).columns.length, tab.columns.length);
    }
  }
});

test('keeps the scales and progressions that were made, and leaves out damaged ones', async () => {
  let kept;
  const own = new Own({ scales: [{ name: 'Bad', steps: [3] }, null ?? 2], progressions: [{ name: '' }] }, async (all) => { kept = all; });
  assert.deepEqual([own.scales, own.progressions], [[], []]);
  await own.saveScale({ name: 'Mine', steps: [0, 3, 7] });
  await own.saveScale({ name: 'Other', steps: [0, 3, 7] }, 'Mine');
  await own.saveProgression({ name: 'Loop', chords: 'I IV' });
  const again = new Own(kept, null);
  assert.deepEqual(again.scales, [{ name: 'Other', steps: [0, 3, 7] }]);
  assert.deepEqual(again.progressions, [{ name: 'Loop', chords: 'I IV' }]);
  assert.equal(findScale('own:none'), null);
});

test('a capo leaves a scale as it sounds, and counts the frets from there', () => {
  const capoed = setUp(findInstrument('guitar'), 'standard', undefined, 3);
  const { steps } = called('Major');
  for (const { places } of positionsOf(capoed, steps, 7)) {
    for (const { string, fret, midi, step } of places) {
      assert.equal(midi, capoed.strings[string].midi + 3 + fret);
      assert.ok(fret >= 0 && fret + 3 <= capoed.frets && (midi - 7 - step) % 12 === 0);
    }
  }
  const { run } = placesFor(capoed, steps, 7, '1');
  const tab = writeExercise(capoed, { run, steps, root: 7, rhythm: '2', bars: [], bpm: 90 });
  const played = tab.columns.flatMap(({ cells }) => (cells ?? []).flatMap((cell, string) => (cell ? [pitchOf(tab, cell, string)] : [])));
  assert.deepEqual([...new Set(played)].sort((a, b) => a - b), run.map(({ midi }) => midi));
  assert.equal(tab.capo, 3);
});
