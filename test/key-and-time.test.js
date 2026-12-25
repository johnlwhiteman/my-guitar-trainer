import test from 'node:test';
import assert from 'node:assert/strict';
import { canGuessKey, canGuessSignature, guessKey, guessSignature } from '../src/guess.js';
import { KEYS, readKey, signsOf, spelled } from '../src/key.js';
import { notesAt, placeOf, score } from '../src/score.js';
import { fromText, newTab, pitchOf, tabInstrument, toText, withSetUp } from '../src/tab.js';
import { readTab, tabToWriting } from '../src/tab-writing.js';

/** A tab from the notes of each column, as frets from the highest string: 'x32010' is a chord, '--0' one note. */
const write = (columns, tab = {}) => ({
  ...newTab('guitar'), ...tab, starts: [0],
  columns: columns.map((text) => (text === '|' ? { bar: '|' } : {
    cells: Array.from({ length: 6 }, (_, i) => (/\d/.test(text[i] ?? '') ? { fret: Number(text[i]), wrap: '', marks: [] } : null)), above: [],
  })),
});
/** A tune, as notes such as 60, or null for a rest, on whichever string has them. */
const tune = (midis) => {
  const tab = newTab('guitar');
  const { strings } = tabInstrument(tab);
  return { ...tab, columns: midis.map((midi) => {
    const string = midi === null ? -1 : strings.findIndex((s) => s.midi <= midi);
    return { cells: strings.map((s, i) => (i === string ? { fret: midi - s.midi, wrap: '', marks: [] } : null)), above: [] };
  }) };
};
const scale = (tonic, steps) => steps.map((step) => tonic + step);

test('keys have the right signs, and spell their notes with them', () => {
  assert.equal(KEYS.length, 24);
  assert.deepEqual(signsOf('D').map((s) => s.letter + s.sign), ['Fsharp', 'Csharp']);
  assert.deepEqual(signsOf('Cm').map((s) => s.letter), ['B', 'E', 'A']);
  for (const { id, tonic, minor } of KEYS) {
    const names = scale(tonic, minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((midi) => spelled(midi, id));
    assert.equal(new Set(names.map((name) => name[0])).size, 7, `${id}: ${names}`); // Each letter once
    assert.equal(names[0].replace('♯', '#').replace('♭', 'b'), id.replace('m', ''));
  }
  assert.deepEqual([spelled(61, 'Dm'), spelled(63, 'Dm'), spelled(66, ''), spelled(65, 'F#')], ['C♯', 'E♭', 'F♯', 'E♯']);
  assert.deepEqual(['G', 'eb major', 'F# min', 'A#m', 'Gb', 'C M', 'loud'].map((t) => readKey(t)?.id), ['G', 'Eb', 'F#m', 'Bbm', 'F#', 'C', undefined]);
});

test('a key changes which notes of the score need a sign', () => {
  const signs = (key) => score({ ...tune([66, 65, 66, 67]), key }).events.flatMap((e) => e.notes.map((n) => n.accidental));
  assert.deepEqual(signs(''), ['sharp', 'natural', 'sharp', null]);
  assert.deepEqual(signs('G'), [null, 'natural', 'sharp', null]);
  const g = { ...newTab('guitar'), key: 'G' };
  assert.equal(notesAt(g, placeOf(g, 66).place)[0], 66); // F is F sharp there
  const f = { ...newTab('guitar'), key: 'F' };
  assert.deepEqual(placeOf(f, 70).sign, 'flat');
});

test('the key is kept with a tab, in both formats', () => {
  const tab = { ...tune([60, 62, 64]), key: 'F#m' };
  assert.equal(fromText(toText(tab)).key, 'F#m');
  assert.equal(readTab(tabToWriting(tab, 'A')).tab.key, 'F#m');
  assert.equal(fromText(toText(newTab('guitar'))).key, '');
});

test('the key is guessed from tunes and chords', () => {
  const first = (tab) => guessKey(tab)[0];
  // Tunes from long ago: Ode to Joy, Greensleeves and Twinkle, Twinkle
  const ode = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60];
  const greensleeves = [57, 60, 62, 64, 65, 64, 62, 59, 55, 57, 59, 60, 57, 57, 56, 57, 59, 56, 52, 57, 60, 62, 64, 65, 64, 62, 59, 55, 57, 59, 60, 59, 57, 56, 54, 56, 57, 57];
  const twinkle = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60];
  for (const by of [0, 2, 5, 7]) {
    const at = (key) => KEYS.find((k) => k.minor === key.endsWith('m') && k.tonic === (KEYS.find((o) => o.id === key).tonic + by) % 12).id;
    assert.equal(first(tune(ode.map((n) => n + by))), at('C'));
    assert.equal(first(tune(twinkle.map((n) => n + by))), at('C'));
    assert.equal(first(tune(greensleeves.map((n) => n + by))), at('Am'));
  }
  // Chords, from the highest string: G C D G, and Em Am B7 Em
  assert.equal(first(write(['300023', '01023', '2320', '300023'])), 'G');
  assert.equal(first(write(['000220', '01220', '20212', '000220'])), 'Em');
  assert.equal(canGuessKey(tune([60, 62, 64])), false);
  assert.equal(guessKey(tune([60, 60, 60, 60, 60, 60, 60, 60, 60])), null); // Only the one note
  const capo = tune(ode);
  assert.equal(first({ ...capo, capo: 2 }), 'D');
  assert.equal(pitchOf({ ...capo, capo: 2 }, { fret: 0, wrap: '' }, 0), 66);
});

test('the time signature is guessed from bars, and from what comes again', () => {
  const [bass, chord, one, two] = ['-----3', '3000', '-0', '--0'];
  const again = (bar, times, line = true) => Array.from({ length: times }, () => [...bar, ...(line ? ['|'] : [])]).flat();
  const cases = {
    '4/4': [bass, '', chord, '', '----2', '', chord, ''],
    '3/4': [bass, '', chord, '', chord, ''],
    '6/8': [bass, two, one, chord, one, two],
    '7/8': [bass, '', chord, '', chord, one, two],
  };
  for (const [signature, bar] of Object.entries(cases)) {
    assert.equal(guessSignature(write(again(bar, 4))), signature, `${signature} with barlines`);
    assert.equal(guessSignature(write(again(bar, 4, false))), signature, `${signature} without`);
  }
  assert.equal(guessSignature(write(['', one, '|', ...again(cases['3/4'], 3)])), '3/4'); // After a short bar
  assert.equal(guessSignature(write(again([bass, one, two, one, bass, one, two, one, '', ''], 3))), '4/4'); // With space left over
  assert.equal(guessSignature(write(again([bass, one, two, one, two, one, chord, one, two, one], 3))), '5/4');
  assert.equal(guessSignature(write(again(Array(16).fill(one), 2))), '4/4'); // Sixteenth notes
  assert.equal(canGuessSignature(write([one, two, one])), false);
});

test('the key goes with the capo, and with a tuning that moves every string', () => {
  const tab = { ...newTab('guitar'), key: 'G' };
  assert.equal(withSetUp(tab, { capo: 2 }).key, 'A');
  assert.equal(withSetUp(withSetUp(tab, { capo: 5 }), { capo: 0 }).key, 'G');
  assert.equal(withSetUp({ ...tab, key: 'Em' }, { capo: 3 }).key, 'Gm');
  assert.equal(withSetUp(tab, { tuning: 'e-flat' }).key, 'F#');
  assert.equal(withSetUp(tab, { tuning: 'drop-d' }).key, 'G');
  assert.equal(withSetUp({ ...tab, key: '' }, { capo: 2 }).key, '');
});
