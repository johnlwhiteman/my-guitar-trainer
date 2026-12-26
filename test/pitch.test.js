import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch } from '../src/pitch.js';
import { INSTRUMENTS, setUp } from '../src/instruments.js';
import { listeningFor } from '../src/microphone.js';
import { midiToFrequency, frequencyToMidi, fullNoteName, noteName, parseNote } from '../src/notes.js';
import { nearestSamples, renderFork, renderHeld, renderStruck } from '../src/render.js';
import { SAMPLES } from '../src/samples/index.js';
import { SOUNDS, findSound } from '../src/sounds.js';
import { Steady } from '../src/steady.js';

const RATE = 48000;

// A rough plucked string: overtones that fade at different speeds, plus hiss
function pluck(hz, { rate = RATE, fundamental = 1, noise = 0.003, level = 0.1 } = {}) {
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  return Float32Array.from({ length: 4096 }, (_, i) => {
    const t = i / rate + 0.1;
    let s = 0;
    for (let n = 1; n <= 8; n++) {
      s += ((n === 1 ? fundamental : 1) / n) * Math.exp(-n * t) * Math.sin(2 * Math.PI * hz * n * t + n);
    }
    return level * (s + noise * 10 * random());
  });
}

const centsOff = (found, expected) => 100 * (frequencyToMidi(found) - frequencyToMidi(expected));

const standard = (id) => setUp(INSTRUMENTS.find((i) => i.id === id));
const names = (tuned) => tuned.strings.map((s) => noteName(s.midi, tuned.flats)).reverse().join(' ');
const GUITAR_MIN = listeningFor(standard('guitar')).minHz;

test('notes are read correctly', () => {
  assert.deepEqual(['A4', 'E2', 'Bb1', 'C#4', 'Cb4', 'B0'].map(parseNote), [69, 40, 34, 61, 59, 23]);
  assert.ok(Math.abs(midiToFrequency(40) - 82.407) < 0.001);
});

test('tunings are spelled sensibly, and unknown choices fall back', () => {
  const [guitar] = INSTRUMENTS;
  assert.equal(names(setUp(guitar, 'standard')), 'E A D G B E');
  assert.equal(names(setUp(guitar, 'e-flat')), 'E♭ A♭ D♭ G♭ B♭ E♭');
  assert.equal(names(setUp(guitar, 'open-e')), 'E B E G♯ B E');
  assert.equal(names(setUp(guitar, 'drop-c-sharp')), 'C♯ G♯ C♯ F♯ A♯ D♯');
  assert.equal(setUp(guitar, 'standard', 'nylon').stringSound.samples, 'nylon');
  assert.equal(setUp(guitar, 'gone', 'gone').key, 'guitar standard steel 0 22');
  assert.equal(names(setUp(guitar, 'standard', 'steel', 2)), 'E A D G B E'); // At the nut, whatever the capo
  assert.equal(setUp(guitar, 'standard', 'steel', 1).flats, true); // F, B♭, E♭...
  assert.equal(setUp(guitar, 'standard', 'steel', 3).flats, true); // G, C, F, B♭...
});

test('every sound has recordings close enough to all the notes it may have to play', () => {
  // The lowest tunings reach well below the lowest string recorded, on a guitar
  // and tuning in fifths takes its last frets well above the highest
  const furthest = { string: 13.1, piano: 7.1, 'pitch-pipe': 25.1 }; // A reed can be slowed a long way for the bass
  for (const instrument of INSTRUMENTS) {
    for (const { id: material } of instrument.materials) {
      for (const { id: tuning } of instrument.tunings) {
        const ready = setUp(instrument, tuning, material);
        for (const { id } of SOUNDS.filter((s) => s.samples || s.id === 'string')) {
          const { samples, borrow = 0 } = findSound(id, ready);
          for (const { midi } of ready.strings) {
            for (const note of [midi, midi + instrument.fretRange[1]]) {
              const [closest] = nearestSamples(SAMPLES[samples], note - borrow);
              const stretch = Math.abs(closest.midi - note + borrow);
              assert.ok(stretch <= furthest[id], `${ready.key} ${id} ${fullNoteName(note)}: ${stretch}`);
            }
          }
        }
      }
    }
  }
  assert.equal(findSound('pluck', setUp(INSTRUMENTS[0])).id, 'string');
});

test('a tuning fork is in tune and rings on', () => {
  for (const midi of [23, 45, 69, 86]) {
    const sound = renderFork(midiToFrequency(midi), 4.5, RATE);
    const found = detectPitch(sound.slice(RATE, RATE + 4096), RATE, 28);
    if (midi > 23) assert.ok(Math.abs(centsOff(found, midiToFrequency(midi))) < 1, `${midi}: ${found}`);
    const loud = (at) => Math.max(...sound.slice(at * RATE, (at + 0.1) * RATE).map(Math.abs));
    assert.ok(loud(3) > loud(0.5) * 0.15);
  }
});

test('a held note is in tune, and its loop joins without a jump', () => {
  const hz = midiToFrequency(60);
  const recording = Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * hz * i) / RATE));
  const sample = { midi: 60, loop: [0.5, 0.5 + 100 / hz] };
  const { samples, loop } = renderHeld(recording, sample, 55, RATE);
  assert.ok(samples.length >= loop[1] * RATE);
  assert.ok(Math.abs(samples[Math.round(loop[0] * RATE)] - samples[Math.round(loop[1] * RATE)]) < 0.02);
  assert.ok(Math.abs(centsOff(detectPitch(samples.slice(9600, 13696), RATE, 60), midiToFrequency(55))) < 1);
});

