// Note maths, in equal temperament with A4 = 440 Hz.

export const A4 = 440;
const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

export const midiToFrequency = (midi) => A4 * 2 ** ((midi - 69) / 12);
export const frequencyToMidi = (hz) => 69 + 12 * Math.log2(hz / A4);
export const noteName = (midi, flats = false) => (flats ? FLATS : SHARPS)[((midi % 12) + 12) % 12];
export const noteOctave = (midi) => Math.floor(midi / 12) - 1;
export const fullNoteName = (midi, flats) => noteName(midi, flats) + noteOctave(midi);

/** Reads a note such as 'E2', 'F#3' or 'Bb1'. */
export function parseNote(text) {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(text);
  const step = SHARPS.indexOf(letter) + { '': 0, '#': 1, b: -1 }[accidental];
  return step + 12 * (Number(octave) + 1);
}
