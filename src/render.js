// Turns a recorded note into one at any pitch.

const END_FADE = 0.4; // Seconds to fade a note that is still ringing at the end
const LOUDNESS = 0.16; // The average level (RMS) every note is brought to
const LOUDNESS_SECONDS = 0.6;
const MAX_PEAK = 0.95;

// Each output sample is a weighted sum of TAPS recorded ones (a windowed sinc).
// Simpler methods audibly dull the strings. Weights are worked out in advance
// for STEPS positions between two recorded samples.
const TAPS = 16;
const STEPS = 512;
const WEIGHTS = Float32Array.from({ length: TAPS * (STEPS + 1) }, (_, i) => {
  const distance = (i % TAPS) - (TAPS / 2 - 1) - Math.floor(i / TAPS) / STEPS;
  if (distance === 0) return 1;
  const window = 0.5 + 0.5 * Math.cos((2 * Math.PI * distance) / TAPS);
  return (window * Math.sin(Math.PI * distance)) / (Math.PI * distance);
});

/**
 * The recordings of whichever note is closest, one or several takes of it. All
 * are equally far off, so swapping between them does not change the tone.
 */
export function nearestSamples(samples, midi) {
  const distance = (s) => Math.abs(s.midi - midi);
  const closest = samples.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  return samples.filter((s) => Math.round(s.midi) === Math.round(closest.midi));
}

/** Reads a recording at a position between two samples. */
function readAt(recording, position) {
  const whole = Math.floor(position);
  const row = Math.round((position - whole) * STEPS) * TAPS;
  let sum = 0;
  for (let t = 0; t < TAPS; t++) sum += WEIGHTS[row + t] * (recording[whole + t - TAPS / 2 + 1] ?? 0);
  return sum;
}

const speedFor = (sample, midi) => 2 ** ((midi - sample.midi) / 12);

/**
 * Returns a note that dies away, lasting at most the given number of seconds.
 *
 * recording   the samples, at sampleRate
 * sample      its entry in samples/index.js
 */
export function renderStruck(recording, sample, midi, seconds, sampleRate) {
  const speed = speedFor(sample, midi);
  // Without a loop, the sound can last no longer than the recording
  const available = sample.loop ? Infinity : Math.floor(recording.length / speed);
  const length = Math.min(Math.round(seconds * sampleRate), available);
  const result = new Float32Array(length);

  const loopEnd = sample.loop ? sample.loop[1] * sampleRate : Infinity;
  const loopLength = sample.loop ? (sample.loop[1] - sample.loop[0]) * sampleRate : 0;
  // fade is the time to drop 90 dB
  const fadePerSample = sample.loop ? 10 ** ((-90 / 20) * (speed / (sample.fade * sampleRate))) : 1;
  let level = 1;
  for (let i = 0; i < length; i++) {
    let at = i * speed;
    if (at >= loopEnd) {
      at = loopEnd - loopLength + ((at - loopEnd) % loopLength);
      level *= fadePerSample;
    }
    result[i] = readAt(recording, at) * level;
  }

  const fade = Math.round(END_FADE * sampleRate);
  for (let i = 0; i < fade; i++) result[length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
  return setLoudness(result, sampleRate, 0);
}

/**
 * Returns a note that can be held for ever: its samples, and loop, the start
 * and end in seconds of the part to go round.
 */
export function renderHeld(recording, sample, midi, sampleRate) {
  const speed = speedFor(sample, midi);
  const result = new Float32Array(Math.ceil((sample.loop[1] * sampleRate) / speed) + 2);
  for (let i = 0; i < result.length; i++) result[i] = readAt(recording, i * speed);
  return {
    samples: setLoudness(result, sampleRate, sample.loop[0] / speed),
    loop: sample.loop.map((time) => time / speed),
  };
}

/**
 * Returns the sound of a tuning fork: almost a pure tone, fading very slowly,
 * with a brief high ring from the moment it is struck.
 */
export function renderFork(hz, seconds, sampleRate) {
  // Each is [Hz, loudness, seconds to fade by 60 dB]. The ring is the second way
  // the prongs can bend, always 6.27 times higher
  const tones = [[hz, 1, 11], [hz * 2, 0.04, 3], [hz * 6.27, 0.16, 0.5]].filter(([f]) => f < sampleRate * 0.45);
  const result = new Float32Array(Math.round(seconds * sampleRate));
  for (let i = 0; i < result.length; i++) {
    const t = i / sampleRate;
    for (const [f, loudness, fade] of tones) {
      result[i] += loudness * Math.sin(2 * Math.PI * f * t) * 10 ** ((-3 * t) / fade);
    }
    result[i] *= Math.min(1, t / 0.004) * Math.min(1, (seconds - t) / END_FADE);
  }
  return setLoudness(result, sampleRate, 0);
}

/** Evens out the loudness of different recordings, judged from a given time on. */
function setLoudness(samples, sampleRate, from) {
  const start = Math.round(from * sampleRate);
  const part = samples.subarray(start, start + Math.round(LOUDNESS_SECONDS * sampleRate));
  const loudness = Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  if (peak > 0) {
    const gain = Math.min(LOUDNESS / loudness, MAX_PEAK / peak);
    for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  }
  return samples;
}
