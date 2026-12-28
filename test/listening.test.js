import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Fingering } from '../src/fingering.js';
import { strums } from '../src/hearing.js';
import { findInstrument, setUp } from '../src/instruments.js';
import { FRAMES, KEYS, NoteModel, SAMPLES } from '../src/note-model.js';

const guitar = (tuning = 'standard', capo = 0) => setUp(findInstrument('guitar'), tuning, undefined, capo);
const shape = ({ frets, chord }) => `${[...frets].reverse().map((fret) => fret ?? 'x').join('')}${chord ? ` ${chord}` : ''}`;
const singles = (...midis) => midis.map((midi, i) => ({ time: i * 0.4, midis: [midi] }));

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
