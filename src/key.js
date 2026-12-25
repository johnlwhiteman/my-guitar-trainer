// The keys a tab can be in, and how notes are spelled in them. A key is written as
// 'G' or 'Em', with # and b.

import { noteName } from './notes.js';

const LETTERS = 'CDEFGAB';
const NATURALS = [0, 2, 4, 5, 7, 9, 11];
const SHARPENED = 'FCGDAEB'; // In the order that sharps come. Flats come the other way
const MAJOR = [['C', 0], ['Db', -5], ['D', 2], ['Eb', -3], ['E', 4], ['F', -1], ['F#', 6], ['G', 1], ['Ab', -4], ['A', 3], ['Bb', -2], ['B', 5]];
const MINOR = [['Cm', -3], ['C#m', 4], ['Dm', -1], ['D#m', 6], ['Em', 1], ['Fm', -4], ['F#m', 3], ['Gm', -2], ['G#m', 5], ['Am', 0], ['Bbm', -5], ['Bm', 2]];

/** All of them, as { id, tonic, minor, fifths }: tonic is 0 for C, and fifths the number of sharps, or less than 0 for flats. */
export const KEYS = [MAJOR, MINOR].flatMap((keys, minor) => keys.map(([id, fifths], tonic) => ({ id, tonic, minor: minor === 1, fifths })));

export const findKey = (id) => KEYS.find((key) => key.id === id) ?? null;

/** The key that many semitones up, or down if less than 0. */
export function moveKey(id, semitones) {
  const key = findKey(id);
  if (!key) return id;
  const tonic = (((key.tonic + semitones) % 12) + 12) % 12;
  return KEYS.find((other) => other.tonic === tonic && other.minor === key.minor).id;
}

/** 'G♯m' as it looks in a list, and 'G♯ minor' in full. */
export const keyLabel = (id) => id.replace('#', '♯').replace('b', '♭');
export const keyName = (id) => `${keyLabel(id).replace('m', '')} ${findKey(id).minor ? 'minor' : 'major'}`;

/** The key in some words, such as 'G', 'Eb major' or 'f# minor', or null. */
export function readKey(text) {
  const [, letter, sign, mode = ''] = /^\s*([A-Ga-g])([#♯b♭]?)\s*(m(?![a-z])|min(?:or)?|maj(?:or)?|M(?![a-z]))?/.exec(text) ?? [];
  if (!letter) return null;
  const tonic = (NATURALS[LETTERS.indexOf(letter.toUpperCase())] + ({ '#': 1, '♯': 1, b: 11, '♭': 11 }[sign] ?? 0)) % 12;
  const minor = mode === 'm' || mode.startsWith('min');
  return KEYS.find((key) => key.tonic === tonic && key.minor === minor);
}

/** The letters with a sharp or flat in a key, in the order they are written: [{ letter, sign }]. */
export function signsOf(id) {
  const fifths = findKey(id)?.fifths ?? 0;
  const letters = fifths > 0 ? SHARPENED.slice(0, fifths) : [...SHARPENED].reverse().slice(0, -fifths).join('');
  return [...letters].map((letter) => ({ letter, sign: fifths > 0 ? 'sharp' : 'flat' }));
}

/** How a letter is played in a key unless it is marked: 'sharp', 'flat' or 'natural'. */
export const signIn = (id, letter) => signsOf(id).find((s) => s.letter === letter)?.sign ?? 'natural';

/** A note's letter and sign in a key. Without a key, flats says which signs to use. */
export function spell(midi, id, flats = false) {
  const pitch = ((midi % 12) + 12) % 12;
  const by = { sharp: 1, flat: -1, natural: 0 };
  const own = [...LETTERS].find((letter, i) => (NATURALS[i] + by[signIn(id, letter)] + 12) % 12 === pitch);
  if (own) return { letter: own, sign: signIn(id, own) };
  const key = findKey(id);
  // The note that leads up to the tonic of a minor key is a sharp even among flats
  const leading = key?.minor && pitch === (key.tonic + 11) % 12;
  const name = noteName(pitch, leading ? false : key?.fifths ? key.fifths < 0 : flats);
  return { letter: name[0], sign: { '♯': 'sharp', '♭': 'flat' }[name[1]] ?? 'natural' };
}

export const spelled = (midi, id, flats) => {
  const { letter, sign } = spell(midi, id, flats);
  return letter + { sharp: '♯', flat: '♭', natural: '' }[sign];
};
