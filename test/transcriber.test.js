import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Fingering } from '../src/fingering.js';
import { strums } from '../src/hearing.js';
import { findInstrument, setUp } from '../src/instruments.js';
import { FRAMES, KEYS, NoteModel, SAMPLES } from '../src/note-model.js';
import { fromText, pitchOf, toText } from '../src/tab.js';
import { guessSpeed, momentsOf, withFret, withSpace, without, written } from '../src/transcript.js';

const guitar = (tuning = 'standard', capo = 0) => setUp(findInstrument('guitar'), tuning, undefined, capo);
const shape = ({ frets, chord }) => `${[...frets].reverse().map((fret) => fret ?? 'x').join('')}${chord ? ` ${chord}` : ''}`;
const singles = (...midis) => midis.map((midi, i) => ({ time: i * 0.4, midis: [midi] }));
const like = { instrument: 'guitar', tuning: 'standard', capo: 0, frets: 22, key: '', signature: '4/4', bpm: 100 };
const moments = (...times) => times.map((time) => ({ time, frets: [0, null, null, null, null, null], chord: '', space: 0 }));
const rhythm = ({ tab }) => tab.columns.map(({ bar, cells }) => bar ?? (cells.some(Boolean) ? 'x' : '-')).join('');

test('the note model hears a note where there is one', () => {
  const file = readFileSync(new URL('../src/vendor/basic-pitch/weights.bin', import.meta.url));
  const model = new NoteModel(new Float32Array(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)));
  // An A at 110 Hz, struck half a second in
  const sound = Float32Array.from({ length: SAMPLES }, (_, i) => {
    const t = i / 22050 - 0.5;
    return t < 0 ? 0 : 0.2 * Math.exp(-t * 2) * [1, 2, 3, 4].reduce((sum, n) => sum + Math.sin(2 * Math.PI * 110 * n * t) / n, 0);
  });
  const { sounding, struck } = model.run(sound);
  const at = (values, frame) => values[frame * KEYS + 45 - 21];
  assert.ok(at(sounding, 60) > 0.5 && at(sounding, 20) < 0.2);
  const best = Array.from({ length: FRAMES }, (_, frame) => at(struck, frame)).reduce((a, b, i, all) => (b > all[a] ? i : a), 0);
  assert.ok(Math.abs(best * 256 / 22050 - 0.5) < 0.05);
});

test('strings struck together are one strum', () => {
  const note = (midi, time, strength = 0.8) => ({ midi, time, strength });
  assert.deepEqual(strums([note(40, 1), note(47, 1.02), note(47, 1.03, 0.9), note(52, 1.05), note(55, 1.4)], 6).map(({ midis }) => midis), [[40, 47, 52], [55]]);
  assert.deepEqual(strums([note(40, 1, 0.9), note(47, 1, 0.5), note(52, 1, 0.7)], 2)[0].midis, [40, 52]);
});

test('single notes are played near each other, and with the capo and tuning there is', () => {
  const fingering = new Fingering(guitar());
  assert.deepEqual(fingering.finger(singles(40, 43, 45, 47)).map(shape), ['0xxxxx', '3xxxxx', 'x0xxxx', 'x2xxxx']);
  assert.deepEqual(fingering.finger(singles(20, 45)).map(shape), ['x0xxxx']);
  assert.deepEqual(new Fingering(guitar('standard', 2)).finger(singles(42, 47)).map(shape), ['0xxxxx', 'x0xxxx']);
  assert.deepEqual(new Fingering(guitar('drop-d')).finger(singles(38)).map(shape), ['0xxxxx']);
});

test('a chord is found though a note was missed or imagined, and named by its shape', () => {
  const chord = (instrument, ...midis) => shape(new Fingering(instrument).finger([{ time: 0, midis }])[0]);
  assert.equal(chord(guitar(), 48, 52, 55, 64), 'x32010 C');
  assert.equal(chord(guitar(), 43, 47, 50, 55, 59, 62), '320003 G');
  assert.equal(chord(guitar(), 41, 48, 57, 65), '133211 F');
  assert.equal(chord(guitar('standard', 2), 47, 54, 59, 62, 66), 'x02210 Am');
  assert.equal(chord(guitar(), 40, 47, 52), '022xxx E5');
});

