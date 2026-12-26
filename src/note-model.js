// Finds the notes in a stretch of sound, also several at once. This runs Basic Pitch, a
// small neural network by Spotify; see vendor/basic-pitch. It listens to two seconds at a
// time, and says for every hundredth of a second or so how likely each key of a piano is
// to be sounding, and to have just been struck.

export const RATE = 22050; // Samples a second
export const SAMPLES = 43844; // In a window
export const FRAMES = 172; // In what comes out of it
export const HOP = 256; // Samples between two frames
export const KEYS = 88;
export const LOWEST = 21; // The MIDI number of the first key

const TAPS = 256; // Of every filter
const OCTAVE = 36; // Filters in one, a third of a semitone apart
const OCTAVES = 9;
const BINS = 309;
const SPREAD = 264; // Bins of each harmonic
const HARMONICS = [-36, 0, 36, 57, 72, 84, 93, 101]; // How far up each is, in bins, from half the note's pitch

/** Cuts the file of weights into its parts. */
function cut(weights) {
  let at = 0;
  const take = (size) => weights.subarray(at, at += size);
  const conv = (outputs, inputs, high, wide) => ({ outputs, inputs, high, wide, weights: take(outputs * inputs * high * wide), bias: take(outputs) });
  return {
    real: take(OCTAVE * TAPS), imaginary: take(OCTAVE * TAPS), low: take(TAPS), scale: take(BINS),
    struck: conv(32, 8, 5, 5), pitches: conv(8, 8, 3, 39), pitch: conv(1, 8, 5, 5), sounding: conv(32, 1, 7, 7), sound: conv(1, 32, 7, 3), strike: conv(1, 33, 3, 3),
  };
}

export class NoteModel {
  #parts;

  /** weights is what is in vendor/basic-pitch/weights.bin, as a Float32Array. */
  constructor(weights) {
    this.#parts = cut(weights);
  }

  /** samples is SAMPLES long. Returns { sounding, struck }, each with KEYS numbers from 0 to 1 for every frame. */
  run(samples) {
    const { struck, pitches, pitch, sounding, sound, strike } = this.#parts;
    const stack = harmonics(this.#spectrum(samples));
    const contour = sigmoid(convolve(relu(convolve(stack, SPREAD, pitches)), SPREAD, pitch));
    const notes = sigmoid(convolve(relu(convolve(contour, SPREAD, sounding, 3)), KEYS, sound));
    const both = new Float32Array(33 * FRAMES * KEYS);
    both.set(notes);
    both.set(relu(convolve(stack, SPREAD, struck, 3)), notes.length);
    return { sounding: notes, struck: sigmoid(convolve(both, KEYS, strike)) };
  }

  /** How loud each bin is in each frame, evened out over the window. */
  #spectrum(samples) {
    const { real, imaginary, low, scale } = this.#parts;
    const power = new Float32Array(FRAMES * BINS);
    let sound = samples;
    let hop = HOP;
    for (let octave = OCTAVES - 1; octave >= 0; octave--) {
      const padded = mirrored(sound, TAPS / 2);
      for (let k = 0; k < OCTAVE; k++) {
        const bin = octave * OCTAVE + k - (OCTAVES * OCTAVE - BINS);
        if (bin < 0) continue;
        for (let frame = 0; frame < FRAMES; frame++) {
          let [a, b] = [0, 0];
          for (let i = 0, from = frame * hop, w = k * TAPS; i < TAPS; i++, from++, w++) {
            a += padded[from] * real[w];
            b += padded[from] * imaginary[w];
          }
          power[frame * BINS + bin] = (a * a + b * b) * scale[bin] * scale[bin];
        }
      }
      sound = halved(sound, low);
      hop /= 2;
    }
    let [least, most] = [Infinity, -Infinity];
    for (let i = 0; i < power.length; i++) {
      power[i] = 10 * Math.log10(power[i] + 1e-10);
      if (power[i] < least) least = power[i];
      if (power[i] > most) most = power[i];
    }
    const range = most - least || Infinity;
    for (let i = 0; i < power.length; i++) power[i] = ((power[i] - least) / range) * 2.480741024017334 - 0.8769183158874512;
    return power;
  }
}

