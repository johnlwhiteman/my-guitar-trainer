// The chord type tracks of ear training: which kinds of chord there are to tell apart, how each may
// be answered, and which chord to play.

import { KINDS, ROOTS } from './chords.js';

// By symbol, as in chords.js: the name on the button, and what may be said, or typed, for it
const TYPES = {
  '': ['Major', 'major'],
  m: ['Minor', 'minor'],
  7: ['7th', 'seventh', 'seven', 'dominant', 'dominant seventh', 'dominant seven'],
  maj7: ['Major 7th', 'major seventh', 'major seven'],
  m7: ['Minor 7th', 'minor seventh', 'minor seven'],
  sus4: ['Suspended 4th', 'suspended fourth', 'suspended four', 'suspended'],
  sus2: ['Suspended 2nd', 'suspended second', 'suspended two'],
  dim: ['Diminished', 'diminished'],
  aug: ['Augmented', 'augmented'],
  6: ['6th', 'sixth', 'six', 'major sixth', 'major six'],
  dim7: ['Diminished 7th', 'diminished seventh', 'diminished seven'],
  'm7♭5': ['Half Diminished', 'half diminished'],
};

export const CHORD_LISTS = {
  basic: ['', 'm', '7'],
  intermediate: ['', 'm', '7', 'maj7', 'm7', 'sus4'],
  hard: ['', 'm', '7', 'maj7', 'm7', 'sus4', 'sus2', 'dim', 'aug', '6', 'dim7', 'm7♭5'],
};
const [LOWEST, HIGHEST] = [48, 59]; // Roots, from C3 to B3

export const nameOfType = (symbol) => TYPES[symbol][0];

/** What may be said for each of a list of kinds. Something that could be either of two is left out. */
export function wordsFor(symbols) {
  const words = new Map(symbols.flatMap((symbol) => TYPES[symbol].slice(1).map((word) => [word, symbol])));
  if (symbols.includes('sus2')) words.delete('suspended');
  return words;
}

/** Which of a list of kinds was typed, as a name, a symbol or a word, or null. */
export function readType(typed, symbols) {
  const text = typed.replace(/\s*chords?$/i, '').replaceAll('#', '♯').replace(/\s+/g, '');
  if (!text) return null;
  const words = wordsFor(symbols);
  const known = symbols.flatMap((symbol) => {
    const { name, others } = KINDS.find((kind) => kind.symbol === symbol);
    const said = [...words].filter(([, meant]) => meant === symbol).map(([word]) => word);
    return [symbol, name, TYPES[symbol][0], ...others, ...said].map((way) => [way.replaceAll('#', '♯').replace(/\s+/g, ''), symbol]);
  });
  const plain = (way) => way.toLowerCase().replaceAll('♭', 'b');
  // M7 and m7 are not the same
  return (known.find(([way]) => way === text) ?? known.find(([way]) => way && plain(way) === plain(text)))?.[1] ?? null;
}

/** A chord to name, as { answer, name, notes }. random gives numbers from 0 to 1. */
export function chordToName(symbols, random = Math.random) {
  const pick = (from, to) => from + Math.floor(random() * (to - from + 1));
  const answer = symbols[pick(0, symbols.length - 1)];
  const root = pick(LOWEST, HIGHEST);
  const { steps } = KINDS.find(({ symbol }) => symbol === answer);
  return { answer, name: `${ROOTS[root % 12].names[0]} ${nameOfType(answer)}`, notes: steps.map((step) => root + step) };
}