for (const instrument of INSTRUMENTS) {
  test(`${instrument.name}: tunings are complete, unique and hearable`, () => {
    assert.equal(new Set(instrument.tunings.map((t) => t.id)).size, instrument.tunings.length);
    assert.equal(new Set(instrument.tunings.map((t) => t.notes)).size, instrument.tunings.length);
    for (const { id, notes } of instrument.tunings) {
      assert.equal(notes.split(' ').length, instrument.count, id);
      const tuned = setUp(instrument, id);
      const { sampleRate: rate, minHz } = listeningFor(tuned);
      for (const { midi } of tuned.strings) {
        const hz = midiToFrequency(midi);
        const found = detectPitch(pluck(hz, { rate }), rate, minHz);
        assert.ok(found && Math.abs(centsOff(found, hz)) < 2, `${id} ${fullNoteName(midi)}: ${found}`);
      }
    }
  });

  test(`${instrument.name}: every string is read within 1 cent, in and out of tune`, () => {
    const tuned = standard(instrument.id);
    const { sampleRate: rate, minHz } = listeningFor(tuned);
    for (const { midi } of tuned.strings) {
      for (const detune of [-45, -10, 0, 10, 45]) {
        const hz = midiToFrequency(midi + detune / 100);
        const found = detectPitch(pluck(hz, { rate }), rate, minHz);
        assert.ok(found && Math.abs(centsOff(found, hz)) < 1, `${fullNoteName(midi)} ${detune}: ${found}`);
      }
    }
  });
}

test('a pluck lands on the note wanted, though the recording is out of tune', () => {
  // One second of a steady note 11 cents flat, whose last 100 cycles loop
  const recorded = midiToFrequency(56.89);
  const recording = Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * recorded * i) / RATE));
  const sample = { midi: 56.89, loop: [0.99 - 100 / recorded, 0.99], fade: 10 };
  assert.deepEqual(nearestSamples([{ midi: 50 }, sample, { midi: 57.02 }, { midi: 64 }], 58), [sample, { midi: 57.02 }]);
  for (const midi of [55, 57, 60]) {
    const sound = renderStruck(recording, sample, midi, 3, RATE);
    for (const at of [0.3, 1.5, 2.5]) { // Before the loop and well into it
      const found = detectPitch(sound.slice(at * RATE, at * RATE + 4096), RATE, 60);
      assert.ok(Math.abs(centsOff(found, midiToFrequency(midi))) < 1, `${midi} at ${at}s: ${found}`);
    }
    assert.ok(Math.abs(sound.at(-1)) < 0.001);
    assert.ok(sound.every((s) => Math.abs(s) <= 0.951));
  }
});

test('low E with a weak fundamental (small microphones) is not read an octave up', () => {
  const found = detectPitch(pluck(82.407, { fundamental: 0.1 }), RATE, GUITAR_MIN);
  assert.ok(Math.abs(centsOff(found, 82.407)) < 2, String(found));
});

test('a very quiet string is still heard', () => {
  assert.ok(detectPitch(pluck(110, { level: 0.006 }), RATE, GUITAR_MIN));
});

test('drop D and the 12th fret of the high E are in range', () => {
  for (const hz of [73.416, 659.255]) assert.ok(Math.abs(centsOff(detectPitch(pluck(hz), RATE, GUITAR_MIN), hz)) < 2);
});

test('guitar ignores silence, hiss and mains hum', () => {
  assert.equal(detectPitch(new Float32Array(4096), RATE, GUITAR_MIN), null);
  assert.equal(detectPitch(Float32Array.from({ length: 4096 }, () => Math.random() * 0.2 - 0.1), RATE, GUITAR_MIN), null);
  for (const hum of [50, 60]) {
    assert.equal(detectPitch(Float32Array.from({ length: 4096 }, (_, i) => 0.05 * Math.sin(2 * Math.PI * hum * i / RATE)), RATE, GUITAR_MIN), null);
  }
});

test('steadying: wobble shrinks, stray readings vanish, a real change gets through', () => {
  const steady = new Steady();
  let now = 1000;
  const feed = (midi) => steady.push(midi, (now += 50));
  const out = Array.from({ length: 100 }, (_, i) => feed(40 + 0.06 * Math.sin(i * 2.3) + (i % 20 === 10 ? 12 : 0)));
  const settled = out.slice(20);
  assert.ok(Math.max(...settled) - Math.min(...settled) < 0.03, `range ${Math.max(...settled) - Math.min(...settled)}`);
  let last;
  for (let i = 0; i < 24; i++) last = feed(40.2); // Turning the peg: caught up in 1.2 s
  assert.ok(Math.abs(last - 40.2) < 0.02, String(last));
  for (let i = 0; i < 5; i++) last = feed(45); // Next string: jumps
  assert.equal(last, 45);
});

test('a guitar has the sound and the strings of its kind', () => {
  const [guitar] = INSTRUMENTS;
  const kinds = guitar.materials.map(({ id, type }) => [type, setUp(guitar, 'standard', id)]);
  assert.deepEqual(kinds.map(([type, ready]) => [type, ready.stringSound.samples]), [['Acoustic', 'steel'], ['Classical', 'nylon'], ['Electric', 'electric']]);
  assert.deepEqual(kinds.map(([, { strings }]) => strings.filter(({ wound }) => wound).length), [4, 3, 3]);
  for (const { materials, count } of INSTRUMENTS) for (const { gauges } of materials) assert.equal(gauges.length, count);
  assert.ok(setUp(guitar, 'nashville', 'steel').strings[5].gauge < setUp(guitar, 'standard', 'steel').strings[5].gauge);
});