/** The sound with some of it backwards at each end. */
function mirrored(sound, size) {
  const padded = new Float32Array(sound.length + size * 2);
  padded.set(sound, size);
  for (let i = 1; i <= size; i++) {
    padded[size - i] = sound[i];
    padded[size + sound.length - 1 + i] = sound[sound.length - 1 - i];
  }
  return padded;
}

/** The sound with half as many samples a second. */
function halved(sound, low) {
  const half = new Float32Array(Math.floor((sound.length - 2) / 2) + 1);
  for (let i = 0; i < half.length; i++) {
    let sum = 0;
    const from = i * 2 - (TAPS / 2 - 1);
    for (let t = Math.max(0, -from), end = Math.min(TAPS, sound.length - from); t < end; t++) sum += sound[from + t] * low[t];
    half[i] = sum;
  }
  return half;
}

/** One picture for each harmonic, moved so that those of one note lie over each other. */
function harmonics(spectrum) {
  const stack = new Float32Array(HARMONICS.length * FRAMES * SPREAD);
  HARMONICS.forEach((up, channel) => {
    for (let frame = 0; frame < FRAMES; frame++) {
      for (let bin = Math.max(0, -up), end = Math.min(SPREAD, BINS - up); bin < end; bin++) {
        stack[(channel * FRAMES + frame) * SPREAD + bin] = spectrum[frame * BINS + bin + up];
      }
    }
  });
  return stack;
}

/**
 * Runs a layer over pictures of FRAMES rows, wide columns each. Every stride columns
 * become one. This is where nearly all the time goes, so eight weights are used at once.
 */
function convolve(input, wide, { outputs, inputs, high, wide: across, weights, bias }, stride = 1) {
  const columns = Math.floor(wide / stride);
  const size = FRAMES * columns;
  const output = new Float32Array(outputs * size);
  const [up, left] = [(high - 1) / 2, Math.floor((across - stride) / 2)];
  // With nothing around the pictures, their edges need no special care
  const room = wide + across + 8;
  const padded = new Float32Array(inputs * FRAMES * room);
  for (let row = 0; row < inputs * FRAMES; row++) padded.set(input.subarray(row * wide, (row + 1) * wide), row * room + left);
  const w = new Float32Array(Math.ceil(across / 8) * 8);
  for (let o = 0; o < outputs; o++) {
    const to = o * size;
    output.fill(bias[o], to, to + size);
    for (let i = 0; i < inputs; i++) {
      for (let h = 0; h < high; h++) {
        const start = ((o * inputs + i) * high + h) * across;
        w.set(weights.subarray(start, start + across));
        for (let a = 0; a < w.length; a += 8) {
          const [w0, w1, w2, w3, w4, w5, w6, w7] = w.subarray(a, a + 8);
          for (let row = Math.max(0, up - h), end = Math.min(FRAMES, FRAMES + up - h); row < end; row++) {
            const out = to + row * columns;
            let from = (i * FRAMES + row + h - up) * room + a;
            for (let column = out; column < out + columns; column++, from += stride) {
              output[column] += w0 * padded[from] + w1 * padded[from + 1] + w2 * padded[from + 2] + w3 * padded[from + 3]
                + w4 * padded[from + 4] + w5 * padded[from + 5] + w6 * padded[from + 6] + w7 * padded[from + 7];
            }
          }
        }
      }
    }
  }
  return output;
}

function relu(values) {
  for (let i = 0; i < values.length; i++) if (values[i] < 0) values[i] = 0;
  return values;
}

function sigmoid(values) {
  for (let i = 0; i < values.length; i++) values[i] = 1 / (1 + Math.exp(-values[i]));
  return values;
}
