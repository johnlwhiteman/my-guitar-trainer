import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOTS, chordsIn, findChords } from '../src/chords.js';
import { findInstrument, setUp } from '../src/instruments.js';
import { findTriads, findVoicings } from '../src/voicings.js';

const guitar = setUp(findInstrument('guitar'));
const written = (list) => [...list].reverse().map((n) => n ?? 'x').join(' ');
const ways = (name, instrument = guitar) => findVoicings(findChords(name)[0], instrument);

test('the usual shapes are there, with the usual fingers', () => {
  const usual = {
    C: ['x 3 2 0 1 0', 'x 3 2 0 1 0'], G: ['3 2 0 0 0 3', '2 1 0 0 0 3'], D: ['x x 0 2 3 2', 'x x 0 1 3 2'], A: ['x 0 2 2 2 0', 'x 0 1 2 3 0'],
    E: ['0 2 2 1 0 0', '0 2 3 1 0 0'], F: ['1 3 3 2 1 1', '1 3 4 2 1 1'], Am: ['x 0 2 2 1 0', 'x 0 2 3 1 0'], Dm: ['x x 0 2 3 1', 'x x 0 2 3 1'],
    B7: ['x 2 1 2 0 2', 'x 2 1 3 0 4'], C7: ['x 3 2 3 1 0', 'x 3 2 4 1 0'], Bm: ['7 9 9 7 7 7', '1 3 4 1 1 1'], 'E7#9': ['x 7 6 7 8 x', 'x 2 1 3 4 x'],
    A5: ['5 7 7 x x x', '1 3 4 x x x'], 'C/E': ['0 3 2 0 1 0', '0 3 2 0 1 0'],
  };
  for (const [name, [frets, fingers]] of Object.entries(usual)) {
    const way = ways(name).find((w) => written(w.frets) === frets);
    assert.ok(way, `${name} as ${frets}`);
    assert.equal(written(way.fingers), fingers, name);
  }
  const ukulele = setUp(findInstrument('ukulele'));
  for (const [name, frets] of [['C', '0 0 0 3'], ['F', '2 0 1 0'], ['G7', '0 2 1 2']]) {
    assert.ok(ways(name, ukulele).some((w) => written(w.frets) === frets), `${name} on a ukulele`);
  }
});

test('every chord on a guitar has all its notes, goes up, and needs four fingers at most', () => {
  for (const chord of ROOTS.flatMap(({ names: [name] }) => findChords(name))) {
    const all = findVoicings(chord, guitar);
    assert.ok(all.length >= 3, chord.name);
    let [first, height] = [0, 0];
    for (const way of all) {
      const midis = way.midis.filter((midi) => midi !== null);
      const steps = midis.map((midi) => (midi - chord.tonic) % 12);
      assert.ok(steps.every((step) => chord.notes.has(step)), chord.name);
      assert.ok(chord.needed.every((step) => steps.includes(step)), chord.name);
      assert.equal(Math.min(...midis) % 12, chord.tonic);
      assert.ok(Math.max(...way.fingers.filter(Boolean)) <= 4);
      const mean = midis.reduce((a, b) => a + b, 0) / midis.length;
      assert.ok(way.first >= first && mean >= height - 0.5 - 1e-9, chord.name);
      [first, height] = [way.first, mean];
    }
  }
});

test('chords are found however they are typed', () => {
  const first = (text) => findChords(text)[0]?.name;
  assert.equal(first('am'), 'Am');
  assert.equal(first('c sharp minor 7'), 'C♯m7');
  assert.equal(first('Bb'), 'B♭');
  assert.equal(first('CM7'), 'Cmaj7');
  assert.equal(first('Cm7'), 'Cm7');
  assert.equal(first('F#m7b5'), 'F♯m7♭5');
  assert.equal(first('G/B'), 'G/B');
  assert.equal(first('C6/9'), 'C6/9');
  assert.equal(first('dim'), 'Cdim');
  assert.equal(findChords('sus4').length, 24);
  assert.deepEqual(findChords('zzz'), []);
});

test('the notes of a chord have the right names', () => {
  const notes = (text) => [...findChords(text)[0].notes.values()].join(' ');
  assert.equal(notes('Eb'), 'E♭ G B♭');
  assert.equal(notes('F#m'), 'F♯ A C♯');
  assert.equal(notes('Cdim7'), 'C E♭ G♭ B♭♭');
  assert.equal(notes('E7#9'), 'E G♯ B D F♯♯');
  assert.equal(notes('Am/G'), 'A C E G');
});

test('triads have three notes, each once, in every inversion', () => {
  const guitar = setUp(findInstrument('guitar'), 'standard');
  for (const chord of chordsIn('triads')) {
    const ways = findTriads(chord, guitar);
    assert.ok(ways.length >= 10, chord.name);
    for (const { frets, midis } of ways) {
      assert.equal(frets.filter((fret) => fret !== null).length, 3);
      assert.equal(new Set(midis.filter((midi) => midi !== null).map((midi) => midi % 12)).size, 3);
    }
  }
});
