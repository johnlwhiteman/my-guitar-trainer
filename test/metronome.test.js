import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, renderClick } from '../src/clicks.js';
import { DEFAULT_FACE, FACES } from '../src/faces.js';
import { METERS, defaultAccents } from '../src/metronome.js';
import { OnsetDetector } from '../src/onset.js';
import { TapTempo } from '../src/tap-tempo.js';

const RATE = 48000;
function random(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const tapAll = (times) => {
  const taps = new TapTempo();
  let guess = null;
  for (const time of times) guess = taps.add(time);
  return guess;
};

test('steady taps give the tempo from the third tap on', () => {
  assert.equal(tapAll([0, 0.5]), null);
  for (const bpm of [40, 72, 120, 208]) {
    assert.ok(Math.abs(tapAll([0, 1, 2].map((n) => 10 + (n * 60) / bpm)) - bpm) < 0.01);
  }
});

test('uneven taps by hand come within 2 BPM', () => {
  const r = random(5);
  for (const bpm of [60, 90, 120, 160]) {
    const guess = tapAll(Array.from({ length: 12 }, (_, n) => (n * 60) / bpm + (r() - 0.5) * 0.05));
    assert.ok(Math.abs(guess - bpm) < 2, `${bpm}: ${guess}`);
  }
});

test('a missed tap, a doubled tap and a pause are forgiven', () => {
  assert.ok(Math.abs(tapAll([0, 0.5, 1, 2, 2.5, 3]) - 120) < 0.1); // One missing
  assert.ok(Math.abs(tapAll([0, 0.5, 0.55, 1, 1.5, 1.52, 2]) - 120) < 0.1); // Heard twice
  assert.ok(Math.abs(tapAll([0, 0.5, 1, 1.5, 9, 10, 11, 12]) - 60) < 0.1); // Started again
});

test('the guess follows a change of tempo', () => {
  const times = Array.from({ length: 12 }, (_, n) => n * 0.5);
  for (let n = 1; n <= 12; n++) times.push(5.5 + n * 0.75);
  assert.ok(Math.abs(tapAll(times) - 80) < 0.5);
});

/** Runs sound through the detector as the audio thread would, and returns the starts. */
function starts(sound) {
  const detector = new OnsetDetector();
  const found = [];
  for (let i = 0; i + 128 <= sound.length; i += 128) {
    if (detector.push(sound.subarray(i, i + 128), i / RATE, RATE)) found.push(i / RATE);
  }
  return found;
}

function performance({ bpm, seconds, noise, play }) {
  const r = random(3);
  const sound = Float32Array.from({ length: seconds * RATE }, () => (r() - 0.5) * noise);
  const times = [];
  for (let t = 0.3; t < seconds - 0.3; t += 60 / bpm) {
    times.push(t);
    const from = Math.round(t * RATE);
    for (let i = 0; i < RATE * 1.5 && from + i < sound.length; i++) sound[from + i] += play(i / RATE, r);
  }
  return { sound, times };
}

const clap = (t, r) => (r() - 0.5) * 0.5 * Math.exp(-t * 60);
const strum = (t) =>
  [110, 165, 220, 277, 330].reduce((sum, hz) => sum + [1, 2, 3, 5, 8, 12]
    .reduce((s, n) => s + (Math.sin(2 * Math.PI * hz * n * t) / n) * Math.exp(-t * (1.5 + n)), 0), 0) * 0.06;

for (const [name, play, tempos] of [['claps', clap, [60, 120, 200]], ['ringing strums', strum, [60, 100, 140]]]) {
  test(`${name} are each heard once, in a noisy room, and give the tempo`, () => {
    for (const bpm of tempos) {
      const { sound, times } = performance({ bpm, seconds: 7, noise: 0.004, play });
      const found = starts(sound);
      assert.equal(found.length, times.length, `${bpm}: heard ${found.length} of ${times.length}`);
      found.forEach((t, i) => assert.ok(Math.abs(t - times[i]) < 0.02, `${bpm}: ${t} for ${times[i]}`));
      assert.ok(Math.abs(tapAll(found) - bpm) < 1, `${bpm}: ${tapAll(found)}`);
    }
  });
}

test('silence, hiss and mains hum are not taps', () => {
  const r = random(9);
  assert.deepEqual(starts(new Float32Array(RATE * 2)), []);
  assert.deepEqual(starts(Float32Array.from({ length: RATE * 2 }, () => (r() - 0.5) * 0.008)), []);
  assert.deepEqual(starts(Float32Array.from({ length: RATE * 2 }, (_, i) => 0.03 * Math.sin((2 * Math.PI * 60 * i) / RATE))), []);
});

test('every meter starts with a strong beat and accents that fit', () => {
  for (const meter of METERS) {
    const accents = defaultAccents(meter);
    assert.equal(accents.length, meter.beats);
    assert.equal(accents[0], 'accent');
  }
});

test('every look has its sounds, which start cleanly, fade out and do not distort', () => {
  for (const { id, Face } of FACES) {
    for (const [kind, variants] of Object.entries(SOUNDS[Face.sound])) {
      for (const click of variants.filter((c) => !c.file)) {
        const sound = renderClick(click, RATE);
        const peak = sound.reduce((most, s) => Math.max(most, Math.abs(s)), 0);
        assert.ok(Math.abs(peak - click.level) < 1e-6 && peak <= 1, `${id} ${kind}: ${peak}`);
        assert.ok(Math.abs(sound[0]) < 0.01 && Math.abs(sound.at(-1)) < 0.01, `${id} ${kind} has an abrupt end`);
        // The loudest moment is on the beat, wherever the sound begins
        const loudest = sound.findIndex((s) => Math.abs(s) === peak) / RATE;
        assert.ok(loudest >= (click.lead ?? 0) && loudest < (click.lead ?? 0) + 0.04, `${id} ${kind}: loudest at ${loudest}`);
      }
    }
  }
});

test('the traditional metronome is the default, and the rest go by name', () => {
  assert.equal(FACES[0].id, 'traditional');
  assert.equal(DEFAULT_FACE, 'traditional');
  const names = FACES.slice(1).map(({ name }) => name);
  assert.deepEqual(names, [...names].sort());
});
