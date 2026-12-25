// The spoken names of the 12 notes, and what the speech recogniser may write for them.

import { noteName } from './notes.js';

// The recogniser sometimes writes a letter as the word that sounds like it
const LETTERS = { a: ['a'], b: ['b', 'be'], c: ['c', 'see'], d: ['d'], e: ['e'], f: ['f'], g: ['g', 'gee'] };
const STEPS = { a: 9, b: 11, c: 0, d: 2, e: 4, f: 5, g: 7 };
const SHARPS = ['a', 'c', 'd', 'f', 'g'];
const FLATS = ['a', 'b', 'd', 'e', 'g'];

/** Every phrase to listen for, with the note it means: 0 for C up to 11 for B. */
export const NOTE_PHRASES = new Map(
  Object.entries(LETTERS).flatMap(([letter, words]) => words.flatMap((word) => [
    [word, STEPS[letter]],
    ...(SHARPS.includes(letter) ? [[`${word} sharp`, (STEPS[letter] + 1) % 12]] : []),
    ...(FLATS.includes(letter) ? [[`${word} flat`, (STEPS[letter] + 11) % 12]] : []),
  ])),
);

/** The last note named in what the recogniser heard, or null. */
export function noteIn(text) {
  const words = text.split(' ');
  const last = words.findLastIndex((word) => NOTE_PHRASES.has(word));
  if (last < 0) return null;
  return NOTE_PHRASES.get(`${words[last]} ${words[last + 1]}`) ?? NOTE_PHRASES.get(words[last]);
}

/** 'C', or both names for a note between two letters: 'C♯ / D♭'. */
export function bothNames(note) {
  const [sharp, flat] = [noteName(note), noteName(note, true)];
  return sharp === flat ? sharp : `${sharp} / ${flat}`;
}