test('what was played is written with its pauses, or one note after another', () => {
  const played = moments(0, 0.62, 1.19, 1.5, 1.79, 3.6);
  assert.equal(rhythm(written(played, like, true)), 'x-x-xxx-|----x---|');
  assert.equal(rhythm(written(played, like, false)), 'xxxxxx--|');
  assert.equal(rhythm(written(played, { ...like, signature: '' }, true)), 'x-x-xxx-----x');
  assert.equal(rhythm(written(moments(0, 0.15, 0.3), like, true)), 'xxx-------------|');
  assert.equal(rhythm(written(moments(0, 0.3), { ...like, signature: '3/4' }, true)), 'xx----|');
  assert.equal(rhythm(written([], like, true)), '--------|');
  const { tab } = written([{ time: 0, frets: [0, 1, 0, 2, 3, null], chord: 'C', space: 0 }], { ...like, capo: 2 }, true);
  assert.equal(tab.columns[0].chord, 'C');
  assert.equal(pitchOf(tab, tab.columns[0].cells[4], 4), 50);
});

test('the speed is guessed from the pauses', () => {
  const at = (bpm, ...beats) => moments(...beats.map((beat, i) => beat * 60 / bpm + (i % 3 - 1) * 0.008));
  for (const bpm of [72, 90, 120, 140]) assert.ok(Math.abs(guessSpeed(at(bpm, 0, 1, 2, 2.5, 3, 4, 5, 5.5, 6, 7), like) - bpm) <= 3, `${bpm}`);
  assert.equal(guessSpeed(moments(0, 1), like), 100);
});

test('a transcript can be changed anywhere', () => {
  let played = moments(0, 0.6, 1.2);
  const show = () => written(played, like, true);
  played = withFret(played, show(), 1, 2, 7);
  assert.equal(rhythm(show()), 'xxx-x---|');
  assert.equal(show().tab.columns[1].cells[2].fret, 7);
  played = withFret(played, show(), 0, 1, 3);
  assert.deepEqual(played[0].frets.slice(0, 2), [0, 3]);
  played = withSpace(played, 2, 2);
  assert.equal(rhythm(show()), 'xx-x-x--|');
  played = withFret(played, show(), 1, 2, null);
  assert.equal(rhythm(show()), 'x--x-x--|');
  played = without(played, 0);
  assert.equal(rhythm(show()), '-x-x----|');
  played = withFret([], written([], like, true), 3, 0, 5);
  assert.equal(rhythm(show()), '---x----|');
  played = withFret(played, show(), 1, 0, 5);
  assert.equal(rhythm(show()), '-x-x----|');
});

test('a transcript can be taken up again from its tab', () => {
  const shapes = [[0, 1, 0, 2, 3, null], [null, 1, null, null, null, null]];
  const played = [0.3, 0.9, 1.05, 2.4].map((time, i) => ({ time, frets: shapes[i % 2], chord: i % 2 ? '' : 'C', space: i ? 0 : 2 }));
  for (const signature of ['4/4', '3/4', '6/8', '']) {
    for (const timed of [true, false]) {
      const { tab } = written(played, { ...like, signature }, timed);
      assert.equal(toText(written(momentsOf(tab), tab, true).tab), toText(tab), `${signature} ${timed}`);
      assert.equal(toText(written(momentsOf(fromText(toText(tab))), tab, true).tab), toText(tab));
    }
  }
  assert.deepEqual(momentsOf(written([], like, true).tab), []);
  assert.equal(rhythm(written([], like, true, 2)), '--------|--------|');
  assert.equal(rhythm(written([], { ...like, signature: '' }, true, 2)), '----------------');
});
